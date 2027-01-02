import React, { useState } from "react";
import { Linking, ScrollView, View } from "react-native";
import Constants from "expo-constants";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { PingRows } from "@/components/pings/PingRows";
import { TestPing } from "@/components/pings/TestPing";
import { DemoTricks } from "@/components/settings/DemoTricks";
import { PlaceSheet } from "@/components/places/PlaceSheet";
import {
  AppText,
  Dialog,
  Header,
  ListRow,
  LookPicker,
  RowGroup,
  SegmentedControl,
  useToast,
} from "@/components/ui";
import type { IconName } from "@/components/icons/Icon";
import { LINKS } from "@/constants/links";
import { useAction } from "@/hooks/useAction";
import { useHostedEvents } from "@/hooks/useEvents";
import { useOnline } from "@/hooks/useOnline";
import { useBlocked } from "@/hooks/useSocial";
import { DEMO_USER_ID, getApi, isDemoBackend, resetDemoDb } from "@/services/api";
import { cutDemoOff } from "@/services/connection";
import { useAuthStore, useMyProfile, useMyUserId } from "@/store/authStore";
import { useLocationStore, usePlaceName } from "@/store/locationStore";
import { useTheme, type ThemePreference } from "@/theme/ThemeProvider";
import type { NewsKind, UserProfile } from "@/types/models";
import { deriveEventState } from "@/utils/eventState";
import { copy } from "@/copy";

const NEWS: { kind: NewsKind; icon: IconName; title: string; subtitle: string }[] = [
  { kind: "hosting", icon: "addPerson", title: copy.settings.atYourDoor, subtitle: copy.settings.someoneAsksToCome },
  { kind: "going", icon: "clock", title: copy.settings.partiesYoureIn, subtitle: copy.settings.remindersNewsFromThe },
  { kind: "friends", icon: "addPerson", title: copy.common.friends, subtitle: copy.settings.requestsAndWhoSaid },
  { kind: "memories", icon: "heart", title: copy.settings.likesAndComments, subtitle: copy.settings.onYourPhotos },
  { kind: "nearby", icon: "place", title: copy.settings.newParties, subtitle: copy.settings.nearYouOrFrom },
];

/** What the app knows about where you are, and the ways to change it. */
function WhereYouAre() {
  const place = usePlaceName();
  const precise = useLocationStore((s) => s.precise);
  const chosen = useLocationStore((s) => s.place);
  const allowed = useLocationStore((s) => s.permission === "granted");
  const toast = useToast();
  const [choosing, setChoosing] = useState(false);
  const phoneSettings = useAction(() => Linking.openSettings());
  return (
    <>
      <RowGroup
        title={copy.settings.whereYouAre}
        note={copy.settings.itSortsPartiesBy}
      >
        <ListRow
          icon="place"
          title={precise ? copy.settings.lookingNearYou : copy.settings.lookingAround(place)}
          subtitle={copy.settings.useYourLocationOr}
          chevron
          onPress={() => setChoosing(true)}
        />
        {precise || chosen ? (
          <ListRow
            icon="hide"
            title={copy.settings.forgetWhereIAm}
            subtitle={copy.settings.weWontLookAgain}
            onPress={() => {
              useLocationStore.getState().stop();
              toast.show("info", copy.settings.forgotten, copy.settings.youreLookingAroundCentral);
            }}
          />
        ) : null}
        {allowed ? (
          <ListRow
            icon="phone"
            title={copy.settings.takeBackThePermission}
            subtitle={copy.settings.inYourPhonesSettings}
            onPress={() => phoneSettings.run()}
          />
        ) : null}
      </RowGroup>
      <PlaceSheet visible={choosing} onClose={() => setChoosing(false)} />
    </>
  );
}

/** The rows that need the profile. Each one is saved as it is switched. */
function Choices({ me }: { me: UserProfile }) {
  const { settings } = me;
  const save = useAction(
    (patch: Partial<UserProfile["settings"]>) =>
      getApi().updateProfile(me.id, { settings: { ...settings, ...patch } }),
    { title: copy.settings.couldntChangeThat },
  );
  return (
    <>
      <RowGroup title={copy.settings.whoCanFindYou}>
        <ListRow
          icon="search"
          title={copy.settings.showMeInSearch}
          subtitle={copy.settings.peopleAtYourParties}
          switchValue={settings.discoverable}
          onSwitchChange={(discoverable) => save.run({ discoverable })}
        />
        <ListRow
          icon="addPerson"
          title={copy.settings.letPeopleAskTo}
          switchValue={settings.allowFriendRequests}
          onSwitchChange={(allowFriendRequests) => save.run({ allowFriendRequests })}
        />
      </RowGroup>
      <RowGroup
        title={copy.settings.whatYouHearAbout}
        note={copy.settings.whenAHostAnswers}
      >
        {NEWS.map(({ kind, ...row }) => (
          <ListRow
            key={kind}
            {...row}
            switchValue={!settings.quiet.includes(kind)}
            onSwitchChange={(on) =>
              save.run({ quiet: on ? settings.quiet.filter((k) => k !== kind) : [...settings.quiet, kind] })
            }
          />
        ))}
      </RowGroup>
    </>
  );
}

type Question = "signOut" | "delete" | "reset";

export default function Settings() {
  const router = useRouter();
  const { preference, setPreference } = useTheme();
  const me = useMyProfile();
  const hosted = useHostedEvents(useMyUserId() ?? undefined);
  const { blocked } = useBlocked();
  const { signOut, deleteAccount } = useAuthStore.getState();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [question, setQuestion] = useState<Question | null>(null);
  const demo = isDemoBackend();
  const online = useOnline();

  // The app moves to the welcome screen by itself once nobody is signed in.
  const leave = useAction(signOut, { title: copy.settings.couldntSignYouOut });
  const remove = useAction(deleteAccount, { title: copy.settings.couldntDeleteYourAccount });
  const openLink = useAction((url: string) => Linking.openURL(url), { title: copy.common.couldntOpenThat });
  const reset = () => {
    resetDemoDb();
    queryClient.invalidateQueries();
    setQuestion(null);
    toast.show("success", copy.settings.goodAsNew, copy.settings.theDemoCityIs);
  };

  const ahead = (hosted.data ?? []).filter(
    (e) => !["ended", "cancelled"].includes(deriveEventState(e)),
  ).length;

  return (
    <View className="flex-1 bg-app">
      <Header title={copy.settings.settings} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="gap-8 px-5 pb-16 pt-2">
        <View className="gap-3">
          <AppText variant="heading">{copy.settings.looks}</AppText>
          <LookPicker />
          <SegmentedControl<ThemePreference>
            value={preference}
            onChange={setPreference}
            options={[
              { value: "light", label: copy.common.day, icon: "sun" },
              { value: "dark", label: copy.common.night, icon: "moon" },
              { value: "system", label: copy.look.auto, icon: "phone" },
            ]}
          />
        </View>

        <RowGroup title={copy.common.you}>
          <ListRow icon="edit" title={copy.common.editProfile} chevron onPress={() => router.push("/edit-profile")} />
          <ListRow icon="people" title={copy.common.friends} chevron onPress={() => router.push("/friends")} />
          <ListRow
            icon="hide"
            title={copy.settings.blockedPeople}
            subtitle={blocked.length ? copy.common.countPeople(blocked.length) : copy.settings.nobody}
            chevron
            onPress={() => router.push("/blocked")}
          />
        </RowGroup>

        <RowGroup>
          <ListRow
            icon="help"
            title={copy.explain.howTipsyWorks}
            subtitle={copy.explain.everyFeature}
            chevron
            onPress={() => router.push("/guide")}
          />
        </RowGroup>

        {me ? <Choices me={me} /> : null}
        <PingRows />
        <WhereYouAre />

        {demo ? (
          <RowGroup title={copy.settings.demoCity} note={copy.settings.everyoneHereIsMade}>
            <ListRow
              icon="retry"
              title={copy.settings.startTheDemoCity}
              subtitle={copy.settings.undoesEverythingYouDid}
              onPress={() => setQuestion("reset")}
            />
            <TestPing />
            {me?.id === DEMO_USER_ID ? <DemoTricks /> : null}
            <ListRow
              icon="alert"
              title={copy.settings.noSignal}
              subtitle={copy.settings.asIfYouWereOffline}
              switchValue={!online}
              onSwitchChange={cutDemoOff}
            />
          </RowGroup>
        ) : null}

        {/* Never in a release build: the route itself isn't there. */}
        {__DEV__ ? (
          <RowGroup>
            <ListRow
              icon="dice"
              title={copy.settings.designGallery}
              subtitle={copy.settings.everyComponentByDay}
              chevron
              onPress={() => router.push("/gallery")}
            />
          </RowGroup>
        ) : null}

        <RowGroup title={copy.legal.title}>
          <ListRow
            icon="lock"
            title={copy.legal.privacy}
            subtitle={copy.legal.whatWeKeep}
            onPress={() => openLink.run(LINKS.privacy)}
          />
          <ListRow
            icon="info"
            title={copy.legal.terms}
            subtitle={copy.legal.whatIsOkay}
            onPress={() => openLink.run(LINKS.terms)}
          />
        </RowGroup>

        <RowGroup>
          <ListRow icon="signOut" title={copy.settings.signOut} onPress={() => setQuestion("signOut")} />
          <ListRow icon="remove" title={copy.settings.deleteMyAccount} danger onPress={() => setQuestion("delete")} />
        </RowGroup>

        <AppText variant="micro" className="text-center">
          {copy.settings.tipsyMadeForGood(Constants.expoConfig?.version)}
        </AppText>
      </ScrollView>

      <Dialog
        visible={question === "signOut"}
        onClose={() => setQuestion(null)}
        icon="signOut"
        title={copy.settings.askSignOut}
        message={copy.settings.yourProfileAndYour}
        confirmTitle={copy.settings.signOut}
        onConfirm={() => leave.run()}
        loading={leave.busy}
        error={leave.error}
        closeTitle={copy.settings.stay}
      />
      <Dialog
        visible={question === "delete"}
        onClose={() => setQuestion(null)}
        icon="remove"
        title={copy.settings.deleteYourAccount}
        message={copy.settings.yourProfilePhotosStories(ahead)}
        confirmTitle={copy.settings.deleteMyAccount}
        onConfirm={() => remove.run()}
        danger
        loading={remove.busy}
        error={remove.error}
        closeTitle={copy.settings.keepMyAccount}
      />
      <Dialog
        visible={question === "reset"}
        onClose={() => setQuestion(null)}
        icon="retry"
        title={copy.settings.startTheDemoCityAgain}
        message={copy.settings.partiesMessagesAndPhotos}
        confirmTitle={copy.settings.startAgain}
        onConfirm={reset}
        closeTitle={copy.settings.leaveItAsIt}
      />
    </View>
  );
}
