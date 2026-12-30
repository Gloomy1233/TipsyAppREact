import React, { useEffect, useState } from "react";
import { Alert, ScrollView, View } from "react-native";
import { usePreventRemove } from "@react-navigation/native";
import { useLocalSearchParams, useNavigation } from "expo-router";
import { AlertTriangle } from "lucide-react-native";
import { useCancelEvent, useEvent, useUpdateEvent } from "@/hooks/useEvents";
import { useAction } from "@/hooks/useAction";
import { useMyUserId } from "@/store/authStore";
import { goBack } from "@/utils/goBack";
import { useTheme } from "@/theme/ThemeProvider";
import { LIMITS, linesOf } from "@/utils/eventDraft";
import { deriveEventState, isEventHost } from "@/utils/eventState";
import { pluralize } from "@/utils/format";
import {
  AppText,
  Button,
  Card,
  Header,
  Input,
  KeyboardSpace,
  NotAvailable,
  Sheet,
  Skeleton,
  Stepper,
  useToast,
} from "@/components/ui";

export default function EditEvent() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const { palette } = useTheme();
  const navigation = useNavigation();
  const userId = useMyUserId();
  const { event, loading, error, retry } = useEvent(id);
  const updateEvent = useUpdateEvent(id ?? "");
  const cancelEvent = useCancelEvent(id ?? "");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [capacity, setCapacity] = useState(30);
  const [dressCode, setDressCode] = useState("");
  const [rulesText, setRulesText] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (event && !hydrated) {
      setTitle(event.title);
      setDescription(event.description);
      setCapacity(event.capacity);
      setDressCode(event.dressCode ?? "");
      setRulesText(event.rules.join("\n"));
      setHydrated(true);
    }
  }, [event, hydrated]);

  const changed =
    hydrated &&
    !!event &&
    !saved &&
    (title !== event.title ||
      description !== event.description ||
      capacity !== event.capacity ||
      dressCode !== (event.dressCode ?? "") ||
      linesOf(rulesText).join("\n") !== event.rules.join("\n"));

  usePreventRemove(changed, ({ data }) =>
    Alert.alert("Leave without saving?", "Your changes to this party will be lost.", [
      { text: "Keep editing", style: "cancel" },
      { text: "Leave", style: "destructive", onPress: () => navigation.dispatch(data.action) },
    ]),
  );
  // Once `saved` has switched the question off.
  useEffect(() => {
    if (saved) goBack();
  }, [saved]);

  const save = useAction(
    async () => {
      await updateEvent.mutateAsync({
        title: title.trim(),
        description: description.trim(),
        capacity,
        dressCode: dressCode.trim() || null,
        rules: linesOf(rulesText),
      });
      toast.show("success", "Event updated");
      setSaved(true);
    },
    { title: "Couldn't save" },
  );
  const cancel = useAction(
    async () => {
      await cancelEvent.mutateAsync();
      setConfirmCancel(false);
      toast.show("info", "Event cancelled");
      setSaved(true);
    },
    { title: "Couldn't cancel it" },
  );

  if (loading && !event) {
    return (
      <View className="flex-1 bg-app">
        <Header title="Edit event" />
        <View className="gap-5 px-5 pt-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-32 w-full" />
        </View>
      </View>
    );
  }
  if (!event || !isEventHost(event, userId)) {
    return (
      <NotAvailable
        title="Host only"
        message="Only the people running this party can change it."
        error={error}
        onRetry={retry}
      />
    );
  }
  if (["ended", "cancelled"].includes(deriveEventState(event))) {
    return (
      <NotAvailable
        title="This one's closed"
        message="A party that is over or cancelled stays as it was."
      />
    );
  }

  const problem =
    title.trim().length < 4
      ? "Give it a title of at least 4 letters"
      : description.trim().length < 20
        ? "Tell guests a bit more, at least 20 characters"
        : null;

  return (
    <KeyboardSpace>
      <Header title="Edit event" subtitle={event.title} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerClassName="gap-5 px-5 pb-24 pt-2"
        keyboardShouldPersistTaps="handled"
      >
        <Input label="Title" value={title} onChangeText={setTitle} maxLength={LIMITS.title} />
        <Input
          label="Description"
          multiline
          multilineHeight={120}
          value={description}
          onChangeText={setDescription}
          maxLength={LIMITS.description}
        />
        <View className="flex-row items-center justify-between">
          <View>
            <AppText variant="bodyMedium">Capacity</AppText>
            <AppText variant="caption">
              {event.counts.approved} already approved
            </AppText>
          </View>
          <Stepper
            value={capacity}
            onChange={setCapacity}
            min={Math.max(2, event.counts.approved)}
            max={500}
            step={5}
          />
        </View>
        <Input
          label="Dress code"
          value={dressCode}
          onChangeText={setDressCode}
          maxLength={LIMITS.dressCode}
        />
        <Input
          label="House rules · one per line"
          multiline
          multilineHeight={100}
          value={rulesText}
          onChangeText={setRulesText}
          maxLength={LIMITS.rules}
        />

        {problem && (
          <AppText variant="caption" className="text-warning">
            {problem}
          </AppText>
        )}
        <Button
          title="Save changes"
          size="lg"
          fullWidth
          disabled={!!problem || !changed}
          loading={save.busy}
          onPress={() => save.run()}
        />

        <Card className="gap-3 border-danger/30 p-4">
          <View className="flex-row items-center gap-2.5">
            <AlertTriangle size={18} color={palette.danger} />
            <AppText variant="subheading" className="text-danger">
              Danger zone
            </AppText>
          </View>
          <AppText variant="caption">
            Every guest gets a message right away, and you can&apos;t bring the party back.
          </AppText>
          <Button
            title="Cancel event"
            variant="danger"
            fullWidth
            onPress={() => setConfirmCancel(true)}
          />
        </Card>
      </ScrollView>

      <Sheet visible={confirmCancel} onClose={() => setConfirmCancel(false)}>
        <AppText variant="heading" className="mb-2">
          Cancel {event.title}?
        </AppText>
        <AppText variant="caption" className="mb-6">
          {pluralize(Math.max(0, event.counts.approved - 1), "guest")} will hear about it. The party
          stays visible as cancelled.
        </AppText>
        <View className="gap-3">
          <Button
            title="Yes, cancel the event"
            variant="danger"
            size="lg"
            fullWidth
            loading={cancel.busy}
            onPress={() => cancel.run()}
          />
          <Button
            title="Keep the party on"
            variant="secondary"
            size="lg"
            fullWidth
            onPress={() => setConfirmCancel(false)}
          />
        </View>
      </Sheet>
    </KeyboardSpace>
  );
}
