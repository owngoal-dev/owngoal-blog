import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  normalizeLanguage,
  parseCodeMeta,
  renderMarkdown,
} from '../src/content/markdown.mjs';
import { loadPosts } from '../src/content/posts.mjs';
import { renderHomePage, renderPostPage } from '../src/templates/html.mjs';
import { renderSitemap } from '../src/templates/feeds.mjs';

test('parseCodeMeta parses title and highlighted line ranges', () => {
  const parsed = parseCodeMeta('title="osfmk/ipc/test.c" {2, 5-7}');
  assert.equal(parsed.title, 'osfmk/ipc/test.c');
  assert.deepEqual([...parsed.highlightLines], [2, 5, 6, 7]);
});

test('normalizeLanguage maps security aliases and falls back safely', () => {
  assert.deepEqual(normalizeLanguage('arm64'), { display: 'arm64', shikiLang: 'asm' });
  assert.deepEqual(normalizeLanguage('lldb'), { display: 'lldb', shikiLang: 'bash' });
  assert.deepEqual(normalizeLanguage('unknownlang'), {
    display: 'unknownlang',
    shikiLang: 'text',
  });
});

test('renderMarkdown highlights code, extracts TOC, rewrites relative assets, and renders callouts', async () => {
  const md = `
## Root Cause

> [!VULN]
> Heap buffer overflow in parser.

\`\`\`c title="bug.c" {2}
int main(void) {
  return 0;
}
\`\`\`

### Diagram

![Heap layout](./heap.svg)
`;

  const { html, toc } = await renderMarkdown(md, { assetBaseUrl: '/posts/demo-bug' });
  assert.equal(toc.length, 2);
  assert.deepEqual(
    toc.map((item) => item.id),
    ['root-cause', 'diagram']
  );
  assert.match(html, /class="callout callout-vuln"/);
  assert.match(html, /class="code-block-title">bug\.c</);
  assert.match(html, /code-line-highlight/);
  assert.match(html, /src="\/posts\/demo-bug\/heap\.svg"/);
  assert.match(html, /<figcaption>Heap layout<\/figcaption>/);
});

test('loadPosts enforces draft exclusion in production and includes drafts in dev', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'owngoal-blog-test-'));

  try {
    const pubDir = path.join(tmpDir, '2027-01-01-public-post');
    const draftDir = path.join(tmpDir, '2027-01-02-embargoed-0day');
    await fs.mkdir(pubDir, { recursive: true });
    await fs.mkdir(draftDir, { recursive: true });

    await fs.writeFile(
      path.join(pubDir, 'index.md'),
      `---
title: "Public Write-up"
date: "2027-01-01"
summary: "Public summary."
target: "iOS 18.x / arm64e"
---

## Overview

Hello world.
`,
      'utf8'
    );
    await fs.writeFile(path.join(pubDir, 'diagram.svg'), '<svg></svg>', 'utf8');

    await fs.writeFile(
      path.join(draftDir, 'index.md'),
      `---
title: "Embargoed 0day"
date: "2027-01-02"
summary: "Do not publish yet."
draft: true
---

Secret details.
`,
      'utf8'
    );

    const prodPosts = await loadPosts({ postsDir: tmpDir, includeDrafts: false });
    assert.equal(prodPosts.length, 1);
    assert.equal(prodPosts[0].slug, 'public-post');
    assert.equal(prodPosts[0].assets.length, 1);
    assert.equal(prodPosts[0].assets[0].outputPath, 'posts/public-post/diagram.svg');

    const devPosts = await loadPosts({ postsDir: tmpDir, includeDrafts: true });
    assert.equal(devPosts.length, 2);
    assert.equal(devPosts[0].slug, 'embargoed-0day');
    assert.equal(devPosts[0].draft, true);

    const homeHtml = renderHomePage({ posts: prodPosts, cssFiles: ['/assets/site.css'], jsFiles: [] });
    assert.match(homeHtml, /Public Write-up/);
    assert.doesNotMatch(homeHtml, /Embargoed 0day/);

    const postHtml = renderPostPage({
      post: prodPosts[0],
      prevPost: null,
      nextPost: null,
      cssFiles: ['/assets/site.css'],
      jsFiles: ['/assets/site.js'],
    });
    assert.match(postHtml, /og:title" content="Public Write-up"/);
    assert.match(postHtml, /iOS 18\.x \/ arm64e/);

    const sitemap = renderSitemap(prodPosts);
    assert.match(sitemap, /https:\/\/blog\.owngoal\.dev\/posts\/public-post\//);
    assert.doesNotMatch(sitemap, /embargoed-0day/);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
