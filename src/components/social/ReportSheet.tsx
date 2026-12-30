import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { useAction } from "@/hooks/useAction";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import type { ReportReason } from "@/types/models";
import { AppText, Button, Chip, Input, Sheet, useToast } from "@/components/ui";
import { copy } from "@/copy";

const REASONS: [ReportReason, string][] = [
  ["unsafe", copy.reportSheet.someoneCouldGetHurt],
  ["harassment", copy.reportSheet.harassmentOrHate],
  ["underage", copy.reportSheet.someoneIsUnderage],
  ["fake", copy.reportSheet.fakeOrAScam],
  ["inappropriateContent", copy.reportSheet.shouldntBeShownHere],
  ["spam", copy.reportSheet.spam],
  ["other", copy.reportSheet.somethingElse],
];

const WHAT = {
  event: { name: "this party", author: copy.reportSheet.theHost },
  user: { name: "this person", author: copy.reportSheet.them },
  media: { name: "this photo", author: copy.reportSheet.whoeverPostedIt },
  message: { name: "this message", author: copy.reportSheet.whoeverWroteIt },
  story: { name: "this story", author: copy.reportSheet.whoeverPostedIt },
  note: { name: "this note", author: copy.reportSheet.whoeverWroteIt },
};

/** Says what is wrong with a party or a person, so whoever reads it knows where to look. */
export function ReportSheet({
  target,
  id,
  visible,
  onClose,
}: {
  target: keyof typeof WHAT;
  id: string;
  visible: boolean;
  onClose: () => void;
}) {
  const userId = useMyUserId();
  const toast = useToast();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const { name: what, author } = WHAT[target];

  const send = useAction(
    async () => {
      if (!userId || !reason) return;
      await getApi().submitReport(userId, target, id, reason, details.trim() || null);
      setReason(null);
      setDetails("");
      onClose();
      toast.show("info", copy.reportSheet.reportSent, copy.reportSheet.thanksForKeepingThe);
    },
    { title: copy.reportSheet.couldntSendTheReport },
  );

  return (
    <Sheet visible={visible} onClose={onClose} label={copy.reportSheet.report(what)}>
      <ScrollView
        className="shrink"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-5"
      >
        <View className="gap-1.5">
          <AppText variant="heading">{copy.reportSheet.whatsWrong}</AppText>
          <AppText variant="caption">
            {copy.reportSheet.onlyTipsySeesThis(author)}
          </AppText>
        </View>
        <View className="flex-row flex-wrap gap-2">
          {REASONS.map(([key, label]) => (
            <Chip key={key} label={label} selected={reason === key} onPress={() => setReason(key)} />
          ))}
        </View>
        {reason ? (
          <Input
            label={copy.reportSheet.whatHappenedOptional}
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
          title={reason ? copy.reportSheet.sendReport : copy.reportSheet.pickAReason}
          size="lg"
          disabled={!reason}
          loading={send.busy}
          onPress={() => send.run()}
        />
      </ScrollView>
    </Sheet>
  );
}
