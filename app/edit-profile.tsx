import React, { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { Image } from "expo-image";
import { useFrame } from "@/hooks/useFrame";
import { Icon } from "@/components/icons/Icon";
import {
  AnimatedPressable,
  AppText,
  Avatar,
  BirthDateField,
  BottomBar,
  Button,
  Chip,
  Header,
  Input,
  KeyboardSpace,
  useToast,
} from "@/components/ui";
import { EVENT_CATEGORIES, MUSIC_GENRES } from "@/constants/events";
import { useAction } from "@/hooks/useAction";
import { useLeaveGuard } from "@/hooks/useLeaveGuard";
import { pickFromLibrary } from "@/hooks/useMediaPicker";
import { getApi } from "@/services/api";
import { useMyProfile } from "@/store/authStore";
import { useTheme } from "@/theme/ThemeProvider";
import type { UserProfile } from "@/types/models";
import { goBack } from "@/utils/goBack";
import { copy } from "@/copy";

const MOST_INTERESTS = 10;

const draftOf = (me: UserProfile) => ({
  displayName: me.displayName,
  bio: me.bio,
  instagram: me.socialLinks.instagram ?? "",
  tiktok: me.socialLinks.tiktok ?? "",
  spotify: me.socialLinks.spotify ?? "",
  interests: me.interests,
  avatarUrl: me.avatarUrl,
  coverUrl: me.coverUrl,
  birthDate: null as number | null,
});
type Draft = ReturnType<typeof draftOf>;

/** The top of the profile as others see it. Tap either photo to change it. */
function Photos({ me, draft, set }: { me: UserProfile; draft: Draft; set: (patch: Partial<Draft>) => void }) {
  const { width } = useFrame();
  const { palette } = useTheme();
  const height = Math.round(Math.min(width - 40, 480) / 2);
  const cover = draft.coverUrl;
  const pick = useAction(
    async (what: "avatarUrl" | "coverUrl") => {
      const picked = await pickFromLibrary({ aspect: what === "avatarUrl" ? [1, 1] : [3, 2] });
      if (picked) set({ [what]: picked.uri });
    },
    { title: copy.editProfile.couldntUseThatPhoto },
  );
  return (
    <View className="items-center">
      <AnimatedPressable
        accessibilityLabel={cover ? copy.editProfile.changeYourCoverPhoto : copy.editProfile.addACoverPhoto}
        pressScale={0.98}
        onPress={() => pick.run("coverUrl")}
        className="w-full items-center justify-center overflow-hidden rounded-lg border border-edge bg-brand-soft"
        style={{ height }}
      >
        {cover ? (
          <Image source={{ uri: cover }} style={{ position: "absolute", inset: 0 }} contentFit="cover" accessible={false} />
        ) : null}
        <View className="absolute right-2.5 top-2.5 flex-row items-center gap-2 rounded-sm bg-black/55 px-3 py-2">
          <Icon name="camera" size={18} color={palette.onPhoto} paint={null} />
          <AppText variant="captionMedium" className="text-white">
            {cover ? copy.editProfile.changeCover : copy.editProfile.addACover}
          </AppText>
        </View>
      </AnimatedPressable>
      <AnimatedPressable
        accessibilityLabel={copy.editProfile.changeYourPhoto}
        onPress={() => pick.run("avatarUrl")}
        className="-mt-14 rounded-full border-4 border-app bg-app"
      >
        <Avatar uri={draft.avatarUrl} name={me.displayName} size="hero" picked={draft.avatarUrl !== me.avatarUrl} />
        <View className="absolute -right-1 bottom-0 h-10 w-10 items-center justify-center rounded-sm border-2 border-app bg-brand">
          <Icon name="camera" size={20} onPaint />
        </View>
      </AnimatedPressable>
      <AppText variant="caption" className="mt-1">
        {copy.editProfile.yoursForGood(me.handle)}
      </AppText>
    </View>
  );
}

function Form({ me }: { me: UserProfile }) {
  const toast = useToast();
  // What it was when the page opened, so news from elsewhere doesn't type along.
  const [before] = useState(() => draftOf(me));
  const [draft, setDraft] = useState(before);
  const [saved, setSaved] = useState(false);
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  const changed = !saved && JSON.stringify(draft) !== JSON.stringify(before);
  const guard = useLeaveGuard(changed);
  // Once `saved` has switched the question off.
  useEffect(() => {
    if (saved) goBack();
  }, [saved]);

  const save = useAction(
    async () => {
      const { birthDate, instagram, tiktok, spotify, avatarUrl, coverUrl } = draft;
      // Birthday first: it can be refused, and then nothing else has changed.
      if (birthDate !== null) {
        await getApi().setBirthDate(me.id, birthDate);
        set({ birthDate: null });
      }
      await getApi().updateProfile(me.id, {
        displayName: draft.displayName.trim(),
        bio: draft.bio.trim(),
        ...(avatarUrl !== before.avatarUrl && { avatarUrl }),
        ...(coverUrl !== before.coverUrl && { coverUrl }),
        interests: draft.interests,
        // An empty one is left out: Firestore refuses `undefined`.
        socialLinks: Object.fromEntries(
          Object.entries({ ...me.socialLinks, instagram, tiktok, spotify })
            .map(([key, value]) => [key, value?.trim().replace(/^@/, "")])
            .filter(([, value]) => value),
        ),
      });
      toast.show("success", copy.editProfile.lookingGood, copy.editProfile.yourProfileIsSaved);
      setSaved(true);
    },
    { title: copy.editProfile.couldntSave },
  );

  const { interests } = draft;
  const full = interests.length >= MOST_INTERESTS;
  const toggle = (label: string) =>
    set({ interests: interests.includes(label) ? interests.filter((x) => x !== label) : [...interests, label] });
  const unnamed = !draft.displayName.trim();

  return (
    <KeyboardSpace>
      <Header title={copy.common.editProfile} />
      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-8 px-5 pb-10 pt-1"
      >
        <Photos me={me} draft={draft} set={set} />

        <View className="gap-5">
          <Input
            label={copy.editProfile.name}
            value={draft.displayName}
            onChangeText={(displayName) => set({ displayName })}
            maxLength={40}
            error={unnamed ? copy.editProfile.hostsNeedAName : undefined}
          />
          <Input
            label={copy.editProfile.aboutYou}
            placeholder={copy.editProfile.firstOnTheDancefloor}
            multiline
            multilineHeight={90}
            value={draft.bio}
            onChangeText={(bio) => set({ bio })}
            maxLength={160}
            hint={copy.editProfile.charactersLeft(160 - draft.bio.length)}
          />
          {me.age === null ? (
            <BirthDateField
              value={draft.birthDate}
              onChange={(birthDate) => set({ birthDate })}
              hint={copy.editProfile.neededFor18And}
            />
          ) : null}
        </View>

        <View className="gap-4">
          <AppText variant="heading">{copy.editProfile.whereElseToFind}</AppText>
          <Input
            label={copy.editProfile.instagram}
            placeholder={copy.editProfile.yourUsername}
            autoCapitalize="none"
            autoCorrect={false}
            value={draft.instagram}
            onChangeText={(instagram) => set({ instagram })}
            maxLength={200}
          />
          <Input
            label={copy.editProfile.tiktok}
            placeholder={copy.editProfile.yourUsername}
            autoCapitalize="none"
            autoCorrect={false}
            value={draft.tiktok}
            onChangeText={(tiktok) => set({ tiktok })}
            maxLength={200}
          />
          <Input
            label={copy.editProfile.spotify}
            placeholder={copy.editProfile.yourUsernameOrA}
            autoCapitalize="none"
            autoCorrect={false}
            value={draft.spotify}
            onChangeText={(spotify) => set({ spotify })}
            maxLength={200}
          />
        </View>

        <View className="gap-3">
          <View className="gap-1">
            <AppText variant="heading">{copy.editProfile.whatYoureInto}</AppText>
            <AppText variant="caption" accessibilityLiveRegion="polite">
              {full
                ? copy.editProfile.thatsTheMostYou(MOST_INTERESTS)
                : copy.editProfile.upToHostsSee(MOST_INTERESTS)}
            </AppText>
          </View>
          <View className="flex-row flex-wrap gap-2">
            {[...EVENT_CATEGORIES, ...MUSIC_GENRES].map((item) => {
              const selected = interests.includes(item.label);
              return (
                <Chip
                  key={item.label}
                  label={item.label}
                  icon={item.icon}
                  size="sm"
                  selected={selected}
                  disabled={full && !selected}
                  onPress={() => toggle(item.label)}
                />
              );
            })}
          </View>
        </View>
      </ScrollView>
      <BottomBar>
        <Button
          title={changed || saved ? copy.editProfile.saveProfile : copy.editProfile.nothingChangedYet}
          size="lg"
          fullWidth
          disabled={unnamed || !changed}
          loading={save.busy}
          onPress={() => save.run()}
        />
      </BottomBar>
      {guard}
    </KeyboardSpace>
  );
}

export default function EditProfile() {
  const me = useMyProfile();
  return me ? <Form me={me} /> : <View className="flex-1 bg-app" />;
}
