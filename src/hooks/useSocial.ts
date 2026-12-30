import { useMemo } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { getApi } from "@/services/api";
import type {
  AppNotification,
  Friendship,
  MediaItem,
  Story,
  UserProfile,
} from "@/types/models";
import { useMyUserId } from "@/store/authStore";
import { useSubscription } from "./useSubscription";

/** Stable, so hooks that depend on the list don't rerun until it loads. */
const NONE: never[] = [];

// -- profiles ----------------------------------------------------------------

export function useProfile(userId: string | undefined) {
  const { data, loading } = useSubscription<UserProfile | null>(
    userId ? (cb) => getApi().subscribeProfile(userId, cb) : null,
    [userId],
  );
  return { profile: data ?? null, loading };
}

export function useUserSearch(query: string) {
  return useQuery({
    queryKey: ["users", "search", query],
    queryFn: () => getApi().searchUsers(query),
    enabled: query.trim().length >= 2,
    staleTime: 30_000,
  });
}

// -- friendships ----------------------------------------------------------------

export function useFriendships() {
  const userId = useMyUserId();
  const { data, loading } = useSubscription<Friendship[]>(
    userId ? (cb) => getApi().subscribeFriendships(userId, cb) : null,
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

  return { friendships, accepted, incoming, outgoing, loading };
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

// -- notifications ----------------------------------------------------------------

export function useNotifications() {
  const userId = useMyUserId();
  const { data, loading } = useSubscription<AppNotification[]>(
    userId ? (cb) => getApi().subscribeNotifications(userId, cb) : null,
    [userId],
  );
  const notifications = data ?? NONE;
  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );
  return { notifications, unreadCount, loading };
}

// -- stories -------------------------------------------------------------------

export function useStories() {
  const userId = useMyUserId();
  const { data, loading } = useSubscription<Story[]>(
    userId ? (cb) => getApi().subscribeStories(userId, cb) : null,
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

  return { stories, groups, loading };
}

// -- media -------------------------------------------------------------------

export function useEventMedia(eventId: string | undefined) {
  const { data, loading } = useSubscription<MediaItem[]>(
    eventId ? (cb) => getApi().subscribeEventMedia(eventId, cb) : null,
    [eventId],
  );
  return { media: data ?? [], loading };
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
