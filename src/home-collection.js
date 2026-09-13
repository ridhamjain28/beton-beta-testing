import { fallbackProducts } from './products-fallback.js';

// A quiet route into the existing catalogue, not a claim about products in photos.
const container = document.getElementById('home-collection');
function renderCollection(products) {
  container.replaceChildren();
  products.slice(0, 3).forEach(product => {
    const link = document.createElement('a');
    link.className = 'collection-object';
    link.href = `product-details.html?ref=${encodeURIComponent(product.ref)}`;
    const figure = document.createElement('figure');
    const image = document.createElement('img');
    let url = product.image_url || product.image;
    try { const parsed = JSON.parse(url); if (Array.isArray(parsed)) url = parsed[0]; } catch {}
    image.src = url || 'assets/images/products/sys-01.webp';
    image.alt = product.name;
    image.width = 600;
    image.height = 600;
    image.loading = 'lazy';
    image.decoding = 'async';
    image.addEventListener('error', () => { image.src = 'assets/images/products/sys-01.webp'; }, { once: true });
    figure.append(image);
    const reference = document.createElement('span');
    reference.textContent = `Ref. ${product.ref}`;
    const name = document.createElement('h3');
    name.textContent = product.name;
    link.append(figure, reference, name);
    container.append(link);
  });
}

if (container) {
  renderCollection(fallbackProducts);
  try {
    const { supabase } = await import('./supabase-client.js');
    if (supabase) {
      const { data, error } = await supabase.from('products').select('*').order('ref').limit(3);
      if (!error && data?.length) renderCollection(data);
    }
  } catch { /* Keep the local catalogue visible when the CMS cannot load. */ }
}
