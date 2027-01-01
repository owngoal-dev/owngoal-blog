import { siteConfig } from '../site.config.mjs';

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatDisplayDate(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

function renderHeader({ showBlogLink }) {
  return `
    <header class="mx-auto flex w-full max-w-4xl items-center justify-between gap-4 px-6 py-8">
      <a
        href="/"
        class="flex items-center gap-2 text-sm font-semibold tracking-tight text-[var(--fg)] no-underline hover:opacity-75"
        aria-label="${escapeHtml(siteConfig.name)} home"
      >
        <img src="/favicon.svg" alt="" width="18" height="18" class="brand-mark h-[18px] w-[18px]" />
        <span>${escapeHtml(siteConfig.name)}</span>
      </a>
      <nav aria-label="Primary" class="flex items-center gap-4 text-sm text-[var(--fg-faint)]">
        ${showBlogLink ? '<a class="no-underline hover:text-[var(--fg)]" href="/">Blog</a>' : ''}
        <a class="no-underline hover:text-[var(--fg)]" href="${escapeHtml(siteConfig.mainSiteUrl)}" target="_blank" rel="noreferrer noopener">Studio</a>
        <a class="no-underline hover:text-[var(--fg)]" href="${escapeHtml(siteConfig.githubUrl)}" target="_blank" rel="noreferrer noopener">GitHub</a>
      </nav>
    </header>
  `;
}

export function renderDocument({
  title,
  description = siteConfig.description,
  canonicalUrl = `${siteConfig.url}/`,
  ogType = 'website',
  ogImage = siteConfig.defaultOgImage,
  publishedTime = null,
  modifiedTime = null,
  noindex = false,
  showBlogLink = false,
  centerContent = false,
  cssFiles = [],
  jsFiles = [],
  bodyHtml = '',
}) {
  const fullTitle = title ? `${title} — ${siteConfig.name}` : siteConfig.name;
  const metaExtra = [];

  if (noindex) {
    metaExtra.push('<meta name="robots" content="noindex" />');
  }
  if (publishedTime) {
    metaExtra.push(`<meta property="article:published_time" content="${escapeHtml(publishedTime)}" />`);
  }
  if (modifiedTime) {
    metaExtra.push(`<meta property="article:modified_time" content="${escapeHtml(modifiedTime)}" />`);
  }

  const cssTags = cssFiles
    .map((href) => `<link rel="stylesheet" href="${escapeHtml(href)}" />`)
    .join('\n    ');
  const jsTags = jsFiles
    .map((src) => `<script type="module" src="${escapeHtml(src)}"></script>`)
    .join('\n    ');

  // The bottom padding equals the header plus the top padding, so the content sits mid-page.
  const mainLayout = centerContent ? 'flex grow flex-col justify-center pt-8 pb-29' : 'pb-8';

  return `<!doctype html>
<html lang="${escapeHtml(siteConfig.language)}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>${escapeHtml(fullTitle)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <meta name="color-scheme" content="light dark" />
    <meta name="theme-color" content="#fafafa" media="(prefers-color-scheme: light)" />
    <meta name="theme-color" content="#0a0a0a" media="(prefers-color-scheme: dark)" />
    <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
    <meta property="og:site_name" content="${escapeHtml(siteConfig.name)}" />
    <meta property="og:title" content="${escapeHtml(title || siteConfig.name)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:type" content="${escapeHtml(ogType)}" />
    <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
    <meta property="og:image" content="${escapeHtml(ogImage)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title || siteConfig.name)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${escapeHtml(ogImage)}" />
    ${metaExtra.join('\n    ')}
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    ${cssTags}
  </head>
  <body class="flex min-h-dvh flex-col bg-[var(--bg)] font-sans text-[var(--fg)] antialiased">
    <a class="skip-link" href="#main">Skip to content</a>
    ${renderHeader({ showBlogLink })}
    <main id="main" class="mx-auto w-full max-w-4xl px-6 ${mainLayout}">
      ${bodyHtml}
    </main>
    ${jsTags}
  </body>
</html>
`;
}

function renderBadge(text, extraClass = '') {
  return `<span class="meta-pill ${extraClass}">${escapeHtml(text)}</span>`;
}

function renderPostListItem(post) {
  return `
    <article>
      <a href="${escapeHtml(post.urlPath)}" class="group flex items-baseline gap-4 no-underline">
        <h2 class="min-w-0 flex-1 text-base leading-[var(--leading)] font-normal text-[var(--fg)] underline decoration-[var(--border-strong)] underline-offset-[3px] group-hover:decoration-[var(--fg)]">
          ${escapeHtml(post.title)}
        </h2>
        ${post.draft ? renderBadge('DRAFT', 'meta-pill-draft') : ''}
        <span aria-hidden="true" class="text-[var(--fg-faint)] group-hover:text-[var(--fg)]">&rarr;</span>
      </a>
    </article>
  `;
}

export function renderHomePage({ posts, cssFiles, jsFiles }) {
  const listHtml = posts.length
    ? posts.map(renderPostListItem).join('')
    : '<p class="m-0 text-base text-[var(--fg)]">No published posts yet.</p>';

  const bodyHtml = `
    <section class="max-w-2xl">
      <h1 class="font-title text-[clamp(1.5rem,3vw,1.9rem)] leading-[1.15] sm:leading-[1.05] font-semibold tracking-[-0.04em] text-[var(--fg)]">
        Research &amp; Write-ups
      </h1>
    </section>

    <div class="mt-4 grid max-w-2xl gap-4 border-t border-[var(--border)] pt-4">
      ${listHtml}
    </div>
  `;

  return renderDocument({
    title: null,
    description: siteConfig.description,
    canonicalUrl: `${siteConfig.url}/`,
    centerContent: true,
    cssFiles,
    jsFiles,
    bodyHtml,
  });
}

export function renderPostPage({ post, prevPost, nextPost, cssFiles, jsFiles }) {
  const postNav =
    prevPost || nextPost
      ? `
        <nav class="mt-8 flex flex-col justify-between gap-4 text-base sm:flex-row" aria-label="Adjacent posts">
          ${
            nextPost
              ? `<a href="${escapeHtml(nextPost.urlPath)}" class="text-[var(--fg-muted)] no-underline hover:text-[var(--fg)]">&larr; ${escapeHtml(nextPost.title)}</a>`
              : '<span></span>'
          }
          ${
            prevPost
              ? `<a href="${escapeHtml(prevPost.urlPath)}" class="text-[var(--fg-muted)] no-underline hover:text-[var(--fg)] sm:text-right">${escapeHtml(prevPost.title)} &rarr;</a>`
              : '<span></span>'
          }
        </nav>
      `
      : '';

  const bodyHtml = `
    <div>
      <div class="max-w-2xl">
        <article class="min-w-0">
          <header>
            <h1 class="text-[clamp(1.5rem,3.2vw,2rem)] leading-[1.2] font-bold tracking-[-0.02em] text-balance text-[var(--fg)]">
              ${escapeHtml(post.title)}
            </h1>
          </header>

          <div class="prose mt-8">
            ${post.html}
          </div>

          <div class="mt-8 flex flex-wrap items-center gap-2.5 text-sm text-[var(--fg-faint)]">
            ${post.draft ? renderBadge('DRAFT', 'meta-pill-draft') : ''}
            <time datetime="${escapeHtml(post.date)}">${escapeHtml(formatDisplayDate(post.date))}</time>
            ${
              post.updated && post.updated !== post.date
                ? `<span>Updated ${escapeHtml(formatDisplayDate(post.updated))}</span>`
                : ''
            }
            ${post.target ? renderBadge(post.target) : ''}
          </div>

          ${postNav}
        </article>
      </div>
    </div>

    <dialog class="lightbox-dialog" data-lightbox-dialog aria-label="Image preview">
      <div class="lightbox-inner">
        <button type="button" class="lightbox-close" data-lightbox-close aria-label="Close preview">&times;</button>
        <img src="" alt="" data-lightbox-img />
        <p class="lightbox-caption" data-lightbox-caption></p>
      </div>
    </dialog>
  `;

  return renderDocument({
    title: post.title,
    description: post.summary,
    canonicalUrl: post.canonicalUrl,
    ogType: 'article',
    ogImage: post.ogImage,
    publishedTime: post.date,
    modifiedTime: post.updated || post.date,
    noindex: post.draft,
    showBlogLink: true,
    cssFiles,
    jsFiles,
    bodyHtml,
  });
}

export function renderNotFoundPage({ cssFiles, jsFiles }) {
  const bodyHtml = `
    <section>
      <p class="m-0 text-sm text-[var(--fg-faint)]">404</p>
      <h1 class="mt-4 text-xl font-semibold tracking-tight text-[var(--fg)]">Page not found</h1>
      <p class="mt-4 text-base text-[var(--fg-muted)]">
        The page you requested does not exist.
      </p>
      <a href="/" class="mt-4 inline-block text-base text-[var(--fg)] underline underline-offset-4 hover:opacity-75">
        &larr; Back to posts
      </a>
    </section>
  `;

  return renderDocument({
    title: 'Not Found',
    description: 'Page not found.',
    canonicalUrl: `${siteConfig.url}/404.html`,
    noindex: true,
    cssFiles,
    jsFiles,
    bodyHtml,
  });
}
