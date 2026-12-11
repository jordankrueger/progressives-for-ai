// Browser errors go to Jordan's self-hosted GlitchTip (errors.memoryalpha.net).
// The Sentry SDK (./error-sdk.js) is fetched only when the first error happens, so a page
// that never breaks downloads nothing extra. Errors only: no tracing, no replay, no breadcrumbs.

// Allowlist: the report is rebuilt from the fields needed to find the bug and nothing else
// (no user, IP, contexts, tags, extra or breadcrumbs). Page, script and in-text addresses lose
// their query string and #fragment, so a report can't carry anything typed into a link.
const bare = (url) => (typeof url === 'string' ? url.split(/[?#]/)[0] : undefined);
const cleanText = (text) => (typeof text === 'string' ? text.replace(/(https?:\/\/[^\s?#"'<>]+)[?#][^\s"'<>]*/g, '$1') : undefined);

export function scrub(event, loc = globalThis.location) {
  const { event_id, timestamp, platform, level, sdk } = event;
  return {
    event_id, timestamp, platform, level, sdk,
    message: cleanText(event.message),
    request: { url: loc.origin + loc.pathname },
    exception: event.exception && {
      values: (event.exception.values ?? []).map((ex) => ({
        type: ex.type,
        value: cleanText(ex.value),
        mechanism: ex.mechanism && { type: ex.mechanism.type, handled: ex.mechanism.handled },
        stacktrace: ex.stacktrace && {
          frames: (ex.stacktrace.frames ?? []).map((f) => ({
            filename: bare(f.filename), abs_path: bare(f.abs_path), function: f.function,
            lineno: f.lineno, colno: f.colno, in_app: f.in_app,
          })),
        },
      })),
    },
  };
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
