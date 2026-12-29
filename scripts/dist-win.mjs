import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const stageDir = path.join(rootDir, '.electron-app');
const distDir = path.join(rootDir, 'dist');
const electronDir = path.join(rootDir, 'electron');
const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';
const npxCmd = isWin ? 'npx.cmd' : 'npx';

const rootPkg = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8')
);

console.log('1/4 Building HydroDrop Calc offline desktop bundle...');
const buildResult = spawnSync(process.execPath, ['scripts/build-electron.mjs'], {
  stdio: 'inherit',
});
if (buildResult.status !== 0) {
  process.exit(buildResult.status ?? 1);
}

console.log('2/4 Preparing slim Electron staging app (.electron-app/)...');
fs.rmSync(stageDir, { recursive: true, force: true });
fs.mkdirSync(stageDir, { recursive: true });

fs.cpSync(distDir, path.join(stageDir, 'dist'), {
  recursive: true,
  filter: (src) => {
    const rel = path.relative(distDir, src).replace(/\\/g, '/');
    return rel !== 'assets/aistudio' && !rel.startsWith('assets/aistudio/');
  },
});

fs.cpSync(electronDir, path.join(stageDir, 'electron'), {
  recursive: true,
});

const stagedPkg = {
  name: 'hydrodrop-calc',
  productName: 'HydroDrop Calc',
  version: rootPkg.version || '1.0.0',
  description:
    'Hydraulic pipe sizing, cumulative loading unit flow conversion, and static pressure PRV zoning calculator for high-rise domestic cold water systems.',
  author: 'jhow-my',
  main: 'electron/main.cjs',
  dependencies: {
    'electron-updater': '6.8.11',
  },
};

fs.writeFileSync(
  path.join(stageDir, 'package.json'),
  JSON.stringify(stagedPkg, null, 2) + '\n',
  'utf8'
);

console.log('3/4 Installing electron-updater runtime dependency in staging app...');
const installResult = spawnSync(
  npmCmd,
  ['install', '--omit=dev', '--no-audit', '--no-fund'],
  {
    cwd: stageDir,
    stdio: 'inherit',
    shell: isWin,
  }
);
if (installResult.status !== 0) {
  process.exit(installResult.status ?? 1);
}

console.log('4/4 Packaging Windows installer (.exe), blockmap, latest.yml, and portable (.exe)...');
const packResult = spawnSync(
  npxCmd,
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

console.log('Done! Windows .exe installers and latest.yml are in the release/ folder.');
