import React, { useEffect, useRef, useState } from "react";
import { AppState, ScrollView, View } from "react-native";
import { Door } from "@/components/door/Door";
import { Icon } from "@/components/icons/Icon";
import { categoryMeta } from "@/constants/events";
import { useAction } from "@/hooks/useAction";
import { useRequestToJoin } from "@/hooks/useEvents";
import { usePingOffer, useWillPing } from "@/hooks/usePings";
import { getApi } from "@/services/api";
import { useMyProfile, useMyUserId } from "@/store/authStore";
import type { TipsyEvent } from "@/types/models";
import { placesLeft } from "@/utils/eventState";
import { formatPrice } from "@/utils/format";
import { knockKnock } from "@/utils/haptics";
import { opensWhen } from "@/utils/night";
import { AppText, BirthDateField, Button, Input, Sheet, Stepper } from "@/components/ui";
import { copy } from "@/copy";

/**
 * Asking for a spot. You stand in front of the party's door: sending knocks on
 * it, twice, in the hand and on the screen, and it opens a crack.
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
  const [birthDate, setBirthDate] = useState<number | null>(null);
  const [noBirthDate, setNoBirthDate] = useState(false);
  const [knocks, setKnocks] = useState(0);
  const asksBirthDate = !!event.minAge && me?.age === null;
  const left = placesLeft(event);
  const { icon, paint } = categoryMeta(event.category);
  const knocked = knocks > 0;
  const host = event.host.displayName.split(" ")[0]!;
  const offer = usePingOffer("guest");
  const willPing = useWillPing("parties");

  let title: string = copy.joinSheet.requestASpot;
  let line: string = !event.location.hiddenUntilApproved
    ? copy.joinSheet.theHostReviewsEvery
    : event.keyHour
      ? copy.keyHour.onceYoureIn(opensWhen(event))
      : copy.joinSheet.theExactAddressUnlocks;
  if (knocked) {
    title = answered ? copy.joinSheet.hasAnswered(host) : copy.common.youKnocked;
    if (answered) line = copy.joinSheet.whileYouWereReading;
    else line = (willPing ? copy.joinSheet.wellPingYou : copy.joinSheet.lookInWhatsNew)(host);
  }

  const join = useAction(
    async () => {
      if (asksBirthDate && userId) {
        if (birthDate === null) return setNoBirthDate(true);
        await getApi().setBirthDate(userId, birthDate);
      }
      await requestToJoin.mutateAsync({ message: message.trim() || null, plusOnes });
      knockKnock();
      setKnocks((n) => n + 1);
    },
    { title: copy.joinSheet.couldntSendYourRequest },
  );

  const close = () => {
    onClose();
    if (!knocked) return;
    // For the next time, if they take this one back.
    setKnocks(0);
    setMessage("");
    setPlusOnes(0);
  };

  // Sent, and the phone put away. Whoever comes back, by a ping or not, comes for the party.
  const done = visible && knocked && !offer.open;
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
        <View className="mb-5 flex-row items-end gap-4">
          <Door
            size={60}
            paint={paint}
            state={knocked ? "ajar" : "closed"}
            knock={knocks}
            sign={<Icon name={icon} size={24} onPaint />}
          />
          <View className="flex-1 gap-1 pb-3" accessibilityLiveRegion="polite">
            <AppText variant="heading">{title}</AppText>
            <AppText variant="caption">{line}</AppText>
          </View>
        </View>

        {knocked && offer.open && !answered ? (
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
        ) : knocked ? (
          <Button title={copy.joinSheet.backToTheParty} variant="secondary" size="lg" fullWidth onPress={close} />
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
              icon="knock"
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
