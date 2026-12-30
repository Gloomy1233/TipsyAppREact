import React, { useEffect, useState } from "react";
import { Alert, ScrollView, View } from "react-native";
import { usePreventRemove } from "@react-navigation/native";
import { useNavigation } from "expo-router";
import { AtSign, Camera, Music2 } from "lucide-react-native";
import { EVENT_CATEGORIES, MUSIC_GENRES } from "@/constants/events";
import { useMyProfile, useMyUserId } from "@/store/authStore";
import { getApi } from "@/services/api";
import { useAction } from "@/hooks/useAction";
import { pickFromLibrary } from "@/hooks/useMediaPicker";
import { goBack } from "@/utils/goBack";
import { useTheme } from "@/theme/ThemeProvider";
import {
  AnimatedPressable,
  AppText,
  Avatar,
  BirthDateField,
  Button,
  Chip,
  Header,
  Input,
  KeyboardSpace,
  useToast,
} from "@/components/ui";

export default function EditProfile() {
  const navigation = useNavigation();
  const me = useMyProfile();
  const userId = useMyUserId();
  const toast = useToast();
  const { palette } = useTheme();

  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [birthDate, setBirthDate] = useState<number | null>(null);
  const [instagram, setInstagram] = useState("");
  const [tiktok, setTiktok] = useState("");
  const [spotify, setSpotify] = useState("");
  const [interests, setInterests] = useState<string[]>([]);
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (me && !hydrated) {
      setDisplayName(me.displayName);
      setBio(me.bio);
      setInstagram(me.socialLinks.instagram ?? "");
      setTiktok(me.socialLinks.tiktok ?? "");
      setSpotify(me.socialLinks.spotify ?? "");
      setInterests(me.interests);
      setHydrated(true);
    }
  }, [me, hydrated]);

  const links = me?.socialLinks;
  const changed =
    hydrated &&
    !!me &&
    !saved &&
    (displayName !== me.displayName ||
      bio !== me.bio ||
      instagram !== (links?.instagram ?? "") ||
      tiktok !== (links?.tiktok ?? "") ||
      spotify !== (links?.spotify ?? "") ||
      interests.join() !== me.interests.join() ||
      avatarUri !== null ||
      birthDate !== null);

  usePreventRemove(changed, ({ data }) =>
    Alert.alert("Leave without saving?", "Your changes will be lost.", [
      { text: "Keep editing", style: "cancel" },
      { text: "Leave", style: "destructive", onPress: () => navigation.dispatch(data.action) },
    ]),
  );
  // Once `saved` has switched the question off.
  useEffect(() => {
    if (saved) goBack();
  }, [saved]);

  const pickAvatar = useAction(
    async () => {
      const picked = await pickFromLibrary({ aspect: [1, 1] });
      if (picked) setAvatarUri(picked.uri);
    },
    { title: "Couldn't open your gallery" },
  );
  const save = useAction(
    async () => {
      if (!userId || !me) return;
      // Birthday first: it can be refused, and then nothing else has changed.
      if (birthDate !== null) {
        await getApi().setBirthDate(userId, birthDate);
        setBirthDate(null);
      }
      await getApi().updateProfile(userId, {
        displayName: displayName.trim(),
        bio: bio.trim(),
        ...(avatarUri && { avatarUrl: avatarUri }),
        interests,
        // An empty one is left out: Firestore refuses `undefined`.
        socialLinks: Object.fromEntries(
          Object.entries({ ...me.socialLinks, instagram, tiktok, spotify })
            .map(([key, value]) => [key, value?.trim().replace(/^@/, "")])
            .filter(([, value]) => value),
        ),
      });
      toast.show("success", "Profile updated");
      setSaved(true);
    },
    { title: "Couldn't save" },
  );

  if (!me) return <View className="flex-1 bg-app" />;

  const toggleInterest = (label: string) =>
    setInterests((prev) =>
      prev.includes(label)
        ? prev.filter((x) => x !== label)
        : prev.length < 10
          ? [...prev, label]
          : prev,
    );

  return (
    <KeyboardSpace>
      <Header title="Edit profile" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-5 px-5 pb-24 pt-2"
      >
        {/* Avatar */}
        <View className="items-center">
          <AnimatedPressable
            onPress={() => pickAvatar.run()}
            className="relative"
          >
            <Avatar
              uri={avatarUri ?? me.avatarUrl}
              name={me.displayName}
              size="hero"
            />
            <View
              className="absolute bottom-0 right-0 h-8 w-8 items-center justify-center rounded-full border-2 border-app"
              style={{ backgroundColor: palette.brand }}
            >
              <Camera size={14} color="#FFF" />
            </View>
          </AnimatedPressable>
          <AppText variant="micro" className="mt-2">
            @{me.handle} · handle can&apos;t change
          </AppText>
        </View>

        <Input label="Name" value={displayName} onChangeText={setDisplayName} maxLength={40} />
        <Input
          label="Bio"
          placeholder="Tell the city who you are…"
          multiline
          multilineHeight={90}
          value={bio}
          onChangeText={setBio}
          maxLength={160}
          hint={`${bio.length}/160`}
        />
        {me.age === null ? (
          <BirthDateField
            value={birthDate}
            onChange={setBirthDate}
            hint="Needed for 18+ and 21+ parties. Others see your age, not the date. You can set it once."
          />
        ) : null}

        <View>
          <AppText variant="label" className="mb-2.5">
            Socials
          </AppText>
          <View className="gap-3">
            <Input
              placeholder="Instagram username"
              autoCapitalize="none"
              icon={<AtSign size={16} color={palette.accent} />}
              value={instagram}
              onChangeText={setInstagram}
              maxLength={200}
            />
            <Input
              placeholder="TikTok username"
              autoCapitalize="none"
              value={tiktok}
              onChangeText={setTiktok}
              maxLength={200}
            />
            <Input
              placeholder="Spotify profile"
              autoCapitalize="none"
              icon={<Music2 size={16} color={palette.success} />}
              value={spotify}
              onChangeText={setSpotify}
              maxLength={200}
            />
          </View>
        </View>

        <View>
          <AppText variant="label" className="mb-2.5">
            Interests · up to 10
          </AppText>
          <View className="flex-row flex-wrap gap-2">
            {[...EVENT_CATEGORIES.map((c) => ({ label: c.label, emoji: c.emoji })),
              ...MUSIC_GENRES.map((m) => ({ label: m.label, emoji: m.emoji }))].map(
              (item) => (
                <Chip
                  key={item.label}
                  label={item.label}
                  emoji={item.emoji}
                  size="sm"
                  selected={interests.includes(item.label)}
                  onPress={() => toggleInterest(item.label)}
                />
              ),
            )}
          </View>
        </View>

        <Button
          title="Save profile"
          size="lg"
          fullWidth
          disabled={!displayName.trim() || !changed}
          loading={save.busy}
          onPress={() => save.run()}
        />
      </ScrollView>
    </KeyboardSpace>
  );
}
