import { isOnlyEmoji } from "@/utils/emoji";

test("one to three emoji stand alone, however they are put together", () => {
  for (const text of ["⛵", "⛵⛵⛵", "❤️", "👍🏽", "👩‍👩‍👧‍👦", "🇬🇷", "🇬🇷 🇧🇬", "⭐ 🔥"]) expect([text, isOnlyEmoji(text)]).toEqual([text, true]);
});

test("words, numbers, nothing and a whole row of emoji stay in a bubble", () => {
  for (const text of ["", " ", "ok 👍", "3", "!", "Ναι", "🔥🔥🔥🔥"]) expect([text, isOnlyEmoji(text)]).toEqual([text, false]);
});
