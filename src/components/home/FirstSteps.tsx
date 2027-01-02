import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Steps } from "@/components/create/Choices";
import { Icon } from "@/components/icons/Icon";
import { AppText, Button, IconButton } from "@/components/ui";
import { copy } from "@/copy";
import { TWO_COLUMNS, useFrame } from "@/hooks/useFrame";
import { storage, StorageKeys } from "@/services/storage";

/** For who has no party yet: how a night with Tipsy goes. Gone for good once it is closed, and always in the guide. */
export function FirstSteps() {
  const router = useRouter();
  const { width } = useFrame();
  const [closed, setClosed] = useState(() => storage.getString(StorageKeys.firstSteps) === "seen");
  if (closed) return null;
  return (
    <View className="mx-5 gap-4 rounded-lg border border-edge bg-surface p-4">
      <View className="flex-row items-center gap-3">
        <Icon name="party" size={26} />
        <AppText variant="subheading" className="flex-1">
          {copy.firstSteps.howAPartyWorks}
        </AppText>
        <IconButton
          icon="close"
          label={copy.firstSteps.hide}
          look="plain"
          size={36}
          iconSize={18}
          className="-mr-1"
          onPress={() => {
            storage.set(StorageKeys.firstSteps, "seen");
            setClosed(true);
          }}
        />
      </View>
      <Steps steps={copy.firstSteps.asAGuest} across={width >= TWO_COLUMNS} />
      <Button title={copy.firstSteps.tellMeMore} variant="ghost" size="sm" icon="info" className="self-start" onPress={() => router.push("/guide")} />
    </View>
  );
}
