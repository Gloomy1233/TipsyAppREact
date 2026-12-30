import type { IconName } from "@/components/icons/Icon";
import type { SocialLinks } from "@/types/models";
import { copy } from "@/copy";

interface Place {
  key: string;
  icon: IconName;
  /** Where it is, for who can't see the icon. */
  where: string;
  label: string;
  url: string;
}

/** What someone typed: "@alex", "alex" or a whole link. Only the site's own links are opened. */
const linkTo = (typed: string, host: string, path: (name: string) => string): string | null => {
  const value = typed.trim();
  if (/^(https?:\/\/)?(www\.|open\.)?[a-z]+\.com\//i.test(value)) {
    const url = value.replace(/^(https?:\/\/)?/i, "https://");
    return new RegExp(`^https://(www\\.|open\\.)?${host.replace(".", "\\.")}/`, "i").test(url) ? url : null;
  }
  return path(encodeURIComponent(value.replace(/^@/, "")));
};

/** Where else to find someone, as links that open. */
export function socialPlaces({ instagram, tiktok, spotify }: SocialLinks): Place[] {
  const places: (Omit<Place, "url"> & { url: string | null })[] = [];
  const name = (typed: string) => typed.replace(/[/?].*$/, "").replace(/^@/, "");
  const isLink = (typed: string) => typed.includes("/");
  if (instagram) {
    places.push({
      key: "instagram",
      icon: "at",
      where: copy.socialLinks.instagram,
      label: isLink(instagram) ? copy.socialLinks.instagram : name(instagram),
      url: linkTo(instagram, "instagram.com", (n) => `https://www.instagram.com/${n}`),
    });
  }
  if (tiktok) {
    places.push({
      key: "tiktok",
      icon: "play",
      where: copy.socialLinks.tiktok,
      label: isLink(tiktok) ? copy.socialLinks.tiktok : name(tiktok),
      url: linkTo(tiktok, "tiktok.com", (n) => `https://www.tiktok.com/@${n}`),
    });
  }
  if (spotify) {
    places.push({
      key: "spotify",
      icon: "music",
      where: copy.socialLinks.spotify,
      label: copy.socialLinks.spotify,
      url: linkTo(spotify, "spotify.com", (n) => `https://open.spotify.com/user/${n}`),
    });
  }
  return places.filter((p): p is Place => p.url !== null);
}
