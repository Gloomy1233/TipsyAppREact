/** The part of the phone that shows pings, as `expo-notifications` sees it. */
type Data = Record<string, unknown>;
interface Alarm {
  at: number;
  title: string;
  body: string;
  data: Data;
}
interface Handled {
  shouldShowBanner: boolean;
}

export const phone = {
  status: "denied",
  canAskAgain: true,
  /** What the person taps when the phone asks. */
  reply: "granted" as "granted" | "denied",
  asked: 0,
  alarms: new Map<string, Alarm>(),
  handle: null as null | ((n: object) => Promise<Handled>),
  tapped: null as null | ((r: object) => void),
  last: null as object | null,

  /** Out of the box. Android calls it "denied" before anybody was asked. */
  reset() {
    Object.assign(this, { status: "denied", canAskAgain: true, reply: "granted", asked: 0, last: null });
    this.alarms.clear();
  },
  allow() {
    this.status = "granted";
  },
  response: (data: Data) => ({ notification: { date: Date.now(), request: { identifier: "x", content: { data } } } }),
  tap(data: Data) {
    this.tapped?.(this.response(data));
  },
  shows: async (data: Data) => (await phone.handle!({ request: { content: { data } } })).shouldShowBanner,
};

export const modules = {
  permissions: {
    getPermissionsAsync: async () => ({ status: phone.status, canAskAgain: phone.canAskAgain }),
    requestPermissionsAsync: async () => {
      phone.asked++;
      phone.status = phone.reply;
      return { status: phone.status, canAskAgain: phone.canAskAgain };
    },
  },
  emitter: {
    addNotificationResponseReceivedListener: (fn: (r: object) => void) => {
      phone.tapped = fn;
      return { remove: () => (phone.tapped = null) };
    },
    getLastNotificationResponse: () => phone.last,
    clearLastNotificationResponse: () => (phone.last = null),
  },
  handler: {
    setNotificationHandler: ({ handleNotification }: { handleNotification: typeof phone.handle }) =>
      (phone.handle = handleNotification),
  },
  schedule: async (n: { identifier: string; content: Omit<Alarm, "at">; trigger: { date: number } }) => {
    phone.alarms.set(n.identifier, { ...n.content, at: n.trigger.date });
    return n.identifier;
  },
  cancel: async (key: string) => void phone.alarms.delete(key),
  cancelAll: async () => phone.alarms.clear(),
  list: async () => [...phone.alarms].map(([identifier, content]) => ({ identifier, content })),
};
