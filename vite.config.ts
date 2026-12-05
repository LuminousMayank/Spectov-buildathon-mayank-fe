import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { defineConfig } from 'vite';

export default defineConfig({
  server: { host: '127.0.0.1', port: 5195, strictPort: true },
  preview: { host: '127.0.0.1', port: 5195, strictPort: true },
  plugins: [{
    name: 'offline-public-assets',
    closeBundle() {
      const assets = readdirSync('dist/assets').map(asset => '/assets/' + asset);
      const products = ['products', 'fonts'].flatMap(folder => readdirSync(`dist/${folder}`, { recursive: true })
        .filter(asset => statSync(`dist/${folder}/${asset}`).isFile()).map(asset => `/${folder}/${asset}`));
      const paths = ['/', '/index.html', '/icon.svg', '/demo-upi-qr.png', ...assets, ...products];
      const version = createHash('sha256');
      for (const path of paths.slice(1)) version.update(readFileSync('dist' + path));
      const worker = readFileSync('dist/sw.js', 'utf8')
        .replace("['/', '/index.html']", JSON.stringify(paths))
        .replace('datashadow-public-dev', 'datashadow-public-' + version.digest('hex').slice(0, 15));
      writeFileSync('dist/sw.js', worker);
    },
  }],
});
