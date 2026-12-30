import React from "react";
import { useLocalSearchParams } from "expo-router";
import { InviteScreen } from "@/components/invite/InviteScreen";

/** `tipsy://invite/K7F2QM` */
export default function LinkedInvite() {
  const { code } = useLocalSearchParams<{ code: string }>();
  return <InviteScreen key={code} code={code} />;
}
