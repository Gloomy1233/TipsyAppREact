import React from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  Eye,
  LogOut,
  Moon,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  UserRoundPen,
  Users,
} from "lucide-react-native";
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
  Header,
  ListRow,
  SegmentedControl,
  Sheet,
  Button,
  useToast,
} from "@/components/ui";

export default function Settings() {
  const router = useRouter();
  const { palette, preference, setPreference } = useTheme();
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
          <AppText variant="label" className="mb-2.5">
            Appearance
          </AppText>
          <Card className="p-4">
            <SegmentedControl<ThemePreference>
              value={preference}
              onChange={setPreference}
              options={[
                {
                  value: "light",
                  label: "Light",
                  icon: <Sun size={14} color={preference === "light" ? palette.ink : palette.inkFaint} />,
                },
                {
                  value: "dark",
                  label: "Dark",
                  icon: <Moon size={14} color={preference === "dark" ? palette.ink : palette.inkFaint} />,
                },
                {
                  value: "system",
                  label: "Auto",
                  icon: <Smartphone size={14} color={preference === "system" ? palette.ink : palette.inkFaint} />,
                },
              ]}
            />
          </Card>
        </View>

        {/* Account */}
        <View>
          <AppText variant="label" className="mb-2.5">
            Account
          </AppText>
          <Card>
            <ListRow
              icon={<UserRoundPen size={17} color={palette.brand} />}
              title="Edit profile"
              subtitle="Photo, bio, socials, interests"
              chevron
              onPress={() => router.push("/edit-profile")}
            />
            <View className="mx-4 h-px bg-line" />
            <ListRow
              icon={<Users size={17} color={palette.brand} />}
              title="Friends"
              chevron
              onPress={() => router.push("/friends")}
            />
          </Card>
        </View>

        {/* Privacy */}
        {me && (
          <View>
            <AppText variant="label" className="mb-2.5">
              Privacy & discovery
            </AppText>
            <Card>
              <ListRow
                icon={<Eye size={17} color={palette.brand} />}
                title="Discoverable profile"
                subtitle="Appear when people search"
                switchValue={me.settings.discoverable}
                onSwitchChange={(v) => updateSetting.run("discoverable", v)}
              />
              <View className="mx-4 h-px bg-line" />
              <ListRow
                icon={<Users size={17} color={palette.brand} />}
                title="Allow friend requests"
                switchValue={me.settings.allowFriendRequests}
                onSwitchChange={(v) => updateSetting.run("allowFriendRequests", v)}
              />
            </Card>
          </View>
        )}

        {/* About */}
        <View>
          <AppText variant="label" className="mb-2.5">
            About
          </AppText>
          <Card>
            <ListRow
              icon={<ShieldCheck size={17} color={palette.brand} />}
              title={isDemoBackend() ? "Demo city" : "Live"}
              subtitle={
                isDemoBackend()
                  ? "Everyone here is made up, and it stays on this phone"
                  : "Real people, real parties"
              }
            />
          </Card>
        </View>

        {/* Danger */}
        <Card>
          {isDemoBackend() && (
            <>
          <ListRow
            icon={<Trash2 size={17} color={palette.danger} />}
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
            icon={<LogOut size={17} color={palette.danger} />}
            title="Sign out"
            danger
            onPress={() => setConfirmSignOut(true)}
          />
        </Card>

        <AppText variant="micro" className="text-center">
          Tipsy v1.0.0 · made for good nights
        </AppText>
      </ScrollView>

      <Sheet visible={confirmSignOut} onClose={() => setConfirmSignOut(false)}>
        <AppText variant="heading" className="mb-2">
          Sign out?
        </AppText>
        <AppText variant="caption" className="mb-6">
          Your profile and events stay safe. See you at the next one.
        </AppText>
        <View className="gap-3">
          <Button
            title="Sign out"
            variant="danger"
            size="lg"
            fullWidth
            loading={leave.busy}
            onPress={() => leave.run()}
          />
          <Button
            title="Stay"
            variant="secondary"
            size="lg"
            fullWidth
            onPress={() => setConfirmSignOut(false)}
          />
        </View>
      </Sheet>
    </View>
  );
}
