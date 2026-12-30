import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { Door } from "@/components/door/Door";
import { Icon } from "@/components/icons/Icon";
import { categoryMeta } from "@/constants/events";
import { useAction } from "@/hooks/useAction";
import { useRequestToJoin } from "@/hooks/useEvents";
import { getApi } from "@/services/api";
import { useMyProfile, useMyUserId } from "@/store/authStore";
import type { TipsyEvent } from "@/types/models";
import { placesLeft } from "@/utils/eventState";
import { formatPrice, pluralize } from "@/utils/format";
import { knockKnock } from "@/utils/haptics";
import { AppText, BirthDateField, Button, Input, Sheet, Stepper } from "@/components/ui";

/**
 * Asking for a spot. You stand in front of the party's door: sending knocks on
 * it, twice, in the hand and on the screen, and it opens a crack.
 */
export function JoinSheet({
  event,
  visible,
  onClose,
}: {
  event: TipsyEvent;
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
    { title: "Couldn't send your request" },
  );

  const close = () => {
    onClose();
    if (!knocked) return;
    // For the next time, if they take this one back.
    setKnocks(0);
    setMessage("");
    setPlusOnes(0);
  };

  return (
    <Sheet visible={visible} onClose={close} label="Request a spot">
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
            <AppText variant="heading">{knocked ? "You knocked" : "Request a spot"}</AppText>
            <AppText variant="caption">
              {knocked
                ? `${event.host.displayName.split(" ")[0]} has your request. We'll ping you the moment there's an answer.`
                : event.location.hiddenUntilApproved
                  ? "The exact address unlocks when the host approves you."
                  : "The host reviews every request."}
            </AppText>
          </View>
        </View>

        {knocked ? (
          <Button title="Back to the party" variant="secondary" size="lg" fullWidth onPress={close} />
        ) : (
          <>
            <Input
              label="Message to the host (optional)"
              placeholder="Hey! Big fan of rooftop disco…"
              multiline
              multilineHeight={80}
              value={message}
              onChangeText={setMessage}
              maxLength={500}
              containerClassName="mb-5"
            />
            <View className="mb-6 flex-row flex-wrap items-center justify-between gap-3">
              <View className="shrink">
                <AppText variant="bodyMedium">Bringing friends?</AppText>
                <AppText variant="caption">
                  {left <= 5 ? `${pluralize(left, "place")} left, you included` : "Subject to host approval"}
                </AppText>
              </View>
              <Stepper
                label="Friends"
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
                  error={noBirthDate ? "Pick your birthday first" : undefined}
                  hint={`This party is ${event.minAge}+. The host sees your age, not the date. You can't change it later.`}
                />
              </View>
            )}
            {event.entry.type === "paid" ? (
              <AppText variant="caption" className="mb-3">
                Entry is {formatPrice(event.entry.price, event.entry.currency)} a person. You settle it with the host, not
                in the app.
              </AppText>
            ) : null}
            {join.error && (
              <AppText variant="caption" className="mb-3 text-danger" accessibilityLiveRegion="polite">
                {join.error}
              </AppText>
            )}
            <Button
              title="Send request"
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
