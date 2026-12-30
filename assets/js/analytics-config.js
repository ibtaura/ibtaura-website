/**
 * Adarna — Analytics configuration
 * ------------------------------------------------------------------
 * The GA4 Measurement ID lives here and nowhere else.
 *
 * Local / manual:  replace G-LRQBNP0BFF below with your real ID.
 * Amplify deploy:  leave the placeholder. amplify.yml substitutes the
 *                  value of the GA_MEASUREMENT_ID environment variable
 *                  at build time.
 *
 * If the value is left as the placeholder (or is empty) analytics is
 * simply disabled — the consent banner still works, nothing breaks.
 *
 * Marketing pixels (Meta and Reddit) load only on the pages listed in
 * pixelPaths, only after "Marketing" consent, and never when the browser
 * sends Global Privacy Control. Pixel IDs are public, not secrets.
 */
window.AURA_ANALYTICS = {
  measurementId: 'G-LRQBNP0BFF',
  cookieDomain: 'auto',
  consentCookieName: 'aura_cookie_consent',
  consentVersion: 1,
  consentDays: 180,
  metaPixelId: '1467900252176720',
  redditPixelId: 'a2_k9v2043s9us8',
  pixelPaths: ['/clarus']
};
