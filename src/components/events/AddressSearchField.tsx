import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { searchAddresses, type AddressSuggestion } from "@/utils/geocoding";
import { AnimatedPressable, AppText, IconButton, Input, Loader } from "@/components/ui";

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
      ? "No match. Try the street and the city, or place the pin yourself"
      : status === "failed"
        ? "The search isn't answering. Fill in the address below and place the pin"
        : "Street and city, then tap search";

  return (
    <View>
      <Input
        label="Search address"
        placeholder="Dimitrakopoulou 88, Athens"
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
            <Loader size={18} label="Searching" />
          ) : (
            <IconButton
              icon="search"
              label="Search this address"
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
        <View className="mt-1.5 overflow-hidden rounded-lg border border-line bg-elevated">
          {results.map((item) => (
            <AnimatedPressable
              key={item.id}
              onPress={() => {
                onSelect(item);
                setQuery(item.label.slice(0, 80));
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
            Addresses © OpenStreetMap contributors
          </AppText>
        </View>
      )}
    </View>
  );
}
