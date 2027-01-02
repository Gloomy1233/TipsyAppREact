import React, { useState } from "react";
import { View } from "react-native";
import { AppText, Button, ListRow, Sheet, useToast } from "@/components/ui";
import { copy } from "@/copy";
import { useAction } from "@/hooks/useAction";
import { getApi } from "@/services/api";
import type { EventRequest, PlusOne, TipsyEvent } from "@/types/models";
import { inviteText, prettyCode } from "@/utils/invite";
import { shareText } from "@/utils/share";

/** The friends I bring, by name. Each can get a key of their own, or stay home. */
export function YourPeople({ event, request }: { event: TipsyEvent; request: EventRequest }) {
  const toast = useToast();
  const [openId, setOpenId] = useState<string | null>(null);
  const open = request.guests.find((g) => g.id === openId) ?? null;
  const share = async (code: string) => {
    if ((await shareText(inviteText(event, request.user.displayName, code))) === "copied") toast.show("success", copy.codeCard.copied, copy.codeCard.pasteIt);
  };

  const send = useAction(
    async (guest: PlusOne) => {
      const code = guest.code ?? (await getApi().setPlusOne(event.id, guest.id, "keySent"));
      setOpenId(null);
      if (code) await share(code);
    },
    { title: copy.namedKeys.couldntMakeAKey },
  );
  const cant = useAction(
    async (guest: PlusOne) => {
      await getApi().setPlusOne(event.id, guest.id, "cant");
      setOpenId(null);
      toast.show("info", copy.namedKeys.cantComeSaved(guest.name), copy.namedKeys.oneSpotIsFree);
    },
    { title: copy.namedKeys.couldntSaveThat },
  );

  const words = (g: PlusOne) =>
    ({
      with: copy.namedKeys.comesWithMe,
      keySent: copy.namedKeys.hasAKey(g.code ? prettyCode(g.code) : ""),
      keyUsed: copy.namedKeys.isIn,
      cant: copy.namedKeys.cantCome,
    })[g.status];

  if (request.guests.length === 0) return null;
  return (
    <View className="gap-1">
      <AppText variant="heading">{copy.namedKeys.yourPeople}</AppText>
      {request.guests.map((g) => {
        const done = g.status === "keyUsed" || g.status === "cant";
        return (
          <ListRow
            key={g.id}
            icon={g.status === "with" ? "person" : g.status === "cant" ? "close" : "key"}
            title={g.name}
            subtitle={words(g)}
            className="px-0"
            chevron={!done}
            onPress={done ? undefined : () => setOpenId(g.id)}
          />
        );
      })}
      <Sheet visible={!!open} onClose={() => setOpenId(null)} label={copy.namedKeys.yourPeople}>
        {open ? (
          <View className="gap-3">
            <AppText variant="heading">{open.name}</AppText>
            <AppText variant="caption">{copy.namedKeys.aKeyLetsThem}</AppText>
            {send.error ?? cant.error ? <AppText variant="caption" className="text-danger">{send.error ?? cant.error}</AppText> : null}
            <Button
              title={open.code ? copy.namedKeys.shareAgain : copy.namedKeys.sendAKey}
              icon="key"
              size="lg"
              fullWidth
              loading={send.busy}
              disabled={cant.busy}
              onPress={() => send.run(open)}
            />
            <Button title={copy.namedKeys.cantCome} variant="secondary" size="lg" fullWidth loading={cant.busy} disabled={send.busy} onPress={() => cant.run(open)} />
          </View>
        ) : null}
      </Sheet>
    </View>
  );
}
