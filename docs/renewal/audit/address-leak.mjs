// Port of approximateLocation (src/utils/geo.ts) and its inverse from public fields only.
const ang = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return (Math.abs(h) % 360) * Math.PI / 180; };
const d = r => r * 0.45 / 111320, rad = x => x * Math.PI / 180;
const fwd = (e, id, r = 600) => ({ latitude: e.latitude + Math.sin(ang(id)) * d(r), longitude: e.longitude + Math.cos(ang(id)) * d(r) / Math.cos(rad(e.latitude)), radiusM: r });
const inv = (a, id) => { const latitude = a.latitude - Math.sin(ang(id)) * d(a.radiusM); return { latitude, longitude: a.longitude - Math.cos(ang(id)) * d(a.radiusM) / Math.cos(rad(latitude)) }; };
let worst = 0; const ch = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
for (let i = 0; i < 100000; i++) { const id = Array.from({ length: 20 }, () => ch[Math.random() * 62 | 0]).join("");
  const e = { latitude: Math.random() * 120 - 60, longitude: Math.random() * 360 - 180 }, g = inv(fwd(e, id), id);
  worst = Math.max(worst, Math.hypot(g.latitude - e.latitude, (g.longitude - e.longitude) * Math.cos(rad(e.latitude))) * 111320); }
console.log("100000 random parties, worst error of the recovered address:", worst.toExponential(2), "metres");
