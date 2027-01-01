import { copy } from "@/copy";
export const compactNumber = (n: number): string => {
  if (n < 1000) return `${n}`;
  if (n < 1_000_000) {
    const v = n / 1000;
    return `${v >= 10 ? Math.round(v) : v.toFixed(1).replace(/\.0$/, "")}K`;
  }
  const v = n / 1_000_000;
  return `${v >= 10 ? Math.round(v) : v.toFixed(1).replace(/\.0$/, "")}M`;
};

export const formatPrice = (
  price: number | null,
  currency = "EUR",
): string => {
  if (price == null || price === 0) return copy.format.free;
  const symbol = currency === "EUR" ? "€" : currency === "USD" ? "$" : currency;
  return `${symbol}${(price / 100).toFixed(price % 100 === 0 ? 0 : 2)}`;
};

/** Greek capitals carry no accent: Άρης is Α. */
export const initials = (name: string): string =>
  name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

export const handleFromName = (name: string) =>
  name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 18);

/** Facts in one line, as a sentence starts: "Host, you, in since 21:27". */
export const factLine = (facts: (string | null)[]): string =>
  facts
    .filter((fact): fact is string => !!fact)
    .map((fact, i) => (i === 0 ? fact : fact.charAt(0).toLowerCase() + fact.slice(1)))
    .join(", ");
