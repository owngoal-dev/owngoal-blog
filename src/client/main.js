import '@fontsource/maple-mono/latin-400.css';
import '@fontsource/maple-mono/latin-400-italic.css';
import '@fontsource/maple-mono/latin-600.css';
import '../styles.css';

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

initLightbox();
