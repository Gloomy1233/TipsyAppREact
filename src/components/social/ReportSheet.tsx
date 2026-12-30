import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { useAction } from "@/hooks/useAction";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import type { ReportReason } from "@/types/models";
import { AppText, Button, Chip, Input, Sheet, useToast } from "@/components/ui";

const REASONS: [ReportReason, string][] = [
  ["unsafe", "Someone could get hurt"],
  ["harassment", "Harassment or hate"],
  ["underage", "Someone is underage"],
  ["fake", "Fake or a scam"],
  ["inappropriateContent", "Shouldn't be shown here"],
  ["spam", "Spam"],
  ["other", "Something else"],
];

/** Says what is wrong with a party or a person, so whoever reads it knows where to look. */
export function ReportSheet({
  target,
  id,
  visible,
  onClose,
}: {
  target: "event" | "user";
  id: string;
  visible: boolean;
  onClose: () => void;
}) {
  const userId = useMyUserId();
  const toast = useToast();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const what = target === "event" ? "this party" : "this person";

  const send = useAction(
    async () => {
      if (!userId || !reason) return;
      await getApi().submitReport(userId, target, id, reason, details.trim() || null);
      setReason(null);
      setDetails("");
      onClose();
      toast.show("info", "Report sent", "Thanks for keeping the night safe.");
    },
    { title: "Couldn't send the report" },
  );

  return (
    <Sheet visible={visible} onClose={onClose} label={`Report ${what}`}>
      <ScrollView
        className="shrink"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-5"
      >
        <View className="gap-1.5">
          <AppText variant="heading">What&apos;s wrong?</AppText>
          <AppText variant="caption">
            Only Tipsy sees this, never the {target === "event" ? "host" : "person"}. In danger right now? Call 112.
          </AppText>
        </View>
        <View className="flex-row flex-wrap gap-2">
          {REASONS.map(([key, label]) => (
            <Chip key={key} label={label} selected={reason === key} onPress={() => setReason(key)} />
          ))}
        </View>
        {reason ? (
          <Input
            label="What happened? (optional)"
            multiline
            multilineHeight={80}
            maxLength={1000}
            value={details}
            onChangeText={setDetails}
          />
        ) : null}
        {send.error ? (
          <AppText variant="caption" className="text-danger" accessibilityLiveRegion="polite">
            {send.error}
          </AppText>
        ) : null}
        <Button
          title={reason ? "Send report" : "Pick a reason"}
          size="lg"
          disabled={!reason}
          loading={send.busy}
          onPress={() => send.run()}
        />
      </ScrollView>
    </Sheet>
  );
}
