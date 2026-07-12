/**
 * Rich demo dataset for the bundled demo backend. Times are generated
 * relative to "now" so the feed always looks alive (one event is always
 * live, one starts in an hour, stories never look expired, ...).
 */
import type {
  AppNotification,
  Chat,
  EventAnnouncement,
  EventMember,
  EventPoll,
  EventRequest,
  Friendship,
  MediaComment,
  MediaItem,
  Message,
  Story,
  TipsyEvent,
  UserProfile,
} from "@/types/models";
import { approximateLocation } from "@/utils/geo";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const now = Date.now();

export const DEMO_USER_ID = "u_me";

const img = (id: string, w = 1200) =>
  `https://images.unsplash.com/photo-${id}?q=80&w=${w}&auto=format&fit=crop`;

const avatar = (n: number) => `https://i.pravatar.cc/300?img=${n}`;

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

const baseSettings = {
  discoverable: true,
  showDistance: true,
  allowFriendRequests: true,
  pushEnabled: true,
};

const mkUser = (
  id: string,
  handle: string,
  displayName: string,
  bio: string,
  avatarUrl: string,
  extra: Partial<UserProfile> = {},
): UserProfile => ({
  id,
  handle,
  displayName,
  bio,
  avatarUrl,
  coverUrl: null,
  role: "both",
  age: 26,
  interests: ["House music", "Cocktails", "Beach days"],
  socialLinks: {},
  isVerified: false,
  stats: {
    hosted: 2,
    attended: 11,
    followers: 180,
    following: 150,
    rating: 4.6,
    ratingCount: 12,
  },
  lastLocation: { latitude: 37.9755, longitude: 23.7348 },
  settings: baseSettings,
  createdAt: now - 200 * DAY,
  updatedAt: now - DAY,
  ...extra,
});

export const seedUsers: UserProfile[] = [
  mkUser(
    DEMO_USER_ID,
    "alexp",
    "Alex Papadopoulos",
    "Rooftops, house music & golden hour. Athens 🇬🇷",
    avatar(12),
    {
      coverUrl: img("1514525253161-7a46d19cd819"),
      role: "both",
      age: 27,
      interests: ["House music", "Rooftops", "Mixology", "Padel", "Photography"],
      socialLinks: { instagram: "alexp.ath", spotify: "alexp" },
      isVerified: true,
      stats: {
        hosted: 6,
        attended: 24,
        followers: 812,
        following: 340,
        rating: 4.8,
        ratingCount: 41,
      },
    },
  ),
  mkUser(
    "u_maria",
    "maria.k",
    "Maria Katsarou",
    "Sunset chaser · aperol enthusiast · always bringing the playlist",
    avatar(47),
    {
      isVerified: true,
      age: 25,
      interests: ["Disco", "Wine", "Sailing"],
      socialLinks: { instagram: "maria.kats", tiktok: "mariak" },
      stats: { hosted: 9, attended: 31, followers: 2140, following: 512, rating: 4.9, ratingCount: 87 },
    },
  ),
  mkUser(
    "u_nikos",
    "nikos_dj",
    "Nikos Vlahos",
    "DJ / producer. Melodic techno till sunrise 🌅",
    avatar(59),
    {
      age: 29,
      interests: ["Techno", "Vinyl", "Production"],
      socialLinks: { instagram: "nikosdj", spotify: "nikosvlahos" },
      stats: { hosted: 14, attended: 19, followers: 5320, following: 220, rating: 4.7, ratingCount: 102 },
      isVerified: true,
    },
  ),
  mkUser(
    "u_sofia",
    "sofia.laz",
    "Sofia Lazarou",
    "Pool days > everything. Kolonaki based 💅",
    avatar(31),
    { age: 24, interests: ["Pool parties", "Pilates", "Matcha"] },
  ),
  mkUser(
    "u_giannis",
    "gian_bbq",
    "Giannis Rousso",
    "If there's a grill, I'm cooking. BBQ king of the northern suburbs 🍖",
    avatar(53),
    { age: 31, interests: ["BBQ", "Craft beer", "Basketball"] },
  ),
  mkUser(
    "u_elena",
    "elena.v",
    "Elena Vasili",
    "Art school grad, neon lover, will beat you at beer pong",
    avatar(44),
    { age: 23, interests: ["Neon parties", "Art", "Beer pong"] },
  ),
  mkUser(
    "u_dimitris",
    "dim.tri",
    "Dimitris Trian",
    "Weekend sailor ⛵ Weekday consultant. Boat parties are my religion",
    avatar(68),
    { age: 33, interests: ["Sailing", "Deep house", "Diving"] },
  ),
  mkUser(
    "u_katerina",
    "kat.ath",
    "Katerina Alexiou",
    "Latin nights & salsa till 4am 💃",
    avatar(26),
    { age: 28, interests: ["Latin", "Salsa", "Travel"] },
  ),
  mkUser(
    "u_petros",
    "petros.g",
    "Petros Georgiou",
    "Game night host. Catan world champion (self-proclaimed)",
    avatar(15),
    { age: 26, interests: ["Board games", "Poker", "Whisky"] },
  ),
  mkUser(
    "u_zoe",
    "zoe.m",
    "Zoe Manou",
    "Festival kid all year round ✨",
    avatar(38),
    { age: 22, interests: ["Festivals", "Camping", "Indie"] },
  ),
];

// ---------------------------------------------------------------------------
// Events — spread around Athens
// ---------------------------------------------------------------------------

const hostSnap = (u: UserProfile) => ({
  displayName: u.displayName,
  handle: u.handle,
  avatarUrl: u.avatarUrl,
  isVerified: u.isVerified,
  rating: u.stats.rating,
});

const usersById = Object.fromEntries(seedUsers.map((u) => [u.id, u]));

const mkEvent = (
  id: string,
  hostId: string,
  input: Partial<TipsyEvent> & {
    title: string;
    startsAt: number;
    endsAt: number;
    exact: { latitude: number; longitude: number };
    address: string;
    areaLabel: string;
    city: string;
  },
): TipsyEvent => {
  const host = usersById[hostId];
  const {
    exact,
    address,
    areaLabel,
    city,
    ...rest
  } = input;
  return {
    id,
    hostId,
    host: hostSnap(host),
    description: "",
    category: "house",
    coverUrl: null,
    gallery: [],
    timezone: "Europe/Athens",
    capacity: 40,
    counts: { approved: 0, pending: 0, interested: 0, media: 0 },
    minAge: 18,
    maxAge: null,
    rules: ["Respect the space", "No photos without consent"],
    amenities: [],
    music: ["mixed"],
    playlistUrl: null,
    dressCode: null,
    entry: { type: "free", price: null, currency: "EUR" },
    visibility: "public",
    status: "upcoming",
    location: {
      exact,
      address,
      approx: approximateLocation(exact, id, areaLabel),
      city,
      hiddenUntilApproved: true,
    },
    coHostIds: [],
    tags: [],
    isFeatured: false,
    createdAt: now - 6 * DAY,
    updatedAt: now - HOUR,
    ...rest,
  };
};

export const seedEvents: TipsyEvent[] = [
  mkEvent("e_rooftop_live", "u_maria", {
    title: "Golden Hour Rooftop Sessions",
    description:
      "The rooftop is open, the aperol is flowing and the skyline is doing its thing. Come up for sunset, stay for the disco. Limited spots — this one always fills up.\n\nWe start at golden hour and go until the neighbors complain (they never do, they usually join).",
    category: "rooftop",
    coverUrl: img("1519671482749-fd09be7ccebf"),
    gallery: [img("1533174072545-7a4b6ad7a6c3"), img("1470229722913-7c0e2dbbafd3")],
    startsAt: now - 2 * HOUR,
    endsAt: now + 4 * HOUR,
    status: "live",
    capacity: 45,
    counts: { approved: 38, pending: 6, interested: 112, media: 24 },
    amenities: ["dj", "drinks", "view", "dancefloor", "soundsystem"],
    music: ["disco", "house"],
    dressCode: "Smart Casual",
    entry: { type: "free", price: null, currency: "EUR" },
    isFeatured: true,
    tags: ["sunset", "skyline", "disco"],
    exact: { latitude: 37.978, longitude: 23.7365 },
    address: "Voulis 24, 5th floor, Syntagma",
    areaLabel: "Syntagma",
    city: "Athens",
    minAge: 21,
  }),
  mkEvent("e_pool_sat", "u_sofia", {
    title: "Splash! Saturday Pool Party",
    description:
      "Private villa pool party in Vouliagkani. Inflatable flamingos provided, good vibes mandatory. DJ from 15:00, BBQ from 17:00. Bring sunscreen and your best pool float energy.",
    category: "pool",
    coverUrl: img("1530549387789-4c1017266635"),
    gallery: [img("1519046904884-53103b34b206")],
    startsAt: now + DAY + 13 * HOUR,
    endsAt: now + DAY + 21 * HOUR,
    capacity: 60,
    counts: { approved: 41, pending: 12, interested: 203, media: 0 },
    amenities: ["pool", "dj", "food", "drinks", "garden", "parking"],
    music: ["house", "afrobeats"],
    dressCode: "Beachwear",
    entry: { type: "paid", price: 1500, currency: "EUR" },
    isFeatured: true,
    tags: ["villa", "summer", "daytime"],
    exact: { latitude: 37.8135, longitude: 23.7784 },
    address: "Apollonos 12, Vouliagmeni",
    areaLabel: "Vouliagmeni",
    city: "Athens",
    minAge: 21,
  }),
  mkEvent("e_techno_wh", "u_nikos", {
    title: "VOLT: Warehouse Techno Night",
    description:
      "Raw space, big sound, no phones on the dancefloor. Melodic techno opening, peak-time from 02:00. Lineup announcement after approval — you know how it works.",
    category: "clubbing",
    coverUrl: img("1571266028243-d220c6a7a52e"),
    gallery: [img("1574391884720-bbc3740c59d1")],
    startsAt: now + 2 * DAY + 22 * HOUR,
    endsAt: now + 3 * DAY + 6 * HOUR,
    capacity: 150,
    counts: { approved: 97, pending: 23, interested: 480, media: 0 },
    amenities: ["dj", "soundsystem", "dancefloor", "smoking", "drinks"],
    music: ["techno"],
    visibility: "private",
    entry: { type: "paid", price: 1000, currency: "EUR" },
    isFeatured: true,
    tags: ["warehouse", "underground", "melodic"],
    exact: { latitude: 37.9838, longitude: 23.7075 },
    address: "Piraios 187, Tavros",
    areaLabel: "Tavros",
    city: "Athens",
    minAge: 21,
  }),
  mkEvent("e_bbq_sun", "u_giannis", {
    title: "Backyard BBQ & Craft Beers",
    description:
      "Slow-smoked brisket (14 hours, worth it), souvlaki for the classics, and a fridge full of Greek craft beer. Family-style tables in the garden. Vegetarian options that aren't sad. Bring nothing but appetite.",
    category: "bbq",
    coverUrl: img("1555939594-58d7cb561ad1"),
    startsAt: now + 5 * DAY + 14 * HOUR,
    endsAt: now + 5 * DAY + 20 * HOUR,
    capacity: 30,
    counts: { approved: 18, pending: 4, interested: 66, media: 0 },
    amenities: ["food", "drinks", "garden", "games", "parking"],
    music: ["rock", "pop"],
    entry: { type: "free", price: null, currency: "EUR" },
    tags: ["brisket", "craftbeer", "chill"],
    exact: { latitude: 38.0592, longitude: 23.8039 },
    address: "Anthemion 8, Kifisia",
    areaLabel: "Kifisia",
    city: "Athens",
    minAge: null,
  }),
  mkEvent("e_beach_fri", "u_zoe", {
    title: "Full Moon Beach Bonfire",
    description:
      "Bonfire on the quiet end of Schinias beach. Acoustic sets, marshmallows, midnight swim for the brave. We leave the beach cleaner than we found it — bring a bag, take a memory.",
    category: "beach",
    coverUrl: img("1414073875831-b47709631146"),
    startsAt: now + 4 * DAY + 19 * HOUR,
    endsAt: now + 5 * DAY + 2 * HOUR,
    capacity: 50,
    counts: { approved: 27, pending: 9, interested: 154, media: 0 },
    amenities: ["byob", "games"],
    music: ["indie", "pop"],
    entry: { type: "free", price: null, currency: "EUR" },
    tags: ["bonfire", "fullmoon", "acoustic"],
    exact: { latitude: 38.1408, longitude: 24.0357 },
    address: "Schinias Beach, north end parking",
    areaLabel: "Schinias",
    city: "Marathon",
    minAge: 18,
    visibility: "public",
  }),
  mkEvent("e_boat_sat", "u_dimitris", {
    title: "Saronic Sunset Sail & Swim",
    description:
      "Catamaran day trip: swim stops at two coves, deep house on deck, dinner on board as the sun drops. 18 spots only. Skipper included, seasickness not.",
    category: "boat",
    coverUrl: img("1500514966906-fe245eea9344"),
    startsAt: now + 6 * DAY + 15 * HOUR,
    endsAt: now + 6 * DAY + 22 * HOUR,
    capacity: 18,
    counts: { approved: 15, pending: 7, interested: 98, media: 0 },
    amenities: ["food", "drinks", "view", "soundsystem"],
    music: ["house"],
    entry: { type: "paid", price: 6500, currency: "EUR" },
    visibility: "private",
    tags: ["catamaran", "swim", "sunset"],
    exact: { latitude: 37.9339, longitude: 23.6469 },
    address: "Alimos Marina, Pier 4",
    areaLabel: "Alimos Marina",
    city: "Athens",
    minAge: 23,
    isFeatured: true,
  }),
  mkEvent("e_games_thu", "u_petros", {
    title: "Board Games & Bad Decisions",
    description:
      "Catan, poker, Mario Kart on the projector. Pizza at halftime. Loser of the final does the dishes. Small cozy group — first timers very welcome.",
    category: "games",
    coverUrl: img("1610890716171-6b1bb98ffd09"),
    startsAt: now + 3 * DAY + 19 * HOUR,
    endsAt: now + 4 * DAY,
    capacity: 12,
    counts: { approved: 8, pending: 2, interested: 31, media: 0 },
    amenities: ["games", "food", "drinks"],
    music: ["indie"],
    entry: { type: "free", price: null, currency: "EUR" },
    visibility: "inviteOnly",
    tags: ["catan", "poker", "cozy"],
    exact: { latitude: 37.9908, longitude: 23.7325 },
    address: "Ippokratous 54, Exarchia",
    areaLabel: "Exarchia",
    city: "Athens",
    minAge: null,
  }),
  mkEvent("e_latin_fri", "u_katerina", {
    title: "Noche Latina: Salsa on the Terrace",
    description:
      "Beginner-friendly salsa lesson at 21:00 sharp, then social dancing till late. Mojitos on rotation. No partner needed — we rotate. Leather soles recommended.",
    category: "cocktail",
    coverUrl: img("1516450360452-9312f5e86fc7"),
    startsAt: now + 4 * DAY + 21 * HOUR,
    endsAt: now + 5 * DAY + 3 * HOUR,
    capacity: 40,
    counts: { approved: 22, pending: 5, interested: 89, media: 0 },
    amenities: ["dj", "drinks", "dancefloor", "view"],
    music: ["latin"],
    dressCode: "Smart Casual",
    entry: { type: "paid", price: 800, currency: "EUR" },
    tags: ["salsa", "lesson", "mojitos"],
    exact: { latitude: 37.9634, longitude: 23.7261 },
    address: "Falirou 5, Koukaki",
    areaLabel: "Koukaki",
    city: "Athens",
    minAge: 18,
  }),
  mkEvent("e_house_past", "u_me", {
    title: "Apartment 4B: Housewarming",
    description:
      "New place, same chaos. Come christen the balcony. BYOB, I'll handle the rest.",
    category: "house",
    coverUrl: img("1492684223066-81342ee5ff30"),
    startsAt: now - 8 * DAY,
    endsAt: now - 8 * DAY + 7 * HOUR,
    status: "ended",
    capacity: 25,
    counts: { approved: 23, pending: 0, interested: 54, media: 31 },
    amenities: ["byob", "games", "view"],
    music: ["mixed"],
    entry: { type: "free", price: null, currency: "EUR" },
    tags: ["housewarming"],
    exact: { latitude: 37.9687, longitude: 23.728 },
    address: "Dimitrakopoulou 88, Koukaki",
    areaLabel: "Koukaki",
    city: "Athens",
    minAge: null,
  }),
  mkEvent("e_afterparty", "u_nikos", {
    title: "VOLT Afterhours (Secret Location)",
    description:
      "You know what this is. Doors at 06:00, coffee and techno until noon. Location drops 1 hour before doors, approved guests only.",
    category: "afterparty",
    coverUrl: img("1598488035139-bdbb2231ce04"),
    startsAt: now + 3 * DAY + 6 * HOUR,
    endsAt: now + 3 * DAY + 12 * HOUR,
    capacity: 60,
    counts: { approved: 12, pending: 31, interested: 240, media: 0 },
    amenities: ["dj", "soundsystem", "smoking"],
    music: ["techno", "house"],
    visibility: "inviteOnly",
    entry: { type: "paid", price: 500, currency: "EUR" },
    tags: ["afterhours", "secret"],
    exact: { latitude: 37.9744, longitude: 23.72 },
    address: "Revealed after approval",
    areaLabel: "Gazi",
    city: "Athens",
    minAge: 23,
  }),
  mkEvent("e_open_air", "u_maria", {
    title: "Vinyl Picnic at Philopappou",
    description:
      "Blankets, portable turntable, natural wine and Acropolis views. Golden hour picnic with strictly vinyl sets — bring a record if you have one, bring snacks either way.",
    category: "outdoor",
    coverUrl: img("1506157786151-b8491531f063"),
    startsAt: now + 2 * DAY + 17 * HOUR,
    endsAt: now + 2 * DAY + 21 * HOUR,
    capacity: 35,
    counts: { approved: 19, pending: 3, interested: 77, media: 0 },
    amenities: ["byob", "view", "games"],
    music: ["disco", "indie", "greek"],
    entry: { type: "free", price: null, currency: "EUR" },
    tags: ["vinyl", "picnic", "acropolis"],
    exact: { latitude: 37.9681, longitude: 23.7211 },
    address: "Philopappou Hill, west meadow",
    areaLabel: "Philopappou",
    city: "Athens",
    minAge: null,
  }),
];

// fix the open-air event location (public, not hidden)
const openAir = seedEvents.find((e) => e.id === "e_open_air")!;
openAir.location.hiddenUntilApproved = false;

// ---------------------------------------------------------------------------
// Requests & members
// ---------------------------------------------------------------------------

const reqUserSnap = (u: UserProfile) => ({
  displayName: u.displayName,
  handle: u.handle,
  avatarUrl: u.avatarUrl,
  age: u.age,
  attended: u.stats.attended,
});

export const seedRequests: EventRequest[] = [
  {
    id: "e_rooftop_live_u_me",
    eventId: "e_rooftop_live",
    userId: DEMO_USER_ID,
    user: reqUserSnap(usersById[DEMO_USER_ID]),
    hostId: "u_maria",
    status: "approved",
    message: "Maria! Saving me a spot at the rail? 🌇",
    plusOnes: 0,
    answeredAt: now - DAY,
    createdAt: now - 2 * DAY,
  },
  {
    id: "e_pool_sat_u_me",
    eventId: "e_pool_sat",
    userId: DEMO_USER_ID,
    user: reqUserSnap(usersById[DEMO_USER_ID]),
    hostId: "u_sofia",
    status: "pending",
    message: "Bringing the good sunscreen and a speaker backup 🏊",
    plusOnes: 1,
    answeredAt: null,
    createdAt: now - 5 * HOUR,
  },
  {
    id: "e_techno_wh_u_me",
    eventId: "e_techno_wh",
    userId: DEMO_USER_ID,
    user: reqUserSnap(usersById[DEMO_USER_ID]),
    hostId: "u_nikos",
    status: "approved",
    message: null,
    plusOnes: 0,
    answeredAt: now - 10 * HOUR,
    createdAt: now - DAY,
  },
  // Incoming requests for the demo user's own past event are not interesting;
  // instead give the demo user a live hosted event scenario via e_house_next.
  {
    id: "e_house_next_u_elena",
    eventId: "e_house_next",
    userId: "u_elena",
    user: reqUserSnap(usersById["u_elena"]),
    hostId: DEMO_USER_ID,
    status: "pending",
    message: "Neon face paint on me if I'm in 🎨",
    plusOnes: 1,
    answeredAt: null,
    createdAt: now - 3 * HOUR,
  },
  {
    id: "e_house_next_u_petros",
    eventId: "e_house_next",
    userId: "u_petros",
    user: reqUserSnap(usersById["u_petros"]),
    hostId: DEMO_USER_ID,
    status: "pending",
    message: "I'll bring Catan. And tequila. Both get played.",
    plusOnes: 0,
    answeredAt: null,
    createdAt: now - 90 * 60_000,
  },
  {
    id: "e_house_next_u_zoe",
    eventId: "e_house_next",
    userId: "u_zoe",
    user: reqUserSnap(usersById["u_zoe"]),
    hostId: DEMO_USER_ID,
    status: "approved",
    message: "YES. Finally.",
    plusOnes: 0,
    answeredAt: now - 4 * HOUR,
    createdAt: now - 6 * HOUR,
  },
  {
    id: "e_boat_sat_u_me",
    eventId: "e_boat_sat",
    userId: DEMO_USER_ID,
    user: reqUserSnap(usersById[DEMO_USER_ID]),
    hostId: "u_dimitris",
    status: "rejected",
    message: "Room for one more sailor?",
    plusOnes: 0,
    answeredAt: now - 2 * HOUR,
    createdAt: now - DAY,
  },
];

// The demo user's own upcoming event
seedEvents.push(
  mkEvent("e_house_next", DEMO_USER_ID, {
    title: "Neon Nights: Balcony Edition",
    description:
      "Round two of the infamous balcony sessions — this time in UV. Blacklights, neon paint station at the door, and a playlist that goes from disco to house as the night warms up.\n\nCapacity is tight so request early. Paint is provided, white clothes recommended (they glow).",
    category: "house",
    coverUrl: img("1545128485-c400e7702796"),
    gallery: [img("1571935441005-16504cee6b91", 800)],
    startsAt: now + DAY + 20 * HOUR,
    endsAt: now + 2 * DAY + 3 * HOUR,
    capacity: 30,
    counts: { approved: 12, pending: 2, interested: 58, media: 0 },
    amenities: ["dj", "drinks", "byob", "dancefloor", "view"],
    music: ["disco", "house"],
    dressCode: "Neon / Glow",
    entry: { type: "free", price: null, currency: "EUR" },
    tags: ["neon", "uv", "balcony"],
    exact: { latitude: 37.9687, longitude: 23.728 },
    address: "Dimitrakopoulou 88, Koukaki",
    areaLabel: "Koukaki",
    city: "Athens",
    minAge: 21,
  }),
);

const memberSnap = (u: UserProfile) => ({
  displayName: u.displayName,
  handle: u.handle,
  avatarUrl: u.avatarUrl,
});

const mkMember = (
  eventId: string,
  userId: string,
  role: EventMember["role"],
  checkedIn = false,
): EventMember => ({
  id: `${eventId}_${userId}`,
  eventId,
  userId,
  role,
  user: memberSnap(usersById[userId]),
  checkedInAt: checkedIn ? now - HOUR : null,
  joinedAt: now - 2 * DAY,
});

export const seedMembers: EventMember[] = [
  mkMember("e_rooftop_live", "u_maria", "host", true),
  mkMember("e_rooftop_live", DEMO_USER_ID, "guest", true),
  mkMember("e_rooftop_live", "u_nikos", "guest", true),
  mkMember("e_rooftop_live", "u_sofia", "guest", true),
  mkMember("e_rooftop_live", "u_elena", "guest", false),
  mkMember("e_rooftop_live", "u_katerina", "guest", true),
  mkMember("e_rooftop_live", "u_zoe", "guest", false),
  mkMember("e_techno_wh", "u_nikos", "host"),
  mkMember("e_techno_wh", DEMO_USER_ID, "guest"),
  mkMember("e_techno_wh", "u_elena", "guest"),
  mkMember("e_house_next", DEMO_USER_ID, "host"),
  mkMember("e_house_next", "u_zoe", "guest"),
  mkMember("e_house_next", "u_maria", "cohost"),
  mkMember("e_house_past", DEMO_USER_ID, "host"),
  mkMember("e_house_past", "u_maria", "guest"),
  mkMember("e_house_past", "u_petros", "guest"),
  mkMember("e_house_past", "u_elena", "guest"),
];

// ---------------------------------------------------------------------------
// Chats & messages
// ---------------------------------------------------------------------------

export const seedChats: Chat[] = [
  {
    id: "c_event_rooftop",
    type: "event",
    eventId: "e_rooftop_live",
    name: "Golden Hour Rooftop Sessions",
    photoUrl: img("1519671482749-fd09be7ccebf", 400),
    participantIds: ["u_maria", DEMO_USER_ID, "u_nikos", "u_sofia", "u_katerina"],
    participants: {
      u_maria: memberSnap(usersById["u_maria"]),
      [DEMO_USER_ID]: memberSnap(usersById[DEMO_USER_ID]),
      u_nikos: memberSnap(usersById["u_nikos"]),
      u_sofia: memberSnap(usersById["u_sofia"]),
      u_katerina: memberSnap(usersById["u_katerina"]),
    },
    lastMessage: {
      text: "The sax guy is BACK 🎷",
      senderId: "u_katerina",
      type: "text",
      at: now - 4 * 60_000,
    },
    unread: { [DEMO_USER_ID]: 3 },
    typing: {},
    mutedBy: [],
    createdAt: now - 2 * DAY,
    updatedAt: now - 4 * 60_000,
  },
  {
    id: "c_dm_maria",
    type: "dm",
    eventId: null,
    name: null,
    photoUrl: null,
    participantIds: [DEMO_USER_ID, "u_maria"],
    participants: {
      [DEMO_USER_ID]: memberSnap(usersById[DEMO_USER_ID]),
      u_maria: memberSnap(usersById["u_maria"]),
    },
    lastMessage: {
      text: "Bring your camera tonight, the light is going to be unreal",
      senderId: "u_maria",
      type: "text",
      at: now - 40 * 60_000,
    },
    unread: { [DEMO_USER_ID]: 1 },
    typing: {},
    mutedBy: [],
    createdAt: now - 30 * DAY,
    updatedAt: now - 40 * 60_000,
  },
  {
    id: "c_dm_nikos",
    type: "dm",
    eventId: null,
    name: null,
    photoUrl: null,
    participantIds: [DEMO_USER_ID, "u_nikos"],
    participants: {
      [DEMO_USER_ID]: memberSnap(usersById[DEMO_USER_ID]),
      u_nikos: memberSnap(usersById["u_nikos"]),
    },
    lastMessage: {
      text: "You're on the list for VOLT ✅ doors 23:00",
      senderId: "u_nikos",
      type: "text",
      at: now - 10 * HOUR,
    },
    unread: {},
    typing: {},
    mutedBy: [],
    createdAt: now - 12 * DAY,
    updatedAt: now - 10 * HOUR,
  },
  {
    id: "c_event_neon",
    type: "event",
    eventId: "e_house_next",
    name: "Neon Nights: Balcony Edition",
    photoUrl: img("1545128485-c400e7702796", 400),
    participantIds: [DEMO_USER_ID, "u_zoe", "u_maria"],
    participants: {
      [DEMO_USER_ID]: memberSnap(usersById[DEMO_USER_ID]),
      u_zoe: memberSnap(usersById["u_zoe"]),
      u_maria: memberSnap(usersById["u_maria"]),
    },
    lastMessage: {
      text: "Do we have enough UV paint for 30 people though 😅",
      senderId: "u_zoe",
      type: "text",
      at: now - 3 * HOUR,
    },
    unread: {},
    typing: {},
    mutedBy: [],
    createdAt: now - 3 * DAY,
    updatedAt: now - 3 * HOUR,
  },
];

const mkMsg = (
  id: string,
  chatId: string,
  senderId: string,
  text: string,
  at: number,
  extra: Partial<Message> = {},
): Message => ({
  id,
  chatId,
  senderId,
  sender: {
    displayName: usersById[senderId].displayName,
    avatarUrl: usersById[senderId].avatarUrl,
  },
  type: "text",
  text,
  mediaUrl: null,
  mediaAspectRatio: null,
  replyTo: null,
  reactions: {},
  readBy: [senderId],
  createdAt: at,
  ...extra,
});

export const seedMessages: Message[] = [
  // Rooftop event chat
  mkMsg("m1", "c_event_rooftop", "u_maria", "Doors are open people! Elevator code is 2580, 5th floor 🚪", now - 3 * HOUR, {
    type: "announcement",
  }),
  mkMsg("m2", "c_event_rooftop", "u_sofia", "omw with 2 friends, save us sunbeds 🙏", now - 2.5 * HOUR),
  mkMsg("m3", "c_event_rooftop", "u_nikos", "Sound system is warm. Opening with some slow disco 🎚️", now - 2 * HOUR, {
    reactions: { "🔥": ["u_maria", "u_sofia", DEMO_USER_ID] },
  }),
  mkMsg("m4", "c_event_rooftop", DEMO_USER_ID, "That sunset view already 😍 heading up in 10", now - 100 * 60_000),
  mkMsg("m5", "c_event_rooftop", "u_maria", "Aperol station restocked, second fridge on the left 🍹", now - HOUR),
  mkMsg("m6", "c_event_rooftop", "u_katerina", "The sax guy is BACK 🎷", now - 4 * 60_000, {
    reactions: { "🎉": ["u_maria"], "😂": ["u_sofia", "u_nikos"] },
  }),
  // DM Maria
  mkMsg("m7", "c_dm_maria", DEMO_USER_ID, "Tonight is going to be a movie. Need me to bring anything?", now - HOUR),
  mkMsg("m8", "c_dm_maria", "u_maria", "Bring your camera tonight, the light is going to be unreal", now - 40 * 60_000),
  // DM Nikos
  mkMsg("m9", "c_dm_nikos", DEMO_USER_ID, "Yo! Am I approved for VOLT? Asking for my whole personality", now - 11 * HOUR),
  mkMsg("m10", "c_dm_nikos", "u_nikos", "You're on the list for VOLT ✅ doors 23:00", now - 10 * HOUR, {
    reactions: { "🙌": [DEMO_USER_ID] },
  }),
  // Neon event chat
  mkMsg("m11", "c_event_neon", DEMO_USER_ID, "Team! Blacklights arrived today. This balcony is about to glow 💜", now - 5 * HOUR),
  mkMsg("m12", "c_event_neon", "u_maria", "I can co-host the door for the first hour", now - 4 * HOUR),
  mkMsg("m13", "c_event_neon", "u_zoe", "Do we have enough UV paint for 30 people though 😅", now - 3 * HOUR),
];

// ---------------------------------------------------------------------------
// Media, stories
// ---------------------------------------------------------------------------

const ownerSnap = (u: UserProfile) => ({
  displayName: u.displayName,
  handle: u.handle,
  avatarUrl: u.avatarUrl,
});

const mkMedia = (
  id: string,
  eventId: string,
  ownerId: string,
  url: string,
  aspectRatio: number,
  caption: string | null,
  likeCount: number,
  at: number,
): MediaItem => ({
  id,
  eventId,
  ownerId,
  owner: ownerSnap(usersById[ownerId]),
  kind: "photo",
  url,
  thumbUrl: url,
  aspectRatio,
  caption,
  likeCount,
  commentCount: 0,
  likedBy: likeCount > 0 ? ["u_maria"] : [],
  createdAt: at,
});

export const seedMedia: MediaItem[] = [
  mkMedia("md1", "e_rooftop_live", "u_sofia", img("1533174072545-7a4b6ad7a6c3", 900), 0.8, "golden hour didn't disappoint ✨", 24, now - 90 * 60_000),
  mkMedia("md2", "e_rooftop_live", "u_nikos", img("1470229722913-7c0e2dbbafd3", 900), 1.33, "the decks with a view", 31, now - 80 * 60_000),
  mkMedia("md3", "e_rooftop_live", DEMO_USER_ID, img("1519671482749-fd09be7ccebf", 900), 1.5, null, 12, now - 60 * 60_000),
  mkMedia("md4", "e_rooftop_live", "u_katerina", img("1514525253161-7a46d19cd819", 900), 0.75, "found the dance floor", 19, now - 30 * 60_000),
  mkMedia("md5", "e_rooftop_live", "u_maria", img("1516450360452-9312f5e86fc7", 900), 1.0, "cheers from the host 🍸", 45, now - 20 * 60_000),
  mkMedia("md6", "e_house_past", "u_elena", img("1492684223066-81342ee5ff30", 900), 1.33, "4B forever", 28, now - 8 * DAY + 3 * HOUR),
  mkMedia("md7", "e_house_past", "u_petros", img("1571935441005-16504cee6b91", 900), 1.0, null, 15, now - 8 * DAY + 4 * HOUR),
];

export const seedMediaComments: MediaComment[] = [
  {
    id: "mc1",
    mediaId: "md1",
    userId: "u_maria",
    user: { displayName: "Maria Katsarou", avatarUrl: avatar(47) },
    text: "Frame it 😍",
    createdAt: now - 70 * 60_000,
  },
  {
    id: "mc2",
    mediaId: "md5",
    userId: DEMO_USER_ID,
    user: { displayName: "Alex Papadopoulos", avatarUrl: avatar(12) },
    text: "Host of the year, no contest",
    createdAt: now - 15 * 60_000,
  },
];
seedMedia.find((m) => m.id === "md1")!.commentCount = 1;
seedMedia.find((m) => m.id === "md5")!.commentCount = 1;

export const seedStories: Story[] = [
  {
    id: "s1",
    ownerId: "u_maria",
    owner: ownerSnap(usersById["u_maria"]),
    eventId: "e_rooftop_live",
    eventTitle: "Golden Hour Rooftop Sessions",
    kind: "photo",
    url: img("1533174072545-7a4b6ad7a6c3", 900),
    expiresAt: now + 20 * HOUR,
    viewedBy: [],
    createdAt: now - 4 * HOUR,
  },
  {
    id: "s2",
    ownerId: "u_nikos",
    owner: ownerSnap(usersById["u_nikos"]),
    eventId: "e_rooftop_live",
    eventTitle: "Golden Hour Rooftop Sessions",
    kind: "photo",
    url: img("1574391884720-bbc3740c59d1", 900),
    expiresAt: now + 22 * HOUR,
    viewedBy: [DEMO_USER_ID],
    createdAt: now - 2 * HOUR,
  },
  {
    id: "s3",
    ownerId: "u_zoe",
    owner: ownerSnap(usersById["u_zoe"]),
    eventId: null,
    eventTitle: null,
    kind: "photo",
    url: img("1506157786151-b8491531f063", 900),
    expiresAt: now + 12 * HOUR,
    viewedBy: [],
    createdAt: now - 12 * HOUR,
  },
  {
    id: "s4",
    ownerId: "u_sofia",
    owner: ownerSnap(usersById["u_sofia"]),
    eventId: "e_pool_sat",
    eventTitle: "Splash! Saturday Pool Party",
    kind: "photo",
    url: img("1530549387789-4c1017266635", 900),
    expiresAt: now + 18 * HOUR,
    viewedBy: [],
    createdAt: now - 6 * HOUR,
  },
];

// ---------------------------------------------------------------------------
// Social graph
// ---------------------------------------------------------------------------

const friendPair = (
  a: string,
  b: string,
  status: Friendship["status"],
  requestedBy: string,
): Friendship => {
  const [low, high] = [a, b].sort();
  return {
    id: `${low}_${high}`,
    userIds: [low, high] as [string, string],
    requestedBy,
    status,
    users: {
      [a]: {
        displayName: usersById[a].displayName,
        handle: usersById[a].handle,
        avatarUrl: usersById[a].avatarUrl,
      },
      [b]: {
        displayName: usersById[b].displayName,
        handle: usersById[b].handle,
        avatarUrl: usersById[b].avatarUrl,
      },
    },
    createdAt: now - 20 * DAY,
    acceptedAt: status === "accepted" ? now - 19 * DAY : null,
  };
};

export const seedFriendships: Friendship[] = [
  friendPair(DEMO_USER_ID, "u_maria", "accepted", "u_maria"),
  friendPair(DEMO_USER_ID, "u_nikos", "accepted", DEMO_USER_ID),
  friendPair(DEMO_USER_ID, "u_zoe", "accepted", "u_zoe"),
  friendPair(DEMO_USER_ID, "u_petros", "accepted", DEMO_USER_ID),
  friendPair(DEMO_USER_ID, "u_elena", "pending", "u_elena"),
  friendPair(DEMO_USER_ID, "u_dimitris", "pending", "u_dimitris"),
];

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

export const seedNotifications: AppNotification[] = [
  {
    id: "n1",
    userId: DEMO_USER_ID,
    type: "eventLive",
    title: "Golden Hour Rooftop Sessions is live 🎉",
    body: "38 people are already there. The rooftop is officially open.",
    imageUrl: img("1519671482749-fd09be7ccebf", 400),
    data: { eventId: "e_rooftop_live" },
    read: false,
    createdAt: now - 2 * HOUR,
  },
  {
    id: "n2",
    userId: DEMO_USER_ID,
    type: "newRequest",
    title: "New join request",
    body: "Elena Vasili wants to join Neon Nights: Balcony Edition (+1 guest).",
    imageUrl: avatar(44),
    data: { eventId: "e_house_next", requestId: "e_house_next_u_elena" },
    read: false,
    createdAt: now - 3 * HOUR,
  },
  {
    id: "n3",
    userId: DEMO_USER_ID,
    type: "requestApproved",
    title: "You're in! 🎊",
    body: "Nikos approved your request for VOLT: Warehouse Techno Night.",
    imageUrl: img("1571266028243-d220c6a7a52e", 400),
    data: { eventId: "e_techno_wh" },
    read: false,
    createdAt: now - 10 * HOUR,
  },
  {
    id: "n4",
    userId: DEMO_USER_ID,
    type: "friendRequest",
    title: "Friend request",
    body: "Elena Vasili wants to be friends.",
    imageUrl: avatar(44),
    data: { userId: "u_elena" },
    read: true,
    createdAt: now - DAY,
  },
  {
    id: "n5",
    userId: DEMO_USER_ID,
    type: "mediaLike",
    title: "Maria liked your photo",
    body: "Your shot from Golden Hour Rooftop Sessions is getting love.",
    imageUrl: img("1519671482749-fd09be7ccebf", 400),
    data: { mediaId: "md3", eventId: "e_rooftop_live" },
    read: true,
    createdAt: now - 50 * 60_000,
  },
  {
    id: "n6",
    userId: DEMO_USER_ID,
    type: "nearbyEvent",
    title: "New party near you 📍",
    body: "Vinyl Picnic at Philopappou — 1.2km away, this Wednesday.",
    imageUrl: img("1506157786151-b8491531f063", 400),
    data: { eventId: "e_open_air" },
    read: true,
    createdAt: now - 2 * DAY,
  },
  {
    id: "n7",
    userId: DEMO_USER_ID,
    type: "requestRejected",
    title: "Request declined",
    body: "Saronic Sunset Sail & Swim is at capacity. Dimitris says next time!",
    imageUrl: img("1500514966906-fe245eea9344", 400),
    data: { eventId: "e_boat_sat" },
    read: false,
    createdAt: now - 2 * HOUR,
  },
];

// ---------------------------------------------------------------------------
// Live extras
// ---------------------------------------------------------------------------

export const seedAnnouncements: EventAnnouncement[] = [
  {
    id: "a1",
    eventId: "e_rooftop_live",
    hostId: "u_maria",
    text: "Elevator code 2580 · 5th floor. Aperol station by the second fridge 🍹",
    pinned: true,
    createdAt: now - 3 * HOUR,
  },
  {
    id: "a2",
    eventId: "e_rooftop_live",
    hostId: "u_maria",
    text: "Live sax set at sunset — grab a spot at the west rail 🎷",
    pinned: false,
    createdAt: now - 30 * 60_000,
  },
];

export const seedPolls: EventPoll[] = [
  {
    id: "p1",
    eventId: "e_rooftop_live",
    createdBy: "u_maria",
    question: "What's the 01:00 vibe?",
    options: [
      { id: "o1", label: "Keep the disco going 🪩", votes: 14 },
      { id: "o2", label: "Switch to house 🏠", votes: 9 },
      { id: "o3", label: "Greek hour 🇬🇷", votes: 11 },
    ],
    votedBy: {},
    closesAt: now + 2 * HOUR,
    createdAt: now - HOUR,
  },
];
