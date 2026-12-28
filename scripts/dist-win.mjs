import { spawnSync } from 'node:child_process';

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npx.cmd' : 'npx';

console.log('1/2 Building HydroDrop Calc offline desktop bundle...');
const buildResult = spawnSync(process.execPath, ['scripts/build-electron.mjs'], {
  stdio: 'inherit',
});

if (buildResult.status !== 0) {
  process.exit(buildResult.status ?? 1);
}

console.log('2/2 Packaging Windows installer (.exe) and portable (.exe)...');
const packResult = spawnSync(
  npmCmd,
  [
    '--yes',
    'electron-builder@26.18.0',
    '--win',
    '--x64',
    '--config',
    'electron-builder.yml',
    '--publish',
    'never',
  ],
  {
    stdio: 'inherit',
    shell: isWin,
    env: {
      ...process.env,
      CSC_IDENTITY_AUTO_DISCOVERY: 'false',
    },
  }
);

if (packResult.status !== 0) {
  process.exit(packResult.status ?? 1);
}

console.log('Done! Windows .exe files are in the release/ folder.');
