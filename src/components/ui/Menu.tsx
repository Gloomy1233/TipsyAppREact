import React, { useRef } from "react";
import { View } from "react-native";
import type { IconName } from "@/components/icons/Icon";
import { ListRow } from "./ListRow";
import { Sheet } from "./Sheet";

export interface MenuItem {
  icon: IconName;
  title: string;
  subtitle?: string;
  danger?: boolean;
  onPress: () => void;
}

/**
 * Everything else that can be done here, behind one button. The sheet leaves
 * first, then the choice happens: two sheets at once is a mess, and on iOS the
 * second one never comes.
 */
export function Menu({
  visible,
  onClose,
  label,
  items,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  label: string;
  items: (MenuItem | null | false | undefined)[];
  /** Over the choices, such as reactions. */
  children?: React.ReactNode;
}) {
  const chosen = useRef<(() => void) | null>(null);
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      onClosed={() => {
        chosen.current?.();
        chosen.current = null;
      }}
      label={label}
    >
      {children}
      <View className="-mx-1 pb-2">
        {items.map((item) =>
          item ? (
            <ListRow
              key={item.title}
              icon={item.icon}
              title={item.title}
              subtitle={item.subtitle}
              danger={item.danger}
              className="px-1"
              onPress={() => {
                chosen.current = item.onPress;
                onClose();
              }}
            />
          ) : null,
        )}
      </View>
    </Sheet>
  );
}
