// Loaded on demand by error-reporting.js. Named imports keep the bundle to the errors-only parts.
import { init, captureException, linkedErrorsIntegration, dedupeIntegration } from '@sentry/browser';

export function initSdk(dsn, scrub) {
  init({
    dsn,
    defaultIntegrations: false,
    integrations: [linkedErrorsIntegration(), dedupeIntegration()],
    sendDefaultPii: false,
    beforeSend: (event) => scrub(event),
  });
  return captureException;
}
