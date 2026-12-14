/* Site-wide feature switches stored in Supabase `site_settings`.
 *
 * Loaded as a plain deferred script on every public page so it can gate markup
 * before it is painted — a module import would be too late for a flash-free
 * reveal. Fails closed: anything unexpected leaves the price list hidden.
 *
 * Markup convention:
 *   <li data-when="price-list-public" hidden>…</li>
 * Ships hidden and is only revealed when the switch is genuinely on, so a
 * failed request can never expose the link.
 *
 * Reader API for other scripts (classic or module):
 *   BetonSettings.ready           Promise<{ price_list_public: boolean }>
 *   BetonSettings.isPriceListPublic()   cached synchronous answer
 */
(() => {
  'use strict';

  // Same project as src/supabase-client.js. The key is public by design; keep
  // the two files in step when the project is rotated.
  const SUPABASE_URL = 'https://kageeyipltwnsuuhkwfm.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_wz3DY0kXG8zhRRYsSfix6A_KcUFhAR8';

  const CACHE_KEY = 'beton.site-settings.v1';
  const CACHE_TTL = 5 * 60 * 1000;
  const TIMEOUT = 2500;
  const DEFAULTS = { price_list_public: false };

  let current = Object.assign({}, DEFAULTS);

  function readCache() {
    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || typeof parsed.at !== 'number') return null;
      if (Date.now() - parsed.at > CACHE_TTL) return null;
      return parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : null;
    } catch {
      return null;
    }
  }

  function writeCache(settings) {
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), settings }));
    } catch {
      /* Private mode or a full quota: caching is optional. */
    }
  }

  function coerce(rows) {
    const settings = Object.assign({}, DEFAULTS);
    for (const row of Array.isArray(rows) ? rows : []) {
      if (!row || typeof row.key !== 'string') continue;
      settings[row.key] = row.value;
    }
    // Only a literal true publishes the price list.
    settings.price_list_public = settings.price_list_public === true;
    return settings;
  }

  function toggle(node, show) {
    if (show) node.removeAttribute('hidden');
    else node.setAttribute('hidden', '');
  }

  function apply(settings) {
    current = settings;
    const isPublic = settings.price_list_public === true;
    document.documentElement.dataset.priceListPublic = isPublic ? 'true' : 'false';
    document.querySelectorAll('[data-when="price-list-public"]').forEach(node => toggle(node, isPublic));
    document.querySelectorAll('[data-unless="price-list-public"]').forEach(node => toggle(node, !isPublic));
    document.dispatchEvent(new CustomEvent('beton:settings', { detail: settings }));
  }

  async function load() {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), TIMEOUT);
      const response = await fetch(SUPABASE_URL + '/rest/v1/site_settings?select=key,value', {
        headers: { apikey: SUPABASE_ANON_KEY, Accept: 'application/json' },
        signal: controller.signal
      });
      clearTimeout(timer);
      if (!response.ok) throw new Error('site_settings responded ' + response.status);
      const settings = coerce(await response.json());
      writeCache(settings);
      apply(settings);
      return settings;
    } catch {
      // Missing table, offline, or slow network: keep the fail-closed default.
      apply(Object.assign({}, DEFAULTS));
      return Object.assign({}, DEFAULTS);
    }
  }

  const cached = readCache();
  if (cached) apply(coerce(Object.entries(cached).map(([key, value]) => ({ key, value }))));

  window.BetonSettings = {
    ready: null,
    isPriceListPublic: () => current.price_list_public === true
  };
  window.BetonSettings.ready = load();

  // Markup rewritten after load (the shared footer is static, but the product
  // grid is not) still needs the switch applied to it.
  document.addEventListener('DOMContentLoaded', () => apply(current));
})();
