// Analytics (GA4 + optional Google Ads conversions) and email capture (Tally popup).
// Both are off until CONFIG is filled in; neither fakes success.
import { CONFIG, isLocal } from '../config.js';

window.__events = window.__events || [];
let gaReady = false;

/** Load gtag.js once, only when configured and not on localhost. */
export function initAnalytics() {
  if (gaReady || !CONFIG.ga4Id || isLocal()) return;
  gaReady = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', CONFIG.ga4Id);
  const adsIds = new Set(Object.values(CONFIG.adsConversions || {}).map((s) => s.split('/')[0]));
  for (const id of adsIds) window.gtag('config', id);
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(CONFIG.ga4Id)}`;
  document.head.appendChild(s);
}

export function track(name, props = {}) {
  window.__events.push({ name, props, t: Date.now() });
  if (import.meta.env?.DEV) console.debug('[track]', name, props);
  if (!gaReady) return;
  try {
    window.gtag('event', name, props);
    const conv = CONFIG.adsConversions?.[name];
    if (conv) window.gtag('event', 'conversion', { send_to: conv });
  } catch { /* analytics must never break the case */ }
}

// ---------------------------------------------------------------- Tally
let tallyLoad = null;
function loadTally() {
  if (window.Tally) return Promise.resolve(window.Tally);
  if (!tallyLoad) {
    tallyLoad = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://tally.so/widgets/embed.js';
      s.async = true;
      s.onload = () => (window.Tally ? resolve(window.Tally) : reject(new Error('Tally missing')));
      s.onerror = () => { tallyLoad = null; reject(new Error('Tally failed to load')); };
      document.head.appendChild(s);
    });
  }
  return tallyLoad;
}

/** Warm the Tally script so the popup opens instantly on click. */
export function preloadForms() { if (CONFIG.tallyFormId) loadTally().catch(() => {}); }

/**
 * Open the email form as a popup. Resolves to:
 *   'submitted' | 'closed' | 'not-connected' | 'failed'
 * `kind` (preorder | notify | mobile_link) and `extra` are sent as hidden fields.
 */
export async function openEmailForm(kind, extra = {}) {
  if (!CONFIG.tallyFormId) return 'not-connected';
  let Tally;
  try { Tally = await loadTally(); } catch { return 'failed'; }
  return new Promise((resolve) => {
    let done = false;
    const finish = (r) => { if (!done) { done = true; resolve(r); } };
    Tally.openPopup(CONFIG.tallyFormId, {
      layout: 'modal',
      width: 420,
      hideTitle: true,
      autoClose: 2500,
      hiddenFields: { kind, ...extra },
      onSubmit: () => finish('submitted'),
      onClose: () => finish('closed'),
    });
  });
}
