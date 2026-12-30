import React from "react";
import type { TipsyEvent } from "@/types/models";
import { deriveEventState } from "@/utils/eventState";
import { Badge } from "@/components/ui";
import { copy } from "@/copy";

/** How a party stands, when there is something to say. The same words and color wherever it is shown. */
export function EventStateBadge({
  event,
  fallback = null,
}: {
  event: TipsyEvent;
  /** For a party that is simply coming up. */
  fallback?: React.ReactNode;
}) {
  switch (deriveEventState(event)) {
    case "live":
      return <Badge label={copy.eventStateBadge.liveNow} tone="live" />;
    case "startingSoon":
      return <Badge label={copy.eventStateBadge.startingSoon} tone="warning" icon="clock" />;
    case "full":
      return <Badge label={copy.eventStateBadge.full} tone="neutral" icon="people" />;
    case "cancelled":
      return <Badge label={copy.eventStateBadge.cancelled} tone="danger" icon="close" />;
    case "ended":
      return <Badge label={copy.eventStateBadge.ended} tone="neutral" />;
    default:
      return fallback;
  }
}
