import React, { useMemo } from "react";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import * as Clipboard from "expo-clipboard";
import { AppText, Button, Sheet, useToast } from "@/components/ui";
import { copy } from "@/copy";
import { useAction } from "@/hooks/useAction";
import { palettes } from "@/theme/palette";
import type { Invite, TipsyEvent } from "@/types/models";
import { inviteText, prettyCode } from "@/utils/invite";
import { qrPath } from "@/utils/liftNote";
import { shareText } from "@/utils/share";

/** Sends a code through whatever the phone has. In a browser it lands on the clipboard, and that is said. */
export function useShareCode(event: TipsyEvent | null) {
  const toast = useToast();
  return useAction(
    async ({ code, fromName }: Pick<Invite, "code" | "fromName">) => {
      if (!event) return;
      if ((await shareText(inviteText(event, fromName, code))) === "copied") toast.show("success", copy.codeCard.copied, copy.codeCard.pasteIt);
    },
    { title: copy.common.couldntOpenThat },
  );
}

/** Camera apps want dark squares on a light ground, by day and by night. */
const INK = palettes.pastel.light.ink;

/** One code, to send, to read out or to hold under a friend's camera. */
export function CodeCard({ event, invite, onClose }: { event: TipsyEvent | null; invite: Pick<Invite, "code" | "fromName" | "maxUses"> | null; onClose: () => void }) {
  const toast = useToast();
  const share = useShareCode(event);
  const text = invite && event ? inviteText(event, invite.fromName, invite.code) : "";
  const qr = useMemo(() => (invite ? qrPath(`tipsy://invite/${invite.code}`) : null), [invite]);
  return (
    <Sheet visible={!!invite} onClose={onClose} label={copy.codeCard.yourCode}>
      {invite && qr ? (
        <View className="items-center gap-4">
          <View className="items-center gap-1">
            <AppText variant="label">{invite.maxUses === 1 ? copy.codeCard.forOne : copy.codeCard.forMany(invite.maxUses)}</AppText>
            <AppText variant="hero" selectable accessibilityLabel={invite.code.split("").join(" ")}>
              {prettyCode(invite.code)}
            </AppText>
          </View>
          <View className="rounded-lg bg-white p-3" accessible accessibilityLabel={copy.codeCard.scanMe}>
            <Svg width={176} height={176} viewBox={`0 0 ${qr.size} ${qr.size}`}>
              <Path d={qr.d} fill={INK} />
            </Svg>
          </View>
          <AppText variant="caption" className="text-center">
            {copy.codeCard.howToUseIt}
          </AppText>
          <View className="w-full gap-2.5">
            <Button title={copy.codeCard.sendIt} icon="send" size="lg" fullWidth loading={share.busy} onPress={() => share.run(invite)} />
            <Button
              title={copy.codeCard.copyIt}
              icon="copy"
              variant="secondary"
              size="lg"
              fullWidth
              onPress={async () => {
                await Clipboard.setStringAsync(text);
                toast.show("success", copy.codeCard.copied, copy.codeCard.pasteIt);
              }}
            />
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}
