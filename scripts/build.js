const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const buildCounterFile = path.join(__dirname, '..', '.build-counter');

function getBuildNumber() {
  let counter = 1;
  if (fs.existsSync(buildCounterFile)) {
    counter = parseInt(fs.readFileSync(buildCounterFile, 'utf-8').trim(), 10) + 1;
  }
  fs.writeFileSync(buildCounterFile, String(counter));
  return counter;
}

function getGitHash() {
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['pipe', 'pipe', 'pipe'] })
      .toString()
      .trim();
  } catch {
    return null;
  }
}

const buildNumber = getBuildNumber();
const gitHash = getGitHash();
const buildId = gitHash ? `${buildNumber}.${gitHash}` : String(buildNumber);

process.env.BUILD_ID = buildId;
console.log(`Build: ${buildId}`);

const { execSync: exec } = require('child_process');
exec(`electron-builder --win`, {
  stdio: 'inherit',
  env: { ...process.env, BUILD_ID: buildId },
});
