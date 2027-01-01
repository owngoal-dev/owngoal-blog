import fs from 'node:fs/promises';
import path from 'node:path';
import matter from 'gray-matter';
import { siteConfig } from '../site.config.mjs';
import { renderMarkdown } from './markdown.mjs';

const DATE_PREFIX_RE = /^\d{4}-\d{2}-\d{2}-/;
const ALLOWED_ASSET_EXTS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.svg',
  '.avif',
  '.pdf',
  '.txt',
  '.c',
  '.h',
  '.m',
  '.mm',
  '.swift',
  '.py',
  '.patch',
  '.diff',
]);

function normalizeIsoDate(value, fieldName, sourcePath) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid "${fieldName}" in ${sourcePath}: ${value}`);
  }
  return date.toISOString().slice(0, 10);
}

function deriveSlug(rawName, explicitSlug) {
  const candidate = (explicitSlug ? String(explicitSlug) : rawName.replace(DATE_PREFIX_RE, ''))
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!candidate) {
    throw new Error(`Could not derive a valid slug from "${rawName}"`);
  }
  return candidate;
}

async function collectPostAssets(postDir, slug, relativePrefix = '') {
  const entries = await fs.readdir(postDir, { withFileTypes: true });
  const assets = [];

  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const fullPath = path.join(postDir, entry.name);
    const relPath = relativePrefix ? `${relativePrefix}/${entry.name}` : entry.name;

    if (entry.isDirectory()) {
      assets.push(...(await collectPostAssets(fullPath, slug, relPath)));
      continue;
    }

    if (relPath === 'index.md') continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (!ALLOWED_ASSET_EXTS.has(ext)) continue;

    assets.push({
      sourcePath: fullPath,
      outputPath: `posts/${slug}/${relPath}`,
      publicUrl: `/posts/${slug}/${relPath}`,
    });
  }

  return assets;
}

async function discoverPostFiles(postsDir) {
  let entries;
  try {
    entries = await fs.readdir(postsDir, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }

  const found = [];
  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name.startsWith('_')) continue;

    const fullPath = path.join(postsDir, entry.name);
    if (entry.isDirectory()) {
      const indexFile = path.join(fullPath, 'index.md');
      try {
        await fs.access(indexFile);
        found.push({
          filePath: indexFile,
          postDir: fullPath,
          rawName: entry.name,
        });
      } catch {
        // Ignore directories that do not contain index.md
      }
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      found.push({
        filePath: fullPath,
        postDir: null,
        rawName: entry.name.slice(0, -3),
      });
    }
  }

  return found;
}

export async function loadPosts({
  postsDir = path.resolve('content/posts'),
  includeDrafts = false,
} = {}) {
  const discovered = await discoverPostFiles(postsDir);
  const posts = [];
  const seenSlugs = new Set();

  for (const item of discovered) {
    const rawSource = await fs.readFile(item.filePath, 'utf8');
    const { data, content } = matter(rawSource);

    const isDraft = Boolean(data.draft);
    if (isDraft && !includeDrafts) continue;

    if (!data.title || !String(data.title).trim()) {
      throw new Error(`Missing required "title" frontmatter in ${item.filePath}`);
    }
    if (!data.date) {
      throw new Error(`Missing required "date" frontmatter in ${item.filePath}`);
    }
    if (!data.summary || !String(data.summary).trim()) {
      throw new Error(`Missing required "summary" frontmatter in ${item.filePath}`);
    }

    const slug = deriveSlug(item.rawName, data.slug);
    if (seenSlugs.has(slug)) {
      throw new Error(`Duplicate post slug "${slug}" detected at ${item.filePath}`);
    }
    seenSlugs.add(slug);

    const date = normalizeIsoDate(data.date, 'date', item.filePath);
    const updated = normalizeIsoDate(data.updated, 'updated', item.filePath);
    const urlPath = `/posts/${slug}/`;
    const canonicalUrl = `${siteConfig.url}${urlPath}`;

    const assets = item.postDir ? await collectPostAssets(item.postDir, slug) : [];
    const { html, toc } = await renderMarkdown(content, {
      assetBaseUrl: `/posts/${slug}`,
    });

    let ogImage = siteConfig.defaultOgImage;
    if (typeof data.image === 'string' && data.image.trim()) {
      const img = data.image.trim();
      if (/^https?:\/\//i.test(img)) {
        ogImage = img;
      } else if (img.startsWith('/')) {
        ogImage = `${siteConfig.url}${img}`;
      } else {
        ogImage = `${siteConfig.url}/posts/${slug}/${img.replace(/^\.\//, '')}`;
      }
    }

    posts.push({
      slug,
      urlPath,
      canonicalUrl,
      sourcePath: item.filePath,
      title: String(data.title).trim(),
      summary: String(data.summary).trim(),
      date,
      updated,
      target: data.target ? String(data.target).trim() : null,
      draft: isDraft,
      ogImage,
      html,
      toc,
      assets,
    });
  }

  posts.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return a.slug.localeCompare(b.slug);
  });

  return posts;
}
