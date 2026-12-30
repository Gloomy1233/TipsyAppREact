import type { InvitePreview, TipsyEvent } from "@/types/models";
import { copy } from "@/copy";
import { cleanCode } from "@/services/api/checks";
import { dayAndTime } from "./datetime";

export const FRIEND_NAME_MAX = 24;

/** "K7F-2QM": easier to read out loud over music. */
export const prettyCode = (code: string): string => (code.length === 6 ? `${code.slice(0, 3)}-${code.slice(3)}` : code);

/** Six of the letters we use, which are the ones nobody mixes up. */
export const looksLikeCode = (typed: string): boolean => /^[A-HJ-NP-Z2-9]{6}$/.test(cleanCode(typed)) && /^\s*\w{3}[\s-]?\w{3}\s*$/.test(typed);

/** What goes out through the share sheet. Day and area, never the street. */
export const inviteText = (event: Pick<TipsyEvent, "title" | "startsAt" | "timezone" | "location">, from: string, code: string): string =>
  copy.namedKeys.shareText(from.split(" ")[0]!, event.title, dayAndTime(event.startsAt, event.timezone), event.location.approx.areaLabel, prettyCode(code));

export const problemText = ({ problem, hostName, minAge }: Pick<InvitePreview, "problem" | "hostName" | "minAge">): string | null =>
  problem === null
    ? null
    : {
        "already-in": copy.namedKeys.alreadyIn,
        "age-needed": copy.namedKeys.ageNeeded(minAge ?? 18),
        "too-young": copy.namedKeys.tooYoung(minAge ?? 18),
        full: copy.namedKeys.full(hostName),
      }[problem];
