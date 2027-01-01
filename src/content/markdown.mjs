import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkRehype from 'remark-rehype';
import rehypeRaw from 'rehype-raw';
import rehypeSlug from 'rehype-slug';
import rehypeStringify from 'rehype-stringify';
import { createHighlighter } from 'shiki';

const SHIKI_THEMES = {
  light: 'github-light',
  dark: 'github-dark-default',
};

const BUNDLED_LANGS = [
  'asm',
  'bash',
  'c',
  'cpp',
  'css',
  'diff',
  'go',
  'html',
  'javascript',
  'json',
  'markdown',
  'objc',
  'python',
  'rust',
  'sh',
  'sql',
  'swift',
  'toml',
  'typescript',
  'xml',
  'yaml',
];

const LANG_ALIASES = {
  arm: 'asm',
  arm64: 'asm',
  aarch64: 'asm',
  x86asm: 'asm',
  nasm: 'asm',
  gas: 'asm',
  m: 'objc',
  mm: 'objc',
  'objective-c': 'objc',
  objcpp: 'cpp',
  'c++': 'cpp',
  h: 'c',
  hpp: 'cpp',
  py: 'python',
  js: 'javascript',
  ts: 'typescript',
  zsh: 'bash',
  shell: 'bash',
  console: 'bash',
  lldb: 'bash',
  gdb: 'bash',
  yml: 'yaml',
  plist: 'xml',
  entitlements: 'xml',
  patch: 'diff',
  hexdump: 'text',
  hex: 'text',
  crash: 'text',
  log: 'text',
  txt: 'text',
  plaintext: 'text',
};

const CALLOUT_META = {
  NOTE: { kind: 'note', label: 'Note' },
  TIP: { kind: 'tip', label: 'Tip' },
  IMPORTANT: { kind: 'important', label: 'Important' },
  WARNING: { kind: 'warning', label: 'Warning' },
  CAUTION: { kind: 'caution', label: 'Caution' },
  VULN: { kind: 'vuln', label: 'Vulnerability' },
  TIMELINE: { kind: 'timeline', label: 'Disclosure Timeline' },
};

let highlighterPromise;

function getHighlighter() {
  if (!highlighterPromise) {
    highlighterPromise = createHighlighter({
      themes: [SHIKI_THEMES.light, SHIKI_THEMES.dark],
      langs: BUNDLED_LANGS,
    });
  }
  return highlighterPromise;
}

export function normalizeLanguage(rawLang = '') {
  const cleaned = String(rawLang).trim().toLowerCase();
  if (!cleaned) return { display: 'text', shikiLang: 'text' };
  const mapped = LANG_ALIASES[cleaned] || cleaned;
  const shikiLang = BUNDLED_LANGS.includes(mapped) ? mapped : 'text';
  return { display: cleaned, shikiLang };
}

export function parseCodeMeta(meta = '') {
  if (!meta) return { title: null, highlightLines: new Set() };

  let title = null;
  const titleMatch = meta.match(/(?:title|file)=(?:"([^"]+)"|'([^']+)'|(\S+))/);
  if (titleMatch) {
    title = titleMatch[1] || titleMatch[2] || titleMatch[3] || null;
  }

  const highlightLines = new Set();
  const rangeMatch = meta.match(/\{([0-9,\s-]+)\}/);
  if (rangeMatch) {
    for (const part of rangeMatch[1].split(',')) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      if (trimmed.includes('-')) {
        const [startRaw, endRaw] = trimmed.split('-');
        const start = Number.parseInt(startRaw, 10);
        const end = Number.parseInt(endRaw, 10);
        if (Number.isFinite(start) && Number.isFinite(end) && end >= start) {
          for (let line = start; line <= end; line += 1) {
            highlightLines.add(line);
          }
        }
      } else {
        const line = Number.parseInt(trimmed, 10);
        if (Number.isFinite(line)) {
          highlightLines.add(line);
        }
      }
    }
  }

  return { title, highlightLines };
}

function getNodeText(node) {
  if (!node) return '';
  if (node.type === 'text') return node.value || '';
  if (Array.isArray(node.children)) {
    return node.children.map(getNodeText).join('');
  }
  return '';
}

function walkHast(node, visitor, parent = null, index = -1) {
  if (!node || typeof node !== 'object') return;
  const result = visitor(node, parent, index);
  if (result === 'skip') return;
  if (Array.isArray(node.children)) {
    for (let i = 0; i < node.children.length; i += 1) {
      walkHast(node.children[i], visitor, node, i);
    }
  }
}

function isRelativeAssetUrl(url) {
  if (!url || typeof url !== 'string') return false;
  if (url.startsWith('/') || url.startsWith('#') || url.startsWith('data:')) return false;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(url)) return false;
  return true;
}

function resolvePostAssetUrl(url, assetBaseUrl) {
  if (!assetBaseUrl || !isRelativeAssetUrl(url)) return url;
  const normalized = url.replace(/^\.\//, '');
  return `${assetBaseUrl.replace(/\/$/, '')}/${normalized}`;
}

function rehypeCallouts() {
  return (tree) => {
    walkHast(tree, (node, parent, index) => {
      if (node.type !== 'element' || node.tagName !== 'blockquote' || !parent) return;

      const firstParagraph = node.children?.find(
        (child) => child.type === 'element' && child.tagName === 'p'
      );
      if (!firstParagraph || !firstParagraph.children?.length) return;

      const firstTextNode = firstParagraph.children[0];
      if (!firstTextNode || firstTextNode.type !== 'text') return;

      const match = firstTextNode.value.match(
        /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION|VULN|TIMELINE)\](?:[ \t]+([^\n]+))?(?:\r?\n|$)/i
      );
      if (!match) return;

      const key = match[1].toUpperCase();
      const meta = CALLOUT_META[key];
      const customTitle = match[2]?.trim();
      const remainder = firstTextNode.value.slice(match[0].length);

      if (remainder) {
        firstTextNode.value = remainder;
      } else {
        firstParagraph.children.shift();
        if (firstParagraph.children[0]?.type === 'element' && firstParagraph.children[0].tagName === 'br') {
          firstParagraph.children.shift();
        }
      }

      const bodyChildren = node.children.filter((child) => {
        if (child === firstParagraph && child.children.length === 0) return false;
        return true;
      });

      parent.children[index] = {
        type: 'element',
        tagName: 'aside',
        properties: {
          className: ['callout', `callout-${meta.kind}`],
          'data-callout': meta.kind,
        },
        children: [
          {
            type: 'element',
            tagName: 'p',
            properties: { className: ['callout-title'] },
            children: [{ type: 'text', value: customTitle || meta.label }],
          },
          {
            type: 'element',
            tagName: 'div',
            properties: { className: ['callout-body'] },
            children: bodyChildren,
          },
        ],
      };
    });
  };
}

function rehypeHeadingsAndToc(toc) {
  return (tree) => {
    walkHast(tree, (node) => {
      if (node.type !== 'element') return;
      const match = /^h([2-4])$/.exec(node.tagName);
      if (!match) return;

      const depth = Number(match[1]);
      const id = node.properties?.id;
      const text = getNodeText(node).trim();

      if (id && text && (depth === 2 || depth === 3)) {
        toc.push({ id, text, depth });
      }

      if (id) {
        node.properties.className = [...(node.properties.className || []), 'heading-anchor-target'];
        node.children.push({
          type: 'element',
          tagName: 'a',
          properties: {
            href: `#${id}`,
            className: ['heading-anchor'],
            'aria-label': `Link to section: ${text}`,
            'data-heading-anchor': id,
          },
          children: [{ type: 'text', value: '#' }],
        });
      }
    });
  };
}

function rehypeEnhanceLinksAndMedia(assetBaseUrl) {
  return (tree) => {
    walkHast(tree, (node, parent, index) => {
      if (node.type !== 'element') return;

      if (node.tagName === 'a') {
        const href = node.properties?.href;
        if (typeof href === 'string') {
          if (/^https?:\/\//i.test(href)) {
            node.properties.target = '_blank';
            node.properties.rel = 'noreferrer noopener';
          } else if (isRelativeAssetUrl(href)) {
            node.properties.href = resolvePostAssetUrl(href, assetBaseUrl);
          }
        }
        return;
      }

      if (node.tagName === 'img') {
        const src = node.properties?.src;
        if (typeof src === 'string') {
          node.properties.src = resolvePostAssetUrl(src, assetBaseUrl);
        }
        node.properties.loading = 'lazy';
        node.properties.decoding = 'async';
        node.properties['data-lightbox'] = '';
        return;
      }

      if (node.tagName === 'table' && parent && parent.tagName !== 'div') {
        parent.children[index] = {
          type: 'element',
          tagName: 'div',
          properties: { className: ['table-wrap'] },
          children: [node],
        };
        return 'skip';
      }

      if (node.tagName === 'p' && parent && Array.isArray(node.children)) {
        const meaningful = node.children.filter(
          (child) => !(child.type === 'text' && !child.value.trim())
        );
        if (
          meaningful.length === 1 &&
          meaningful[0].type === 'element' &&
          meaningful[0].tagName === 'img'
        ) {
          const img = meaningful[0];
          const src = img.properties?.src;
          if (typeof src === 'string') {
            img.properties.src = resolvePostAssetUrl(src, assetBaseUrl);
          }
          img.properties.loading = 'lazy';
          img.properties.decoding = 'async';
          img.properties['data-lightbox'] = '';

          const alt = typeof img.properties?.alt === 'string' ? img.properties.alt.trim() : '';
          const figureChildren = [img];
          if (alt) {
            figureChildren.push({
              type: 'element',
              tagName: 'figcaption',
              properties: {},
              children: [{ type: 'text', value: alt }],
            });
          }

          parent.children[index] = {
            type: 'element',
            tagName: 'figure',
            properties: { className: ['prose-figure'] },
            children: figureChildren,
          };
          return 'skip';
        }
      }
    });
  };
}

function remarkPreserveCodeMeta() {
  return (tree) => {
    const visit = (node) => {
      if (!node || typeof node !== 'object') return;
      if (node.type === 'code' && node.meta) {
        node.data = node.data || {};
        node.data.hProperties = {
          ...(node.data.hProperties || {}),
          'data-meta': node.meta,
        };
      }
      if (Array.isArray(node.children)) {
        for (const child of node.children) visit(child);
      }
    };
    visit(tree);
  };
}

function rehypeShikiCode(highlighter) {
  return (tree) => {
    walkHast(tree, (node, parent, index) => {
      if (node.type !== 'element' || node.tagName !== 'pre' || !parent) return;

      const codeEl = node.children?.find(
        (child) => child.type === 'element' && child.tagName === 'code'
      );
      if (!codeEl) return;

      const classNames = Array.isArray(codeEl.properties?.className)
        ? codeEl.properties.className
        : [];
      const langClass = classNames.find((cls) => String(cls).startsWith('language-'));
      const rawLang = langClass ? String(langClass).slice('language-'.length) : '';
      const { display, shikiLang } = normalizeLanguage(rawLang);

      const metaString =
        codeEl.properties?.['data-meta'] ||
        codeEl.properties?.dataMeta ||
        codeEl.data?.meta ||
        codeEl.properties?.metastring ||
        '';
      const { title, highlightLines } = parseCodeMeta(metaString);
      const rawCode = getNodeText(codeEl).replace(/\n$/, '');

      const hast = highlighter.codeToHast(rawCode, {
        lang: shikiLang,
        themes: SHIKI_THEMES,
        defaultColor: false,
        transformers: [
          {
            line(lineNode, lineNumber) {
              if (highlightLines.has(lineNumber)) {
                this.addClassToHast(lineNode, 'code-line-highlight');
              }
            },
          },
        ],
      });

      const shikiPre = hast.children.find(
        (child) => child.type === 'element' && child.tagName === 'pre'
      );
      if (!shikiPre) return;

      const headerChildren = [];
      if (title) {
        headerChildren.push({
          type: 'element',
          tagName: 'span',
          properties: { className: ['code-block-title'] },
          children: [{ type: 'text', value: title }],
        });
      }
      headerChildren.push({
        type: 'element',
        tagName: 'span',
        properties: { className: ['code-block-lang'] },
        children: [{ type: 'text', value: display }],
      });

      parent.children[index] = {
        type: 'element',
        tagName: 'div',
        properties: {
          className: ['code-block'],
          'data-lang': display,
        },
        children: [
          {
            type: 'element',
            tagName: 'div',
            properties: { className: ['code-block-header'] },
            children: [
              {
                type: 'element',
                tagName: 'div',
                properties: { className: ['code-block-meta'] },
                children: headerChildren,
              },
              {
                type: 'element',
                tagName: 'button',
                properties: {
                  type: 'button',
                  className: ['code-copy-btn'],
                  'data-copy-code': '',
                  'aria-label': 'Copy code to clipboard',
                },
                children: [{ type: 'text', value: 'Copy' }],
              },
            ],
          },
          shikiPre,
        ],
      };

      return 'skip';
    });
  };
}

export async function renderMarkdown(markdown, { assetBaseUrl = '' } = {}) {
  const highlighter = await getHighlighter();
  const toc = [];

  const file = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkPreserveCodeMeta)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeSlug)
    .use(rehypeCallouts)
    .use(rehypeShikiCode, highlighter)
    .use(rehypeHeadingsAndToc, toc)
    .use(rehypeEnhanceLinksAndMedia, assetBaseUrl)
    .use(rehypeStringify, { allowDangerousHtml: true })
    .process(markdown);

  return {
    html: String(file),
    toc,
  };
}
