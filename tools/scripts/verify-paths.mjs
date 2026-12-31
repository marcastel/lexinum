import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve('dist');
const forbidden = [
  /(href|src|start_url|scope)\s*[:=]\s*["']\/[^\/]/g,
  /fetch\(\s*["']\//g
];

let errors = 0;

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else if (/\.(html|js|css|webmanifest)\$/.test(entry.name)) {
      const lines = fs.readFileSync(full, 'utf8').split('\n');
      lines.forEach((line, idx) => {
        for (const rx of forbidden) {
          rx.lastIndex = 0;
          const m = rx.exec(line);
          if (m) {
            console.error(`[verify-paths] ${full}:${idx + 1} forbidden root-relative path: ${m[0]}`);
            errors++;
          }
        }
      });
    }
  }
}

if (!fs.existsSync(distDir)) {
  console.error('[verify-paths] dist/ directory missing');
  process.exit(1);
}

walk(distDir);

const manifestPath = path.join(distDir, 'manifest.webmanifest');
if (fs.existsSync(manifestPath)) {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  if (manifest.start_url !== './' || manifest.scope !== './') {
    console.error('[verify-paths] manifest.webmanifest must have start_url="./" and scope="./"');
    errors++;
  }
}

if (errors > 0) process.exit(1);
console.log('[verify-paths] Passed: all asset paths are strictly relative.');
