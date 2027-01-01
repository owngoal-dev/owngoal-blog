#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';

const rawTitle = process.argv.slice(2).join(' ').trim();
if (!rawTitle) {
  console.error('Usage: pnpm run new "Your Write-up Title"');
  process.exit(1);
}

const slug = rawTitle
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '');

if (!slug) {
  console.error('Could not derive an ASCII slug from the given title.');
  process.exit(1);
}

const today = new Date().toISOString().slice(0, 10);
const postDir = path.resolve('content/posts', `${today}-${slug}`);
const postFile = path.join(postDir, 'index.md');

try {
  await fs.access(postFile);
  console.error(`Post already exists: ${postFile}`);
  process.exit(1);
} catch {
  // Expected: post does not exist yet.
}

const template = `---
title: "${rawTitle.replace(/"/g, '\\"')}"
date: "${today}"
summary: "Short one-sentence summary of the article."
target: ""
draft: true
---

## Background

Describe the target component, attack surface, and relevant internals.

## Root Cause

> [!VULN]
> Summarize the core bug primitive in two or three lines.

\`\`\`c title="vulnerable.c"
// Minimal vulnerable excerpt
\`\`\`

## Exploitation

Walk through the exploitation strategy, mitigations bypassed, and memory layout.

## Patch & Mitigation

Explain how the vendor fixed the issue or how defenders can detect/mitigate it.
`;

await fs.mkdir(postDir, { recursive: true });
await fs.writeFile(postFile, template, 'utf8');
console.log(`Created draft write-up: ${path.relative(process.cwd(), postFile)}`);
