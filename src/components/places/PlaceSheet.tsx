import React, { useEffect, useRef, useState } from "react";
import { Linking, View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { AppText, Button, IconButton, Input, ListRow, Loader, Sheet } from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { AppError } from "@/services/errors";
import { useLocationStore } from "@/store/locationStore";
import { searchAddresses, type AddressSuggestion } from "@/utils/geocoding";
import { copy } from "@/copy";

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
      if (permission === "granted") throw new AppError(copy.placeSheet.isLocationSwitchedOn);
      // Refused before: only the phone's settings can change it now.
      if (denied) await Linking.openSettings();
    },
    { title: copy.placeSheet.couldntFindYou },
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
    <Sheet visible={visible} onClose={onClose} label={copy.placeSheet.whereToLookFor}>
      <View className="gap-5">
        <View className="gap-1.5">
          <AppText variant="heading">{copy.placeSheet.wheresYourNight}</AppText>
          <AppText className="text-ink-dim">
            {copy.placeSheet.yourLocationSortsParties}
          </AppText>
        </View>
        <Button
          title={denied ? copy.placeSheet.allowLocationInSettings : copy.placeSheet.useMyLocation}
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
          label={copy.placeSheet.orNameACity}
          placeholder={copy.placeSheet.thessaloniki}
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
              ? copy.placeSheet.noPlaceByThat
              : status === "failed"
                ? copy.placeSheet.theSearchIsntAnswering
                : undefined
          }
          rightSlot={
            status === "searching" ? (
              <Loader size={18} label={copy.placeSheet.searching} />
            ) : (
              <IconButton
                icon="search"
                label={copy.placeSheet.searchThisPlace}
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
              {copy.placeSheet.placesOpenstreetmapContributors}
            </AppText>
          </View>
        ) : null}
      </View>
    </Sheet>
  );
}
