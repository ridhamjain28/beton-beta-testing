/* One document viewer for both the resource library and the price-list link.
   Fixed-size spreads are fitted to the measured stage, never to viewport width alone. */
(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const viewer = el('pdf-viewer');
  const stage = el('viewer-stage');
  const bookStage = el('book-stage');
  const scroll = el('scroll-pages');
  const loading = el('viewer-loading');
  const status = el('viewer-status');
  const toggle = el('toggle-view');
  const input = el('page-number');
  const params = new URLSearchParams(location.search);
  // The price list itself is never linked from a gated page: this viewer is
  // only opened with an explicit ?file= for published documents.
  const requested = params.get('file');
  let file = requested ? new URL(requested, location.href) : null;
  if (!file || !['http:', 'https:'].includes(file.protocol)) file = null;
  // No private default: without a file there is nothing legitimate to show.
  if (!file) {
    location.replace('resources.html');
    return;
  }
  const download = el('download-pdf');
  download.href = file.href;
  el('doc-title').textContent = params.get('title') || (file.pathname.toLowerCase().includes('catalogue') ? 'BETON Product Catalogue' : 'Document');
  const lowMemory = (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let pdf, flip, pageCount = 0, pageNumber = 1, aspect = 1, zoom = 1, mode = 'loading';
  let failed3D = false, resizeTimer, scrollTimer, observer, loadTask;
  const rendered = new Map();
  const pending = new Map();
  const queue = [];
  let rendering = 0;
  function canFlip() {
    return !failed3D && !lowMemory && !reducedMotion.matches && !!window.St?.PageFlip &&
      CSS.supports('transform-style', 'preserve-3d') && stage.clientWidth >= 720 && stage.clientHeight >= 350;
  }
  function syncControls() {
    viewer.dataset.mode = mode;
    input.value = pageNumber;
    input.max = pageCount;
    input.disabled = !pdf || mode === 'native';
    el('page-total').textContent = `/ ${pageCount || '—'}`;
    el('previous-page').disabled = !pdf || mode === 'native' || pageNumber <= 1;
    el('next-page').disabled = !pdf || mode === 'native' || pageNumber >= pageCount;
    toggle.textContent = mode === 'flip' ? 'Scroll view' : '3D flip view';
    toggle.disabled = !pdf || mode === 'native' || !canFlip();
    for (const id of ['zoom-in','zoom-out','zoom-reset']) el(id).disabled = !pdf || mode === 'native';
    el('zoom-reset').textContent = zoom === 1 ? 'Fit' : `${Math.round(zoom * 100)}%`;
  }
  function nativeFallback() {
    if (mode === 'native') return;
    mode = 'native';
    observer?.disconnect();
    disposeFlip();
    bookStage.hidden = scroll.hidden = loading.hidden = true;
    const native = el('native-pdf');
    native.hidden = false;
    const frame = document.createElement('iframe');
    frame.title = 'Scrollable PDF document';
    frame.src = file.href + '#view=FitH';
    native.replaceChildren(frame);
    status.replaceChildren(document.createTextNode('Using the browser PDF viewer. '));
    const direct = document.createElement('a');
    direct.href = file.href; direct.target = '_blank'; direct.rel = 'noopener';
    direct.textContent = 'Open PDF directly';
    status.append(direct);
    syncControls();
  }
  function disposeFlip() {
    try { flip?.destroy(); } catch { /* Recreate the engine root on every fit. */ }
    flip = null;
    bookStage.replaceChildren();
  }
  function pageNode(number, kind) {
    const node = document.createElement('div');
    node.className = kind === 'scroll' ? 'pdf-scroll-page' : 'pdf-flip-page';
    node.dataset.page = number;
    node.style.aspectRatio = String(aspect);
    const placeholder = document.createElement('span');
    placeholder.className = 'pdf-page-placeholder'; placeholder.textContent = `Page ${number}`;
    const img = document.createElement('img');
    img.alt = `Document page ${number}`; img.hidden = true;
    if (rendered.has(number)) { img.src = rendered.get(number); img.hidden = false; placeholder.hidden = true; }
    node.append(placeholder, img);
    return node;
  }
  async function rasterize(number) {
    const page = await pdf.getPage(number);
    const base = page.getViewport({ scale: 1 });
    const width = Math.min(lowMemory ? 900 : 1500, Math.max(800, stage.clientWidth) * Math.min(devicePixelRatio || 1, 1.5));
    const vp = page.getViewport({ scale: width / base.width });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(vp.width); canvas.height = Math.ceil(vp.height);
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Canvas is unavailable');
    await page.render({ canvasContext: context, viewport: vp }).promise;
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .9));
    canvas.width = canvas.height = 0;
    if (!blob) throw new Error('PDF page image is unavailable');
    const url = URL.createObjectURL(blob);
    // Decode before revealing the page so an empty image never counts as ready.
    const image = new Image(); image.src = url; await image.decode();
    rendered.set(number, url);
    document.querySelectorAll(`[data-page="${number}"]`).forEach(node => {
      node.style.aspectRatio = String(base.width / base.height);
      const img = node.querySelector('img'); img.src = url; img.hidden = false;
      node.querySelector('.pdf-page-placeholder').hidden = true;
    });
    page.cleanup();
    return url;
  }
  function pump() {
    while (rendering < (lowMemory ? 1 : 2) && queue.length && mode !== 'native') {
      const job = queue.shift(); rendering++;
      rasterize(job.number).then(job.resolve, job.reject).finally(() => { rendering--; pending.delete(job.number); pump(); });
    }
  }
  function render(number) {
    if (number < 1 || number > pageCount) return Promise.resolve();
    if (rendered.has(number)) return Promise.resolve(rendered.get(number));
    if (pending.has(number)) return pending.get(number);
    const promise = new Promise((resolve, reject) => queue.push({ number, resolve, reject }));
    pending.set(number, promise); pump(); return promise;
  }
  function renderNearby() {
    for (let n = Math.max(1, pageNumber - 1); n <= Math.min(pageCount, pageNumber + 3); n++) render(n).catch(nativeFallback);
  }
  function fitFlip() {
    if (!canFlip()) return setScroll();
    disposeFlip();
    scroll.hidden = true; bookStage.hidden = false;
    const height = Math.floor(Math.min(stage.clientHeight - 32, (stage.clientWidth - 32) / (2 * aspect)));
    const width = Math.floor(height * aspect);
    const book = document.createElement('div'); book.id = 'book';
    book.style.width = `${width * 2}px`; book.style.height = `${height}px`;
    for (let n = 1; n <= pageCount; n++) book.append(pageNode(n, 'flip'));
    bookStage.append(book);
    try {
      flip = new St.PageFlip(book, { width, height, size: 'fixed', usePortrait: false,
        autoSize: false, showCover: true, startPage: pageNumber - 1, drawShadow: true,
        maxShadowOpacity: .18, flippingTime: 450, mobileScrollSupport: false });
      flip.on('flip', event => { pageNumber = event.data + 1; syncControls(); renderNearby(); });
      flip.loadFromHTML(book.querySelectorAll('.pdf-flip-page'));
      mode = 'flip'; zoom = 1; status.textContent = ''; syncControls(); renderNearby();
      requestAnimationFrame(() => {
        if (mode !== 'flip') return;
        const rect = book.getBoundingClientRect(), bounds = stage.getBoundingClientRect();
        if (rect.width < 1 || rect.height < 1 || rect.top < bounds.top - 1 || rect.bottom > bounds.bottom + 1 || rect.left < bounds.left - 1 || rect.right > bounds.right + 1) {
          failed3D = true; setScroll();
        }
      });
    } catch { failed3D = true; setScroll(); }
  }
  function setScroll() {
    if (mode === 'native') return;
    disposeFlip();
    mode = 'scroll'; bookStage.hidden = true; scroll.hidden = false;
    status.textContent = canFlip() ? '' : 'Scroll to read the PDF.';
    syncControls(); applyScrollZoom();
    requestAnimationFrame(() => goTo(pageNumber, false));
  }
  function applyScrollZoom() {
    const base = Math.min(scroll.clientWidth - 32, 900);
    scroll.querySelectorAll('.pdf-scroll-page').forEach(node => {
      node.style.width = `${Math.max(1, base * zoom)}px`;
      node.classList.toggle('zoomed', base * zoom > scroll.clientWidth - 32);
    });
    syncControls();
  }
  function goTo(number, animate = true) {
    if (!pdf || mode === 'native') return;
    pageNumber = Math.max(1, Math.min(pageCount, Math.round(number) || 1));
    if (mode === 'flip') {
      try { flip.turnToPage(pageNumber - 1); } catch { failed3D = true; setScroll(); }
    } else {
      const node = scroll.querySelector(`[data-page="${pageNumber}"]`);
      if (node) scroll.scrollTo({ top: node.offsetTop - 10, behavior: animate && !reducedMotion.matches ? 'smooth' : 'instant' });
    }
    syncControls(); renderNearby();
  }
  function changeZoom(delta) {
    if (mode === 'flip') setScroll();
    zoom = Math.max(.75, Math.min(2.5, zoom + delta));
    applyScrollZoom();
  }
  el('previous-page').addEventListener('click', () => { if (mode === 'flip') flip.flipPrev(); else goTo(pageNumber - 1); });
  el('next-page').addEventListener('click', () => { if (mode === 'flip') flip.flipNext(); else goTo(pageNumber + 1); });
  input.addEventListener('change', () => goTo(Number(input.value)));
  toggle.addEventListener('click', () => mode === 'flip' ? setScroll() : fitFlip());
  el('zoom-in').addEventListener('click', () => changeZoom(.25));
  el('zoom-out').addEventListener('click', () => changeZoom(-.25));
  el('zoom-reset').addEventListener('click', () => { zoom = 1; if (mode === 'scroll') applyScrollZoom(); syncControls(); });
  scroll.addEventListener('scroll', () => {
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => {
      if (mode !== 'scroll') return;
      const pages = [...scroll.children];
      const middle = scroll.scrollTop + Math.min(scroll.clientHeight / 2, 200);
      const current = pages.find(node => node.offsetTop + node.offsetHeight > middle);
      if (current) { pageNumber = Number(current.dataset.page); syncControls(); }
    }, 100);
  }, { passive: true });
  document.addEventListener('keydown', event => {
    if (event.target.closest('input,button,a') || mode === 'native' || !pdf) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); goTo(pageNumber + (event.key === 'ArrowRight' ? 1 : -1)); }
  });
  function resized() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (!pdf || mode === 'native') return;
      if (mode === 'flip') fitFlip(); else { applyScrollZoom(); syncControls(); }
    }, 180);
  }
  if ('ResizeObserver' in window) new ResizeObserver(resized).observe(stage);
  else window.addEventListener('resize', resized);
  reducedMotion.addEventListener('change', resized);
  async function init() {
    if (!window.pdfjsLib) return nativeFallback();
    let timeout;
    try {
      // Vendored with the viewer so the document never depends on a CDN.
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'assets/js/pdf.worker.min.js';
      loadTask = pdfjsLib.getDocument(file.href);
      pdf = await Promise.race([loadTask.promise, new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('PDF loading timed out')), 20000); })]);
      clearTimeout(timeout);
      pageCount = pdf.numPages;
      const first = await pdf.getPage(1), size = first.getViewport({ scale: 1 });
      aspect = size.width / size.height;
      for (let n = 1; n <= pageCount; n++) scroll.append(pageNode(n, 'scroll'));
      if ('IntersectionObserver' in window) {
        observer = new IntersectionObserver(entries => entries.forEach(entry => {
          if (entry.isIntersecting) render(Number(entry.target.dataset.page)).catch(nativeFallback);
        }), { root: scroll, rootMargin: '600px' });
        [...scroll.children].forEach(node => observer.observe(node));
      }
      await render(1);
      if (canFlip()) fitFlip(); else setScroll();
      loading.hidden = true;
    } catch {
      clearTimeout(timeout);
      nativeFallback();
    }
  }
  init();
})();
