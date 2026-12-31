import React from "react";
import { Linking, View } from "react-native";
import { Button } from "@/components/ui";
import { LINKS } from "@/constants/links";
import { copy } from "@/copy";
import { useAction } from "@/hooks/useAction";

/** What someone agrees to by making an account. The stores want both within reach here. */
export function LegalLinks() {
  const open = useAction((url: string) => Linking.openURL(url), { title: copy.common.couldntOpenThat });
  return (
    <View className="flex-row flex-wrap gap-2">
      <Button
        title={copy.legal.terms}
        variant="secondary"
        size="sm"
        accessibilityRole="link"
        onPress={() => open.run(LINKS.terms)}
      />
      <Button
        title={copy.legal.privacy}
        variant="secondary"
        size="sm"
        accessibilityRole="link"
        onPress={() => open.run(LINKS.privacy)}
      />
    </View>
  );
}
