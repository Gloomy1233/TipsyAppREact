import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { FlashList } from "@shopify/flash-list";
import { useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EventRow } from "@/components/events/EventRow";
import { ClockFade, ProfileCover, StatRow, Traits } from "@/components/social/ProfileParts";
import { ReportSheet } from "@/components/social/ReportSheet";
import {
  AppText,
  Button,
  Dialog,
  IconButton,
  LoadError,
  Menu,
  NotAvailable,
  RowSkeleton,
  SectionHeading,
  Skeleton,
  useToast,
} from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { useHostedEvents } from "@/hooks/useEvents";
import { useOpenDm } from "@/hooks/useOpenChat";
import {
  useBlock,
  useBlocked,
  useFriendshipWith,
  useProfile,
  useRemoveFriend,
  useRespondFriendRequest,
  useSendFriendRequest,
} from "@/hooks/useSocial";
import { useMyUserId } from "@/store/authStore";
import type { UserProfile } from "@/types/models";
import { deriveEventState } from "@/utils/eventState";
import { goBack } from "@/utils/goBack";
import { copy } from "@/copy";

const firstName = (p: UserProfile) => p.displayName.split(" ")[0];

/** What we are to each other, and the one thing to do about it. */
function Together({ profile, onMessage, opening }: { profile: UserProfile; onMessage: () => void; opening: boolean }) {
  const toast = useToast();
  const { status, friendship } = useFriendshipWith(profile.id);
  const ask = useSendFriendRequest();
  const respond = useRespondFriendRequest();
  const end = useRemoveFriend();

  const befriend = useAction(async () => {
    await ask.mutateAsync(profile.id);
    toast.show("success", copy.person.asked, copy.person.youreFriendsOnceSays(firstName(profile)));
  });
  const accept = useAction(async () => {
    await respond.mutateAsync({ id: friendship!.id, accept: true });
    toast.show("success", copy.person.youAndAreFriends(firstName(profile)));
  });
  const withdraw = useAction(() => end.mutateAsync(friendship!.id));

  const message = (
    <Button
      title={copy.common.message}
      variant="secondary"
      icon="chats"
      className="flex-1 px-2"
      loading={opening}
      onPress={onMessage}
    />
  );
  if (status === "incoming") {
    return (
      <View className="flex-row gap-2.5">
        <Button
          title={copy.common.beFriends}
          icon="check"
          variant="success"
          haptic="success"
          className="flex-1 px-2"
          loading={accept.busy}
          onPress={() => accept.run()}
        />
        {message}
      </View>
    );
  }
  if (status === "requested") {
    return (
      <View className="flex-row gap-2.5">
        <Button
          title={copy.person.takeBackRequest}
          variant="secondary"
          className="flex-1 px-2"
          loading={withdraw.busy}
          onPress={() => withdraw.run()}
        />
        {message}
      </View>
    );
  }
  return (
    <View className="flex-row gap-2.5">
      {/* They said no to requests: a button would only be refused. */}
      {status === "none" && profile.settings.allowFriendRequests ? (
        <Button
          title={copy.person.addFriend}
          icon="addPerson"
          className="flex-1 px-2"
          loading={befriend.busy}
          onPress={() => befriend.run()}
        />
      ) : null}
      {message}
    </View>
  );
}

/** Someone else, or me as others see me. */
export default function UserProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const isMe = useMyUserId() === id;

  const { profile, loading, error, retry } = useProfile(id);
  const hosted = useHostedEvents(id);
  const { status, friendship } = useFriendshipWith(id);
  const { blocked } = useBlocked();
  const isBlocked = blocked.some((b) => b.userId === id);
  const openDm = useOpenDm();
  const block = useBlock();
  const removeFriend = useRemoveFriend();

  const [menu, setMenu] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [question, setQuestion] = useState<"block" | "unfriend" | null>(null);

  const ahead = useMemo(
    () =>
      (hosted.data ?? [])
        .filter((e) => !["ended", "cancelled"].includes(deriveEventState(e)))
        .sort((a, b) => a.startsAt - b.startsAt),
    [hosted.data],
  );

  const setBlocked = useAction(async (on: boolean) => {
    await block.mutateAsync({ id, block: on });
    setQuestion(null);
    toast.show("info", on ? copy.person.blockedTheyArentTold : copy.person.unblocked);
  });
  const unfriend = useAction(async () => {
    if (friendship) await removeFriend.mutateAsync(friendship.id);
    setQuestion(null);
  });

  if (loading && !profile) {
    return (
      <View
        // Its own view: Android would keep the label on the loaded screen, and read out nothing else.
        key="loading"
        accessible
        accessibilityLabel={copy.person.loadingAProfile}
        className="flex-1 items-center bg-app px-5"
        style={{ paddingTop: insets.top + 180 }}
      >
        <Skeleton className="h-[100px] w-[100px] rounded-full" />
        <Skeleton className="mt-4 h-8 w-1/2" />
        <Skeleton className="mt-6 h-20 w-full" />
      </View>
    );
  }
  if (!profile) {
    return (
      <NotAvailable
        title={copy.person.nobodyHere}
        message={copy.person.theyLeftOrThe}
        error={error}
        onRetry={retry}
      />
    );
  }

  const name = firstName(profile);
  const { stats } = profile;
  const note = isBlocked
    ? copy.person.youBlockedThem
    : isMe
      ? copy.person.thisIsHowOthers
      : { friends: copy.person.youreFriends, requested: copy.person.waitingForSYes(name), incoming: copy.person.wantsToBeFriends(name), none: null }[status];

  const top = (
    <View>
      <ProfileCover profile={profile} note={note}>
        <IconButton icon="back" label={copy.common.back} look="glass" onPress={goBack} />
        {isMe ? null : (
          <IconButton icon="more" label={copy.person.moreAbout(name)} look="glass" onPress={() => setMenu(true)} />
        )}
      </ProfileCover>
      <View className="gap-6 px-5 pt-6">
        {isBlocked ? (
          <View className="gap-4">
            <AppText variant="caption" className="text-center">
              {copy.person.youDontSeeEach}
            </AppText>
            <Button
              title={copy.person.unblock}
              variant="secondary"
              loading={setBlocked.busy}
              onPress={() => setBlocked.run(false)}
            />
          </View>
        ) : (
          <>
            {isMe ? null : (
              <Together profile={profile} onMessage={() => openDm.run(profile.id)} opening={openDm.busy} />
            )}
            <Traits profile={profile} />
            <StatRow
              stats={[
                { label: copy.person.hosted, value: stats.hosted },
                { label: copy.person.beenTo, value: stats.attended },
                ...(stats.ratingCount > 0
                  ? [{ label: copy.person.asAHost, value: stats.rating, rating: true }]
                  : []),
              ]}
            />
            <SectionHeading title={copy.person.hostingNext} className="pb-1 pt-2" />
          </>
        )}
      </View>
    </View>
  );

  return (
    <View className="flex-1 bg-app">
      <FlashList
        data={isBlocked ? [] : ahead}
        maintainVisibleContentPosition={{ disabled: true }}
        keyExtractor={(e) => e.id}
        renderItem={({ item }) => (
          <View className="px-5 py-1">
            <EventRow event={item} />
          </View>
        )}
        ListHeaderComponent={top}
        ListEmptyComponent={
          isBlocked ? null : hosted.error ? (
            <LoadError error={hosted.error} onRetry={hosted.refetch} />
          ) : hosted.isLoading ? (
            <View className="px-5">
              <RowSkeleton />
            </View>
          ) : (
            <AppText variant="caption" className="px-5 pt-1">
              {isMe ? copy.person.nothingPlanned : copy.person.hasNothingPlannedThat(name)}
            </AppText>
          )
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
      />
      <ClockFade />

      <Menu
        visible={menu}
        onClose={() => setMenu(false)}
        label={copy.person.moreAbout(name)}
        items={[
          status === "friends" && {
            icon: "minus",
            title: copy.person.endFriendship,
            onPress: () => setQuestion("unfriend"),
          },
          {
            icon: "flag",
            title: copy.person.report(name),
            subtitle: copy.common.onlyTipsySeesIt,
            onPress: () => setReporting(true),
          },
          !isBlocked && {
            icon: "hide",
            title: copy.person.block(name),
            subtitle: copy.person.theyArentTold,
            danger: true,
            onPress: () => setQuestion("block"),
          },
        ]}
      />
      <Dialog
        visible={question === "unfriend"}
        onClose={() => setQuestion(null)}
        icon="people"
        title={copy.person.endYourFriendshipWith(name)}
        message={copy.person.theyArentToldTo}
        confirmTitle={copy.person.endFriendship}
        onConfirm={() => unfriend.run()}
        danger
        loading={unfriend.busy}
        error={unfriend.error}
        closeTitle={copy.person.stayFriends}
      />
      <Dialog
        visible={question === "block"}
        onClose={() => setQuestion(null)}
        icon="hide"
        title={copy.person.askBlock(name)}
        message={copy.person.youWontSeeEach}
        confirmTitle={copy.person.block(name)}
        onConfirm={() => setBlocked.run(true)}
        danger
        loading={setBlocked.busy}
        error={setBlocked.error}
        closeTitle={copy.person.notNow}
      />
      <ReportSheet
        target="user"
        id={profile.id}
        visible={reporting}
        onClose={() => setReporting(false)}
      />
    </View>
  );
}
