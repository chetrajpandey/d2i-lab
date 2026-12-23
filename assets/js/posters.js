import { loadPDF, drawPDFPage } from './pdf-renderer.js';
const dialog = document.querySelector('[data-poster-viewer]');
const cards = [...document.querySelectorAll('[data-poster]')];
if (dialog) {
  const viewport = dialog.querySelector('[data-pdf-viewport]');
  const canvas = dialog.querySelector('[data-pdf-canvas]');
  const status = dialog.querySelector('[data-pdf-status]');
  const count = dialog.querySelector('[data-pdf-page-count]');
  const zoomLabel = dialog.querySelector('[data-pdf-zoom]');
  const previous = dialog.querySelector('[data-pdf-prev]');
  const next = dialog.querySelector('[data-pdf-next]');
  let current, pageNumber = 1, scale = 1, trigger, epoch = 0, session = 0, chain = Promise.resolve(), fitMode = true;
  function controls() {
    previous.disabled = !current || pageNumber <= 1;
    next.disabled = !current || pageNumber >= current.numPages;
    count.textContent = current ? `${pageNumber} / ${current.numPages}` : '';
    zoomLabel.textContent = `${Math.round(scale * 100)}%`;
    dialog.querySelector('[data-pdf-pages]').hidden = !current || current.numPages < 2;
  }
  function render() {
    const ticket = ++epoch, pdf = current, number = pageNumber, requestedScale = scale;
    controls();
    chain = chain.catch(() => {}).then(async () => {
      if (!pdf || ticket !== epoch || !dialog.open) return;
      status.textContent = 'Rendering poster…';
      await drawPDFPage(pdf, number, canvas, requestedScale);
      if (ticket !== epoch || !dialog.open) return;
      canvas.setAttribute('aria-label', `Page ${number} of ${pdf.numPages}: ${dialog.querySelector('h2').textContent}`);
      status.textContent = 'Drag or scroll to explore. Use + and − to zoom; 0 fits the poster.';
    }).catch(() => { if (ticket === epoch) status.textContent = 'The preview could not be rendered. Use Open PDF to view the original.'; });
    return chain;
  }
  async function fit() {
    if (!current || !dialog.open) return;
    const pdf = current, page = await pdf.getPage(pageNumber);
    if (pdf !== current || !dialog.open) return;
    const base = page.getViewport({ scale: 1 });
    const padding = innerWidth <= 600 ? 24 : 50;
    scale = Math.max(.05, Math.min((viewport.clientWidth - padding) / base.width, (viewport.clientHeight - padding) / base.height));
    fitMode = true; viewport.scrollTo(0, 0); return render();
  }
  function zoom(factor) {
    if (!current) return;
    fitMode = false; scale = Math.max(.05, Math.min(4, scale * factor)); render();
  }
  async function open(card, button) {
    if (typeof dialog.showModal !== 'function') { window.open(card.dataset.pdf, '_blank', 'noopener'); return; }
    trigger = button; current = null; pageNumber = 1; epoch++; const mine = ++session;
    dialog.querySelector('h2').textContent = card.dataset.title;
    dialog.querySelector('[data-viewer-conference]').textContent = card.dataset.conference;
    dialog.querySelector('[data-pdf-open]').href = card.dataset.pdf;
    dialog.querySelector('[data-pdf-download]').href = card.dataset.pdf;
    canvas.width = 1; canvas.height = 1; canvas.style.width = '1px'; canvas.style.height = '1px';
    status.textContent = 'Loading poster…'; controls();
    if (!dialog.open) dialog.showModal();
    dialog.querySelector('[data-pdf-close]').focus();
    try {
      const pdf = await loadPDF(card.dataset.pdf);
      if (mine !== session || !dialog.open) return;
      current = pdf; await fit();
    } catch (_) { if (mine === session) status.textContent = 'The preview could not be loaded. Use Open PDF to view the original.'; }
  }
  async function preview(card) {
    const sheet = card.querySelector('[data-poster-sheet]'), cover = card.querySelector('[data-poster-cover]');
    // An automatically generated cover keeps gallery browsing fast.
    if (cover) return;
    const target = card.querySelector('[data-poster-canvas]'), message = card.querySelector('[data-poster-status]');
    try {
      const pdf = await loadPDF(card.dataset.pdf), page = await pdf.getPage(1), base = page.getViewport({ scale: 1 });
      const width = Math.max(sheet.clientWidth, 500);
      await drawPDFPage(pdf, 1, target, width / base.width, 3500000);
      target.hidden = false; message.hidden = true;
    } catch (_) { message.textContent = 'Open the PDF to view this poster.'; }
  }
  const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) { observer.unobserve(entry.target); preview(entry.target); }
  }), { rootMargin: '250px' }) : null;
  cards.forEach(card => {
    card.querySelectorAll('[data-open-poster]').forEach(button => button.addEventListener('click', () => open(card, button)));
    if (observer) observer.observe(card); else preview(card);
  });
  dialog.querySelector('[data-pdf-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => { session++; epoch++; current = null; if (document.fullscreenElement === dialog) document.exitFullscreen().catch(() => {}); trigger?.focus({ preventScroll: true }); });
  dialog.querySelector('[data-pdf-plus]').addEventListener('click', () => zoom(1.3));
  dialog.querySelector('[data-pdf-minus]').addEventListener('click', () => zoom(1 / 1.3));
  dialog.querySelector('[data-pdf-fit]').addEventListener('click', fit);
  previous.addEventListener('click', () => { if (current && pageNumber > 1) { pageNumber--; fit(); } });
  next.addEventListener('click', () => { if (current && pageNumber < current.numPages) { pageNumber++; fit(); } });
  const full = dialog.querySelector('[data-pdf-fullscreen]');
  full.hidden = !dialog.requestFullscreen || !document.fullscreenEnabled;
  full.addEventListener('click', async () => {
    try { if (document.fullscreenElement === dialog) await document.exitFullscreen(); else await dialog.requestFullscreen(); await fit(); } catch (_) { status.textContent = 'Full screen is unavailable in this browser. Continue in the expanded viewer.'; }
  });
  document.addEventListener('fullscreenchange', () => { full.setAttribute('aria-label', document.fullscreenElement === dialog ? 'Exit full screen' : 'Enter full screen'); });
  dialog.addEventListener('keydown', event => {
    if (event.target.matches('input,select,textarea') || event.ctrlKey || event.metaKey || event.altKey) return;
    if (['+', '=', '-', '0'].includes(event.key)) { event.preventDefault(); if (event.key === '0') fit(); else zoom(event.key === '-' ? 1 / 1.3 : 1.3); }
    if (event.key === 'ArrowLeft' && current?.numPages > 1) { event.preventDefault(); previous.click(); }
    if (event.key === 'ArrowRight' && current?.numPages > 1) { event.preventDefault(); next.click(); }
  });
  let drag;
  viewport.addEventListener('pointerdown', event => { if (event.pointerType !== 'mouse' || event.button !== 0) return; drag = { x: event.clientX, y: event.clientY, left: viewport.scrollLeft, top: viewport.scrollTop }; viewport.setPointerCapture(event.pointerId); viewport.classList.add('is-dragging'); });
  viewport.addEventListener('pointermove', event => { if (!drag) return; viewport.scrollLeft = drag.left - (event.clientX - drag.x); viewport.scrollTop = drag.top - (event.clientY - drag.y); });
  const stopDrag = () => { drag = null; viewport.classList.remove('is-dragging'); };
  viewport.addEventListener('pointerup', stopDrag); viewport.addEventListener('pointercancel', stopDrag);
  let resize;
  window.addEventListener('resize', () => { if (dialog.open && fitMode) { clearTimeout(resize); resize = setTimeout(fit, 150); } });
}
