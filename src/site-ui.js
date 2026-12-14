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
    matchMedia('(min-width: 1024px)').addEventListener('change', event => {
      if (event.matches && menu.open) menu.close();
    });
  }
  const currentPage = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.editorial-header a, .menu-links a').forEach(link => {
    if (link.getAttribute('href') === currentPage) link.setAttribute('aria-current', 'page');
  });
  document.querySelectorAll('[data-current-year]').forEach(el => el.textContent = new Date().getFullYear());

  const copyright = document.getElementById('site-copyright');
  if (copyright) {
    new IntersectionObserver(([entry]) => {
      document.body.classList.toggle('copyright-visible', entry.isIntersecting);
    }).observe(copyright);
  }
})();
