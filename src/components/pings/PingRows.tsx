import React from "react";
import type { IconName } from "@/components/icons/Icon";
import { ListRow, RowGroup } from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { usePingSettings } from "@/hooks/usePings";
import { useMyUserId } from "@/store/authStore";
import { usePingStore } from "@/store/pingStore";
import type { PingSettings } from "@/types/models";
import { InfoButton } from "@/components/explain/Explain";
import { copy } from "@/copy";

const KINDS: { kind: keyof PingSettings; icon: IconName; title: string; subtitle: string }[] = [
  { kind: "parties", icon: "doorOpen", title: copy.pings.parties, subtitle: copy.pings.aYesANewTime },
  { kind: "requests", icon: "addPerson", title: copy.pings.requestsToMyParties, subtitle: copy.pings.atMostEvery15 },
  { kind: "messages", icon: "chats", title: copy.pings.directMessages, subtitle: copy.pings.onePerChat },
];

/** What may light up the phone. Switches only where they do something: the phone has the last word. */
export function PingRows() {
  const userId = useMyUserId();
  const access = usePingStore((s) => s.access);
  const reachable = usePingStore((s) => s.reachable);
  const trouble = usePingStore((s) => s.trouble);
  const { settings, error, retry, save } = usePingSettings();
  const ask = useAction(() => (userId ? usePingStore.getState().ask(userId) : undefined));
  const connect = useAction(() => (userId ? usePingStore.getState().connect(userId) : undefined), { title: copy.pings.notConnected });
  const unblock = useAction(() => (userId ? usePingStore.getState().unblock(userId) : undefined));
  if (!access || access === "none") return null;

  return (
    <RowGroup
      aside={<InfoButton topic="pings" />}
      title={copy.pings.whatPingsYou}
      note={access === "granted" && !reachable ? copy.pings.onlyRemindersArrive : copy.pings.aLockedScreenNever}
    >
      {access === "ask" ? (
        <ListRow
          icon="bell"
          title={copy.pings.turnOnPings}
          subtitle={copy.pings.yourPhoneAsksOnce}
          loading={ask.busy}
          onPress={() => ask.run()}
        />
      ) : access === "blocked" ? (
        <ListRow
          icon="phone"
          title={copy.pings.yourPhoneBlocksPings}
          subtitle={copy.pings.tapToAllowThem}
          chevron
          loading={unblock.busy}
          onPress={() => unblock.run()}
        />
      ) : error && !settings ? (
        <ListRow icon="retry" title={copy.pings.didntLoad} subtitle={copy.common.tryAgain} onPress={() => retry()} />
      ) : (
        <>
          {trouble ? (
            <ListRow
              icon="retry"
              title={copy.pings.notConnected}
              subtitle={copy.pings.tapToConnect(trouble)}
              loading={connect.busy}
              onPress={() => connect.run()}
            />
          ) : null}
          {KINDS.map(({ kind, ...row }) => (
            <ListRow
              key={kind}
              {...row}
              loading={!settings}
              switchValue={settings?.[kind] ?? false}
              onSwitchChange={(on) => save.run({ [kind]: on })}
            />
          ))}
        </>
      )}
    </RowGroup>
  );
}
