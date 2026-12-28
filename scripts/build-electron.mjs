import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const viteJs = path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');
const isWin = process.platform === 'win32';

const result = existsSync(viteJs)
  ? spawnSync(process.execPath, [viteJs, 'build'], {
      stdio: 'inherit',
      env: {
        ...process.env,
        ELECTRON_BUILD: 'true',
        VITE_BASE_PATH: './',
      },
    })
  : spawnSync(isWin ? 'npx.cmd' : 'npx', ['vite', 'build'], {
      stdio: 'inherit',
      shell: isWin,
      env: {
        ...process.env,
        ELECTRON_BUILD: 'true',
        VITE_BASE_PATH: './',
      },
    });

if (result.status !== 0) {
  process.exit(result.status ?? 1);
}
