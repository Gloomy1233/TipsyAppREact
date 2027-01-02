import type { PartyExtra, TipsyEvent } from "@/types/models";

/** In the order a host reads them: what people miss most if it isn't there comes first. */
export const PARTY_EXTRAS: readonly PartyExtra[] = ["wall", "games", "bell", "knock"];

/** Whether this party has it. Everything is there unless the host switched it off. */
export const hasExtra = (event: Pick<TipsyEvent, "off">, extra: PartyExtra): boolean => !event.off.includes(extra);
