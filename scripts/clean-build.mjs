import fs from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
for (const relative of ['client/dist', 'server/dist', 'shared/dist']) {
  const target = path.resolve(root, relative);
  if (!target.startsWith(`${root}${path.sep}`) || path.basename(target) !== 'dist') throw new Error(`Unsafe build target: ${target}`);
  await fs.rm(target, { recursive: true, force: true });
}
