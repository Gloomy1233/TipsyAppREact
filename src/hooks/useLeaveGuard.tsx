import React, { useState } from "react";
import { usePreventRemove } from "@react-navigation/native";
import { useNavigation } from "expo-router";
import { Dialog } from "@/components/ui/Dialog";
import { copy } from "@/copy";

type Action = Parameters<Parameters<typeof usePreventRemove>[1]>[0]["data"]["action"];

/** Asks before changes are lost, whichever way someone leaves. Put `dialog` anywhere on the screen. */
export function useLeaveGuard(changed: boolean) {
  const navigation = useNavigation();
  const [action, setAction] = useState<Action | null>(null);
  const [asking, setAsking] = useState(false);
  usePreventRemove(changed, ({ data }) => {
    setAction(data.action);
    setAsking(true);
  });
  return (
    <Dialog
      visible={asking}
      onClose={() => setAsking(false)}
      icon="edit"
      title={copy.leaveGuard.leaveWithoutSaving}
      message={copy.leaveGuard.whatYouChangedHere}
      confirmTitle={copy.leaveGuard.leave}
      onConfirm={() => {
        setAsking(false);
        if (action) navigation.dispatch(action);
      }}
      danger
      closeTitle={copy.leaveGuard.keepEditing}
    />
  );
}
