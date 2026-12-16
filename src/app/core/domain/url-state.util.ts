/** A JSON value as a URL-safe base64 string (unicode-safe), for state kept in the URL hash. */
export function encodeUrlJson(value: unknown): string {
  return btoa(unescape(encodeURIComponent(JSON.stringify(value))))
    .replace(/=+$/, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

/** The value `encodeUrlJson` wrote; `null` when it cannot be read. */
export function decodeUrlJson<T>(encoded: string | undefined): T | null {
  if (!encoded) {
    return null;
  }
  try {
    return JSON.parse(decodeURIComponent(escape(atob(encoded.replace(/-/g, '+').replace(/_/g, '/'))))) as T;
  } catch {
    return null;
  }
}

/** The hash (`#a=1&b=2`) as key → decoded value. */
export function readHashParams(hash: string): Record<string, string> {
  return hash
    .replace(/^#/, '')
    .split('&')
    .reduce<Record<string, string>>((params, pair) => {
      const separator = pair.indexOf('=');
      if (separator > 0) {
        try {
          params[pair.slice(0, separator)] = decodeURIComponent(pair.slice(separator + 1));
        } catch {
          /* bad uri */
        }
      }
      return params;
    }, {});
}
