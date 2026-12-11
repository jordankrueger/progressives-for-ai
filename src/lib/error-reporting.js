// Browser errors go to Jordan's self-hosted GlitchTip (errors.memoryalpha.net).
// The Sentry SDK (./error-sdk.js) is fetched only when the first error happens, so a page
// that never breaks downloads nothing extra. Errors only: no tracing, no replay, no breadcrumbs.

// No user data, no IP address, and page, script and in-text addresses without their query
// string or #fragment, so a report can't carry anything a visitor typed into a link.
const bare = (url) => (typeof url === 'string' ? url.split(/[?#]/)[0] : url);
const cleanText = (text) => (typeof text === 'string' ? text.replace(/(https?:\/\/[^\s?#"'<>]+)[?#][^\s"'<>]*/g, '$1') : text);

export function scrub(event, loc = globalThis.location) {
  delete event.user;
  delete event.extra; // where the SDK would serialize arbitrary objects
  delete event.breadcrumbs;
  event.request = { url: loc.origin + loc.pathname };
  event.message = cleanText(event.message);
  for (const ex of event.exception?.values ?? []) {
    ex.value = cleanText(ex.value);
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
  // A rejection with something other than an Error (a response, a form object) is never serialized.
  addEventListener('unhandledrejection', (e) => send(e.reason instanceof Error ? e.reason : new Error('Non-Error promise rejection')));
}
