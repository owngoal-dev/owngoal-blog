import '@fontsource/maple-mono/latin-400.css';
import '@fontsource/maple-mono/latin-400-italic.css';
import '@fontsource/maple-mono/latin-600.css';
import '../styles.css';

function initCodeCopy() {
  const buttons = document.querySelectorAll('[data-copy-code]');
  for (const button of buttons) {
    button.addEventListener('click', async () => {
      const block = button.closest('.code-block');
      const code = block?.querySelector('pre code')?.textContent;
      if (!code) return;

      try {
        await navigator.clipboard.writeText(code);
        const original = button.textContent;
        button.textContent = 'Copied';
        window.setTimeout(() => {
          button.textContent = original || 'Copy';
        }, 1600);
      } catch {
        button.textContent = 'Failed';
        window.setTimeout(() => {
          button.textContent = 'Copy';
        }, 1600);
      }
    });
  }
}

function initTocScrollSpy() {
  const tocLinks = [...document.querySelectorAll('[data-toc-link]')];
  if (!tocLinks.length) return;

  const headingIds = [...new Set(tocLinks.map((link) => link.dataset.tocLink))];
  const headings = headingIds
    .map((id) => document.getElementById(id))
    .filter(Boolean);
  if (!headings.length) return;

  function setActive(id) {
    for (const link of tocLinks) {
      link.classList.toggle('is-active', link.dataset.tocLink === id);
    }
  }

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible[0]?.target?.id) {
        setActive(visible[0].target.id);
      }
    },
    { rootMargin: '-12% 0px -75% 0px', threshold: 0 }
  );

  for (const heading of headings) {
    observer.observe(heading);
  }
  setActive(headings[0].id);
}

function initLightbox() {
  const dialog = document.querySelector('[data-lightbox-dialog]');
  if (!dialog) return;

  const imgEl = dialog.querySelector('[data-lightbox-img]');
  const captionEl = dialog.querySelector('[data-lightbox-caption]');
  const closeBtn = dialog.querySelector('[data-lightbox-close]');

  for (const img of document.querySelectorAll('.prose img[data-lightbox]')) {
    img.addEventListener('click', () => {
      imgEl.src = img.currentSrc || img.src;
      imgEl.alt = img.alt || '';
      captionEl.textContent = img.alt || '';
      dialog.showModal();
    });
  }

  closeBtn?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
}

initCodeCopy();
initTocScrollSpy();
initLightbox();
