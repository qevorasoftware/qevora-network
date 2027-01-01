// Copies non-TS assets (SQL migrations) into dist after tsc.
import { cpSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, '..', 'src', 'database', 'migrations');
const dest = join(here, '..', 'dist', 'database', 'migrations');

mkdirSync(dest, { recursive: true });
cpSync(src, dest, { recursive: true });
console.log(`[api] copied migrations to ${dest}`);
