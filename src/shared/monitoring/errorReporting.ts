import * as Sentry from '@sentry/react-native';

const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN;

const SECRET_KEY = /^(authorization|cookies?|set-cookie|query_string|access_?token|refresh_?token|id_?token|token|password)$/i;
const TOKEN = /eyJ[\w-]+\.[\w-]+\.[\w-]+/g;
const PHOTO = /https?:\/\/[^\s"']*(?:amazonaws\.com|storage\.googleapis\.com)[^\s"']*|blob:[^\s"']+|file:\/\/[^\s"']+/g;
const URL_TAIL = /(https?:\/\/[^\s"'?#]+)[?#][^\s"']*/g;

export function scrubText(text: string) {
  return text.replace(TOKEN, '[token]').replace(PHOTO, '[photo]').replace(URL_TAIL, '$1');
}

function scrub(value: unknown, done = new WeakMap<object, unknown>()): unknown {
  if (typeof value === 'string') return scrubText(value);
  if (!value || typeof value !== 'object') return value;
  if (done.has(value)) return done.get(value);
  if (Array.isArray(value)) {
    const list: unknown[] = [];
    done.set(value, list);
    for (const item of value) list.push(scrub(item, done));
    return list;
  }
  const result: Record<string, unknown> = {};
  done.set(value, result);
  for (const [key, item] of Object.entries(value)) {
    if (SECRET_KEY.test(key)) continue;
    if (key === 'user' && item && typeof item === 'object') {
      const { id } = item as { id?: unknown };
      if (id != null) result.user = { id: scrub(id) };
      continue;
    }
    result[key] = scrub(item, done);
  }
  return result;
}

export function scrubEvent<T>(event: T): T {
  return scrub(event) as T;
}

const nativeOptions = { enableNetworkBreadcrumbs: false };

export function initErrorReporting() {
  if (!DSN) return;
  Sentry.init({
    dsn: DSN,
    sendDefaultPii: false,
    attachScreenshot: false,
    attachViewHierarchy: false,
    tracesSampleRate: 0,
    beforeSend: scrubEvent,
    beforeBreadcrumb: scrubEvent,
    ...nativeOptions,
  });
}
