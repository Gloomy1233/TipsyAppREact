import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { UserRow } from "@/components/social/UserRow";
import { AppText, Badge, Button, ShowMore, useToast } from "@/components/ui";
import { copy } from "@/copy";
import { useAction } from "@/hooks/useAction";
import { useFriendships } from "@/hooks/useSocial";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import type { EventMember, TipsyEvent } from "@/types/models";
import { inviteText } from "@/utils/invite";

/** Friends on Tipsy get their code as a message, with one tap each. Who is in already isn't asked again. */
export function FriendInvites({ event, members }: { event: TipsyEvent; members: EventMember[] }) {
  const userId = useMyUserId();
  const toast = useToast();
  const { accepted } = useFriendships();
  const [sent, setSent] = useState<readonly string[]>([]);
  const friends = useMemo(() => {
    const inside = new Set(members.map((m) => m.userId));
    return accepted.flatMap((f) => {
      const id = f.userIds.find((u) => u !== userId);
      const user = id ? f.users[id] : undefined;
      return id && user && !inside.has(id) ? [{ id, user }] : [];
    });
  }, [accepted, members, userId]);
  const invite = useAction(
    async (friendId: string, name: string) => {
      const api = getApi();
      const code = await api.createInvite(event.id, name.split(" ")[0]!.slice(0, 24), 1);
      const chatId = await api.ensureDmChat(userId!, friendId);
      await api.sendMessage(userId!, { chatId, text: inviteText(event, event.host.displayName, code) });
      setSent((ids) => [...ids, friendId]);
      toast.show("success", copy.codeCard.friendHasIt(name.split(" ")[0]!));
    },
    { title: copy.codeCard.couldntInvite },
  );
  const [busy, setBusy] = useState<string | null>(null);
  if (friends.length === 0) return null;
  return (
    <View className="gap-1">
      <AppText variant="heading">{copy.codeCard.yourFriends}</AppText>
      <AppText variant="caption" className="pb-1">
        {copy.codeCard.oneTapEach}
      </AppText>
      <ShowMore items={friends} first={4}>
        {(shown) =>
          shown.map(({ id, user }) => (
            <UserRow
              key={id}
              userId={id}
              name={user.displayName}
              avatarUrl={user.avatarUrl}
              subtitle={`@${user.handle}`}
              right={
                sent.includes(id) ? (
                  <Badge label={copy.codeCard.sent} icon="check" tone="success" className="self-center" />
                ) : (
                  <Button
                    title={copy.codeCard.invite}
                    accessibilityLabel={copy.codeCard.inviteThem(user.displayName)}
                    variant="secondary"
                    size="sm"
                    className="self-center"
                    loading={busy === id}
                    disabled={invite.busy && busy !== id}
                    onPress={async () => {
                      setBusy(id);
                      await invite.run(id, user.displayName);
                      setBusy(null);
                    }}
                  />
                )
              }
            />
          ))
        }
      </ShowMore>
    </View>
  );
}
