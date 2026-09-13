/* Responsive discovery UI over the existing catalogue cards and data attributes. */
(() => {
  const grid = document.getElementById('product-grid');
  if (!grid) return;
  const sidebar = document.getElementById('product-filters');
  const layout = sidebar.parentElement;
  const dialog = document.getElementById('filter-dialog');
  const dialogBody = document.getElementById('filter-dialog-body');
  const open = document.getElementById('open-filters');
  const search = document.getElementById('product-search');
  const result = document.getElementById('product-result-count');
  const activeFilters = document.getElementById('active-filters');
  const pager = document.getElementById('pagination-container');
  const next = document.getElementById('next-page-btn');
  const empty = document.getElementById('product-empty');
  const categories = [...sidebar.querySelectorAll('.category-filter')];
  const optics = [...sidebar.querySelectorAll('.optics-filter')];
  const ipButtons = [...sidebar.querySelectorAll('.ip-filter')];
  const state = { category: 'all', optics: new Set(), ip: new Set(), query: '', page: 1 };
  const perPage = 6;
  let previousOverflow = '';
  let dismissedByResize = false;
  document.documentElement.classList.add('js-discovery');
  const desktop = matchMedia('(min-width: 1024px)');

  function moveFilters() {
    if (desktop.matches) {
      if (dialog.open) { dismissedByResize = true; dialog.close(); }
      layout.prepend(sidebar);
    } else dialogBody.append(sidebar);
  }
  desktop.addEventListener('change', moveFilters);
  moveFilters();
  open.addEventListener('click', () => {
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    open.setAttribute('aria-expanded', 'true');
  });
  document.getElementById('close-filters').addEventListener('click', () => dialog.close());
  document.getElementById('apply-filters').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    document.body.style.overflow = previousOverflow;
    open.setAttribute('aria-expanded', 'false');
    if (dismissedByResize) { search.focus(); dismissedByResize = false; } else open.focus();
  });

  const viewButtons = document.querySelectorAll('[data-grid-view]');
  function setView(view) {
    grid.dataset.view = view === 'compact' ? 'compact' : 'large';
    viewButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.gridView === grid.dataset.view)));
    try { sessionStorage.setItem('beton-product-view', grid.dataset.view); } catch {}
  }
  let savedView = 'large';
  try { savedView = sessionStorage.getItem('beton-product-view') || 'large'; } catch {}
  setView(savedView);
  viewButtons.forEach(button => button.addEventListener('click', () => setView(button.dataset.gridView)));

  function chip(label, clear) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = `${label} ×`;
    button.setAttribute('aria-label', `Remove ${label} filter`);
    button.addEventListener('click', () => { clear(); state.page = 1; update(); });
    activeFilters.append(button);
  }
  function update() {
    const cards = [...grid.querySelectorAll('.product-card')];
    const matched = cards.filter(card => {
      const category = (card.dataset.category || '').toLowerCase();
      const beam = (card.dataset.optics || '').toLowerCase();
      const ip = (card.dataset.ip || '').toLowerCase();
      return (state.category === 'all' || category.includes(state.category)) &&
        (!state.optics.size || [...state.optics].some(value => beam.includes(value))) &&
        (!state.ip.size || [...state.ip].some(value => ip.includes(value.toLowerCase()))) &&
        (!state.query || card.textContent.toLowerCase().includes(state.query));
    });
    const count = matched.length;
    const pageCount = Math.ceil(count / perPage);
    state.page = Math.max(1, Math.min(state.page, pageCount));
    const visible = new Set(matched.slice((state.page - 1) * perPage, state.page * perPage));
    cards.forEach(card => {
      card.style.display = visible.has(card) ? 'block' : 'none';
      const checkbox = card.querySelector('input[type=checkbox]');
      if (checkbox && !checkbox.hasAttribute('aria-label')) checkbox.setAttribute('aria-label', `Add ${card.querySelector('h3')?.textContent || 'product'} to enquiry`);
    });
    const loading = !!document.getElementById('grid-loader');
    result.textContent = loading ? '' : `${count} ${count === 1 ? 'product' : 'products'}`;
    empty.hidden = loading || count > 0;
    document.getElementById('apply-filters').textContent = `Show ${count} ${count === 1 ? 'product' : 'products'}`;
    const filtersCount = (state.category !== 'all' ? 1 : 0) + state.optics.size + state.ip.size;
    document.getElementById('active-filter-count').textContent = filtersCount ? `(${filtersCount})` : '';
    categories.forEach(category => {
      category.setAttribute('aria-pressed', String(category.dataset.category === state.category));
      const counter = category.querySelector('span:last-child');
      if (counter) counter.textContent = String(cards.filter(card => category.dataset.category === 'all' || (card.dataset.category || '').toLowerCase().includes(category.dataset.category)).length);
    });
    optics.forEach(option => { option.querySelector('input').checked = state.optics.has(option.dataset.optics); });
    ipButtons.forEach(button => button.setAttribute('aria-pressed', String(state.ip.has(button.dataset.ip))));
    activeFilters.replaceChildren();
    if (state.category !== 'all') chip(categories.find(c => c.dataset.category === state.category)?.querySelector('.cat-text')?.textContent || state.category, () => { state.category = 'all'; });
    state.optics.forEach(value => chip(value, () => state.optics.delete(value)));
    state.ip.forEach(value => chip(value, () => state.ip.delete(value)));
    if (state.query) chip(`Search: ${search.value}`, () => { state.query = ''; search.value = ''; });
    if (pager) {
      pager.style.display = pageCount > 1 ? 'flex' : 'none';
      const buttons = pager.firstElementChild;
      buttons.replaceChildren();
      for (let page = 1; page <= pageCount; page++) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'pagination-btn';
        button.textContent = String(page).padStart(2, '0');
        button.setAttribute('aria-label', `Page ${page}`);
        if (page === state.page) { button.setAttribute('aria-current', 'page'); button.style.background = 'var(--beton-cobalt)'; button.style.color = 'white'; }
        button.addEventListener('click', () => { state.page = page; update(); grid.scrollIntoView({ block: 'start' }); });
        buttons.append(button);
      }
    }
    if (next) next.style.display = state.page < pageCount ? 'flex' : 'none';
  }
  function clear() {
    state.category = 'all'; state.optics.clear(); state.ip.clear(); state.query = ''; state.page = 1; search.value = ''; update();
  }
  document.getElementById('clear-filters').addEventListener('click', clear);
  document.querySelectorAll('[data-clear-filters]').forEach(button => button.addEventListener('click', clear));
  search.addEventListener('input', () => { state.query = search.value.trim().toLowerCase(); state.page = 1; update(); });
  categories.forEach(category => {
    category.addEventListener('click', () => { state.category = category.dataset.category; state.page = 1; update(); });
    category.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); category.click(); } });
  });
  optics.forEach(option => option.querySelector('input').addEventListener('change', event => {
    if (event.target.checked) state.optics.add(option.dataset.optics); else state.optics.delete(option.dataset.optics);
    state.page = 1; update();
  }));
  ipButtons.forEach(button => button.addEventListener('click', () => {
    if (state.ip.has(button.dataset.ip)) state.ip.delete(button.dataset.ip); else state.ip.add(button.dataset.ip);
    state.page = 1; update();
  }));
  next?.addEventListener('click', () => { state.page++; update(); grid.scrollIntoView({ block: 'start' }); });
  window.updateFiltersGlobal = update;
  new MutationObserver(update).observe(grid, { childList: true });
  update();
})();
