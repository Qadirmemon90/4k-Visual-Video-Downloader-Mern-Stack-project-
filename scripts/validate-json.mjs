import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const ignoredDirectories = new Set(['.git', 'node_modules', 'dist', 'release']);
const files = [];

function collect(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && ignoredDirectories.has(entry.name)) continue;
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) collect(fullPath);
    else if (entry.isFile() && entry.name.endsWith('.json')) files.push(fullPath);
  }
}

collect(root);
const failures = [];
for (const file of files) {
  try {
    const source = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
    JSON.parse(source);
  } catch (error) {
    failures.push(`${path.relative(root, file)}: ${error instanceof Error ? error.message : String(error)}`);
  }
}
if (failures.length) {
  console.error(`Invalid JSON files (${failures.length}):\n${failures.join('\n')}`);
  process.exit(1);
}
console.info(`JSON validation passed for ${files.length} files.`);
