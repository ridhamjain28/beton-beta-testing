// pdf.js is vendored in assets/js so thumbnails do not depend on a CDN.
const WORKER = 'assets/js/pdf.worker.min.js';
if (typeof pdfjsLib !== 'undefined') pdfjsLib.GlobalWorkerOptions.workerSrc = WORKER;
const docGrid = document.getElementById('doc-grid');
const noResults = document.getElementById('no-results');
const searchInput = document.getElementById('search-input');

// The price list is published only while site_settings.price_list_public is
// true. The switch is read from site-settings.js (loaded before this module);
// its synchronous answer is already cached by the time this runs, and awaiting
// the promise keeps the ordering correct if the request is still in flight.
const settingsReady = window.BetonSettings?.ready || Promise.resolve({ price_list_public: false });
function priceListPublic() {
  return window.BetonSettings?.isPriceListPublic?.() === true;
}
function isPriceList(doc) {
  const haystack = `${doc?.title || ''} ${doc?.file_url || ''} ${doc?.category || ''}`.toLowerCase();
  return haystack.includes('price list') || haystack.includes('price-list');
}
  // Load documents from Supabase. There is no hardcoded fallback list: a
  // fabricated document entry is worse than an empty library, and the price
  // list must only appear when the owner has published it.
  async function loadLibraryDocuments() {
    docGrid.innerHTML = `
      <div style="grid-column: 1/-1; display:flex; align-items:center; justify-content:center; padding: 48px; color: var(--muted); gap: 12px;">
        <div class="thumb-spinner" style="border-top-color: var(--blue);"></div>
        <span style="font-size: 12px; font-weight: 500;">Loading documents…</span>
      </div>
    `;

    let docs = [];
    let supabase;
    try { ({ supabase } = await import('./supabase-client.js')); } catch {}
    try {
      if (supabase) {
        const { data, error } = await supabase.from('documents').select('*').order('created_at', { ascending: false });
        if (!error && data) docs = data.filter(d => d.is_visible !== false);
      }
    } catch (e) {
      console.warn('Supabase documents fetch failed:', e);
    }

    // Awaited before filtering so a slow settings request cannot leak the row.
    const settings = await settingsReady.catch(() => ({ price_list_public: false }));
    const publicList = settings?.price_list_public === true || priceListPublic();
    if (!publicList) docs = docs.filter(doc => !isPriceList(doc));

    renderDocumentCards(docs);
  }

  function renderDocumentCards(docs) {
    docGrid.innerHTML = '';
    if (!docs || docs.length === 0) {
      noResults.style.display = 'block';
      return;
    }
    noResults.style.display = 'none';

    docs.forEach((doc, idx) => {
      const card = document.createElement('a');
      card.href = 'price-list.html?file=' + encodeURIComponent(doc.file_url) + '&title=' + encodeURIComponent(doc.title);
      card.className = 'doc-card';
      card.dataset.file = doc.file_url;
      card.dataset.name = doc.title;

      card.innerHTML = `
        <div class="card-thumb" id="thumb-${idx}">
          <div class="ph">
            <div class="thumb-spinner"></div>
          </div>
          <div class="overlay"></div>
        </div>
        <div class="card-body">
          <div class="card-name">${doc.title}</div>
          <div class="card-foot">
            <span class="card-pages" id="pages-${idx}">PDF Document</span>
            <span class="card-open"><span class="material-symbols-outlined">auto_stories</span>Open</span>
          </div>
        </div>
      `;



      docGrid.appendChild(card);

      // Render thumbnail cover using PDF.js
      if (typeof pdfjsLib !== 'undefined' && doc.file_url) {
        pdfjsLib.getDocument({ url: doc.file_url, isEvalSupported: false }).promise
          .then(pdf => {
            const pagesEl = document.getElementById('pages-' + idx);
            if (pagesEl) pagesEl.textContent = pdf.numPages + ' pages';
            return pdf.getPage(1);
          })
          .then(page => {
            const vp = page.getViewport({ scale: 0.42 });
            const cvs = document.createElement('canvas');
            cvs.width = vp.width;
            cvs.height = vp.height;
            cvs.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;';
            const ctx = cvs.getContext('2d', { alpha: false });
            return page.render({ canvasContext: ctx, viewport: vp }).promise.then(() => cvs);
          })
          .then(cvs => {
            const thumbEl = document.getElementById('thumb-' + idx);
            if (thumbEl) {
              const ph = thumbEl.querySelector('.ph');
              if (ph) ph.remove();
              thumbEl.insertBefore(cvs, thumbEl.querySelector('.overlay'));
            }
          })
          .catch(err => {
            console.warn('Thumbnail render fallback:', err);
            const thumbEl = document.getElementById('thumb-' + idx);
            if (thumbEl) {
              const ph = thumbEl.querySelector('.ph');
              if (ph) ph.innerHTML = '<span class="material-symbols-outlined" style="font-size:36px;color:rgba(255,255,255,0.4);">picture_as_pdf</span>';
            }
          });
      }
    });
  }

  // Search filtering
  if (searchInput) {
    searchInput.addEventListener('input', function() {
      const q = this.value.toLowerCase().trim();
      let count = 0;
      document.querySelectorAll('.doc-card').forEach(card => {
        const name = (card.dataset.name || '').toLowerCase();
        const match = !q || name.includes(q);
        card.style.display = match ? '' : 'none';
        if (match) count++;
      });
      noResults.style.display = count === 0 ? 'block' : 'none';
    });
  }


loadLibraryDocuments();
