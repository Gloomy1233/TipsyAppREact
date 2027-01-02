import React from "react";
import { View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { AppText, Button } from "@/components/ui";
import { usePingOffer } from "@/hooks/usePings";
import { copy } from "@/copy";

/** Over the chats, until it is answered: whoever only writes never asks for a spot, and would never hear that somebody answered. */
export function ChatPingOffer() {
  const { open, tell, later } = usePingOffer("chats");
  if (!open) return null;
  return (
    <View className="mx-5 gap-3 rounded-lg bg-brand-soft p-4">
      <View className="flex-row items-start gap-3">
        <Icon name="bell" size={26} playOnMount />
        <View className="flex-1 gap-0.5">
          <AppText variant="subheading">{copy.pings.knowWhenSomebodyWrites}</AppText>
          <AppText variant="caption" className="text-ink">
            {copy.pings.evenWhenClosed}
          </AppText>
        </View>
      </View>
      <View className="flex-row flex-wrap gap-2.5">
        <Button title={copy.pings.tellMe} size="sm" loading={tell.busy} onPress={() => tell.run()} />
        <Button title={copy.pings.illCheckMyself} size="sm" variant="text" disabled={tell.busy} onPress={later} />
      </View>
    </View>
  );
}
