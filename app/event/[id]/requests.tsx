import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { InfoButton } from "@/components/explain/Explain";
import { Icon } from "@/components/icons/Icon";
import { useLocalSearchParams, useRouter } from "expo-router";
import { FlashList } from "@shopify/flash-list";
import type { DoorTeam, EventRequest, TipsyEvent } from "@/types/models";
import {
  useEvent,
  useEventRequests,
  useRespondToRequest,
} from "@/hooks/useEvents";
import { KnockButton } from "@/components/door/KnockButton";
import { Nudge } from "@/components/door/Nudge";
import { HeadCount } from "@/components/events/HeadCount";
import { useAction } from "@/hooks/useAction";
import { useDoorTeam } from "@/hooks/useDoor";
import { useEventKeys } from "@/hooks/useKeys";
import { useKnockPlayer } from "@/hooks/useKnock";
import { useNow } from "@/hooks/useNow";
import { getApi } from "@/services/api";
import { useOpenDm } from "@/hooks/useOpenChat";
import { useMarkSeen } from "@/hooks/usePings";
import { deriveEventState, isEventHost, placesLeft } from "@/utils/eventState";
import { useMyUserId } from "@/store/authStore";
import { fromNow } from "@/utils/datetime";
import { hasExtra } from "@/utils/extras";
import { jobHours } from "@/components/jobs/JobPicker";
import { JOB_ICONS } from "@/constants/jobs";
import { countHeads, freeJobs, inKeyHour, keyLocksAt, keyOpensAt, type Head } from "@/utils/night";
import {
  AnimatedPressable,
  AppText,
  Avatar,
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  Header,
  IconButton,
  LoadError,
  Menu,
  NotAvailable,
  RowSkeleton,
  Screen,
  SectionHeading,
  PageTabs,
  Toggle,
  useToast,
} from "@/components/ui";
import { copy } from "@/copy";

/** Most of the card is there to be read. How long it takes: `useMarkSeen`. */
const LOOKED_AT = { itemVisiblePercentThreshold: 60, minimumViewTime: 100 };

type Confirm = "remove" | "block" | "release";

const ASKS: Record<Confirm, { title: (name: string) => string; message: string; yes: string; no: string }> = {
  remove: {
    title: copy.door.takeOffTheList,
    message: copy.door.theyLoseTheChat,
    yes: copy.door.removeFromTheParty,
    no: copy.door.keepThemIn,
  },
  block: {
    title: copy.door.askBlock,
    message: copy.door.theyCantAskAgainFor,
    yes: copy.door.block,
    no: copy.door.notNow,
  },
  release: {
    title: (name) => copy.keyHour.takeSpotBack(name.split(" ")[0]!),
    message: copy.keyHour.theyLeaveTheList,
    yes: copy.keyHour.takeTheSpotBack,
    no: copy.keyHour.keepItForThem,
  },
};

/** What the host should know before letting someone in. */
function ageNote(age: number | null, minAge: number | null): string | null {
  if (age === null) return minAge ? copy.door.ageNotGiven : null;
  return minAge && age < minAge ? copy.door.under(minAge) : null;
}

/** `head`: at a party with a key hour, what this guest said to "Still coming?". `asking`: they can say it now. */
function RequestCard({
  request,
  event,
  head,
  asking = false,
  door,
}: {
  request: EventRequest;
  event: TipsyEvent | null;
  head?: Head;
  asking?: boolean;
  /** Who may open the door. Left out until it is known. */
  door?: DoorTeam;
}) {
  const router = useRouter();
  const toast = useToast();
  const respond = useRespondToRequest();
  const openDm = useOpenDm();
  // None can be undone, so all ask first.
  const [confirm, setConfirm] = useState<Confirm>("remove");
  const [confirming, setConfirming] = useState(false);
  const ask = (what: Confirm) => {
    setConfirm(what);
    setConfirming(true);
  };
  const people = 1 + request.plusOnes;
  const fits = !event || people <= placesLeft(event);
  const over = !!event && ["ended", "cancelled"].includes(deriveEventState(event));
  const warning = ageNote(request.user.age, event?.minAge ?? null);

  const answer = useAction(
    async (decision: "approved" | "rejected" | "blocked" | "released") => {
      const giving = decision === "approved" && jobFree && withJob;
      // With the yes goes any job but the door. That one is a step of its own on the server too.
      await respond.mutateAsync({ requestId: request.id, decision, withJob: giving && job !== "door" });
      if (giving && job === "door") await getApi().giveJob(request.id, true);
      setConfirming(false);
      // The toast's own two short knocks are the answer going out: the guest feels two as well.
      if (decision === "approved") toast.show("success", copy.door.isIn(request.user.displayName));
      else if (decision === "released") toast.show("info", copy.keyHour.spotIsFree(people));
      else if (request.status === "approved")
        toast.show("info", copy.door.isOffTheList(request.user.displayName));
      else if (decision === "blocked") toast.show("info", copy.door.theyCantAskAgain);
    },
    { title: copy.door.thatDidntGoThrough },
  );
  const act = answer.run;
  const askAgain = useAction(
    async () => {
      await getApi().askAgain(request.eventId, request.userId);
      toast.show("info", copy.keyHour.youAsked(request.user.displayName.split(" ")[0]!));
    },
    { title: copy.keyHour.couldntAsk },
  );
  const giveDoor = useAction(
    async (people: string[]) => {
      const has = people.includes(request.userId);
      await getApi().setDoorPeople(request.eventId, has ? people.filter((p) => p !== request.userId) : [...people, request.userId]);
      if (!has) toast.show("success", copy.atTheDoor.getsTheDoor(request.user.displayName.split(" ")[0]!), copy.atTheDoor.theyFeelTheKnocks);
    },
    { title: copy.atTheDoor.couldntSave },
  );
  const giveJob = useAction((give: boolean) => getApi().giveJob(request.id, give), { title: copy.jobs.couldntSave });
  const { job } = request;
  const jobFree = !!job && !!event && freeJobs(event).includes(job);
  // The door shows who rings, so that one the host turns on themselves.
  const [withJob, setWithJob] = useState(job !== "door");
  const [more, setMore] = useState(false);
  const firstName = request.user.displayName.split(" ")[0]!;
  const silent = asking && !over && head?.answer === "silent";
  const askedAt = head?.key?.askedAgainAt;
  const brings = head?.answer === "coming" ? head.key!.plusOnes : request.plusOnes;
  const message = () => openDm.run(request.userId);
  const waiting = request.status === "pending";
  const approved = request.status === "approved";
  const hasDoor = !!door?.people.includes(request.userId);
  const player = useKnockPlayer();
  const canLetIn = (waiting || request.status === "rejected") && !over;

  return (
    <Card className="mb-3 gap-3 p-4">
      <View className="flex-row items-start gap-2">
        <AnimatedPressable
          accessibilityHint={copy.common.opensTheirProfile}
          className="flex-1 flex-row items-center gap-3"
          onPress={() => router.push(`/user/${request.userId}`)}
        >
          <Nudge push={player.push}>
            <Avatar
              uri={request.user.avatarUrl}
              name={request.user.displayName}
              size="lg"
            />
          </Nudge>
          <View className="flex-1">
            <AppText variant="subheading">{request.user.displayName}</AppText>
            <AppText variant="caption">
              @{request.user.handle}
              {request.user.age ? `, ${request.user.age}` : ""}
            </AppText>
            <AppText variant="caption">
              {copy.door.beenToAsked(request.user.attended, fromNow(request.createdAt))}
            </AppText>
            {request.plusOnes > 0 ? (
              <AppText variant="captionMedium" className="mt-0.5 text-ink">
                {brings < request.plusOnes
                  ? copy.keyHour.bringsFewer(brings, request.plusOnes)
                  : request.guests.length > 0
                    ? copy.namedKeys.withNames(request.guests.filter((g) => g.status !== "keyUsed" && g.status !== "cant").map((g) => g.name))
                    : copy.door.brings(request.plusOnes)}
              </AppText>
            ) : null}
            {request.invitedBy ? (
              <AppText variant="caption">{copy.namedKeys.cameWith(request.invitedBy.displayName)}</AppText>
            ) : null}
            {event?.minAge && request.plusOnes > 0 && request.guestsOldEnough !== null ? (
              <AppText variant="caption" className={request.guestsOldEnough ? undefined : "text-warning"}>
                {request.guestsOldEnough ? copy.namedKeys.saysOldEnough(event.minAge) : copy.namedKeys.notOldEnough(event.minAge)}
              </AppText>
            ) : null}
            {silent && askedAt ? (
              <AppText variant="caption">{copy.keyHour.askedAgain(fromNow(askedAt))}</AppText>
            ) : null}
            {warning && (
              <AppText variant="captionMedium" className="mt-0.5 text-warning">
                {warning}
              </AppText>
            )}
          </View>
          {/* Counting heads, the heading says it. */}
          {request.status === "pending" || request.status === "approved" || head ? null : (
            <Badge
              className="self-center"
              label={{ rejected: copy.door.passed, blocked: copy.door.blocked, cancelled: request.takenBack ? copy.keyHour.spotTakenBack : request.left ? copy.keyHour.cantCome : copy.door.withdrawn }[request.status]}
              tone={request.status === "blocked" ? "danger" : "neutral"}
            />
          )}
        </AnimatedPressable>
        {approved && !over ? (
          <IconButton icon="chats" label={copy.door.message(request.user.displayName)} look="plain" loading={openDm.busy} onPress={message} />
        ) : null}
        {!over && (waiting || approved) ? (
          <IconButton icon="more" label={copy.door.moreAbout(firstName)} look="plain" className="-mr-2.5" disabled={answer.busy} onPress={() => setMore(true)} />
        ) : null}
      </View>

      {canLetIn && request.knock && event && hasExtra(event, "knock") ? (
        <KnockButton
          knock={request.knock}
          name={request.user.displayName.split(" ")[0]!}
          player={player}
        />
      ) : null}

      {request.message ? (
        <View className="rounded-md bg-sunken px-3.5 py-2.5">
          <AppText variant="body">
            “{request.message}”
          </AppText>
        </View>
      ) : null}

      {/* The offer, and one switch for it. Let in is then always the same button. */}
      {job && event && !over && (canLetIn || approved) ? (
        request.jobGiven || !jobFree ? (
          <View className="flex-row items-center gap-3">
            <Icon name={JOB_ICONS[job]} size={22} />
            <AppText variant="captionMedium" className="flex-1 text-ink">
              {request.jobGiven ? copy.jobs.has[job](jobHours(event, job)) : copy.jobs.isTaken(copy.jobs.name[job])}
            </AppText>
          </View>
        ) : (
          <AnimatedPressable
            accessibilityRole="switch"
            accessibilityLabel={copy.jobs.giveItTo(firstName, copy.jobs.name[job])}
            accessibilityHint={copy.jobs.would[job](jobHours(event, job))}
            accessibilityState={{ checked: canLetIn && withJob, busy: giveJob.busy }}
            haptic="light"
            pressScale={1}
            isStatus
            disabled={giveJob.busy || answer.busy}
            onPress={() => (canLetIn ? setWithJob(!withJob) : giveJob.run(true))}
            className="flex-row items-center gap-3 rounded-md bg-sunken py-3 pl-3.5 pr-3"
          >
            <Icon name={JOB_ICONS[job]} size={24} />
            <View className="flex-1">
              <AppText variant="bodyMedium">{copy.jobs.would[job](jobHours(event, job))}</AppText>
              <AppText variant="caption">{canLetIn && withJob ? copy.jobs.theyGetIt : copy.jobs.theyDontGetIt}</AppText>
            </View>
            <Toggle value={canLetIn && withJob} />
          </AnimatedPressable>
        )
      ) : null}

      {canLetIn && !fits && (
        <AppText variant="caption" className="text-warning">
          {copy.door.wontFitLeft(people, placesLeft(event!))}
        </AppText>
      )}

      {canLetIn ? (
        <View className="flex-row gap-2">
          <Button
            title={waiting ? copy.door.letIn : copy.door.letInAfterAll}
            variant={waiting ? "success" : "secondary"}
            icon="doorOpen"
            className="flex-[3] px-2"
            loading={answer.busy}
            disabled={!fits}
            onPress={() => act("approved")}
          />
          {waiting ? (
            <Button title={copy.door.pass} variant="secondary" className="flex-[2] px-2" disabled={answer.busy} onPress={() => act("rejected")} />
          ) : null}
          <IconButton icon="chats" label={copy.door.message(request.user.displayName)} loading={openDm.busy} onPress={message} />
        </View>
      ) : null}

      {silent ? (
        <View className="flex-row flex-wrap gap-2">
          {askedAt ? null : (
            <Button
              title={copy.keyHour.askAgain}
              icon="bell"
              variant="secondary"
              className="grow px-3"
              loading={askAgain.busy}
              onPress={() => askAgain.run()}
            />
          )}
          <Button
            title={copy.keyHour.takeTheSpotBack}
            variant="ghost"
            className="grow px-3"
            onPress={() => ask("release")}
          />
        </View>
      ) : null}

      <Menu
        visible={more}
        onClose={() => setMore(false)}
        label={request.user.displayName}
        items={[
          { icon: "person", title: copy.door.seeTheirProfile, onPress: () => router.push(`/user/${request.userId}`) },
          approved &&
            !!door &&
            !!event &&
            hasExtra(event, "bell") &&
            (hasDoor || door.people.length < 3) && {
              icon: "door",
              title: hasDoor ? copy.atTheDoor.takeTheDoorBack : copy.atTheDoor.canOpenTheDoor,
              subtitle: hasDoor ? copy.atTheDoor.theyStopHearing : copy.atTheDoor.whatTheDoorMeans(firstName),
              onPress: () => giveDoor.run(door.people),
            },
          approved && !!job && request.jobGiven && { icon: JOB_ICONS[job], title: copy.jobs.takeItBack, onPress: () => giveJob.run(false) },
          waiting && { icon: "hide", title: copy.door.block, subtitle: copy.door.blockMeans, danger: true, onPress: () => ask("block") },
          approved && { icon: "signOut", title: copy.door.removeFromTheParty, subtitle: copy.door.removeMeans, danger: true, onPress: () => ask("remove") },
        ]}
      />

      <Dialog
        // An answer that arrives meanwhile answers this too.
        visible={confirming && (confirm !== "release" || silent)}
        onClose={() => setConfirming(false)}
        icon={confirm === "release" ? "key" : "door"}
        title={ASKS[confirm].title(request.user.displayName)}
        message={ASKS[confirm].message}
        confirmTitle={ASKS[confirm].yes}
        onConfirm={() => act(confirm === "release" ? "released" : "blocked")}
        danger={confirm !== "release"}
        loading={answer.busy}
        error={answer.error}
        closeTitle={ASKS[confirm].no}
      />
    </Card>
  );
}

type Tab = "pending" | "approved" | "rejected";
type Row =
  | { type: "count"; key: string }
  | { type: "heading"; key: string; title: string }
  | { type: "request"; key: string; request: EventRequest; head?: Head };

const asRow = (request: EventRequest): Row => ({ type: "request", key: request.id, request });

export default function EventRequests() {
  const { id, tab: first } = useLocalSearchParams<{ id: string; tab?: string }>();
  const userId = useMyUserId();
  const { event, loading: eventLoading, error: eventError, retry: retryEvent } = useEvent(id);
  const isHost = isEventHost(event, userId);
  const { requests, loading, error, retry } = useEventRequests(isHost ? id : undefined);
  const [tab, setTab] = useState<Tab>(first === "approved" ? "approved" : "pending");

  const counts = !!event?.keyHour && event.status !== "cancelled";
  const { team, known } = useDoorTeam(id, isHost);
  const answers = useEventKeys(isHost && counts ? id : undefined);
  const now = useNow(...(event?.keyHour ? [keyOpensAt(event)!, keyLocksAt(event)] : []));
  const asking = counts && inKeyHour(event!, now);
  const heads = useMemo(() => countHeads(requests, answers.keys), [requests, answers.keys]);
  const counting = counts && tab === "approved";

  const rows = useMemo<Row[]>(() => {
    if (counting) {
      if (answers.loading || answers.error) return [];
      const group = (title: (n: number) => string, list: Head[]): Row[] =>
        list.length === 0
          ? []
          : [
              { type: "heading", key: `${list[0]!.answer} heading`, title: title(list.length) },
              ...list.map((head): Row => ({ type: "request", key: head.request.id, request: head.request, head })),
            ];
      const { coming, silent, cant, takenBack, friends } = heads;
      const groups = [
        ...group((n) => copy.keyHour.coming(n, friends.coming), coming),
        // Before the hour nobody can answer, so nobody is silent.
        ...group(asking || coming.length > 0 ? copy.keyHour.noAnswerYet : copy.keyHour.onTheList, silent),
        ...group(copy.keyHour.cantMakeIt, cant),
        ...group(copy.keyHour.spotsYouTookBack, takenBack),
      ];
      return groups.length > 0 ? [{ type: "count", key: "count" }, ...groups] : [];
    }
    return requests
      .filter((r) =>
        tab === "rejected" ? r.status === "rejected" || r.status === "blocked" : r.status === tab,
      )
      .map(asRow);
  }, [requests, tab, counting, answers.loading, answers.error, heads, asking]);

  // Only what waits is marked as seen, and there the rows are the requests.
  const waiting = useMemo(
    () => (tab === "pending" ? rows.flatMap((row) => (row.type === "request" ? [row.request] : [])) : []),
    [rows, tab],
  );
  const onViewableItemsChanged = useMarkSeen(waiting);
  const pendingCount = requests.filter((r) => r.status === "pending").length;
  const inCount = requests.filter((r) => r.status === "approved").length;
  const failed = error ?? (counting ? answers.error : null);

  if (!eventLoading && !isHost) {
    return (
      <NotAvailable
        title={copy.door.hostOnly}
        message={copy.door.onlyThePeopleRunning}
        error={eventError}
        onRetry={retryEvent}
      />
    );
  }

  return (
    <View className="flex-1 bg-app">
      <Header
        title={copy.door.atTheDoor}
        subtitle={
          event
            ? copy.door.inLeft(placesLeft(event), event.capacity)
            : undefined
        }
        right={<InfoButton topic="knock" />}
      />
      <Screen safeTop={false} padded={false}>
        <View className="px-5 pb-3">
          <PageTabs
            value={tab}
            onChange={setTab}
            options={[
              { value: "pending", label: copy.door.waiting(loading ? null : pendingCount) },
              { value: "approved", label: copy.door.in(loading ? null : inCount) },
              { value: "rejected", label: copy.door.passed },
            ]}
          />
        </View>
        <FlashList
          data={rows}
          maintainVisibleContentPosition={{ disabled: true }}
          keyExtractor={(row) => row.key}
          getItemType={(row) => row.type}
          viewabilityConfig={LOOKED_AT}
          onViewableItemsChanged={onViewableItemsChanged}
          // The hour can begin while the list stands still.
          extraData={[asking, team]}
          renderItem={({ item }) => (
            <View className="px-5">
              {item.type === "count" ? (
                <HeadCount event={event!} heads={heads} now={now} />
              ) : item.type === "heading" ? (
                <SectionHeading title={item.title} className="pb-3 pt-4" />
              ) : (
                <RequestCard key={item.key} request={item.request} event={event} head={item.head} asking={asking} door={known ? team : undefined} />
              )}
            </View>
          )}
          contentContainerStyle={{ paddingBottom: 40, paddingTop: 4 }}
          ListEmptyComponent={
            failed ? (
              <LoadError
                error={failed}
                onRetry={() => {
                  retry();
                  answers.retry();
                }}
              />
            ) : loading || eventLoading || (counting && answers.loading) ? (
              <View className="px-5">
                <RowSkeleton />
                <RowSkeleton />
              </View>
            ) : (
              <EmptyState
                icon={{ pending: "knock" as const, approved: counting ? ("key" as const) : ("inbox" as const), rejected: "inbox" as const }[tab]}
                title={
                  {
                    pending: copy.door.nobodyWaiting,
                    approved: counting ? copy.keyHour.nobodyHasAKey : copy.door.nobodyInYet,
                    rejected: copy.door.youTurnedNobodyAway,
                  }[tab]
                }
                message={
                  {
                    pending: copy.door.whenSomeoneKnocksThey,
                    approved: counting ? copy.keyHour.whoeverYouLetIn : copy.door.whoeverYouLetIn,
                    rejected: copy.door.changedYourMindAbout,
                  }[tab]
                }
              />
            )
          }
        />
      </Screen>
    </View>
  );
}
