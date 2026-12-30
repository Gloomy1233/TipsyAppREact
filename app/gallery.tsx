import React from "react";
import { Redirect } from "expo-router";

// `require` in this condition, not an import: a release build drops the whole
// page, and `app/_layout.tsx` closes the route.
const Gallery: React.ComponentType | null = __DEV__
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports -- an import would end up in the release
    (require("@/dev/Gallery") as typeof import("@/dev/Gallery")).Gallery
  : null;

export default function GalleryRoute() {
  return Gallery ? <Gallery /> : <Redirect href="/" />;
}
