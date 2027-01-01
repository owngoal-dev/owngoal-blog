import { siteConfig } from '../site.config.mjs';

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function renderSitemap(posts) {
  const latestDate = posts[0]?.updated || posts[0]?.date || null;
  const urls = [
    `  <url>
    <loc>${escapeXml(siteConfig.url)}/</loc>${latestDate ? `\n    <lastmod>${escapeXml(latestDate)}</lastmod>` : ''}
  </url>`,
    ...posts.map(
      (post) => `  <url>
    <loc>${escapeXml(post.canonicalUrl)}</loc>
    <lastmod>${escapeXml(post.updated || post.date)}</lastmod>
  </url>`
    ),
  ];

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
}

export function renderRobotsTxt() {
  return `User-agent: *
Allow: /

Sitemap: ${siteConfig.url}/sitemap.xml
`;
}
