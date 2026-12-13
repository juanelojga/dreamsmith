import { readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const VENDOR = join(ROOT, 'vendor', 'pana-design-system');
export const DESIGN = join(VENDOR, 'design');
export const INDEX = JSON.parse(readFileSync(join(DESIGN, 'index.json'), 'utf8'));
