import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { searchAddresses, type AddressSuggestion } from "@/utils/geocoding";
import { AnimatedPressable, AppText, IconButton, Input, Loader } from "@/components/ui";
import { copy } from "@/copy";

interface Props {
  onSelect: (suggestion: AddressSuggestion) => void;
}

/**
 * Address search. Only when asked, by the button or the keyboard's search key:
 * Nominatim, the free service behind it, forbids searching while you type.
 */
export function AddressSearchField({ onSelect }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<AddressSuggestion[]>([]);
  const [status, setStatus] = useState<"idle" | "searching" | "none" | "failed">("idle");
  const running = useRef<AbortController | null>(null);
  const ready = query.trim().length >= 3;

  useEffect(() => () => running.current?.abort(), []);

  const search = async () => {
    if (!ready) return;
    running.current?.abort();
    const control = new AbortController();
    running.current = control;
    setStatus("searching");
    setResults([]);
    try {
      const hits = await searchAddresses(query, control.signal);
      if (control.signal.aborted) return;
      setResults(hits);
      setStatus(hits.length ? "idle" : "none");
    } catch {
      if (!control.signal.aborted) setStatus("failed");
    }
  };

  const hint =
    status === "none"
      ? copy.addressSearchField.noMatchTryThe
      : status === "failed"
        ? copy.addressSearchField.theSearchIsntAnswering
        : copy.addressSearchField.streetAndCityThen;

  return (
    <View>
      <Input
        label={copy.addressSearchField.where}
        placeholder={copy.addressSearchField.dimitrakopoulou88Athens}
        value={query}
        onChangeText={(text) => {
          setQuery(text);
          setStatus("idle");
          setResults([]);
        }}
        autoCorrect={false}
        returnKeyType="search"
        onSubmitEditing={search}
        rightSlot={
          status === "searching" ? (
            <Loader size={18} label={copy.addressSearchField.searching} />
          ) : (
            <IconButton
              icon="search"
              label={copy.addressSearchField.searchThisAddress}
              look="plain"
              className="-mr-3"
              disabled={!ready}
              onPress={search}
            />
          )
        }
        hint={hint}
      />

      {results.length > 0 && (
        <View className="mt-1.5 overflow-hidden rounded-lg border border-edge bg-elevated">
          {results.map((item) => (
            <AnimatedPressable
              key={item.id}
              onPress={() => {
                onSelect(item);
                setQuery([item.address, item.areaLabel || item.city].filter(Boolean).join(", "));
                setResults([]);
              }}
              className="flex-row items-start gap-2.5 border-b border-line px-3.5 py-3"
            >
              <Icon name="place" size={20} />
              <View className="flex-1">
                <AppText variant="bodyMedium" numberOfLines={1}>
                  {item.address || item.label.split(",")[0]}
                </AppText>
                <AppText variant="caption" numberOfLines={2}>
                  {[item.areaLabel, item.postalCode, item.city].filter(Boolean).join(", ") ||
                    item.label}
                </AppText>
              </View>
            </AnimatedPressable>
          ))}
          <AppText variant="micro" className="px-3.5 py-2">
            {copy.addressSearchField.addressesOpenstreetmapContributors}
          </AppText>
        </View>
      )}
    </View>
  );
}
