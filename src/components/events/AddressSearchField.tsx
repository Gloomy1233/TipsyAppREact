import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { MapPinned, Search } from "lucide-react-native";
import { searchAddresses, type AddressSuggestion } from "@/utils/geocoding";
import { useTheme } from "@/theme/ThemeProvider";
import { AnimatedPressable, AppText, Input } from "@/components/ui";

interface Props {
  onSelect: (suggestion: AddressSuggestion) => void;
}

/**
 * Address search. Only when asked, by the button or the keyboard's search key:
 * Nominatim, the free service behind it, forbids searching while you type.
 */
export function AddressSearchField({ onSelect }: Props) {
  const { palette } = useTheme();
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
            <ActivityIndicator size="small" color={palette.brand} />
          ) : (
            <AnimatedPressable
              accessibilityRole="button"
              accessibilityLabel="Search this address"
              disabled={!ready}
              hitSlop={14}
              onPress={search}
            >
              <Search size={19} color={ready ? palette.brand : palette.inkFaint} />
            </AnimatedPressable>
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
              <MapPinned size={16} color={palette.brand} style={{ marginTop: 2 }} />
              <View className="flex-1">
                <AppText variant="bodyMedium" numberOfLines={1}>
                  {item.address || item.label.split(",")[0]}
                </AppText>
                <AppText variant="micro" numberOfLines={2}>
                  {[item.areaLabel, item.postalCode, item.city].filter(Boolean).join(" · ") ||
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
