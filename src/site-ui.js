/* Shared presentation behavior. Product data and form submissions stay separate. */
(() => {
  const menu = document.getElementById('site-menu');
  const toggle = document.querySelector('.editorial-menu-toggle');
  const close = menu?.querySelector('.menu-close');
  let previousOverflow = '';
  if (menu && toggle && close) {
    toggle.addEventListener('click', () => {
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      menu.showModal();
      toggle.setAttribute('aria-expanded', 'true');
      close.focus();
    });
    close.addEventListener('click', () => menu.close());
    menu.addEventListener('close', () => {
      document.body.style.overflow = previousOverflow;
      toggle.setAttribute('aria-expanded', 'false');
      toggle.focus();
    });
    menu.addEventListener('click', event => {
      if (event.target.closest('a')) menu.close();
    });
  }
  const currentPage = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.editorial-header a, .menu-links a').forEach(link => {
    if (link.getAttribute('href') === currentPage) link.setAttribute('aria-current', 'page');
  });
  document.querySelectorAll('[data-current-year]').forEach(el => el.textContent = new Date().getFullYear());

  // Document cards are generated later by the existing library code.
  const library = document.getElementById('doc-grid');
  if (library) {
    const enhanceCards = () => library.querySelectorAll('.doc-card:not([tabindex])').forEach(card => {
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', `Open ${card.dataset.name || 'document'}`);
      card.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); card.click(); }
      });
    });
    new MutationObserver(enhanceCards).observe(library, { childList: true });
    enhanceCards();
  }
})();
