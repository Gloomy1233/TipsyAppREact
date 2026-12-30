import React from "react";
import { useRouter } from "expo-router";
import type { TipsyEvent } from "@/types/models";
import { IconButton } from "@/components/ui";
import { copy } from "@/copy";

/** At the end of a past party's row. */
export function HostAgain({ event }: { event: TipsyEvent }) {
  const router = useRouter();
  return (
    <IconButton
      icon="again"
      label={copy.hostAgain.hostAgain(event.title)}
      onPress={() => router.push(`/event/new?from=${event.id}`)}
    />
  );
}
