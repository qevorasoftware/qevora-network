import { describe, expect, it, beforeAll } from 'vitest';
import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import AdmZip from 'adm-zip';
import { AppModule } from '../src/app.module';
import { configToken } from '../src/config.module';
import type { QevoraConfig } from '@qevora/config';

let app: INestApplication;
let storageDir: string;

const baseConfig = (overrides: Partial<QevoraConfig> = {}): QevoraConfig => ({
  nodeEnv: 'test',
  localBaseDomain: 'qevora.local',
  localMode: true,
  api: { port: 4000, baseUrl: 'http://localhost:4000' },
  dashboard: { port: 3000 },
  edge: {
    port: 8080,
    apiUpstream: 'http://localhost:4000',
    dashboardUpstream: 'http://localhost:3000',
  },
  database: {
    type: 'sqlite',
    dataDir: storageDir,
    postgres: { host: 'localhost', port: 5432, db: 'qevora', user: 'qevora', password: 'x' },
  },
  storage: { dataDir: storageDir },
  limits: { maxUploadBytes: 5 * 1024 * 1024, maxUploadFiles: 100 },
  session: { secret: 'test-secret-at-least-32-characters-long-enough' },
  ...overrides,
});

beforeAll(async () => {
  storageDir = mkdtempSync(join(tmpdir(), 'qevora-test-'));
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(configToken)
    .useValue(baseConfig())
    .compile();

  app = moduleRef.createNestApplication();
  app.use(require('cookie-parser')());
  await app.init();
});

const makeSiteZip = (): Buffer => {
  const zip = new AdmZip();
  zip.addFile('index.html', Buffer.from('<h1>Version 1</h1>'));
  zip.addFile('about.html', Buffer.from('<p>About v1</p>'));
  return zip.toBuffer();
};

const makeSiteZipV2 = (): Buffer => {
  const zip = new AdmZip();
  zip.addFile('index.html', Buffer.from('<h1>Version 2</h1>'));
  return zip.toBuffer();
};

/** Registers a user and returns the combined cookie header + CSRF token. */
const registerAndGetAuth = async (server: unknown, email: string, password = 'supersecret1') => {
  const register = await request(server)
    .post('/api/v1/auth/register')
    .send({ email, password })
    .expect(201);
  const setCookies = register.headers['set-cookie'] as string[];
  const sessionCookie = setCookies.find((c) => c.startsWith('qevora_session='))!;
  const csrfCookie = setCookies.find((c) => c.startsWith('qevora_csrf='))!;
  const csrfToken = csrfCookie.split(';')[0].split('=').slice(1).join('=');
  // Both cookies must be sent: session for auth, CSRF cookie for the
  // double-submit check.
  const cookieHeader = [sessionCookie, csrfCookie];
  return { cookieHeader, csrfToken, sessionCookie, csrfCookie };
};

describe('API integration (local mode)', () => {
  it('health endpoints respond', async () => {
    const health = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(health.body.status).toBe('ok');
    expect(health.body.checks.localMode).toBe(true);

    const ready = await request(app.getHttpServer()).get('/api/v1/ready').expect(200);
    expect(ready.body.status).toBe('ok');
  });

  it('rejects unauthenticated access (auth guard)', async () => {
    await request(app.getHttpServer()).get('/api/v1/websites').expect(401);
  });

  it('registers, logs in, creates a website, deploys, rolls back', async () => {
    const server = app.getHttpServer();
    const { cookieHeader, csrfToken } = await registerAndGetAuth(server, 'owner@example.com');

    // Duplicate registration rejected
    await request(server)
      .post('/api/v1/auth/register')
      .send({ email: 'owner@example.com', password: 'supersecret1' })
      .expect(400);

    // Me
    const me = await request(server).get('/api/v1/auth/me').set('Cookie', cookieHeader).expect(200);
    expect(me.body.user.email).toBe('owner@example.com');

    // Create website
    const created = await request(server)
      .post('/api/v1/websites')
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrfToken)
      .send({ name: 'My Test Site' })
      .expect(201);
    expect(created.body.website.slug).toBe('my-test-site');
    const websiteId = created.body.website.id;

    // Duplicate slug rejected
    await request(server)
      .post('/api/v1/websites')
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrfToken)
      .send({ name: 'My Test Site' })
      .expect(400);

    // CSRF missing -> rejected
    await request(server)
      .post('/api/v1/websites')
      .set('Cookie', cookieHeader)
      .send({ name: 'No Csrf' })
      .expect(401);

    // Create domain (local mock)
    const domain = await request(server)
      .post(`/api/v1/websites/${websiteId}/domains`)
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrfToken)
      .send({ subdomain: 'site', canonical: 'non-www' })
      .expect(201);
    expect(domain.body.domain.hostname).toBe('site.qevora.local');

    // Duplicate domain rejected
    await request(server)
      .post(`/api/v1/websites/${websiteId}/domains`)
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrfToken)
      .send({ subdomain: 'site', canonical: 'non-www' })
      .expect(400);

    // Deploy v1
    const deploy1 = await request(server)
      .post(`/api/v1/websites/${websiteId}/deployments`)
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrfToken)
      .attach('archive', makeSiteZip(), 'site.zip')
      .expect(201);
    expect(deploy1.body.deployment.status).toBe('live');
    expect(deploy1.body.deployment.manifest.files.length).toBe(2);
    const deployment1Id = deploy1.body.deployment.id;

    // Deploy v2
    const deploy2 = await request(server)
      .post(`/api/v1/websites/${websiteId}/deployments`)
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrfToken)
      .attach('archive', makeSiteZipV2(), 'site-v2.zip')
      .expect(201);
    expect(deploy2.body.deployment.version).toBe(2);

    // List deployments
    const list = await request(server)
      .get(`/api/v1/websites/${websiteId}/deployments`)
      .set('Cookie', cookieHeader)
      .expect(200);
    expect(list.body.deployments).toHaveLength(2);

    // Rollback to v1
    const rollback = await request(server)
      .post(`/api/v1/deployments/${deployment1Id}/rollback`)
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrfToken)
      .expect(201);
    expect(rollback.body.deployment.version).toBe(1);

    // Storage usage
    const storage = await request(server)
      .get('/api/v1/storage/usage')
      .set('Cookie', cookieHeader)
      .expect(200);
    expect(storage.body.usage.deployments).toBe(2);
    expect(storage.body.capacity.replicationFactor).toBe(1);

    // Audit trail
    const audit = await request(server)
      .get('/api/v1/audit')
      .set('Cookie', cookieHeader)
      .expect(200);
    const actions = audit.body.events.map((event: { action: string }) => event.action);
    expect(actions).toContain('website.create');
    expect(actions).toContain('deployment.create');
    expect(actions).toContain('deployment.rollback');
  });

  it('rejects path traversal uploads', async () => {
    const server = app.getHttpServer();
    const { cookieHeader, csrfToken } = await registerAndGetAuth(server, 'traversal@example.com');

    const created = await request(server)
      .post('/api/v1/websites')
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrfToken)
      .send({ name: 'Traversal Site' })
      .expect(201);
    const websiteId = created.body.website.id;

    const evil = new AdmZip();
    evil.addFile('../evil.html', Buffer.from('<script>alert(1)</script>'));
    // Patch the entry name so the archive truly contains a traversal path.
    evil.getEntries()[0].entryName = '../evil.html';
    await request(server)
      .post(`/api/v1/websites/${websiteId}/deployments`)
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrfToken)
      .attach('archive', evil.toBuffer(), 'evil.zip')
      .expect(400);
  });

  it('logout revokes the session', async () => {
    const server = app.getHttpServer();
    const { cookieHeader, csrfToken } = await registerAndGetAuth(server, 'logout@example.com');

    await request(server)
      .post('/api/v1/auth/logout')
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrfToken)
      .expect(200);

    await request(server).get('/api/v1/auth/me').set('Cookie', cookieHeader).expect(401);
  });
});
