#!/usr/bin/env node
// Debug pages include drafts, so keep every response out of search engines.
import fs from 'node:fs/promises';

const headersFile = 'dist/_headers';
const headers = await fs.readFile(headersFile, 'utf8');
if (!headers.startsWith('/*\n')) {
  throw new Error(`${headersFile} must start with the "/*" rule`);
}
await fs.writeFile(headersFile, headers.replace('/*\n', '/*\n  X-Robots-Tag: noindex\n'), 'utf8');
