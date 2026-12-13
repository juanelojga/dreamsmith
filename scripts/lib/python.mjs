// Python trick backends: type checking.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './paths.mjs';

/** mypy --strict on one trick's backend/ and tests/backend/, with backend/ importable. */
export function mypy(dir) {
  const targets = ['backend', join('tests', 'backend')].filter((d) => existsSync(join(dir, d)));
  return spawnSync(
    'uvx',
    ['mypy', '--config-file', join(ROOT, 'pyproject.toml'), '--no-error-summary', ...targets],
    { cwd: dir, stdio: 'inherit', env: { ...process.env, MYPYPATH: join(dir, 'backend') } },
  ).status;
}
