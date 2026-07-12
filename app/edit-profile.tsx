import React, { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { AtSign, Camera, Music2 } from "lucide-react-native";
import { EVENT_CATEGORIES, MUSIC_GENRES } from "@/constants/events";
import { useMyProfile, useMyUserId } from "@/store/authStore";
import { getApi } from "@/services/api";
import { pickFromLibrary } from "@/hooks/useMediaPicker";
import { useTheme } from "@/theme/ThemeProvider";
import {
  AnimatedPressable,
  AppText,
  Avatar,
  Button,
  Chip,
  Header,
  Input,
  useToast,
} from "@/components/ui";

export default function EditProfile() {
  const router = useRouter();
  const me = useMyProfile();
  const userId = useMyUserId();
  const toast = useToast();
  const { palette } = useTheme();

  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [age, setAge] = useState("");
  const [instagram, setInstagram] = useState("");
  const [tiktok, setTiktok] = useState("");
  const [spotify, setSpotify] = useState("");
  const [interests, setInterests] = useState<string[]>([]);
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (me && !hydrated) {
      setDisplayName(me.displayName);
      setBio(me.bio);
      setAge(me.age ? String(me.age) : "");
      setInstagram(me.socialLinks.instagram ?? "");
      setTiktok(me.socialLinks.tiktok ?? "");
      setSpotify(me.socialLinks.spotify ?? "");
      setInterests(me.interests);
      setHydrated(true);
    }
  }, [me, hydrated]);

  if (!me) return <View className="flex-1 bg-app" />;

  const toggleInterest = (label: string) =>
    setInterests((prev) =>
      prev.includes(label)
        ? prev.filter((x) => x !== label)
        : prev.length < 10
          ? [...prev, label]
          : prev,
    );

  const save = async () => {
    if (!userId) return;
    setSaving(true);
    try {
      await getApi().updateProfile(userId, {
        displayName: displayName.trim(),
        bio: bio.trim(),
        age: age ? Number(age) : null,
        avatarUrl: avatarUri ?? me.avatarUrl,
        interests,
        socialLinks: {
          instagram: instagram.trim() || undefined,
          tiktok: tiktok.trim() || undefined,
          spotify: spotify.trim() || undefined,
        },
      });
      toast.show("success", "Profile updated");
      router.back();
    } catch (e) {
      toast.show("error", "Couldn't save", (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-app"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Header title="Edit profile" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-5 px-5 pb-24 pt-2"
      >
        {/* Avatar */}
        <View className="items-center">
          <AnimatedPressable
            onPress={async () => {
              const picked = await pickFromLibrary({ aspect: [1, 1] });
              if (picked) setAvatarUri(picked.uri);
            }}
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
        <Input
          label="Age"
          placeholder="Optional — required for 18+/21+ parties"
          keyboardType="number-pad"
          value={age}
          onChangeText={setAge}
          maxLength={2}
        />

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
            />
            <Input
              placeholder="TikTok username"
              autoCapitalize="none"
              value={tiktok}
              onChangeText={setTiktok}
            />
            <Input
              placeholder="Spotify profile"
              autoCapitalize="none"
              icon={<Music2 size={16} color={palette.success} />}
              value={spotify}
              onChangeText={setSpotify}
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
          loading={saving}
          onPress={save}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
