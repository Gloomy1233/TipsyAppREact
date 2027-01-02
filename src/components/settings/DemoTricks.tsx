import React from "react";
import { ListRow, useToast } from "@/components/ui";
import { copy } from "@/copy";
import { demoTricks } from "@/services/api";

/** For Alex, who hosts one of these parties and is a guest at the other. Demo city only. */
export function DemoTricks() {
  const toast = useToast();
  const ring = () => {
    const name = demoTricks.ring();
    if (name === null) toast.show("info", copy.settings.everyoneHasRung, copy.settings.startTheCityAgainFor);
    else toast.show("success", copy.settings.isDownstairs(name), copy.settings.openLiveModeAt);
  };
  const end = () => {
    if (demoTricks.ending()) toast.show("success", copy.settings.threeSongsLeft, copy.settings.openTheRooftop);
    else toast.show("info", copy.settings.alreadyEnding, copy.settings.startTheCityAgainFor);
  };
  return (
    <>
      <ListRow icon="door" title={copy.settings.sendSomeoneToMyDoor} subtitle={copy.settings.someoneRingsAtYour} onPress={ring} />
      <ListRow icon="music" title={copy.settings.startAnEnding} subtitle={copy.settings.asAGuestAtTheRooftop} onPress={end} />
    </>
  );
}
