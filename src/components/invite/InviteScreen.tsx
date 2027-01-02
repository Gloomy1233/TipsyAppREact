import React, { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { NameKey } from "@/components/door/NameKey";
import { AppText, BirthDateField, Button, Card, Fact, Header, Input, KeyboardSpace, Screen, useToast } from "@/components/ui";
import { copy } from "@/copy";
import { useAction } from "@/hooks/useAction";
import { getApi } from "@/services/api";
import { cleanCode } from "@/services/api/checks";
import { storage, StorageKeys } from "@/services/storage";
import { useMyProfile, useMyUserId } from "@/store/authStore";
import type { InvitePreview } from "@/types/models";
import { dayAndTime, sentence } from "@/utils/datetime";
import { goBack } from "@/utils/goBack";
import { prettyCode, problemText } from "@/utils/invite";

/** Type a code, or come in by its link, and see whose party it opens. */
export function InviteScreen({ code: linked }: { code?: string }) {
  const router = useRouter();
  const toast = useToast();
  const userId = useMyUserId();
  const me = useMyProfile();
  const [typed, setTyped] = useState(linked ? prettyCode(cleanCode(linked)) : "");
  const [invite, setInvite] = useState<InvitePreview | null>(null);
  const [birthDate, setBirthDate] = useState<number | null>(null);
  const code = cleanCode(typed);

  const look = useAction(async (what: string) => setInvite(await getApi().lookUpInvite(what)), { inline: true });
  const { run } = look;
  const ready = !!userId && !!me;
  useEffect(() => {
    if (linked && ready) run(cleanCode(linked));
  }, [linked, ready, run]);

  const take = useAction(
    async () => {
      if (!invite || !userId) return;
      if (invite.problem === "age-needed") {
        if (birthDate === null) return;
        await getApi().setBirthDate(userId, birthDate);
        const again = await getApi().lookUpInvite(invite.code);
        setInvite(again);
        if (again.problem && again.problem !== "full") return;
      }
      const { eventId, status } = await getApi().takeKey(invite.code);
      if (status === "approved") return router.replace(`/event/${eventId}`);
      toast.show("info", copy.namedKeys.hostHasToMakeRoom(invite.hostName), copy.namedKeys.weAskedForYou);
      router.replace("/requests");
    },
    { title: copy.namedKeys.couldntTakeIt },
  );

  const signUp = useCallback(() => {
    storage.set(StorageKeys.waitingCode, code);
    router.push(userId ? "/" : "/register");
  }, [code, router, userId]);

  const blocked = invite?.problem === "already-in" || invite?.problem === "too-young";
  const problem = invite && problemText(invite);

  return (
    <KeyboardSpace>
      <Header title={invite ? copy.namedKeys.aKeyForYou : copy.namedKeys.gotACode} onBack={goBack} />
      <Screen scroll safeTop={false} contentClassName="gap-6 pb-10 pt-2">
        {invite ? (
          <>
            <Card className="overflow-hidden">
              <View className="items-center gap-2 bg-sunken py-6">
                <NameKey name={me?.displayName.split(" ")[0] ?? ""} cut={!!me} />
              </View>
              <View className="gap-4 p-5">
                <View className="gap-1">
                  <AppText variant="title" accessibilityRole="header">
                    {invite.title}
                  </AppText>
                  <AppText variant="captionMedium">
                    {invite.kind === "plusOne" ? copy.namedKeys.putYouOnTheList(invite.fromName) : copy.namedKeys.invitesYou(invite.fromName)}
                  </AppText>
                </View>
                <Fact icon="calendar" title={sentence(dayAndTime(invite.startsAt, invite.timezone ?? undefined))} />
                <Fact icon="place" title={invite.area} detail={copy.namedKeys.theStreetComesLater} />
                <Fact icon="person" title={copy.namedKeys.hostedBy(invite.hostName)} />
              </View>
            </Card>
            {problem ? (
              <AppText variant="bodyMedium" accessibilityLiveRegion="polite">
                {problem}
              </AppText>
            ) : null}
            {invite.problem === "age-needed" ? <BirthDateField value={birthDate} onChange={setBirthDate} /> : null}
            {take.error ? <AppText variant="caption" className="text-danger">{take.error}</AppText> : null}
            <View className="gap-2.5">
              {invite.problem === "already-in" ? (
                <Button title={copy.namedKeys.toTheParty} size="lg" fullWidth onPress={() => router.replace(`/event/${invite.eventId}`)} />
              ) : blocked ? null : (
                <Button
                  title={invite.problem === "full" ? copy.namedKeys.askForMe : copy.namedKeys.takeMyKey}
                  icon="key"
                  size="lg"
                  fullWidth
                  disabled={invite.problem === "age-needed" && birthDate === null}
                  loading={take.busy}
                  onPress={() => take.run()}
                />
              )}
              {invite.problem === "already-in" ? null : (
                <Button title={blocked ? copy.common.back : copy.namedKeys.notForMe} variant="secondary" size="lg" fullWidth disabled={take.busy} onPress={goBack} />
              )}
            </View>
          </>
        ) : (
          <>
            <AppText>{copy.namedKeys.sixLetters}</AppText>
            <Input
              label={copy.namedKeys.yourCode}
              placeholder={copy.namedKeys.egCode}
              value={typed}
              onChangeText={setTyped}
              autoCapitalize="characters"
              autoCorrect={false}
              autoFocus={!linked}
              maxLength={12}
              error={look.error ?? undefined}
              onSubmitEditing={() => ready && code.length === 6 && run(code)}
            />
            {ready ? (
              <Button title={copy.namedKeys.tryTheCode} icon="key" size="lg" fullWidth disabled={code.length !== 6} loading={look.busy} onPress={() => run(code)} />
            ) : (
              <>
                <AppText variant="caption">{copy.namedKeys.firstAnAccount}</AppText>
                <Button title={copy.namedKeys.signUpFirst} size="lg" fullWidth disabled={code.length !== 6} onPress={signUp} />
              </>
            )}
          </>
        )}
      </Screen>
    </KeyboardSpace>
  );
}
