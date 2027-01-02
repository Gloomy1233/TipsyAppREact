/** Who may say something about a party, and what is made of it. The counting is tested in firebase/tests/reviews.test.mjs. */
import { readFileSync } from "node:fs";
import type { EventMember, Friendship, HostScore, TipsyEvent } from "@/types/models";
import { AGAIN, canReview, GOOD, likedMost, REVIEW_MS, VOICES } from "@/utils/reviews";

const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 8, 20, 12);
const event = { hostId: "host", coHostIds: ["co"], status: "ended", startsAt: NOW - 20 * HOUR, endsAt: NOW - 14 * HOUR } as unknown as TipsyEvent;
const was = (userId: string, checkedInAt: number | null = NOW - 19 * HOUR) => ({ userId, checkedInAt }) as EventMember;
const friends = (acceptedAt: number) => ({ status: "accepted", acceptedAt }) as Friendship;
const liked = (safe: number, warm: number, music: number, people: number, described: number) => ({ safe, warm, music, people, described });

test("only who was really there and isn't a host", () => {
  expect(canReview(event, was("g"), null, NOW)).toBe(true);
  expect(canReview(event, was("g", null), null, NOW)).toBe(false);
  expect(canReview(event, null, null, NOW)).toBe(false);
  expect(canReview(event, was("host"), null, NOW)).toBe(false);
  expect(canReview(event, was("co"), null, NOW)).toBe(false);
});

test("after the end, for five days", () => {
  expect(canReview({ ...event, status: "live", endsAt: NOW + HOUR }, was("g"), null, NOW)).toBe(false);
  expect(canReview(event, was("g"), null, event.endsAt + REVIEW_MS - 1)).toBe(true);
  expect(canReview(event, was("g"), null, event.endsAt + REVIEW_MS)).toBe(false);
  expect(canReview({ ...event, status: "cancelled" }, was("g"), null, NOW)).toBe(false);
});

test("friends from before can't, friends made there can", () => {
  expect(canReview(event, was("g"), friends(event.startsAt - 1), NOW)).toBe(false);
  expect(canReview(event, was("g"), friends(event.startsAt + HOUR), NOW)).toBe(true);
  expect(canReview(event, was("g"), { ...friends(0), status: "pending" }, NOW)).toBe(true);
});

test("says only what a third of the guests said, most said first, at most three", () => {
  const score = (of: number, l: HostScore["liked"]): HostScore => ({ again: of, of, liked: l });
  expect(likedMost(score(9, liked(3, 9, 2, 0, 5)))).toEqual(["warm", "described", "safe"]);
  expect(likedMost(score(6, liked(6, 6, 6, 6, 6)))).toHaveLength(3);
  expect(likedMost(score(5, liked(1, 1, 1, 1, 1)))).toEqual([]);
});

test("the server has the same numbers and words", () => {
  const server = readFileSync("firebase/functions/src/reviews.ts", "utf8");
  expect(server).toContain(`VOICES = ${VOICES};`);
  expect(server).toContain(`REVIEW_MS = ${REVIEW_MS / (24 * HOUR)} * DAY`);
  expect(server).toContain(`AGAIN = ${JSON.stringify(AGAIN).replaceAll(",", ", ")}`);
  expect(server).toContain(`GOOD = ${JSON.stringify(GOOD).replaceAll(",", ", ")}`);
});
