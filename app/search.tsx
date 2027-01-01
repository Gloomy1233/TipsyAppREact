import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { FlashList } from "@shopify/flash-list";
import { EventRow } from "@/components/events/EventRow";
import { UserRow } from "@/components/social/UserRow";
import {
  AppText,
  EmptyState,
  Header,
  IconButton,
  Input,
  ListRow,
  LoadError,
  RowSkeleton,
  SectionHeading,
  PageTabs,
} from "@/components/ui";
import { useDiscoveryEvents } from "@/hooks/useEvents";
import { useOpenDm } from "@/hooks/useOpenChat";
import { useFriendships, useUserSearch } from "@/hooks/useSocial";
import { useMyUserId } from "@/store/authStore";
import { cleanCode } from "@/services/api/checks";
import { looksLikeCode, prettyCode } from "@/utils/invite";
import type { TipsyEvent } from "@/types/models";
import { copy } from "@/copy";

/** Fewer letters match half the city. */
const ENOUGH = 2;

interface Person {
  id: string;
  name: string;
  avatarUrl: string | null;
  subtitle: string;
  verified?: boolean;
}
type Row = { type: "person"; key: string; person: Person } | { type: "event"; key: string; event: TipsyEvent };

function PersonRow({ person }: { person: Person }) {
  const myId = useMyUserId();
  const openDm = useOpenDm();
  return (
    <UserRow
      userId={person.id}
      name={person.name}
      avatarUrl={person.avatarUrl}
      subtitle={person.subtitle}
      verified={person.verified}
      right={
        person.id === myId ? undefined : (
          <IconButton
            icon="chats"
            label={copy.search.message(person.name)}
            loading={openDm.busy}
            onPress={() => openDm.run(person.id)}
          />
        )
      }
    />
  );
}

/** People and parties by name. Before anything is typed: the friends you already have. */
export default function Search() {
  const myId = useMyUserId();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"people" | "parties">("people");
  const text = query.trim();
  const searching = text.length >= ENOUGH;

  const users = useUserSearch(query);
  const filters = useMemo(() => ({ query: text || undefined, maxDistanceKm: 0 }), [text]);
  const parties = useDiscoveryEvents(filters);
  const { accepted } = useFriendships();
  const shown = tab === "people" ? users : parties;

  const rows = useMemo<Row[]>(() => {
    if (tab === "parties") {
      return searching ? parties.events.map((event) => ({ type: "event", key: event.id, event })) : [];
    }
    const people: Person[] = searching
      ? (users.data ?? []).map((u) => ({
          id: u.id,
          name: u.displayName,
          avatarUrl: u.avatarUrl,
          verified: u.isVerified,
          subtitle: copy.search.handleAndParties(u.handle, u.stats.attended),
        }))
      : accepted.map((f) => {
          const id = f.userIds.find((x) => x !== myId)!;
          const other = f.users[id];
          return {
            id,
            name: other?.displayName ?? "Someone",
            avatarUrl: other?.avatarUrl ?? null,
            subtitle: other ? `@${other.handle}` : "",
          };
        });
    return people.map((person) => ({ type: "person", key: person.id, person }));
  }, [tab, searching, parties.events, users.data, accepted, myId]);

  return (
    <View className="flex-1 bg-app">
      <Header title={copy.search.search} />
      <View className="gap-3 px-5 pb-2">
        <Input
          accessibilityLabel={copy.search.searchPeopleAndParties}
          placeholder={tab === "people" ? copy.search.aNameOrHandle : copy.search.aPartyOrAn}
          autoFocus
          autoCorrect={false}
          returnKeyType="search"
          value={query}
          onChangeText={setQuery}
          icon="search"
          rightSlot={
            query ? (
              <IconButton
                icon="close"
                label={copy.search.clearTheSearch}
                look="plain"
                size={40}
                className="-mr-2"
                onPress={() => setQuery("")}
              />
            ) : undefined
          }
        />
        <PageTabs
          value={tab}
          onChange={setTab}
          options={[
            { value: "people", label: copy.common.people, icon: "people" },
            { value: "parties", label: copy.search.parties, icon: "party" },
          ]}
        />
        {looksLikeCode(text) ? (
          <ListRow
            icon="key"
            title={copy.namedKeys.isACode(prettyCode(cleanCode(text)))}
            chevron
            className="px-0"
            onPress={() => router.push(`/invite/${cleanCode(text)}`)}
          />
        ) : null}
      </View>
      <FlashList
        data={rows}
        maintainVisibleContentPosition={{ disabled: true }}
        keyExtractor={(row) => row.key}
        getItemType={(row) => row.type}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <View className="px-5">
            {item.type === "person" ? <PersonRow person={item.person} /> : <EventRow event={item.event} />}
          </View>
        )}
        ListHeaderComponent={
          rows.length === 0 ? null : searching ? (
            <AppText variant="caption" accessibilityLiveRegion="polite" className="px-5 pb-1 pt-2">
              {tab === "people"
                ? copy.common.countPeople(rows.length)
                : copy.search.countParties(rows.length)}
            </AppText>
          ) : (
            <SectionHeading title={copy.search.yourFriends} className="px-5 pb-1 pt-3" />
          )
        }
        ListEmptyComponent={
          !searching ? (
            <EmptyState
              icon="search"
              title={tab === "people" ? copy.search.whoAreYouLooking : copy.search.heardOfAParty}
              message={
                tab === "people"
                  ? copy.search.twoLettersOfTheir
                  : copy.search.searchByItsName
              }
            />
          ) : shown.error ? (
            <LoadError error={shown.error} onRetry={shown.refetch} />
          ) : shown.isLoading ? (
            <View className="px-5">
              <RowSkeleton />
              <RowSkeleton />
            </View>
          ) : (
            <EmptyState
              icon={tab === "people" ? "person" : "party"}
              title={copy.search.nothingFor(text)}
              message={
                tab === "people"
                  ? copy.search.checkTheSpellingOr
                  : copy.search.itMayBeOver
              }
            />
          )
        }
        contentContainerStyle={{ paddingBottom: 48 }}
      />
    </View>
  );
}
