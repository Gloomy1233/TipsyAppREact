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
  if (price == null || price === 0) return "Free";
  const symbol = currency === "EUR" ? "€" : currency === "USD" ? "$" : currency;
  return `${symbol}${(price / 100).toFixed(price % 100 === 0 ? 0 : 2)}`;
};

export const initials = (name: string): string =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

export const pluralize = (n: number, singular: string, plural?: string) =>
  `${n} ${n === 1 ? singular : (plural ?? `${singular}s`)}`;

export const truncate = (s: string, max: number) =>
  s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`;

export const capacityLabel = (approved: number, capacity: number) => {
  const left = capacity - approved;
  if (left <= 0) return "Full";
  if (left <= 5) return `${left} spots left`;
  return `${approved}/${capacity} going`;
};

export const handleFromName = (name: string) =>
  name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 18);
