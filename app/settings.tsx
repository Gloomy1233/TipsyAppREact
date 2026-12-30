import React from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useAction } from "@/hooks/useAction";
import { useAuthStore, useMyProfile, useMyUserId } from "@/store/authStore";
import {
  getApi,
  isDemoBackend,
  resetDemoDb,
} from "@/services/api";
import { useTheme, type ThemePreference } from "@/theme/ThemeProvider";
import {
  AppText,
  Card,
  Dialog,
  Header,
  ListRow,
  LookPicker,
  SegmentedControl,
  useToast,
} from "@/components/ui";

export default function Settings() {
  const router = useRouter();
  const { preference, setPreference } = useTheme();
  const me = useMyProfile();
  const userId = useMyUserId();
  const signOut = useAuthStore((s) => s.signOut);
  const toast = useToast();
  const queryClient = useQueryClient();
  const [confirmSignOut, setConfirmSignOut] = React.useState(false);

  const updateSetting = useAction(
    async (key: keyof NonNullable<typeof me>["settings"], value: boolean) => {
      if (!userId || !me) return;
      await getApi().updateProfile(userId, { settings: { ...me.settings, [key]: value } });
    },
    { title: "Couldn't change that" },
  );
  const leave = useAction(
    async () => {
      // The app moves to the welcome screen by itself once nobody is signed in.
      await signOut();
    },
    { title: "Couldn't sign you out" },
  );

  return (
    <View className="flex-1 bg-app">
      <Header title="Settings" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerClassName="gap-5 px-5 pb-20 pt-2"
      >
        {/* Appearance */}
        <View>
          <AppText variant="heading" className="mb-3">
            Appearance
          </AppText>
          <LookPicker className="mb-3" />
          <SegmentedControl<ThemePreference>
              value={preference}
              onChange={setPreference}
              options={[
                {
                  value: "light",
                  label: "Day",
                  icon: "sun",
                },
                {
                  value: "dark",
                  label: "Night",
                  icon: "moon",
                },
                {
                  value: "system",
                  label: "Auto",
                  icon: "phone",
                },
              ]}
            />
        </View>

        {/* Account */}
        <View>
          <AppText variant="heading" className="mb-3">
            Account
          </AppText>
          <Card>
            <ListRow
              icon="edit"
              title="Edit profile"
              subtitle="Photo, bio, socials, interests"
              chevron
              onPress={() => router.push("/edit-profile")}
            />
            <View className="mx-4 h-px bg-line" />
            <ListRow
              icon="people"
              title="Friends"
              chevron
              onPress={() => router.push("/friends")}
            />
          </Card>
        </View>

        {/* Privacy */}
        {me && (
          <View>
            <AppText variant="heading" className="mb-3">
              Who can find you
            </AppText>
            <Card>
              <ListRow
                icon="show"
                title="Discoverable profile"
                subtitle="Appear when people search"
                switchValue={me.settings.discoverable}
                onSwitchChange={(v) => updateSetting.run("discoverable", v)}
              />
              <View className="mx-4 h-px bg-line" />
              <ListRow
                icon="people"
                title="Allow friend requests"
                switchValue={me.settings.allowFriendRequests}
                onSwitchChange={(v) => updateSetting.run("allowFriendRequests", v)}
              />
            </Card>
          </View>
        )}

        {/* About */}
        <View>
          <AppText variant="heading" className="mb-3">
            About
          </AppText>
          <Card>
            <ListRow
              icon="safe"
              title={isDemoBackend() ? "Demo city" : "Live"}
              subtitle={
                isDemoBackend()
                  ? "Everyone here is made up, and it stays on this phone"
                  : "Real people, real parties"
              }
            />
          </Card>
        </View>

        {/* Never in a release build: the route itself isn't there. */}
        {__DEV__ && (
          <Card>
            <ListRow
              icon="dice"
              title="Design gallery"
              subtitle="Every component, by day and by night"
              chevron
              onPress={() => router.push("/gallery")}
            />
          </Card>
        )}

        {/* Danger */}
        <Card>
          {isDemoBackend() && (
            <>
          <ListRow
            icon="remove"
            title="Reset demo data"
            subtitle="Restore the sample city to its original state"
            danger
            onPress={() => {
              resetDemoDb();
              queryClient.invalidateQueries();
              toast.show("success", "Demo data reset", "The city is fresh again.");
            }}
          />
          <View className="mx-4 h-px bg-line" />
            </>
          )}
          <ListRow
            icon="signOut"
            title="Sign out"
            onPress={() => setConfirmSignOut(true)}
          />
        </Card>

        <AppText variant="micro" className="text-center">
          Tipsy 1.0.0, made for good nights
        </AppText>
      </ScrollView>

      <Dialog
        visible={confirmSignOut}
        onClose={() => setConfirmSignOut(false)}
        icon="signOut"
        title="Sign out?"
        message="Your profile and events stay safe. See you at the next one."
        confirmTitle="Sign out"
        onConfirm={() => leave.run()}
        loading={leave.busy}
        error={leave.error}
        closeTitle="Stay"
      />
    </View>
  );
}
