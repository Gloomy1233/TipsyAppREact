import React, { useEffect, useRef, useState } from "react";
import { Linking, View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { AppText, Button, IconButton, Input, ListRow, Loader, Sheet } from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { AppError } from "@/services/errors";
import { useLocationStore } from "@/store/locationStore";
import { searchAddresses, type AddressSuggestion } from "@/utils/geocoding";

const nameOf = (hit: AddressSuggestion) => hit.label.split(",")[0]!.trim();

/**
 * Where to look for parties: around you, or in a place you name. So the app is
 * as good for someone who keeps their location to themselves, or who is
 * planning a night in another city.
 */
export function PlaceSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const denied = useLocationStore((s) => s.permission === "denied");
  const { request, choose } = useLocationStore.getState();
  const [text, setText] = useState("");
  const [hits, setHits] = useState<AddressSuggestion[]>([]);
  const [status, setStatus] = useState<"idle" | "searching" | "none" | "failed">("idle");
  const running = useRef<AbortController | null>(null);
  const ready = text.trim().length >= 3;

  useEffect(() => {
    if (visible) return;
    running.current?.abort();
    setText("");
    setHits([]);
    setStatus("idle");
  }, [visible]);

  const locate = useAction(
    async () => {
      if (await request()) return onClose();
      const { permission } = useLocationStore.getState();
      if (permission === "granted") throw new AppError("Is location switched on? Try again in a moment.");
      // Refused before: only the phone's settings can change it now.
      if (denied) await Linking.openSettings();
    },
    { title: "Couldn't find you" },
  );

  // On the button or the keyboard's search key, never while typing: the free
  // service behind it forbids that.
  const search = async () => {
    if (!ready) return;
    running.current?.abort();
    const control = new AbortController();
    running.current = control;
    setHits([]);
    setStatus("searching");
    try {
      const found = await searchAddresses(text, control.signal);
      if (control.signal.aborted) return;
      setHits(found.slice(0, 4));
      setStatus(found.length ? "idle" : "none");
    } catch {
      if (!control.signal.aborted) setStatus("failed");
    }
  };

  return (
    <Sheet visible={visible} onClose={onClose} label="Where to look for parties">
      <View className="gap-5">
        <View className="gap-1.5">
          <AppText variant="heading">Where&apos;s your night?</AppText>
          <AppText className="text-ink-dim">
            Your location sorts parties by distance. No host or guest ever sees it.
          </AppText>
        </View>
        <Button
          title={denied ? "Allow location in Settings" : "Use my location"}
          icon="place"
          size="lg"
          loading={locate.busy}
          onPress={() => locate.run()}
        />
        {locate.error ? (
          <AppText variant="caption" className="-mt-2 text-danger" accessibilityLiveRegion="polite">
            {locate.error}
          </AppText>
        ) : null}
        <Input
          label="Or name a city or area"
          placeholder="Thessaloniki"
          autoCorrect={false}
          returnKeyType="search"
          onSubmitEditing={search}
          value={text}
          onChangeText={(t) => {
            setText(t);
            setHits([]);
            setStatus("idle");
          }}
          error={
            status === "none"
              ? "No place by that name. Try the nearest city"
              : status === "failed"
                ? "The search isn't answering. Try again in a moment"
                : undefined
          }
          rightSlot={
            status === "searching" ? (
              <Loader size={18} label="Searching" />
            ) : (
              <IconButton
                icon="search"
                label="Search this place"
                look="plain"
                className="-mr-3"
                disabled={!ready}
                onPress={search}
              />
            )
          }
        />
        {hits.length > 0 ? (
          <View className="-mt-2 overflow-hidden rounded-lg border border-line">
            {hits.map((hit) => (
              <ListRow
                key={hit.id}
                left={<Icon name="place" size={22} />}
                title={nameOf(hit)}
                subtitle={hit.label.split(",").slice(1).join(",").trim()}
                onPress={() => {
                  choose({ latitude: hit.latitude, longitude: hit.longitude, name: nameOf(hit) });
                  onClose();
                }}
              />
            ))}
            <AppText variant="micro" className="px-4 pb-2.5 text-ink-dim">
              Places © OpenStreetMap contributors
            </AppText>
          </View>
        ) : null}
      </View>
    </Sheet>
  );
}
