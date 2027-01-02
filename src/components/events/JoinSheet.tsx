import React, { useEffect, useRef, useState } from "react";
import { AppState, ScrollView, View } from "react-native";
import { JobPicker } from "@/components/jobs/JobPicker";
import { Door } from "@/components/door/Door";
import { KnockDoor } from "@/components/door/KnockDoor";
import { KnockDots } from "@/components/door/KnockDots";
import { Steps } from "@/components/create/Choices";
import { InfoButton } from "@/components/explain/Explain";
import { Icon } from "@/components/icons/Icon";
import { categoryMeta } from "@/constants/events";
import { useAction } from "@/hooks/useAction";
import { useRequestToJoin } from "@/hooks/useEvents";
import { useKnocking } from "@/hooks/useKnock";
import { usePingOffer, useWillPing } from "@/hooks/usePings";
import { getApi } from "@/services/api";
import { useMyProfile, useMyUserId } from "@/store/authStore";
import type { JobKind, TipsyEvent } from "@/types/models";
import { placesLeft } from "@/utils/eventState";
import { hasExtra } from "@/utils/extras";
import { formatPrice } from "@/utils/format";
import { knockKnock } from "@/utils/haptics";
import { squeeze } from "@/utils/knock";
import { freeJobs, opensWhen } from "@/utils/night";
import { FRIEND_NAME_MAX } from "@/utils/invite";
import { useMaterial } from "@/theme/ThemeProvider";
import { AppText, BirthDateField, Button, Fold, Input, ListRow, Sheet, Stepper } from "@/components/ui";
import { copy } from "@/copy";
import { PartyPhoto } from "./PartyPhoto";

/** Sending knocks, but nobody waits four seconds for it. */
const SENT_WITHIN = 1500;

/**
 * Asking for a spot: a message, friends, a job, and last an extra nobody needs,
 * a knock of your own. Sending plays it, or knocks twice, in the hand and on the
 * party's door, which opens a crack.
 */
export function JoinSheet({
  event,
  answered,
  visible,
  onClose,
}: {
  event: TipsyEvent;
  /** The host was faster than this sheet. */
  answered: boolean;
  visible: boolean;
  onClose: () => void;
}) {
  const userId = useMyUserId();
  const me = useMyProfile();
  const requestToJoin = useRequestToJoin(event.id);
  const [message, setMessage] = useState("");
  const [plusOnes, setPlusOnes] = useState(0);
  const [job, setJob] = useState<JobKind | null>(null);
  const free = freeJobs(event);
  const [names, setNames] = useState<string[]>([]);
  const [oldEnough, setOldEnough] = useState(false);
  const [namesMissing, setNamesMissing] = useState(false);
  const friends = Array.from({ length: plusOnes }, (_, i) => names[i] ?? "");
  const [birthDate, setBirthDate] = useState<number | null>(null);
  const [noBirthDate, setNoBirthDate] = useState(false);
  const [sent, setSent] = useState(false);
  const asksBirthDate = !!event.minAge && me?.age === null;
  const left = placesLeft(event);
  const { icon, paint } = categoryMeta(event.category);
  const material = useMaterial();
  const knocking = useKnocking();
  const { knock } = knocking;
  const host = event.host.displayName.split(" ")[0]!;
  const offer = usePingOffer("guest");
  const willPing = useWillPing("parties");

  let title: string = copy.joinSheet.requestASpot;
  let line: string = !event.location.hiddenUntilApproved
    ? copy.joinSheet.theHostReviewsEvery
    : event.keyHour
      ? copy.keyHour.onceYoureIn(opensWhen(event))
      : copy.joinSheet.theExactAddressUnlocks;
  if (sent) {
    title = answered ? copy.joinSheet.hasAnswered(host) : copy.common.youKnocked;
    if (answered) line = copy.joinSheet.whileYouWereReading;
    else line = (offer.open ? copy.joinSheet.answerIsUnderTheBell : copy.joinSheet.hasYourRequest)(host);
  }

  const join = useAction(
    async () => {
      if (asksBirthDate && userId) {
        if (birthDate === null) return setNoBirthDate(true);
        await getApi().setBirthDate(userId, birthDate);
      }
      if (friends.some((n) => !n.trim())) return setNamesMissing(true);
      await requestToJoin.mutateAsync({
        message: message.trim() || null,
        plusOnes,
        knock,
        // Taken by somebody while this was open: the request still goes.
        job: job && free.includes(job) ? job : null,
        guests: friends.map((n) => n.trim()),
        guestsOldEnough: event.minAge && plusOnes > 0 ? oldEnough : null,
      });
      knocking.finish();
      if (knock) knocking.play(squeeze(knock, SENT_WITHIN));
      else knockKnock();
      setSent(true);
    },
    { title: copy.joinSheet.couldntSendYourRequest },
  );

  const close = () => {
    onClose();
    knocking.finish();
    if (!sent) return;
    // For the next time, if they take this one back.
    setSent(false);
    knocking.clear();
    setMessage("");
    setPlusOnes(0);
    setNames([]);
    setJob(null);
    setOldEnough(false);
  };

  // Sent, and the phone put away. Whoever comes back, by a ping or not, comes for the party.
  const done = visible && sent && !offer.open;
  const closeNow = useRef(close);
  closeNow.current = close;
  useEffect(() => {
    if (!done) return;
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") closeNow.current();
    });
    return () => sub.remove();
  }, [done]);

  return (
    <Sheet visible={visible} onClose={close} label={copy.joinSheet.requestASpot}>
      <ScrollView
        className="shrink"
        bounces={false}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {sent ? (
          <View className="mb-5 flex-row items-center gap-5 pt-3" accessibilityLiveRegion="polite">
            {/* An open door stands a little higher than its frame. */}
            <Door size={92} paint={paint} state="ajar" knock={!knock} push={knocking.push} plate={event.title} sign={<Icon name={icon} size={32} onPaint />} />
            <View className="flex-1 gap-1 pb-4">
              <AppText variant="heading">{title}</AppText>
              <AppText variant="caption">{line}</AppText>
            </View>
          </View>
        ) : (
          <View className="mb-5 flex-row items-start gap-3">
            <PartyPhoto seed={event.id} category={event.category} coverUrl={event.coverUrl} width={64} height={64} style={{ borderRadius: 14 }} />
            <View className="flex-1 gap-0.5">
              <View className="flex-row items-center gap-1">
                <AppText variant="heading" className="shrink">
                  {title}
                </AppText>
                <InfoButton topic="ask" />
              </View>
              <AppText variant="caption">{line}</AppText>
            </View>
          </View>
        )}

        {sent && offer.open && !answered ? (
          <View className="gap-2.5">
            <View className="mb-2 flex-row items-start gap-3">
              <Icon name="bell" size={28} playOnMount />
              <View className="flex-1 gap-0.5">
                <AppText variant="subheading">{copy.pings.knowWhenAnswers(host)}</AppText>
                <AppText variant="caption">{copy.pings.onePingAlso}</AppText>
              </View>
            </View>
            <Button title={copy.pings.tellMe} size="lg" fullWidth loading={offer.tell.busy} onPress={() => offer.tell.run()} />
            <Button
              title={copy.pings.illCheckMyself}
              variant="secondary"
              size="lg"
              fullWidth
              disabled={offer.tell.busy}
              onPress={() => {
                offer.later();
                close();
              }}
            />
          </View>
        ) : sent ? (
          <>
            {answered ? null : (
              <View className="mb-5 gap-2.5">
                <AppText variant="label">{copy.joinSheet.whatHappensNext}</AppText>
                <Steps steps={copy.joinSheet.next(host, willPing, event.keyHour ? opensWhen(event) : null)} />
              </View>
            )}
            <Button title={copy.joinSheet.backToTheParty} variant="secondary" size="lg" fullWidth onPress={close} />
          </>
        ) : (
          <>
            <Input
              label={copy.joinSheet.messageToTheHost}
              placeholder={copy.joinSheet.heyBigFanOf}
              multiline
              multilineHeight={80}
              value={message}
              onChangeText={setMessage}
              maxLength={500}
              containerClassName="mb-5"
            />
            <View className="mb-6 flex-row flex-wrap items-center justify-between gap-3">
              <View className="shrink">
                <AppText variant="bodyMedium">{copy.joinSheet.bringingFriends}</AppText>
                <AppText variant="caption">
                  {left <= 5 ? copy.joinSheet.leftYouIncluded(left) : copy.joinSheet.subjectToHostApproval}
                </AppText>
              </View>
              <Stepper
                label={copy.common.friends}
                value={plusOnes}
                onChange={setPlusOnes}
                min={0}
                max={Math.min(5, left - 1)}
              />
            </View>
            {free.length > 0 ? (
              <View className="mb-6 gap-3">
                <View>
                  <View className="flex-row items-center gap-1">
                    <AppText variant="bodyMedium">{copy.jobs.takeAJob}</AppText>
                    <InfoButton topic="jobs" />
                  </View>
                  <AppText variant="caption">{copy.jobs.anEasyWayIn}</AppText>
                </View>
                <JobPicker event={event} value={job} onChange={setJob} />
              </View>
            ) : null}
            {plusOnes > 0 ? (
              <View className="mb-6 gap-3">
                {friends.map((name, i) => (
                  <Input
                    key={i}
                    label={copy.namedKeys.friendsName(i + 1, plusOnes)}
                    value={name}
                    onChangeText={(text) => {
                      setNames(friends.map((n, at) => (at === i ? text : n)));
                      setNamesMissing(false);
                    }}
                    maxLength={FRIEND_NAME_MAX}
                    autoCapitalize="words"
                    error={namesMissing && !name.trim() ? copy.namedKeys.aFirstNameIsEnough : undefined}
                    hint={i === plusOnes - 1 ? copy.namedKeys.theHostSeesIt(host) : undefined}
                  />
                ))}
                {event.minAge ? (
                  <ListRow title={copy.namedKeys.everyoneIsOver(event.minAge)} switchValue={oldEnough} onSwitchChange={setOldEnough} className="px-0" />
                ) : null}
              </View>
            ) : null}
            {asksBirthDate && (
              <View className="mb-6">
                <BirthDateField
                  value={birthDate}
                  onChange={(date) => {
                    setBirthDate(date);
                    setNoBirthDate(false);
                  }}
                  error={noBirthDate ? copy.joinSheet.pickYourBirthdayFirst : undefined}
                  hint={copy.joinSheet.thisPartyIsThe(event.minAge)}
                />
              </View>
            )}
            {hasExtra(event, "knock") ? (
              <View className="mb-6">
                <Fold icon="knock" title={copy.knock.addAKnock} summary={knocking.done ? copy.knock.thatsYours : copy.knock.justForFun}>
                  <View className={material ? "gap-3" : "flex-row items-center gap-4"}>
                    <KnockDoor knocking={knocking} sent={false} size={76} paint={paint} sign={<Icon name="knock" size={28} onPaint />} />
                    <View className="flex-1 gap-1.5" accessibilityLiveRegion="polite">
                      {knock ? <KnockDots knock={knock} at={knocking.at} width={170} /> : null}
                      <AppText variant="caption">
                        {!knock ? copy.knock.feelsItAs(host) : knocking.done ? copy.knock.goesAlong(host) : copy.knock.stopWhen}
                      </AppText>
                      {knocking.done ? (
                        <Button
                          title={copy.knock.clearIt}
                          accessibilityLabel={copy.knock.clearYours}
                          variant="secondary"
                          size="sm"
                          className="self-start"
                          onPress={knocking.clear}
                        />
                      ) : null}
                    </View>
                  </View>
                </Fold>
              </View>
            ) : null}
            {event.entry.type === "paid" ? (
              <AppText variant="caption" className="mb-3">
                {copy.joinSheet.entryIsAPerson(formatPrice(event.entry.price, event.entry.currency))}
              </AppText>
            ) : null}
            {join.error && (
              <AppText variant="caption" className="mb-3 text-danger" accessibilityLiveRegion="polite">
                {join.error}
              </AppText>
            )}
            <Button
              title={copy.joinSheet.sendRequest}
              size="lg"
              icon="send"
              fullWidth
              loading={join.busy}
              onPress={() => join.run()}
            />
          </>
        )}
      </ScrollView>
    </Sheet>
  );
}
