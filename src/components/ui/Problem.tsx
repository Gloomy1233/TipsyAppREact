import React from "react";
import { View } from "react-native";
import { AppError, messageOf } from "@/services/errors";
import { EmptyState } from "./EmptyState";
import { Header } from "./Header";
import { copy } from "@/copy";

/** In place of a list that couldn't load. Always before the empty state: "nothing" would be a lie. */
export function LoadError({
  error,
  onRetry,
  className,
}: {
  error: unknown;
  onRetry: () => void;
  className?: string;
}) {
  const offline = error instanceof AppError && error.code === "offline";
  return (
    <EmptyState
      icon={offline ? "noSignal" : "alert"}
      title={offline ? copy.problem.noSignal : copy.problem.couldntLoadThis}
      message={messageOf(error)}
      actionTitle={copy.common.tryAgain}
      onAction={onRetry}
      className={className}
    />
  );
}

/** A whole screen whose subject is gone, or not for this person. */
export function NotAvailable({
  title,
  message,
  error,
  onRetry,
}: {
  title: string;
  message: string;
  error?: unknown;
  onRetry?: () => void;
}) {
  const forbidden = error instanceof AppError && error.code === "forbidden";
  return (
    <View className="flex-1 bg-app">
      <Header />
      <View className="flex-1 justify-center pb-24">
        {error && !forbidden && onRetry ? (
          <LoadError error={error} onRetry={onRetry} />
        ) : (
          <EmptyState icon="lock" title={title} message={message} />
        )}
      </View>
    </View>
  );
}
