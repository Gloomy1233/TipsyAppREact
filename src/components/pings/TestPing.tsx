import React, { useState } from "react";
import { ListRow, Menu, useToast } from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { demoTestPings, sendTestPing, type TestPing as Ping } from "@/services/api";
import { AppError } from "@/services/errors";
import { useMyUserId } from "@/store/authStore";
import { usePingStore } from "@/store/pingStore";
import { copy } from "@/copy";

/** Demo city only: every ping the server can send, five seconds from now. */
export function TestPing() {
  const userId = useMyUserId();
  const toast = useToast();
  const [choosing, setChoosing] = useState(false);
  const send = useAction(
    async (ping: Ping) => {
      const { access, ask } = usePingStore.getState();
      const now = access === "ask" && userId ? await ask(userId) : access;
      if (now !== "granted") throw new AppError(copy.pings.allowThemFirst);
      await sendTestPing(ping);
      toast.show("info", copy.pings.onItsWay, copy.pings.goHomeOrLock);
    },
    { title: copy.pings.yourPhoneBlocksPings },
  );
  return (
    <>
      <ListRow
        icon="bell"
        title={copy.pings.sendMeATestPing}
        subtitle={copy.pings.fiveSecondsFromNow}
        chevron
        onPress={() => setChoosing(true)}
      />
      <Menu
        visible={choosing}
        onClose={() => setChoosing(false)}
        label={copy.pings.sendMeATestPing}
        items={(choosing ? demoTestPings() : []).map((ping) => ({
          icon: ping.icon,
          title: ping.title,
          subtitle: ping.body,
          onPress: () => send.run(ping),
        }))}
      />
    </>
  );
}
