// Site configuration. Nothing here is secret: it ships to the browser.
export const CONFIG = {
  brand: 'Boss Brief',
  // GA4 measurement ID, e.g. 'G-ABC123XYZ'. null = events only go to the console and window.__events.
  ga4Id: null,
  // Google Ads conversions: event name -> 'AW-XXXXXXXXX/label'. Leave empty until the Ads account exists.
  adsConversions: {
    // preorder_submit: 'AW-XXXXXXXXX/abcDEF',
    // case_submit: 'AW-XXXXXXXXX/ghiJKL',
  },
  // Tally form ID (from https://tally.so/r/<ID>). One form with an Email question and hidden fields:
  // kind, score, band, hidden, time. null = buttons say capture isn't connected yet.
  tallyFormId: null,
  // Starter Pack price (USD, one-time), shown on every report.
  packPrice: 29,
};

export const isConnected = () => !!CONFIG.tallyFormId;
// Never send analytics from local development.
export const isLocal = () => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || location.hostname.endsWith('.localhost');
