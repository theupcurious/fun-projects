// Landing page: analytics only. Must never import Univer.
import { track, initAnalytics } from './lib/track.js';

initAnalytics();
track('landing_view', { ref: document.referrer ? new URL(document.referrer).hostname : '' });
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-cta]');
  if (a) track('cta_click', { where: a.dataset.cta });
});
