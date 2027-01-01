import React from "react";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";
import type { Poster } from "@/theme/palette";
import { useTheme } from "@/theme/ThemeProvider";
import type { EventCategory } from "@/types/models";
import { beams, burst, cookie, waves } from "@/utils/shapes";

type Draw = (c: Poster) => React.ReactNode;

/** On a sheet of 100 by 100. What matters is near the middle: wide and narrow places cut the edges. */
const DRAWINGS: Record<EventCategory | "any", Draw> = {
  // A record that plays.
  house: (c) => (
    <>
      <Path d={cookie(62, 52, 46, 12, 0.1)} fill={c.big} />
      <Circle cx={62} cy={52} r={34} fill={c.deep} />
      {[28, 22].map((r) => (
        <Circle key={r} cx={62} cy={52} r={r} fill="none" stroke={c.wall} strokeWidth={1} opacity={0.7} />
      ))}
      <Circle cx={62} cy={52} r={14} fill={c.pop} />
      <Circle cx={62} cy={52} r={3} fill={c.deep} />
      <Path d="M18 14L26 48L40 58" fill="none" stroke={c.pale} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={18} cy={14} r={6} fill={c.pale} />
    </>
  ),
  // The sun behind the roofs, and somebody is up there.
  rooftop: (c) => (
    <>
      <Path d={burst(52, 50, 44, 18, 0.82)} fill={c.big} />
      <Circle cx={52} cy={50} r={27} fill={c.pop} />
      <Path d="M-10 74H14V60H32V70H46V54H66V72H80V62H110V110H-10Z" fill={c.deep} />
      {[[19, 66], [26, 66], [51, 61], [58, 61], [51, 69], [86, 69], [93, 69], [4, 81]].map(([x, y]) => (
        <Rect key={`${x} ${y}`} x={x} y={y} width={3.5} height={4.5} rx={1} fill={c.pale} />
      ))}
    </>
  ),
  // A ring on the water.
  pool: (c) => (
    <>
      <Path d={waves(20, 6)} fill={c.big} />
      <Path d={waves(44, 6, 3)} fill={c.pop} />
      <Path d={waves(74, 6)} fill={c.deep} />
      <Circle cx={54} cy={50} r={23} fill="none" stroke={c.pale} strokeWidth={14} />
      <Circle cx={54} cy={50} r={23} fill="none" stroke={c.wall} strokeWidth={14} strokeDasharray="18 18.1" />
    </>
  ),
  // A parasol by the sea.
  beach: (c) => (
    <>
      <Circle cx={80} cy={24} r={17} fill={c.pop} />
      <Path d={waves(62, 5)} fill={c.deep} />
      <Path d={waves(78, 4, 3)} fill={c.pale} />
      <Path d="M44 30L54 92" stroke={c.pale} strokeWidth={3.5} strokeLinecap="round" />
      <Path d="M8 52A38 38 0 0 1 82 40Z" fill={c.big} />
      <Path d="M30 48A38 38 0 0 1 41 15A38 38 0 0 1 58 44Z" fill={c.pale} />
    </>
  ),
  // Fire.
  bbq: (c) => (
    <>
      <Path d={cookie(50, 52, 45, 10, 0.1)} fill={c.deep} />
      <Path d="M50 10C56 28 78 36 76 62C75 78 64 88 50 88C36 88 25 78 24 62C23 48 34 44 36 32C42 36 45 40 46 44C51 34 52 22 50 10Z" fill={c.big} />
      <Path d="M52 42C55 52 66 57 64 70C63 80 57 85 50 85C43 85 36 80 36 70C36 62 43 60 44 52C48 54 50 57 50 60C53 54 53 48 52 42Z" fill={c.pop} />
      <Path d="M51 64C53 69 57 72 56 77C55 82 53 84 50 84C47 84 44 82 44 77C44 72 49 70 51 64Z" fill={c.pale} />
    </>
  ),
  // A mirror ball.
  clubbing: (c) => (
    <>
      <Path d={beams(50, 48, 100, 9)} fill={c.big} opacity={0.55} />
      <Path d="M50 -5V20" stroke={c.pale} strokeWidth={2.5} />
      <Circle cx={50} cy={48} r={29} fill={c.pop} />
      <Path d="M50 19A29 29 0 0 1 50 77A18 29 0 0 0 50 19Z" fill={c.big} />
      <Path d="M22 41H78M22 55H78M27 30H73M27 66H73M50 19V77M50 19A15 29 0 0 0 50 77A15 29 0 0 0 50 19" fill="none" stroke={c.deep} strokeWidth={1.8} />
      <Path d={burst(37, 35, 10, 4, 0.25)} fill={c.pale} />
      <Path d={burst(82, 74, 7, 4, 0.25)} fill={c.pale} />
    </>
  ),
  cocktail: (c) => (
    <>
      <Path d={cookie(52, 46, 44, 8, 0.16)} fill={c.big} />
      <Path d="M18 24H86L52 60Z" fill={c.pale} />
      <Path d="M28 34H76L52 60Z" fill={c.pop} />
      <Path d="M52 58V86M36 88H68" stroke={c.pale} strokeWidth={5} strokeLinecap="round" />
      <Path d="M60 44L78 10" stroke={c.deep} strokeWidth={2.5} strokeLinecap="round" />
      <Circle cx={62} cy={40} r={6.5} fill={c.deep} />
      <Circle cx={60} cy={38} r={2} fill={c.wall} />
    </>
  ),
  // Dice in the air.
  games: (c) => (
    <>
      <Path d={burst(50, 50, 52, 14, 0.7)} fill={c.big} />
      <G transform="rotate(-14 40 56)">
        <Rect x={18} y={34} width={44} height={44} rx={11} fill={c.pale} />
        {[[29, 45], [51, 45], [40, 56], [29, 67], [51, 67]].map(([x, y]) => (
          <Circle key={`${x} ${y}`} cx={x} cy={y} r={4} fill={c.deep} />
        ))}
      </G>
      <G transform="rotate(18 74 30)">
        <Rect x={60} y={16} width={28} height={28} rx={8} fill={c.pop} />
        <Circle cx={68} cy={24} r={3} fill={c.deep} />
        <Circle cx={80} cy={36} r={3} fill={c.deep} />
      </G>
    </>
  ),
  outdoor: (c) => (
    <>
      <Path d={burst(68, 32, 30, 16, 0.78)} fill={c.pop} />
      <Path d="M-10 74C14 44 36 52 54 68C72 52 92 50 110 66V110H-10Z" fill={c.big} />
      <Path d="M-10 90C20 70 60 76 110 88V110H-10Z" fill={c.deep} />
      <Path d={cookie(26, 48, 20, 7, 0.16)} fill={c.pale} />
      <Path d="M26 52V84" stroke={c.deep} strokeWidth={4} strokeLinecap="round" />
    </>
  ),
  boat: (c) => (
    <>
      <Circle cx={30} cy={34} r={20} fill={c.pop} />
      <Path d="M52 10V64H84C82 42 70 22 52 10Z" fill={c.pale} />
      <Path d="M47 20V64H24C26 48 34 32 47 20Z" fill={c.big} />
      <Path d="M14 68H90L80 84H26Z" fill={c.deep} />
      <Path d={waves(82, 5)} fill={c.big} />
    </>
  ),
  // Tents under flags.
  festival: (c) => (
    <>
      <Path d={beams(50, 78, 120, 12)} fill={c.big} opacity={0.6} />
      <Path d="M50 26L90 84H10Z" fill={c.pale} />
      <Path d="M50 26L64 84H36Z" fill={c.deep} />
      <Path d="M50 26V12L66 18L50 24Z" fill={c.pop} />
      <Path d="M-10 84H110V110H-10Z" fill={c.pop} />
      <Path d="M-4 8L4 22L12 11ZM16 13L23 27L31 14ZM72 14L79 27L86 13ZM90 11L97 22L104 8Z" fill={c.pop} />
    </>
  ),
  // The moon, and nobody goes home.
  afterparty: (c) => (
    <>
      <Path d={cookie(50, 48, 43, 14, 0.08)} fill={c.deep} />
      <Path d="M62 16A33 33 0 1 0 84 66A28 28 0 0 1 62 16Z" fill={c.pop} />
      <Path d={burst(74, 34, 10, 4, 0.28)} fill={c.pale} />
      <Path d={burst(58, 52, 6, 4, 0.28)} fill={c.pale} />
      <Path d={waves(84, 5, 5)} fill={c.big} />
    </>
  ),
  any: (c) => (
    <>
      <Path d={cookie(50, 50, 44, 9, 0.14)} fill={c.big} />
      <Path d={burst(50, 50, 27, 10, 0.6)} fill={c.pop} />
      <Circle cx={50} cy={50} r={8} fill={c.deep} />
    </>
  ),
};

const hash = (text: string) => [...text].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);

/** What hangs where a party has no photo. The same party always gets the same colors. */
export function PartyPoster({ category, seed, colors: given }: { category?: EventCategory; seed?: string; colors?: Poster }) {
  const { posters } = useTheme().palette;
  const colors = given ?? posters[hash(seed ?? category ?? "") % posters.length]!;
  const draw = DRAWINGS[category ?? "any"] ?? DRAWINGS.any;
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" style={{ backgroundColor: colors.wall }}>
      {draw(colors)}
    </Svg>
  );
}
