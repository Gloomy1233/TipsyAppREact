import React from "react";
import { View } from "react-native";
import { useAwake } from "@/hooks/useAwake";
import { ClockBar } from "@/components/ui/ClockBar";
import { useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { songsLeftText } from "@/components/live/EndingPanel";
import { AppText, IconButton, NotAvailable, Waiting } from "@/components/ui";
import { copy } from "@/copy";
import { useEnding } from "@/hooks/useEnding";
import { useEvent, useMyMembership } from "@/hooks/useEvents";
import { useMyUserId } from "@/store/authStore";
import { ForceTheme } from "@/theme/ThemeProvider";
import { isEventHost } from "@/utils/eventState";
import { goBack } from "@/utils/goBack";

/** The host's phone against the speaker, for a room where nobody else has the app. */
function Sign() {
  useAwake();
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const userId = useMyUserId();
  const { membership, loading: memberLoading, error: memberError, retry: retryMember } = useMyMembership(id);
  const { event, loading, error, retry } = useEvent(id, !!membership);
  const inside = isEventHost(event, userId) || !!membership;
  const ending = useEnding(id, inside);
  if (!ending) {
    if (loading || memberLoading || inside) return <Waiting label={copy.live.loadingTheParty} />;
    return (
      <NotAvailable
        title={copy.live.guestsOnly}
        message={copy.live.liveModeIsFor}
        error={error ?? memberError}
        onRetry={() => {
          retry();
          retryMember();
        }}
      />
    );
  }
  const winner = ending.options.find((o) => o.id === ending.winnerId);
  return (
    <View className="flex-1 bg-warning px-6" style={{ paddingTop: insets.top + 6, paddingBottom: insets.bottom + 20 }}>
      <IconButton icon="back" label={copy.common.back} onPress={goBack} />
      <View className="flex-1 items-center justify-center" accessible accessibilityLiveRegion="polite">
        {ending.songsLeft > 1 ? (
          <AppText allowFontScaling={false} className="font-display text-on-paint" style={{ fontSize: 300, lineHeight: 300 }}>
            {ending.songsLeft}
          </AppText>
        ) : null}
        <AppText allowFontScaling={false} className="text-center font-display text-on-paint" style={{ fontSize: 72, lineHeight: 74 }}>
          {ending.songsLeft > 1 ? copy.ending.songsLeft : songsLeftText(ending.songsLeft)}
        </AppText>
        {ending.songsLeft === 1 && winner ? (
          <AppText variant="title" className="mt-4 text-center text-on-paint">
            {winner.label}
          </AppText>
        ) : null}
      </View>
      {ending.line && ending.songsLeft < 3 ? <AppText className="text-center text-on-paint">{ending.line}</AppText> : null}
    </View>
  );
}

export default function SignScreen() {
  return (
    <ForceTheme name="dark">
      <ClockBar style="dark" hidden />
      <Sign />
    </ForceTheme>
  );
}
