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

function renderHeader() {
  return `
    <header class="mx-auto flex w-full max-w-4xl items-center justify-between gap-4 px-6 py-6">
      <a
        href="/"
        class="flex items-center gap-2 text-sm font-semibold tracking-tight text-[var(--fg)] no-underline hover:opacity-75"
        aria-label="${escapeHtml(siteConfig.name)} home"
      >
        <img src="/favicon.svg" alt="" width="18" height="18" class="brand-mark h-[18px] w-[18px]" />
        <span>${escapeHtml(siteConfig.name)}</span>
      </a>
      <nav aria-label="Primary" class="flex items-center gap-4 text-[13px] text-[var(--fg-faint)] sm:gap-5">
        <a class="no-underline hover:text-[var(--fg)]" href="${escapeHtml(siteConfig.mainSiteUrl)}" target="_blank" rel="noreferrer noopener">Studio</a>
        <a class="no-underline hover:text-[var(--fg)]" href="${escapeHtml(siteConfig.githubUrl)}" target="_blank" rel="noreferrer noopener">GitHub</a>
        <a class="hidden no-underline hover:text-[var(--fg)] sm:inline" href="${escapeHtml(siteConfig.discordUrl)}" target="_blank" rel="noreferrer noopener">Discord</a>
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
  <body class="min-h-dvh bg-[var(--bg)] font-sans text-[var(--fg)] antialiased">
    <a class="skip-link" href="#main">Skip to content</a>
    ${renderHeader()}
    <main id="main" class="mx-auto w-full max-w-4xl px-6 pb-20">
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
    <article class="border-t border-[var(--border-subtle)] py-6 first:border-t-0 first:pt-0">
      <a href="${escapeHtml(post.urlPath)}" class="group block no-underline">
        <div class="flex flex-wrap items-center gap-2.5 text-xs text-[var(--fg-faint)]">
          ${post.draft ? renderBadge('DRAFT', 'meta-pill-draft') : ''}
          <time datetime="${escapeHtml(post.date)}">${escapeHtml(formatDisplayDate(post.date))}</time>
          ${post.target ? renderBadge(post.target) : ''}
        </div>
        <h2 class="mt-2 text-[1.05rem] font-semibold tracking-tight text-[var(--fg)] group-hover:opacity-70">
          ${escapeHtml(post.title)}
        </h2>
        <p class="mt-1.5 text-[0.875rem] leading-relaxed text-[var(--fg-muted)]">
          ${escapeHtml(post.summary)}
        </p>
      </a>
    </article>
  `;
}

export function renderHomePage({ posts, cssFiles, jsFiles }) {
  const listHtml = posts.length
    ? posts.map(renderPostListItem).join('')
    : '<p class="m-0 text-sm text-[var(--fg-muted)]">No published posts yet.</p>';

  const bodyHtml = `
    <section class="max-w-2xl pt-10 pb-10 sm:pt-14 sm:pb-12">
      <h1 class="text-[clamp(1.5rem,3vw,1.9rem)] leading-tight font-semibold tracking-[-0.04em] text-[var(--fg)]">
        Research &amp; Write-ups
      </h1>
      <p class="mt-2.5 text-[0.88rem] leading-relaxed text-[var(--fg-muted)]">
        ${escapeHtml(siteConfig.description)}
      </p>
    </section>

    <div class="max-w-2xl border-t border-[var(--border-subtle)] pt-6">
      ${listHtml}
    </div>
  `;

  return renderDocument({
    title: null,
    description: siteConfig.description,
    canonicalUrl: `${siteConfig.url}/`,
    cssFiles,
    jsFiles,
    bodyHtml,
  });
}

function renderTocItems(toc) {
  return toc
    .map(
      (item) => `
      <li class="${item.depth === 3 ? 'pl-3' : ''}">
        <a
          href="#${escapeHtml(item.id)}"
          data-toc-link="${escapeHtml(item.id)}"
          class="toc-link block py-1 text-[12.5px] leading-snug text-[var(--fg-faint)] no-underline hover:text-[var(--fg)]"
        >
          ${escapeHtml(item.text)}
        </a>
      </li>
    `
    )
    .join('');
}

export function renderPostPage({ post, prevPost, nextPost, cssFiles, jsFiles }) {
  const hasToc = post.toc.length >= 2;
  const tocItemsHtml = hasToc ? renderTocItems(post.toc) : '';

  const mobileToc = hasToc
    ? `
      <details class="mt-5 border-t border-[var(--border-subtle)] pt-4 lg:hidden">
        <summary class="cursor-pointer text-xs font-semibold text-[var(--fg-muted)]">
          On this page
        </summary>
        <nav aria-label="Table of contents" class="mt-2">
          <ul class="m-0 list-none p-0">${tocItemsHtml}</ul>
        </nav>
      </details>
    `
    : '';

  const desktopToc = hasToc
    ? `
      <aside class="hidden lg:block" aria-label="Table of contents">
        <div class="sticky top-8 border-l border-[var(--border-subtle)] pl-4">
          <p class="m-0 text-[11px] font-semibold tracking-wider text-[var(--fg-faint)] uppercase">
            On this page
          </p>
          <nav class="mt-2.5">
            <ul class="m-0 list-none p-0">${tocItemsHtml}</ul>
          </nav>
        </div>
      </aside>
    `
    : '';

  const postNav =
    prevPost || nextPost
      ? `
        <nav class="mt-14 flex flex-col justify-between gap-4 border-t border-[var(--border-subtle)] pt-6 text-sm sm:flex-row" aria-label="Adjacent posts">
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
    <div class="pt-6 sm:pt-10">
      <div class="${hasToc ? 'lg:grid lg:grid-cols-[minmax(0,1fr)_13rem] lg:gap-12' : 'max-w-2xl'}">
        <article class="min-w-0">
          <a
            href="/"
            class="inline-flex items-center gap-1.5 text-xs text-[var(--fg-faint)] no-underline hover:text-[var(--fg)]"
          >
            <span aria-hidden="true">&larr;</span>
            <span>All posts</span>
          </a>

          <header class="mt-6 border-b border-[var(--border-subtle)] pb-7">
            <div class="flex flex-wrap items-center gap-2.5 text-xs text-[var(--fg-faint)]">
              ${post.draft ? renderBadge('DRAFT', 'meta-pill-draft') : ''}
              <time datetime="${escapeHtml(post.date)}">${escapeHtml(formatDisplayDate(post.date))}</time>
              ${
                post.updated && post.updated !== post.date
                  ? `<span aria-hidden="true">&middot;</span><span>Updated ${escapeHtml(formatDisplayDate(post.updated))}</span>`
                  : ''
              }
              ${post.target ? renderBadge(post.target) : ''}
            </div>

            <h1 class="mt-3.5 text-[clamp(1.5rem,3.2vw,2rem)] leading-[1.2] font-semibold tracking-[-0.04em] text-balance text-[var(--fg)]">
              ${escapeHtml(post.title)}
            </h1>

            <p class="mt-3 text-[0.9rem] leading-relaxed text-[var(--fg-muted)]">
              ${escapeHtml(post.summary)}
            </p>

            ${mobileToc}
          </header>

          <div class="prose mt-9">
            ${post.html}
          </div>

          ${postNav}
        </article>

        ${desktopToc}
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
    cssFiles,
    jsFiles,
    bodyHtml,
  });
}

export function renderNotFoundPage({ cssFiles, jsFiles }) {
  const bodyHtml = `
    <section class="py-20">
      <p class="m-0 text-xs text-[var(--fg-faint)]">404</p>
      <h1 class="mt-2 text-xl font-semibold tracking-tight text-[var(--fg)]">Page not found</h1>
      <p class="mt-2 text-sm text-[var(--fg-muted)]">
        The page you requested does not exist.
      </p>
      <a href="/" class="mt-5 inline-block text-sm text-[var(--fg)] underline underline-offset-4 hover:opacity-75">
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
