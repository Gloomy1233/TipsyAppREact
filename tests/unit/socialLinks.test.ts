import { socialPlaces } from "@/utils/socialLinks";

const urls = (links: Parameters<typeof socialPlaces>[0]) => socialPlaces(links).map((p) => p.url);

test("a name, with or without @, becomes a link", () => {
  expect(urls({ instagram: "@alex", tiktok: "alex", spotify: "alex p" })).toEqual([
    "https://www.instagram.com/alex",
    "https://www.tiktok.com/@alex",
    "https://open.spotify.com/user/alex%20p",
  ]);
});

test("a pasted link opens only on the site it belongs to", () => {
  expect(urls({ spotify: "open.spotify.com/user/alex" })).toEqual(["https://open.spotify.com/user/alex"]);
  expect(urls({ instagram: "https://evil.com/instagram.com/alex" })).toEqual([]);
  expect(urls({})).toEqual([]);
});
