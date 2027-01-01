import express from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { config as loadDotenv } from 'dotenv';
import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, normalize, posix } from 'node:path';
import { loadConfig } from '@qevora/config';
import { createLogger } from '@qevora/logger';

/** Loads the repo-root .env (searches upward from the current module). */
function loadEnvFromRepoRoot(): void {
  let dir = dirname(__filename);
  for (let i = 0; i < 6; i++) {
    const candidate = join(dir, '.env');
    if (existsSync(candidate)) {
      loadDotenv({ path: candidate });
      return;
    }
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
}

loadEnvFromRepoRoot();
const logger = createLogger({ service: 'edge' });

/**
 * Qevora local edge router (spec §8.11, local mode).
 *
 * Single public entry point:
 * - /api/*         -> control plane API (proxy)
 * - /preview/:slug  -> deployed static site for a website slug
 * - <slug>.<base>  -> Host-header domain routing for platform subdomains
 * - /*             -> dashboard (proxy)
 *
 * Local mode only: no public DNS/SSL is configured. Host-header routing lets
 * a developer verify domain routing by pointing a hostname at this router
 * (hosts file) or by sending a Host header.
 */

interface ManifestFile {
  path: string;
  sha256: string;
  size: number;
}

interface SiteManifest {
  deploymentId: string;
  files: ManifestFile[];
}

const loadManifest = (siteDir: string): SiteManifest => {
  const manifestPath = join(siteDir, '.qevora-manifest.json');
  if (!existsSync(manifestPath)) {
    throw new Error('MANIFEST_MISSING');
  }
  return JSON.parse(readFileSync(manifestPath, 'utf8')) as SiteManifest;
};

/** Verifies a file's checksum against the manifest before serving (spec §8.7). */
const verifyFile = (siteDir: string, relativePath: string): Buffer => {
  const manifest = loadManifest(siteDir);
  const entry = manifest.files.find((file) => file.path === relativePath);
  const content = readFileSync(join(siteDir, relativePath));
  if (!entry || createHash('sha256').update(content).digest('hex') !== entry.sha256) {
    throw new Error('CHECKSUM_MISMATCH');
  }
  return content;
};

/** Resolves a safe site-relative path, rejecting traversal. */
const safeSitePath = (siteDir: string, relativePath: string): string => {
  const normalized = posix.normalize(relativePath.replace(/\\/g, '/'));
  if (normalized.startsWith('/') || normalized.startsWith('../') || normalized.includes('\0')) {
    throw new Error('UNSAFE_PATH');
  }
  return join(siteDir, normalized);
};

const serveSiteFile = (siteDir: string, relativePath: string, res: express.Response): void => {
  try {
    const absolute = safeSitePath(siteDir, relativePath);
    if (!existsSync(absolute)) {
      // SPA-style fallback: serve index.html for unknown paths when present.
      const indexHtml = join(siteDir, 'index.html');
      if (existsSync(indexHtml)) {
        const content = verifyFile(siteDir, 'index.html');
        res.type('html').send(content);
        return;
      }
      res.status(404).type('text').send('404 Not Found');
      return;
    }
    const content = verifyFile(siteDir, relativePath);
    const ext = relativePath.split('.').pop() ?? '';
    const types: Record<string, string> = {
      html: 'html', css: 'css', js: 'javascript', json: 'json',
      png: 'png', jpg: 'jpeg', jpeg: 'jpeg', gif: 'gif', svg: 'svg',
      ico: 'x-icon', txt: 'text/plain', woff2: 'font/woff2',
    };
    res.type(types[ext] ?? 'application/octet-stream').send(content);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'UNKNOWN';
    logger.warn('preview serve failed', { path: relativePath, error: message });
    res.status(500).type('text').send(`500 Serve failed (${message})`);
  }
};

const main = (): void => {
  const config = loadConfig();
  const app = express();
  app.disable('x-powered-by');

  const sitesRoot = join(config.storage.dataDir, 'sites');

  // Health for the router itself.
  app.get('/healthz', (_req, res) => {
    res.json({ status: 'ok', service: 'qevora-edge', version: '0.1.0', localMode: config.localMode });
  });

  // API + Swagger proxy. Express strips the /api mount prefix before the
  // proxy runs, so pathRewrite re-adds it (the API uses a /api global prefix).
  app.use(
    ['/api'],
    createProxyMiddleware({
      target: config.edge.apiUpstream,
      changeOrigin: true,
      pathRewrite: { '^': '/api' },
    }),
  );

  // Host-header domain routing for platform subdomains (local mock DNS).
  app.use((req, res, next) => {
    const host = (req.get('host') ?? '').split(':')[0].toLowerCase();
    if (host.endsWith(`.${config.localBaseDomain}`)) {
      const rawLabel = host.slice(0, -(config.localBaseDomain.length + 1));
      const isWww = rawLabel.startsWith('www.');
      // Base label used for site resolution (www stripped so the canonical
      // redirect can fire before the strict site-existence check).
      const baseLabel = isWww ? rawLabel.slice(4) : rawLabel;

      // Resolve the base subdomain label to a site slug via the filesystem
      // alias (the edge has no database access). Falls back to treating the
      // label as a slug directly, for sites deployed before a domain was created.
      let slug = baseLabel;
      const aliasPath = join(sitesRoot, baseLabel, '.qevora-domain.json');
      if (existsSync(aliasPath)) {
        slug = (JSON.parse(readFileSync(aliasPath, 'utf8')) as { slug: string }).slug;
      }

      const siteDir = join(sitesRoot, slug, 'current');
      const siteMetaPath = join(sitesRoot, slug, '.qevora-site.json');
      if (!existsSync(siteMetaPath) || !existsSync(join(siteDir, '.qevora-manifest.json'))) {
        res.status(404).type('text').send(`404 No site registered for ${host}`);
        return;
      }

      // Canonical redirect policy: avoid redirect loops (spec §4).
      // 'www' canonical: redirect bare host -> www; 'non-www' (default):
      // redirect www -> bare host. 'both' serves without redirect.
      const siteMeta = JSON.parse(readFileSync(siteMetaPath, 'utf8')) as { canonical?: string };
      const canonical = siteMeta.canonical ?? 'non-www';
      const canonicalHost = `${baseLabel}.${config.localBaseDomain}`;
      if (canonical === 'www' && !isWww) {
        res.redirect(301, `${req.protocol}://www.${canonicalHost}${req.originalUrl}`);
        return;
      }
      if (canonical === 'non-www' && isWww) {
        res.redirect(301, `${req.protocol}://${canonicalHost}${req.originalUrl}`);
        return;
      }

      const relative = req.path.replace(/^\//, '') || 'index.html';
      serveSiteFile(siteDir, relative, res);
      return;
    }
    next();
  });

  // Path-based preview routes (works on any host, including the preview URL).
  app.get('/preview/:slug', (req, res) => {
    serveSiteFile(join(sitesRoot, req.params.slug, 'current'), 'index.html', res);
  });
  app.get('/preview/:slug/*', (req, res) => {
    const params = req.params as { slug: string; '0'?: string };
    const relative = params['0'] ?? 'index.html';
    serveSiteFile(join(sitesRoot, params.slug, 'current'), relative, res);
  });

  // Everything else: dashboard.
  app.use(
    createProxyMiddleware({
      target: config.edge.dashboardUpstream,
      changeOrigin: true,
    }),
  );

  app.listen(config.edge.port, '0.0.0.0', () => {
    logger.info('edge listening', {
      port: config.edge.port,
      localMode: config.localMode,
      baseDomain: config.localBaseDomain,
    });
  });
};

main();
