import { cpSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'dist');
const siteEntries = [
  'index.html',
  'about',
  'blog',
  'contact',
  'privacy-policy',
  'refund-policy',
  'services',
  'terms-and-conditions',
  'assets'
];

mkdirSync(output, {recursive: true});
for (const entry of siteEntries) {
  const destination = join(output, entry);
  mkdirSync(dirname(destination), {recursive: true});
  cpSync(join(root, entry), destination, {recursive: true});
}
