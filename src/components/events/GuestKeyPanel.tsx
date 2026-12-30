import React, { useState } from "react";
import { View } from "react-native";
import { NameKey } from "@/components/door/NameKey";
import { AppText, Button, Dialog, Stepper } from "@/components/ui";
import type { GuestKeyState } from "@/hooks/useKeys";
import { useMyProfile } from "@/store/authStore";
import type { TipsyEvent } from "@/types/models";
import { copy } from "@/copy";

const words = copy.keyHour;

function Friends({ value, most, onChange }: { value: number; most: number; onChange: (n: number) => void }) {
  return (
    <View className="flex-row flex-wrap items-center justify-between gap-3">
      <View className="shrink">
        <AppText variant="bodyMedium">{words.friendsWithYou}</AppText>
        <AppText variant="caption">{words.upTo(most)}</AppText>
      </View>
      <Stepper label={copy.common.friends} value={value} min={0} max={most} onChange={onChange} />
    </View>
  );
}

/** Under the address: the guest's key, the question, and the way out. */
export function GuestKeyPanel({ event, guest }: { event: TipsyEvent; guest: GuestKeyState }) {
  const name = useMyProfile()?.displayName.split(" ")[0] ?? copy.common.you;
  const { stage, most, key, change, leave, canLeave } = guest;
  const agreed = key?.answer === "coming" ? Math.min(key.plusOnes, most) : most;
  // Until somebody touches it, it follows what was agreed.
  const [picked, setPicked] = useState<number | null>(null);
  const [changing, setChanging] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const friends = Math.min(picked ?? agreed, most);

  const asks = stage === "ask" || stage === "turning";
  const said = stage === "coming" || stage === "opening";
  if (stage === "back" || guest.loading || guest.error) return null;
  // There already, or over: nothing left to say.
  if ((stage === "plain" || said) && !canLeave) return null;

  const cant = canLeave ? (
    <Button
      title={words.iCantMakeIt}
      variant={asks ? "secondary" : "ghost"}
      size={asks ? "md" : "sm"}
      className={asks ? undefined : "self-start"}
      disabled={guest.sending || stage === "turning"}
      onPress={() => setLeaving(true)}
    />
  ) : null;

  return (
    <View className="gap-4 px-5 pb-5">
      {asks || stage === "early" ? <NameKey name={name} cut={asks} turning={stage === "turning"} /> : null}

      {asks ? (
        <View className="gap-3">
          {most > 0 ? (
            <Friends
              value={friends}
              most={most}
              onChange={(n) => {
                setPicked(n);
                // The yes still waits for a signal: this is what it will say.
                if (guest.unsent) guest.say(n);
              }}
            />
          ) : null}
          {guest.unsent ? (
            <AppText variant="captionMedium" className="text-ink" accessibilityLiveRegion="polite">
              {words.wellOpenItWhen}
            </AppText>
          ) : null}
          <Button
            title={friends > 0 ? words.yesWith(friends) : words.yesJustMe}
            icon="key"
            size="lg"
            // The door opening is what is felt. Two taps would blur it.
            haptic={false}
            loading={guest.sending || guest.unsent}
            onPress={() => guest.say(friends)}
          />
          {cant}
        </View>
      ) : null}

      {said && changing ? (
        <View className="gap-3">
          <Friends value={friends} most={most} onChange={setPicked} />
          <View className="flex-row gap-2.5">
            <Button
              title={words.save}
              variant="secondary"
              className="flex-1"
              loading={change.busy}
              disabled={friends === agreed}
              onPress={async () => {
                if (await change.run(friends)) setChanging(false);
              }}
            />
            <Button
              title={words.keepIt}
              variant="ghost"
              className="flex-1"
              disabled={change.busy}
              onPress={() => {
                setPicked(null);
                setChanging(false);
              }}
            />
          </View>
        </View>
      ) : said ? (
        <View className="gap-2.5">
          <AppText variant="bodyMedium">{words.youreComing(agreed)}</AppText>
          <View className="flex-row flex-wrap gap-2">
            {most > 0 ? (
              <Button
                title={words.change}
                accessibilityLabel={words.changeHowManyFriends}
                variant="ghost"
                size="sm"
                onPress={() => setChanging(true)}
              />
            ) : null}
            {cant}
          </View>
        </View>
      ) : null}

      {stage === "early" || stage === "plain" ? cant : null}

      <Dialog
        visible={leaving}
        onClose={() => setLeaving(false)}
        icon="key"
        title={words.cantMakeItTo(event.title)}
        message={words.yourSpotGoesBack(guest.host, 1 + most)}
        confirmTitle={words.giveMySpotBack}
        onConfirm={() => leave.run()}
        loading={leave.busy}
        error={leave.error}
        closeTitle={words.imStillComing}
      />
    </View>
  );
}
