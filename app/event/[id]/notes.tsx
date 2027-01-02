import React, { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { FlashList } from "@shopify/flash-list";
import { ReportSheet } from "@/components/social/ReportSheet";
import { UserRow } from "@/components/social/UserRow";
import { AppText, Button, Card, Dialog, EmptyState, Header, IconButton, LoadError, Menu, NotAvailable, RowSkeleton } from "@/components/ui";
import { copy } from "@/copy";
import { useAction } from "@/hooks/useAction";
import { useEvent } from "@/hooks/useEvents";
import { useBlock } from "@/hooks/useSocial";
import { useSubscription } from "@/hooks/useSubscription";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import type { FarewellNote } from "@/types/models";
import { isEventHost } from "@/utils/eventState";

function Note({ eventId, note }: { eventId: string; note: FarewellNote }) {
  const router = useRouter();
  const userId = useMyUserId();
  const block = useBlock();
  const [reporting, setReporting] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [more, setMore] = useState(false);
  const name = note.user.displayName.split(" ")[0]!;
  // Only an answer opens a chat between the two.
  const answer = useAction(
    async () => {
      const chatId = await getApi().ensureDmChat(userId!, note.userId);
      await getApi().sendMessage(userId!, { chatId, text: copy.ending.gladYouCame });
      await getApi().markNoteAnswered(eventId, note.userId);
      router.push(`/chat/${chatId}`);
    },
    { title: copy.ending.couldntAnswer },
  );
  const remove = useAction(() => getApi().deleteFarewellNote(eventId, note.userId), { title: copy.ending.couldntSave });
  const shut = useAction(
    async () => {
      await block.mutateAsync({ id: note.userId, block: true });
      await getApi().deleteFarewellNote(eventId, note.userId);
      setBlocking(false);
    },
    { title: copy.ending.couldntSave },
  );
  return (
    <Card className="mb-3 gap-3 p-4">
      <UserRow userId={note.userId} name={note.user.displayName} avatarUrl={note.user.avatarUrl} subtitle={`@${note.user.handle}`} />
      <AppText>{note.note}</AppText>
      <View className="flex-row flex-wrap items-center gap-2">
        <Button
          title={note.answeredAt ? copy.ending.youAnswered : copy.ending.answerWith(copy.ending.gladYouCame)}
          icon={note.answeredAt ? "check" : "send"}
          size="sm"
          variant="secondary"
          className="grow"
          disabled={!!note.answeredAt}
          isStatus={!!note.answeredAt}
          loading={answer.busy}
          onPress={() => answer.run()}
        />
        <IconButton icon="more" look="plain" label={copy.door.moreAbout(name)} loading={remove.busy} onPress={() => setMore(true)} />
      </View>
      <Menu
        visible={more}
        onClose={() => setMore(false)}
        label={copy.door.moreAbout(name)}
        items={[
          { icon: "remove", title: copy.ending.removeTheNote(name), subtitle: copy.ending.onlyForYou, onPress: () => remove.run() },
          { icon: "flag", title: copy.ending.reportTheNote(name), onPress: () => setReporting(true) },
          { icon: "hide", title: copy.ending.block(name), subtitle: copy.ending.whatBlockingDoes, danger: true, onPress: () => setBlocking(true) },
        ]}
      />
      <ReportSheet target="note" id={`${eventId}_${note.userId}`} visible={reporting} onClose={() => setReporting(false)} />
      <Dialog
        visible={blocking}
        onClose={() => setBlocking(false)}
        icon="hide"
        title={copy.ending.askBlock(name)}
        message={copy.ending.whatBlockingDoes}
        confirmTitle={copy.ending.block(name)}
        onConfirm={() => shut.run()}
        danger
        loading={shut.busy}
        error={shut.error}
        closeTitle={copy.door.notNow}
      />
    </Card>
  );
}

/** What guests wrote when they left. It all arrives at once, in the morning. */
export default function Notes() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = useMyUserId();
  const { event, loading, error, retry } = useEvent(id);
  const isHost = isEventHost(event, userId);
  const notes = useSubscription<FarewellNote[]>(isHost ? (cb, onError) => getApi().subscribeFarewellNotes(id, cb, onError) : null, [id, isHost]);
  if (!loading && !isHost) return <NotAvailable title={copy.door.hostOnly} message={copy.door.onlyThePeopleRunning} error={error} onRetry={retry} />;
  return (
    <View className="flex-1 bg-app">
      <Header title={copy.ending.thankYous} subtitle={event?.title} />
      <FlashList
        data={notes.data ?? []}
        maintainVisibleContentPosition={{ disabled: true }}
        keyExtractor={(n) => n.userId}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40, paddingTop: 4 }}
        renderItem={({ item }) => <Note eventId={id} note={item} />}
        ListEmptyComponent={
          notes.error ? (
            <LoadError error={notes.error} onRetry={notes.retry} />
          ) : loading || notes.loading ? (
            <RowSkeleton />
          ) : (
            <EmptyState icon="heart" title={copy.ending.noNotesYet} message={copy.ending.theyArriveAtEleven} />
          )
        }
      />
    </View>
  );
}
