import React, { useEffect } from "react";
import { Pressable, Text, View } from "react-native";
import { useRouter, type ErrorBoundaryProps } from "expo-router";
import { Button, EmptyState } from "@/components/ui";
import { reportError } from "@/services/errors";
import { palettes } from "@/theme/palette";
import { copy } from "@/copy";

const TITLE = copy.errorBoundary.wellThatKilledThe;
const MESSAGE = copy.errorBoundary.somethingBrokeOnThis;

/**
 * Last resort, for when the app's own frame breaks. Uses no theme, fonts or
 * shared components, because any of those may be what failed.
 */
export function AppErrorScreen({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => reportError(error, "app crashed"), [error]);
  const colors = palettes.pastel.dark;
  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: 16,
        padding: 32,
        backgroundColor: colors.app,
      }}
    >
      <Text style={{ color: colors.ink, fontSize: 20, fontWeight: "600", textAlign: "center" }}>
        {TITLE}
      </Text>
      <Text style={{ color: colors.inkDim, fontSize: 15, textAlign: "center" }}>{MESSAGE}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={retry}
        style={{
          borderRadius: 18,
          paddingHorizontal: 24,
          paddingVertical: 14,
          backgroundColor: colors.paint.coral,
        }}
      >
        <Text style={{ color: colors.onPaint, fontSize: 15, fontWeight: "600" }}>{copy.common.tryAgain}</Text>
      </Pressable>
    </View>
  );
}

function ScreenError({ onRetry }: { onRetry: () => void }) {
  const router = useRouter();
  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };
  return (
    <View className="flex-1 justify-center bg-app">
      <EmptyState
        icon="alert"
        title={TITLE}
        message={MESSAGE}
        actionTitle={copy.common.tryAgain}
        onAction={onRetry}
        className="pb-0"
      />
      <Button title={copy.errorBoundary.goBack} variant="ghost" size="sm" onPress={leave} className="mt-3 self-center" />
    </View>
  );
}

interface ScreenBoundaryProps {
  name: string;
  children: React.ReactNode;
}

/** Keeps a crash inside the screen where it happened. */
export class ScreenBoundary extends React.Component<ScreenBoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    reportError(error, `screen ${this.props.name}`);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return <ScreenError onRetry={() => this.setState({ failed: false })} />;
  }
}

/** `screenLayout` of every navigator, so new screens are covered too. */
export const screenBoundary = ({
  children,
  route,
}: {
  children: React.ReactElement;
  route: { name: string };
}) => <ScreenBoundary name={route.name}>{children}</ScreenBoundary>;
