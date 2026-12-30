/** True when the URI is a durable http(s) URL (not a local picker path). */
export function isRemoteMediaUrl(uri: string | null | undefined): uri is string {
  return typeof uri === "string" && /^https?:\/\//i.test(uri.trim());
}

let onThisPhone = false;

/** For the demo city, which keeps what you add on this phone and nowhere else. */
export const allowLocalMedia = (allowed: boolean) => {
  onThisPhone = allowed;
};

/** For anything that shows a picture or a video: somebody else's file path means nothing here. */
export function safeMediaUrl(uri: string | null | undefined): string | null {
  const url = uri?.trim();
  if (!url) return null;
  return /^https?:\/\//i.test(url) || (onThisPhone && url.startsWith("file://")) ? url : null;
}
