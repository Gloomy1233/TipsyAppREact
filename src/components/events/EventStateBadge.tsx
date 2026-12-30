import React from "react";
import type { TipsyEvent } from "@/types/models";
import { deriveEventState } from "@/utils/eventState";
import { Badge } from "@/components/ui";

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
      return <Badge label="Live now" tone="live" />;
    case "startingSoon":
      return <Badge label="Starting soon" tone="warning" icon="clock" />;
    case "full":
      return <Badge label="Full" tone="neutral" icon="people" />;
    case "cancelled":
      return <Badge label="Cancelled" tone="danger" icon="close" />;
    case "ended":
      return <Badge label="Ended" tone="neutral" />;
    default:
      return fallback;
  }
}
