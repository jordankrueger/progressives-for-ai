// Browser errors go to Jordan's self-hosted GlitchTip (errors.memoryalpha.net).
// The Sentry SDK (./error-sdk.js) is fetched only when the first error happens, so a page
// that never breaks downloads nothing extra. Errors only: no tracing, no replay, no breadcrumbs.

// No user data, no IP address, and page and script addresses without their query string
// or #fragment, so a report can't carry anything a visitor typed into a link.
const bare = (url) => (typeof url === 'string' ? url.split(/[?#]/)[0] : url);

export function scrub(event, loc = globalThis.location) {
  delete event.user;
  event.request = { url: loc.origin + loc.pathname };
  for (const ex of event.exception?.values ?? []) {
    for (const f of ex.stacktrace?.frames ?? []) {
      f.filename = bare(f.filename);
      if (f.abs_path) f.abs_path = bare(f.abs_path);
    }
  }
  return event;
}

export function startErrorReporting(dsn) {
  if (!dsn) return;
  let sdk;
  const send = (error) => {
    sdk ??= import('./error-sdk.js').then((m) => m.initSdk(dsn, scrub));
    // A report that can't be sent must never break the page; leave a trace in the console.
    sdk.then((capture) => capture(error)).catch((err) => console.warn('Error report not sent:', err));
  };
  // Cross-origin "Script error." events carry no error object and nothing to act on.
  addEventListener('error', (e) => { if (e.error) send(e.error); });
  addEventListener('unhandledrejection', (e) => send(e.reason));
}
