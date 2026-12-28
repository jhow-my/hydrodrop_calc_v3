import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const isWin = process.platform === 'win32';
const viteBin = path.join(
  rootDir,
  'node_modules',
  '.bin',
  isWin ? 'vite.cmd' : 'vite'
);

const command = existsSync(viteBin) ? viteBin : isWin ? 'npx.cmd' : 'npx';
const args = existsSync(viteBin) ? ['build'] : ['vite', 'build'];

const result = spawnSync(command, args, {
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
