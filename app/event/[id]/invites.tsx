import React, { useState } from "react";
import { Share, View } from "react-native";
import { InfoButton } from "@/components/explain/Explain";
import { useLocalSearchParams, useRouter } from "expo-router";
import { FlashList } from "@shopify/flash-list";
import {
  AppText,
  Badge,
  Button,
  EmptyState,
  Header,
  IconButton,
  Input,
  KeyboardSpace,
  LoadError,
  NotAvailable,
  RowSkeleton,
  SectionHeading,
  SegmentedControl,
} from "@/components/ui";
import { copy } from "@/copy";
import { useAction } from "@/hooks/useAction";
import { useEvent, useEventMembers } from "@/hooks/useEvents";
import { useSubscription } from "@/hooks/useSubscription";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import type { Invite } from "@/types/models";
import { deriveEventState, isEventHost } from "@/utils/eventState";
import { FRIEND_NAME_MAX, inviteText, prettyCode } from "@/utils/invite";

/** A host invites with codes, and sees what became of each. */
export default function Invites() {
  const { id, published } = useLocalSearchParams<{ id: string; published?: string }>();
  const router = useRouter();
  const userId = useMyUserId();
  const { event, loading, error, retry } = useEvent(id);
  const isHost = isEventHost(event, userId);
  const over = !!event && ["ended", "cancelled"].includes(deriveEventState(event));
  const { members } = useEventMembers(id, isHost);
  const invites = useSubscription<Invite[]>(isHost ? (cb, onError) => getApi().subscribeInvites(id, cb, onError) : null, [id, isHost]);
  const [name, setName] = useState("");
  const [size, setSize] = useState<"one" | "ten">("one");

  const share = (invite: Pick<Invite, "code" | "fromName">) => Share.share({ message: inviteText(event!, invite.fromName, invite.code) });
  const make = useAction(
    async () => {
      const code = await getApi().createInvite(id, name.trim() || null, size === "one" ? 1 : 10);
      setName("");
      await share({ code, fromName: event!.host.displayName });
    },
    { title: copy.namedKeys.couldntMakeAKey },
  );
  const again = useAction(share, { title: copy.common.couldntOpenThat });
  const close = useAction((code: string) => getApi().closeInvite(code), { title: copy.namedKeys.couldntSaveThat });

  if (!loading && (!event || !isHost)) {
    return <NotAvailable title={copy.door.hostOnly} message={copy.door.onlyThePeopleRunning} error={error} onRetry={retry} />;
  }

  const nameOf = (uid: string) => members.find((m) => m.userId === uid)?.user.displayName.split(" ")[0] ?? copy.namedKeys.aGuest;
  const standing = (i: Invite) =>
    [
      i.usedBy.length === 0
        ? copy.namedKeys.notUsed
        : i.maxUses === 1
          ? copy.namedKeys.usedBy(nameOf(i.usedBy[0]!))
          : copy.namedKeys.usedOf(i.usedBy.length, i.maxUses),
      i.kind === "plusOne" ? copy.namedKeys.from(i.fromName) : null,
    ]
      .filter(Boolean)
      .join(", ");

  return (
    <KeyboardSpace>
      <Header title={published ? copy.namedKeys.whosComing : copy.namedKeys.invites} subtitle={event?.title} right={<InfoButton topic="codes" />} />
      <FlashList
        data={invites.data ?? []}
        maintainVisibleContentPosition={{ disabled: true }}
        keyExtractor={(i) => i.code}
        extraData={members}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
        ListHeaderComponent={
          <View className="gap-5 pb-2 pt-1">
            {over ? null : (
              <>
                <AppText variant="caption">{copy.namedKeys.whoeverHasIt}</AppText>
                <Input
                  label={copy.namedKeys.whoIsItFor}
                  hint={copy.namedKeys.optional}
                  value={name}
                  onChangeText={setName}
                  maxLength={FRIEND_NAME_MAX}
                />
                <SegmentedControl
                  value={size}
                  onChange={setSize}
                  options={[
                    { value: "one", label: copy.namedKeys.onePerson },
                    { value: "ten", label: copy.namedKeys.upToTen },
                  ]}
                />
                <Button title={copy.namedKeys.makeAKey} icon="key" size="lg" fullWidth loading={make.busy} onPress={() => make.run()} />
              </>
            )}
            {published ? <Button title={copy.namedKeys.toTheParty} variant="secondary" size="lg" fullWidth onPress={() => router.replace(`/event/${id}`)} /> : null}
            {invites.data?.length ? <SectionHeading title={copy.namedKeys.keysYouMade} /> : null}
          </View>
        }
        renderItem={({ item }) => {
          const open = !item.closed && item.usedBy.length < item.maxUses && !over;
          return (
            <View className="flex-row items-center gap-2 border-b border-line py-3">
              <View className="flex-1">
                <AppText variant="subheading">{[prettyCode(item.code), item.label].filter(Boolean).join("  ")}</AppText>
                <AppText variant="caption">{standing(item)}</AppText>
              </View>
              {item.closed ? <Badge label={copy.namedKeys.closed} className="self-center" /> : null}
              {open ? (
                <>
                  <IconButton icon="send" look="plain" label={copy.namedKeys.shareCode(prettyCode(item.code))} onPress={() => again.run(item)} />
                  <IconButton icon="close" look="plain" label={copy.namedKeys.closeCode(prettyCode(item.code))} disabled={close.busy} onPress={() => close.run(item.code)} />
                </>
              ) : null}
            </View>
          );
        }}
        ListEmptyComponent={
          invites.error ? (
            <LoadError error={invites.error} onRetry={invites.retry} />
          ) : invites.loading || loading ? (
            <RowSkeleton />
          ) : (
            <EmptyState icon="key" title={copy.namedKeys.noKeysYet} message={copy.namedKeys.makeOneAndSend} />
          )
        }
      />
    </KeyboardSpace>
  );
}
