import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { Search as SearchIcon } from "lucide-react-native";
import { useUserSearch } from "@/hooks/useSocial";
import { useDiscoveryEvents } from "@/hooks/useEvents";
import { useTheme } from "@/theme/ThemeProvider";
import { UserRow } from "@/components/social/UserRow";
import { EventRow } from "@/components/events/EventRow";
import {
  EmptyState,
  Header,
  Input,
  LoadError,
  RowSkeleton,
  SegmentedControl,
} from "@/components/ui";

export default function Search() {
  const { palette } = useTheme();
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"people" | "events">("people");

  const users = useUserSearch(query);
  const eventFilters = useMemo(
    () => ({ query: query || undefined, maxDistanceKm: 0 }),
    [query],
  );
  const events = useDiscoveryEvents(eventFilters);

  const showEvents = tab === "events" && query.trim().length >= 2;
  const showUsers = tab === "people" && query.trim().length >= 2;

  return (
    <View className="flex-1 bg-app">
      <Header title="Search" />
      <View className="gap-3 px-5 pb-3">
        <Input
          placeholder="People, parties, areas…"
          autoFocus
          value={query}
          onChangeText={setQuery}
          icon={<SearchIcon size={17} color={palette.inkFaint} />}
        />
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: "people", label: "People" },
            { value: "events", label: "Events" },
          ]}
        />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="px-5 pb-16"
      >
        {query.trim().length < 2 ? (
          <EmptyState
            emoji="🔍"
            title="Find your people"
            message="Search by name, handle, party title or neighborhood."
          />
        ) : showUsers ? (
          users.isLoading ? (
            <>
              <RowSkeleton />
              <RowSkeleton />
            </>
          ) : users.error ? (
            <LoadError error={users.error} onRetry={users.refetch} />
          ) : (users.data ?? []).length === 0 ? (
            <EmptyState emoji="🫥" title="No one found" />
          ) : (
            (users.data ?? []).map((u) => (
              <UserRow
                key={u.id}
                userId={u.id}
                name={u.displayName}
                handle={u.handle}
                avatarUrl={u.avatarUrl}
                verified={u.isVerified}
                subtitle={`@${u.handle} · ${u.stats.attended} parties`}
              />
            ))
          )
        ) : showEvents ? (
          events.isLoading ? (
            <>
              <RowSkeleton />
              <RowSkeleton />
            </>
          ) : events.error && events.events.length === 0 ? (
            <LoadError error={events.error} onRetry={events.refetch} />
          ) : events.events.length === 0 ? (
            <EmptyState emoji="🫧" title="No events match" />
          ) : (
            <View className="gap-3">
              {events.events.map((e) => (
                <EventRow key={e.id} event={e} />
              ))}
            </View>
          )
        ) : null}
      </ScrollView>
    </View>
  );
}
