/** Round shapes with a beat, as SVG paths around a middle. Used by posters, the plus and big moments. */

const at = (cx: number, cy: number, r: number, angle: number) =>
  `${(cx + r * Math.cos(angle)).toFixed(2)} ${(cy + r * Math.sin(angle)).toFixed(2)}`;

/** A cookie: a circle with soft bumps. */
export function cookie(cx: number, cy: number, r: number, bumps = 9, depth = 0.12): string {
  const steps = bumps * 8;
  const points = Array.from({ length: steps }, (_, i) => {
    const angle = (i / steps) * Math.PI * 2 - Math.PI / 2;
    return at(cx, cy, r * (1 - depth / 2 + (depth / 2) * Math.cos(angle * bumps + (Math.PI / 2) * bumps)), angle);
  });
  return `M${points.join("L")}Z`;
}

/** Rays around a middle. `inner` of 0.5 is a starburst, 0.8 a seal. */
export function burst(cx: number, cy: number, r: number, rays = 12, inner = 0.55): string {
  const points = Array.from({ length: rays * 2 }, (_, i) =>
    at(cx, cy, i % 2 ? r * inner : r, (i / (rays * 2)) * Math.PI * 2 - Math.PI / 2),
  );
  return `M${points.join("L")}Z`;
}

/** Light that spreads from a point, as separate beams. */
export function beams(cx: number, cy: number, r: number, count = 10): string {
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    return `M${cx} ${cy}L${at(cx, cy, r, a)}L${at(cx, cy, r, a + Math.PI / count)}Z`;
  }).join("");
}

/** Water, or a hem: waves from edge to edge, filled to the bottom. */
export function waves(y: number, height = 5, count = 4, bottom = 100): string {
  const w = 120 / count;
  let d = `M-10 ${y}`;
  for (let i = 0; i < count; i++) {
    const x = -10 + i * w;
    d += `Q${x + w / 4} ${y - height} ${x + w / 2} ${y}T${x + w} ${y}`;
  }
  return `${d}V${bottom}H-10Z`;
}
