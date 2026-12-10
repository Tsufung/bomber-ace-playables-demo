import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const distDir = path.join(projectRoot, 'dist');
const outZip = path.join(projectRoot, 'youtube-playable-release.zip');
const releaseDir = path.join(projectRoot, 'release');
const releaseZip = path.join(releaseDir, 'boom-arena-chibi-blast.zip');

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error('[package-release] dist/index.html not found. Run `npm run build` first.');
  process.exit(1);
}

fs.mkdirSync(releaseDir, { recursive: true });
if (fs.existsSync(outZip)) fs.unlinkSync(outZip);
if (fs.existsSync(releaseZip)) fs.unlinkSync(releaseZip);

if (process.platform === 'win32') {
  // Compress contents of dist/ directly so index.html is at archive root (not inside dist/)
  const psScript = `
    $ErrorActionPreference = 'Stop'
    Compress-Archive -Path "${distDir}\\*" -DestinationPath "${outZip}" -CompressionLevel Optimal -Force
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zip = [System.IO.Compression.ZipFile]::OpenRead("${outZip}")
    try {
      $entries = $zip.Entries | ForEach-Object { $_.FullName }
      if (-not ($entries -contains 'index.html')) {
        throw 'index.html is missing at ZIP root!'
      }
      Write-Host "ZIP entries verified:"
      $entries | ForEach-Object { Write-Host "  - $_" }
    } finally {
      $zip.Dispose()
    }
  `;
  execFileSync('powershell', ['-NoProfile', '-Command', psScript], { stdio: 'inherit' });
} else {
  execFileSync('zip', ['-r', '-9', outZip, '.'], { cwd: distDir, stdio: 'inherit' });
}

fs.copyFileSync(outZip, releaseZip);
const stat = fs.statSync(outZip);
console.log(
  `[package-release] Created ${path.basename(outZip)} & release/${path.basename(releaseZip)} (${stat.size} bytes / ${(stat.size / (1024 * 1024)).toFixed(4)} MB)`
);
