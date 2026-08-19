import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const required = [
  'client/dist/index.html', 'client/dist/sw.js', 'client/dist/manifest.webmanifest', 'server/dist/index.js', 'shared/dist/index.js',
  'deployment/cpanel/app.js', 'deployment/cpanel/env.production.example', 'deployment/cpanel/CPANEL-README-HINDI.md',
];
const missing = required.filter((file) => !fs.existsSync(path.join(root, file)));
if (missing.length) throw new Error(`Production artifacts are missing:\n${missing.join('\n')}`);

const assetsDirectory = path.join(root, 'client/dist/assets');
const assets = fs.existsSync(assetsDirectory) ? fs.readdirSync(assetsDirectory) : [];
if (!assets.some((file) => file.endsWith('.js')) || !assets.some((file) => file.endsWith('.css'))) {
  throw new Error('Production client assets are incomplete: at least one JavaScript and one CSS bundle are required.');
}
const indexHtml = fs.readFileSync(path.join(root, 'client/dist/index.html'), 'utf8');
if (!assets.some((file) => indexHtml.includes(`/assets/${file}`) && file.endsWith('.js'))) {
  throw new Error('Production index.html does not reference a generated JavaScript bundle.');
}

const serviceWorker = fs.readFileSync(path.join(root, 'client/dist/sw.js'), 'utf8');
if (!serviceWorker.includes("url.pathname.startsWith('/api/')") || !serviceWorker.includes("url.pathname.startsWith('/admin')")) {
  throw new Error('Service worker must exclude API and admin requests from caching.');
}
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'client/dist/manifest.webmanifest'), 'utf8'));
if (manifest.display !== 'standalone' || !Array.isArray(manifest.icons) || manifest.icons.length === 0) throw new Error('PWA manifest is incomplete.');
const serverManifest = JSON.parse(fs.readFileSync(path.join(root, 'server/package.json'), 'utf8'));
for (const dependency of ['argon2', 'express', 'helmet', 'mongoose', 'zod']) if (!serverManifest.dependencies?.[dependency]) throw new Error(`Runtime dependency ${dependency} is missing.`);
console.info('Production artifact check passed.');
