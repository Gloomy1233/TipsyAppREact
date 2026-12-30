import React from "react";
import { Linking, View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { useAction } from "@/hooks/useAction";
import { AppError } from "@/services/errors";
import { useLocationStore } from "@/store/locationStore";
import { AppText, Button } from "@/components/ui";

/** Says that the list isn't around you, and is where we ask to know where you are. */
export function LocationNotice({ className }: { className?: string }) {
  const precise = useLocationStore((s) => s.precise);
  const denied = useLocationStore((s) => s.permission === "denied");
  const request = useLocationStore((s) => s.request);
  const locate = useAction(
    async () => {
      // Once refused for good, only the phone's settings can change it.
      if (denied) await Linking.openSettings();
      else if (!(await request()) && useLocationStore.getState().permission === "granted")
        throw new AppError("Is location switched on? Try again in a moment.");
    },
    { title: "Couldn't find you" },
  );
  if (precise) return null;
  return (
    <View className={className}>
      <View className="flex-row items-center gap-3 rounded-md bg-info-soft py-2.5 pl-4 pr-2.5">
        <Icon name="place" size={24} />
        <AppText variant="caption" className="flex-1 text-ink">
          Showing Athens. Share your location to see what&apos;s near you.
        </AppText>
        <Button
          title={denied ? "Settings" : "Near me"}
          size="sm"
          variant="secondary"
          loading={locate.busy}
          onPress={() => locate.run()}
        />
      </View>
    </View>
  );
}
