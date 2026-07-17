/** True when the URI is a durable http(s) URL (not a local picker path). */
export function isRemoteMediaUrl(uri: string | null | undefined): uri is string {
  return typeof uri === "string" && /^https?:\/\//i.test(uri.trim());
}

/** Use for Image sources — never pass file:// or content:// into release builds. */
export function safeMediaUrl(uri: string | null | undefined): string | null {
  return isRemoteMediaUrl(uri) ? uri.trim() : null;
}
