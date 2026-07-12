import React, { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { AlertTriangle } from "lucide-react-native";
import { useCancelEvent, useEvent, useUpdateEvent } from "@/hooks/useEvents";
import { useTheme } from "@/theme/ThemeProvider";
import {
  AppText,
  Button,
  Card,
  Header,
  Input,
  Sheet,
  Stepper,
  useToast,
} from "@/components/ui";

export default function EditEvent() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { palette } = useTheme();
  const { event, loading } = useEvent(id);
  const updateEvent = useUpdateEvent(id ?? "");
  const cancelEvent = useCancelEvent(id ?? "");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [capacity, setCapacity] = useState(30);
  const [dressCode, setDressCode] = useState("");
  const [rulesText, setRulesText] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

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

  if (loading || !event) return <View className="flex-1 bg-app" />;

  const save = async () => {
    try {
      await updateEvent.mutateAsync({
        title: title.trim(),
        description: description.trim(),
        capacity,
        dressCode: dressCode.trim() || null,
        rules: rulesText
          .split("\n")
          .map((r) => r.trim())
          .filter(Boolean),
      });
      toast.show("success", "Event updated");
      router.back();
    } catch (e) {
      toast.show("error", "Couldn't save", (e as Error).message);
    }
  };

  return (
    <View className="flex-1 bg-app">
      <Header title="Edit event" subtitle={event.title} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerClassName="gap-5 px-5 pb-24 pt-2"
        keyboardShouldPersistTaps="handled"
      >
        <Input label="Title" value={title} onChangeText={setTitle} />
        <Input
          label="Description"
          multiline
          multilineHeight={120}
          value={description}
          onChangeText={setDescription}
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
        <Input label="Dress code" value={dressCode} onChangeText={setDressCode} />
        <Input
          label="House rules · one per line"
          multiline
          multilineHeight={100}
          value={rulesText}
          onChangeText={setRulesText}
        />

        <Button
          title="Save changes"
          size="lg"
          fullWidth
          loading={updateEvent.isPending}
          onPress={save}
        />

        <Card className="gap-3 border-danger/30 p-4">
          <View className="flex-row items-center gap-2.5">
            <AlertTriangle size={18} color={palette.danger} />
            <AppText variant="subheading" className="text-danger">
              Danger zone
            </AppText>
          </View>
          <AppText variant="caption">
            Cancelling notifies every approved guest instantly. This cannot be
            undone.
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
          All {event.counts.approved} approved guests get notified immediately.
          The event stays visible as cancelled.
        </AppText>
        <View className="gap-3">
          <Button
            title="Yes, cancel the event"
            variant="danger"
            size="lg"
            fullWidth
            loading={cancelEvent.isPending}
            onPress={() =>
              cancelEvent.mutate(undefined, {
                onSuccess: () => {
                  setConfirmCancel(false);
                  toast.show("info", "Event cancelled");
                  router.back();
                },
              })
            }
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
    </View>
  );
}
