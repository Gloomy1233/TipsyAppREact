import React from "react";
import { PartyPhoto } from "@/components/events/PartyPhoto";
import { Avatar } from "@/components/ui";
import { partnerOf } from "@/hooks/useChats";
import { useMyUserId } from "@/store/authStore";
import type { Chat } from "@/types/models";

/** A circle for a person, a square for a party. */
export function ChatFace({ chat, large = false }: { chat: Chat; large?: boolean }) {
  const other = partnerOf(chat, useMyUserId());
  if (other) return <Avatar uri={other.avatarUrl} name={other.displayName} size={large ? "lg" : "md"} />;
  const px = large ? 60 : 44;
  return <PartyPhoto seed={chat.eventId ?? undefined} coverUrl={chat.photoUrl} width={px} height={px} style={{ borderRadius: large ? 14 : 10 }} />;
}
