import React from "react";
import { View } from "react-native";
import { UserRow } from "@/components/social/UserRow";
import { AppText, Badge, Button, Card, SectionHeading } from "@/components/ui";
import { copy } from "@/copy";
import { useAction } from "@/hooks/useAction";
import { useFriendships } from "@/hooks/useSocial";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import { boardOf, peopleMet } from "@/utils/meet";
import type { Meet, MeetStreet } from "@/utils/meetRoom";

/** Whom I met tonight, and the one thing to do with it: stay in touch. Only I see this. */
export function PeopleMet({ meets }: { meets: Meet[] }) {
  const userId = useMyUserId();
  const { friendships } = useFriendships();
  const words = copy.meet.people;
  const people = userId ? peopleMet(meets, userId) : [];
  if (!userId || people.length === 0) return null;
  return (
    <View className="gap-2">
      <SectionHeading title={words.title} icon="people" />
      <AppText variant="caption">{words.note}</AppText>
      {people.map((p) => {
        const friendship = friendships.find((f) => f.userIds.includes(p.id));
        return (
          <UserRow
            key={p.id}
            userId={p.id}
            name={p.name || copy.meet.someone}
            avatarUrl={p.avatarUrl}
            subtitle={words.how[p.how]}
            right={
              friendship?.status === "accepted" ? (
                <Badge className="self-center" label={words.friends} tone="success" />
              ) : friendship?.requestedBy === userId ? (
                <Badge className="self-center" label={words.asked} tone="neutral" />
              ) : (
                <BeFriends userId={userId} otherId={p.id} requestId={friendship?.id} />
              )
            }
          />
        );
      })}
    </View>
  );
}

function BeFriends({ userId, otherId, requestId }: { userId: string; otherId: string; /** They asked already. */ requestId?: string }) {
  const words = copy.meet.people;
  const ask = useAction(
    () => (requestId ? getApi().respondFriendRequest(requestId, true) : getApi().sendFriendRequest(userId, otherId)),
    { title: copy.meet.failed },
  );
  return <Button title={requestId ? words.answer : words.add} size="sm" variant="secondary" loading={ask.busy} onPress={() => ask.run()} />;
}

/** Who met the most people. Five names and mine: nobody is last. */
export function Board({ street, userId }: { street: MeetStreet; userId: string }) {
  const rows = boardOf(street, userId);
  const words = copy.meet.board;
  if (rows.length < 2) return null;
  return (
    <View className="gap-3">
      <SectionHeading title={words.title} icon="trophy" />
      <Card className="gap-1 p-2">
        {rows.map((row) => {
          const mine = row.userId === userId;
          return (
            <View key={row.userId} className={mine ? "flex-row items-center gap-3 rounded-md bg-sunken px-3 py-2.5" : "flex-row items-center gap-3 px-3 py-2.5"} accessible>
              <AppText variant="bodySemibold" className="w-7 text-ink-dim">
                {row.place}
              </AppText>
              <AppText variant={mine ? "bodySemibold" : "body"} className="flex-1" numberOfLines={1}>
                {mine ? words.me : row.name}
              </AppText>
              <AppText variant="captionMedium">{words.lights(row.lights)}</AppText>
            </View>
          );
        })}
      </Card>
    </View>
  );
}
