/** Who lives in the demo city. Sign in as anyone with `<handle>@tipsy.demo`. */
import { DAY, HOUR, ME, SHOTS, face, photo, type City } from "./city";

/** [handle, name, avatar number or null, age, parties attended] */
const CROWD: [string, string, number | null, number | null, number][] = [
  ["anna.s", "Anna Stathi", 5, 24, 9],
  ["vicky.r", "Vicky Rapti", 9, 27, 14],
  ["marta.b", "Marta Bianchi", 10, 26, 22],
  ["amara", "Amara Obi", 16, 23, 6],
  ["lydia.p", "Lydia Panou", 19, 25, 17],
  ["chloe.d", "Chloé Durand", 20, 22, 3],
  ["rania", "Rania Mela", 21, 30, 28],
  ["irida", "Irida Soti", 23, 21, 2],
  ["danae.l", "Danae Lioni", 24, 28, 33],
  ["mika.t", "Mika Tanaka", 25, 26, 12],
  ["olga.k", "Olga Kremou", 27, 24, 8],
  ["faye", "Faye Dima", 28, 29, 19],
  ["joanna.w", "Joanna West", 29, 31, 5],
  ["melina", "Melina Roussou", 30, 27, 41],
  ["christina.a", "Christina Arvaniti", 32, 33, 11],
  ["naomi", "Naomi Clarke", 34, 25, 7],
  ["grace.e", "Grace Eze", 35, 28, 16],
  ["thaleia", "Thaleia Venieri", 36, 23, 4],
  ["sasha", "Sasha Petrova", 39, 26, 21],
  ["emmy", "Emmy Larsen", 40, 22, 1],
  ["despina", "Despina Gika", 41, 29, 13],
  ["filio", "Filio Kanari", 43, 24, 10],
  ["ismini", "Ismini Rally", 45, 32, 26],
  ["artemis", "Artemis Doukas", 48, 27, 37],
  ["bianca", "Bianca Silva", 49, 25, 18],
  ["stelios", "Stelios Markou", 1, 25, 6],
  ["orestis", "Orestis Lamprou", 3, 30, 24],
  ["panos.k", "Panos Kouris", 6, 28, 15],
  ["jay", "Jay Mensah", 7, 24, 9],
  ["tasos", "Tasos Vergis", 8, 23, 2],
  ["manos", "Manos Daskalakis", 11, 34, 31],
  ["lefteris", "Lefteris Pappas", 13, 29, 20],
  ["ryan.c", "Ryan Cole", 14, 27, 8],
  ["babis", "Babis Tsoukalas", 17, 58, 64],
  ["spyros", "Spyros Mavros", 18, 35, 12],
  ["fotis", "Fotis Kritikos", 22, 26, 5],
  ["aris", "Aris Nikolaou", 33, 25, 27],
  ["leo.g", "Leo Gruber", 50, 31, 10],
  ["kwame", "Kwame Asante", 51, 29, 14],
  ["marcos", "Marcos Vega", 52, 38, 45],
  ["hari", "Hari Zannos", 54, 22, 3],
  ["yannis.v", "Yannis Violaris", 55, 27, 9],
  ["vaggelis", "Vaggelis Roumeliotis", 56, 26, 7],
  ["ilias", "Ilias Foteinos", 57, 24, 11],
  ["tomek", "Tomek Nowak", 58, 28, 16],
  ["kostas.r", "Kostas Rigas", 60, 30, 23],
  ["pavlos", "Pavlos Stergiou", 61, 33, 6],
  ["jun", "Jun Park", 62, 23, 4],
  ["odysseas", "Odysseas Bekos", 64, 27, 19],
  ["nick.t", "Nick Turner", 65, 44, 8],
  ["alekos", "Alekos Vretos", 67, 26, 13],
  // No photo: these fall back to initials.
  ["thodoris", "Thodoris Karras", null, 25, 5],
  ["eva.m", "Eva Mantzou", null, 23, 2],
  ["sam", "Sam", null, null, 1],
  ["bo", "Bo Li", null, 29, 17],
  ["ioli", "Ioli Tzima", null, 21, 0],
];

export const CROWD_IDS = CROWD.map(([handle]) => `u_${handle.replace(/\W/g, "_")}`);

export function addPeople(c: City) {
  c.addUser(ME, "alexp", "Alex Papadopoulos", {
    bio: "Rooftops, house music & golden hour. Athens 🇬🇷",
    avatarUrl: face(12),
    coverUrl: photo("1514525253161-7a46d19cd819"),
    age: 27,
    interests: ["House music", "Rooftops", "Mixology", "Padel", "Photography"],
    socialLinks: { instagram: "alexp.ath", spotify: "alexp" },
    isVerified: true,
    stats: { hosted: 8, attended: 24, followers: 812, following: 340, rating: 4.8, ratingCount: 41 },
  });
  c.addUser("u_maria", "maria.k", "Maria Katsarou", {
    bio: "Sunset chaser · aperol enthusiast · always bringing the playlist",
    avatarUrl: face(47),
    isVerified: true,
    age: 25,
    interests: ["Disco", "Wine", "Sailing"],
    socialLinks: { instagram: "maria.kats", tiktok: "mariak" },
    stats: { hosted: 9, attended: 31, followers: 2140, following: 512, rating: 4.9, ratingCount: 87 },
  });
  c.addUser("u_nikos", "nikos_dj", "Nikos Vlahos", {
    bio: "DJ / producer. Melodic techno till sunrise 🌅",
    avatarUrl: face(59),
    age: 29,
    interests: ["Techno", "Vinyl", "Production"],
    socialLinks: { instagram: "nikosdj", spotify: "nikosvlahos" },
    stats: { hosted: 14, attended: 19, followers: 15320, following: 220, rating: 4.7, ratingCount: 102 },
    isVerified: true,
  });
  c.addUser("u_sofia", "sofia.laz", "Sofia Lazarou", {
    bio: "Pool days > everything. Kolonaki based 💅",
    avatarUrl: face(31),
    age: 24,
    interests: ["Pool parties", "Pilates", "Matcha"],
  });
  c.addUser("u_giannis", "gian_bbq", "Giannis Rousso", {
    bio: "If there's a grill, I'm cooking. BBQ king of the northern suburbs 🍖",
    avatarUrl: face(53),
    age: 31,
    interests: ["BBQ", "Craft beer", "Basketball"],
  });
  c.addUser("u_elena", "elena.v", "Elena Vasili", {
    bio: "Art school grad, neon lover, will beat you at beer pong",
    avatarUrl: face(44),
    age: 23,
    interests: ["Neon parties", "Art", "Beer pong"],
  });
  c.addUser("u_dimitris", "dim.tri", "Dimitris Trian", {
    bio: "Weekend sailor ⛵ Weekday consultant. Boat parties are my religion",
    avatarUrl: face(68),
    age: 33,
    interests: ["Sailing", "Deep house", "Diving"],
  });
  c.addUser("u_katerina", "kat.ath", "Katerina Alexiou", {
    bio: "Latin nights & salsa till 4am 💃",
    avatarUrl: face(26),
    age: 28,
    interests: ["Latin", "Salsa", "Travel"],
  });
  c.addUser("u_petros", "petros.g", "Petros Georgiou", {
    bio: "Game night host. Catan world champion (self-proclaimed)",
    avatarUrl: face(15),
    age: 26,
    interests: ["Board games", "Poker", "Whisky"],
  });
  c.addUser("u_zoe", "zoe.m", "Zoe Manou", {
    bio: "Festival kid all year round ✨",
    avatarUrl: face(38),
    age: 22,
    interests: ["Festivals", "Camping", "Indie"],
  });

  CROWD.forEach(([handle, name, img, age, attended], i) => {
    c.addUser(CROWD_IDS[i], handle, name, {
      bio: i % 3 === 0 ? "Here for the music and the balcony chats." : "",
      avatarUrl: img ? face(img) : null,
      role: i % 4 === 0 ? "both" : "guest",
      age,
      interests: i % 5 === 0 ? [] : [["Techno", "Disco", "Latin", "Indie"][i % 4], "Meeting people"],
      stats: {
        hosted: i % 4 === 0 ? 1 : 0,
        attended,
        followers: attended * 7,
        following: attended * 5,
        rating: 0,
        ratingCount: 0,
      },
      createdAt: c.now - (20 + i * 9) * DAY,
    });
  });

  // -- people who exist to test one thing -----------------------------------
  /** Signed up a minute ago. Nobody else refers to this account, so every list is empty. */
  c.addUser("u_newbie", "newbie", "Nia New", {
    role: "guest",
    age: null,
    interests: [],
    stats: { hosted: 0, attended: 0, followers: 0, following: 0, rating: 0, ratingCount: 0 },
    createdAt: c.now - 60_000,
  });
  /** Came alone: no photo, no age, no history. */
  c.addUser("u_kim", "kim.alone", "Kim Holm", {
    role: "guest",
    age: null,
    interests: [],
    stats: { hosted: 0, attended: 0, followers: 0, following: 0, rating: 0, ratingCount: 0 },
    createdAt: c.now - 3 * HOUR,
  });
  /** First-time host without photo, rating or cover. */
  c.addUser("u_thanos", "thanos.first", "Thanos Firstime", {
    bio: "Never hosted before. Be kind.",
    role: "host",
    age: 24,
    stats: { hosted: 1, attended: 0, followers: 0, following: 3, rating: 0, ratingCount: 0 },
    createdAt: c.now - 2 * DAY,
  });
  /** Longest name, bio and interest list the app should survive. */
  c.addUser(
    "u_long",
    "konstantinos.alexandros",
    "Konstantinos-Alexandros Papadimitrakopoulos-Hatzigiannakis",
    {
      bio: "Sound engineer by day, amateur sommelier by night, and the person who always ends up in the kitchen explaining why your speakers are out of phase. Ask me about cables. Ask me about natural wine. Do not ask me to leave before the last song, because I have never once managed it and I am not starting now.",
      avatarUrl: face(63),
      coverUrl: photo(SHOTS[8]),
      age: 36,
      interests: ["Sound engineering", "Natural wine", "Vinyl", "Cables", "Kitchen conversations", "Synthesizers", "Late trams", "Last songs"],
      socialLinks: { instagram: "konstantinos.alexandros.official", tiktok: "konstantinosalexandros", spotify: "kaph" },
      stats: { hosted: 126, attended: 1280, followers: 1_250_000, following: 9999, rating: 5, ratingCount: 1204 },
      isVerified: true,
    },
  );
  /** Greek letters in names, to check the fonts. */
  c.addUser("u_eleni_gr", "eleni_p", "Ελένη Παπαδοπούλου", {
    bio: "Πάντα στο μπαλκόνι 🌿",
    avatarUrl: face(9),
    age: 25,
  });
  /** Everything private: not discoverable, no distance, no friend requests. */
  c.addUser("u_ghost", "ghost.mode", "Stella Private", {
    bio: "Not looking to be found.",
    avatarUrl: face(41),
    age: 28,
    settings: { discoverable: false, allowFriendRequests: false, pushEnabled: false, quiet: ["hosting", "going", "friends", "memories", "nearby"] },
  });
  /** Adult, but too young for the 21+ parties. */
  c.addUser("u_iris", "iris19", "Iris Kalou", {
    avatarUrl: face(28),
    role: "guest",
    age: 19,
    stats: { hosted: 0, attended: 1, followers: 12, following: 30, rating: 0, ratingCount: 0 },
    createdAt: c.now - 9 * DAY + HOUR,
  });
  /** Alex has blocked them. */
  c.addUser("u_marios", "marios.k", "Marios Kappas", {
    bio: "I will tell you about my podcast.",
    avatarUrl: face(60),
    age: 34,
  });
  /** They have blocked Alex, so for Alex they aren't there. */
  c.addUser("u_rea", "rea.m", "Rea Mitsou", {
    bio: "Here for the dancefloor, not the small talk.",
    avatarUrl: face(44),
    age: 29,
  });
  /** Emoji in the name, and most guests wouldn't come again. */
  c.addUser("u_luna", "djluna", "DJ Luna 🌙", {
    bio: "Open format. Late, but worth it.",
    avatarUrl: face(30),
    age: 27,
    stats: { hosted: 5, attended: 9, followers: 430, following: 80, rating: 2.1, ratingCount: 19 },
  });
}
