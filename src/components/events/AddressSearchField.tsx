import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { MapPinned, Search } from "lucide-react-native";
import {
  searchAddresses,
  type AddressSuggestion,
} from "@/utils/geocoding";
import type { GeoPointLite } from "@/types/models";
import { useTheme } from "@/theme/ThemeProvider";
import {
  AnimatedPressable,
  AppText,
  Input,
} from "@/components/ui";

interface Props {
  near?: GeoPointLite | null;
  onSelect: (suggestion: AddressSuggestion) => void;
}

/** Effod-style address search with a suggestion dropdown. */
export function AddressSearchField({ near, onSelect }: Props) {
  const { palette } = useTheme();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<AddressSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const { latitude, longitude } = near ?? {};

  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) {
      setResults([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const timer = setTimeout(async () => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      try {
        const hits = await searchAddresses(
          q,
          latitude != null && longitude != null ? { latitude, longitude } : undefined,
          ctrl.signal,
        );
        if (!ctrl.signal.aborted) {
          setResults(hits);
          setOpen(true);
        }
      } catch {
        if (!ctrl.signal.aborted) setResults([]);
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 450);

    return () => {
      clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [query, latitude, longitude]);

  return (
    <View className="z-20">
      <Input
        label="Search address"
        placeholder="Start typing a street or venue…"
        value={query}
        onChangeText={(t) => {
          setQuery(t);
          setOpen(true);
        }}
        onFocus={() => results.length > 0 && setOpen(true)}
        autoCorrect={false}
        icon={<Search size={17} color={palette.inkFaint} />}
        rightSlot={
          loading ? <ActivityIndicator size="small" color={palette.brand} /> : null
        }
        hint="Pick a suggestion or fill the fields below by hand"
      />

      {open && results.length > 0 && (
        <View className="mt-1.5 overflow-hidden rounded-lg border border-line bg-elevated">
          {results.map((item, index) => (
            <AnimatedPressable
              key={item.id}
              onPress={() => {
                onSelect(item);
                setQuery(item.label);
                setOpen(false);
              }}
              className={`flex-row items-start gap-2.5 px-3.5 py-3 ${
                index < results.length - 1 ? "border-b border-line" : ""
              }`}
            >
              <MapPinned size={16} color={palette.brand} style={{ marginTop: 2 }} />
              <View className="flex-1">
                <AppText variant="bodyMedium" numberOfLines={1}>
                  {item.address || item.label.split(",")[0]}
                </AppText>
                <AppText variant="micro" numberOfLines={2}>
                  {[item.areaLabel, item.postalCode, item.city]
                    .filter(Boolean)
                    .join(" · ") || item.label}
                </AppText>
              </View>
            </AnimatedPressable>
          ))}
        </View>
      )}
    </View>
  );
}
