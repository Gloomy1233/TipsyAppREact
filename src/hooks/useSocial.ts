import { useCallback, useEffect, useMemo, useState } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { getApi } from "@/services/api";
import { useMyProfile, useMyUserId } from "@/store/authStore";
import { wanted } from "@/utils/news";
import type {
  AppNotification,
  BlockedPerson,
  Friendship,
  MediaItem,
  Story,
  UserProfile,
} from "@/types/models";
import { useSubscription } from "./useSubscription";

/** Stable, so hooks that depend on the list don't rerun until it loads. */
const NONE: never[] = [];

// -- profiles ----------------------------------------------------------------

export function useProfile(userId: string | undefined) {
  const { data, ...rest } = useSubscription<UserProfile | null>(
    userId ? (cb, onError) => getApi().subscribeProfile(userId, cb, onError) : null,
    [userId],
  );
  return { profile: data ?? null, ...rest };
}

const SEARCH_WAIT_MS = 350;

export function useUserSearch(query: string) {
  const text = query.trim().toLowerCase();
  // One search per pause, not per letter.
  const [settled, setSettled] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), SEARCH_WAIT_MS);
    return () => clearTimeout(timer);
  }, [text]);
  const result = useQuery({
    queryKey: ["users", "search", settled],
    queryFn: () => getApi().searchUsers(settled),
    enabled: settled.length >= 2,
    staleTime: 30_000,
  });
  return { ...result, isLoading: result.isLoading || settled !== text };
}

// -- friendships ----------------------------------------------------------------

export function useFriendships() {
  const userId = useMyUserId();
  const { data, loading, error, retry } = useSubscription<Friendship[]>(
    userId ? (cb, onError) => getApi().subscribeFriendships(userId, cb, onError) : null,
    [userId],
  );
  const friendships = data ?? NONE;

  const accepted = useMemo(
    () => friendships.filter((f) => f.status === "accepted"),
    [friendships],
  );
  const incoming = useMemo(
    () =>
      friendships.filter(
        (f) => f.status === "pending" && f.requestedBy !== userId,
      ),
    [friendships, userId],
  );
  const outgoing = useMemo(
    () =>
      friendships.filter(
        (f) => f.status === "pending" && f.requestedBy === userId,
      ),
    [friendships, userId],
  );

  return { friendships, accepted, incoming, outgoing, loading, error, retry };
}

/** Relationship between me and another user. */
export function useFriendshipWith(otherUserId: string | undefined) {
  const userId = useMyUserId();
  const { friendships } = useFriendships();
  return useMemo(() => {
    if (!userId || !otherUserId) return { status: "none" as const, friendship: null };
    const f = friendships.find((x) => x.userIds.includes(otherUserId));
    if (!f) return { status: "none" as const, friendship: null };
    if (f.status === "accepted") return { status: "friends" as const, friendship: f };
    return f.requestedBy === userId
      ? { status: "requested" as const, friendship: f }
      : { status: "incoming" as const, friendship: f };
  }, [friendships, userId, otherUserId]);
}

export function useSendFriendRequest() {
  const userId = useMyUserId();
  return useMutation({
    mutationFn: (toId: string) => getApi().sendFriendRequest(userId!, toId),
  });
}

export function useRespondFriendRequest() {
  return useMutation({
    mutationFn: ({ id, accept }: { id: string; accept: boolean }) =>
      getApi().respondFriendRequest(id, accept),
  });
}

export function useRemoveFriend() {
  return useMutation({
    mutationFn: (friendshipId: string) => getApi().removeFriend(friendshipId),
  });
}

// -- blocking ------------------------------------------------------------------

export function useBlocked() {
  const userId = useMyUserId();
  const { data, ...rest } = useSubscription<BlockedPerson[]>(
    userId ? (cb, onError) => getApi().subscribeBlocked(userId, cb, onError) : null,
    [userId],
  );
  return { blocked: data ?? NONE, ...rest };
}

/** Parties and searches that are already loaded change with it. */
export function useBlock() {
  const userId = useMyUserId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, block }: { id: string; block: boolean }) =>
      block ? getApi().blockUser(userId!, id) : getApi().unblockUser(userId!, id),
    onSuccess: () => qc.invalidateQueries(),
  });
}

// -- notifications ----------------------------------------------------------------

export function useNotifications() {
  const userId = useMyUserId();
  const { data, loading, error, retry } = useSubscription<AppNotification[]>(
    userId ? (cb, onError) => getApi().subscribeNotifications(userId, cb, onError) : null,
    [userId],
  );
  const quiet = useMyProfile()?.settings.quiet;
  const notifications = useMemo(
    () => (data ?? NONE).filter((n) => wanted(n, quiet ?? NONE)),
    [data, quiet],
  );
  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );
  /** Counts what someone switched off too: their own lists still have to change. */
  const requests = useMemo(() => (data ?? NONE).filter((n) => n.type === "newRequest").length, [data]);
  /** New times, new addresses, parties called off: my own list has to change with them. */
  const changes = useMemo(
    () => (data ?? NONE).filter((n) => n.type === "eventUpdated" || n.type === "eventCancelled").length,
    [data],
  );
  return { notifications, unreadCount, requests, changes, loading, error, retry };
}

// -- stories -------------------------------------------------------------------

export function useStories() {
  const userId = useMyUserId();
  const { data, loading, error, retry } = useSubscription<Story[]>(
    userId ? (cb, onError) => getApi().subscribeStories(userId, cb, onError) : null,
    [userId],
  );
  const stories = data ?? NONE;

  /** Stories grouped per owner, ordered: mine first, then unseen, then seen. */
  const groups = useMemo(() => {
    const byOwner = new Map<string, Story[]>();
    for (const s of stories) {
      const list = byOwner.get(s.ownerId) ?? [];
      list.push(s);
      byOwner.set(s.ownerId, list);
    }
    const entries = [...byOwner.entries()].map(([ownerId, items]) => ({
      ownerId,
      owner: items[0].owner,
      items: items.sort((a, b) => a.createdAt - b.createdAt),
      allSeen: items.every((s) => userId && s.viewedBy.includes(userId)),
      isMine: ownerId === userId,
    }));
    return entries.sort(
      (a, b) =>
        Number(b.isMine) - Number(a.isMine) ||
        Number(a.allSeen) - Number(b.allSeen) ||
        b.items[b.items.length - 1].createdAt -
          a.items[a.items.length - 1].createdAt,
    );
  }, [stories, userId]);

  return { stories, groups, loading, error, retry };
}

// -- media -------------------------------------------------------------------

const ALBUM_PAGE = 60;

/** An event's photos, newest first. `loadMore` adds a page at the end. */
export function useEventMedia(eventId: string | undefined, inside: boolean) {
  const [count, setCount] = useState(ALBUM_PAGE);
  const { data, ...rest } = useSubscription<MediaItem[]>(
    eventId && inside
      ? (cb, onError) => getApi().subscribeEventMedia(eventId, count, cb, onError)
      : null,
    [eventId, inside, count],
    { keep: true },
  );
  const media = data ?? NONE;
  const hasMore = media.length >= count;
  const loadMore = useCallback(() => {
    if (hasMore && !rest.loading) setCount((n) => n + ALBUM_PAGE);
  }, [hasMore, rest.loading]);
  return { media, loadMore, ...rest };
}

export function useToggleMediaLike() {
  const userId = useMyUserId();
  return useMutation({
    mutationFn: (mediaId: string) =>
      getApi().toggleMediaLike(mediaId, userId!),
  });
}

export function useMediaComments(mediaId: string | undefined) {
  return useQuery({
    queryKey: ["media", "comments", mediaId],
    queryFn: () => getApi().listMediaComments(mediaId!),
    enabled: !!mediaId,
  });
}

export function useAddMediaComment(mediaId: string | undefined) {
  const userId = useMyUserId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (text: string) =>
      getApi().addMediaComment(mediaId!, userId!, text),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["media", "comments", mediaId] }),
  });
}
