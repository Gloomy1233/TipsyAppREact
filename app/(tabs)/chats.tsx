import React from "react";
import { ChatList } from "@/components/chat/ChatList";
import { ChatsBeside } from "@/components/chat/ChatsBeside";
import { EmptyState } from "@/components/ui";
import { copy } from "@/copy";

/** Who wants to talk to me. */
export default function Chats() {
  return (
    <ChatsBeside list={<ChatList />} alone="list">
      <EmptyState icon="chats" title={copy.chats.pickAChat} message={copy.chats.itOpensHere} />
    </ChatsBeside>
  );
}
