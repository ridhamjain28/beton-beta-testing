(() => {
  const original = document.getElementById('cta-add-to-inquiry');
  if (!original) return;
  const bar = document.createElement('div');
  bar.className = 'product-sticky-action';
  bar.setAttribute('aria-label', 'Product enquiry');
  const action = document.createElement('button');
  action.type = 'button';
  const syncLabel = () => action.textContent = original.textContent.trim();
  syncLabel();
  new MutationObserver(syncLabel).observe(original, { childList: true, subtree: true, characterData: true });
  action.addEventListener('click', () => original.click());
  const dismiss = document.createElement('button');
  dismiss.type = 'button';
  dismiss.textContent = '×';
  dismiss.setAttribute('aria-label', 'Dismiss product enquiry bar');
  dismiss.addEventListener('click', () => {
    bar.remove();
    document.body.classList.remove('has-product-action');
  });
  bar.append(action, dismiss);
  document.body.append(bar);
  document.body.classList.add('has-product-action');
  // Preserve the in-page action as the permanent, accessible fallback.
  new IntersectionObserver(([entry]) => {
    bar.style.visibility = entry.isIntersecting ? 'hidden' : 'visible';
  }).observe(original);
})();
