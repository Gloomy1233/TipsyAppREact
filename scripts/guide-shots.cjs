/**
 * The pictures of docs/PARTY-GUIDE.md, in the order of a night. Take them again after a change:
 *
 *   node scripts/shoot.cjs scripts/guide-shots.cjs --look neon --theme dark
 *
 * Half of them: `--only` with names, separated by commas. Each works on its own, unless it has no `go`.
 */
const pause = (ms) => async (p) => p.sleep(ms);
const down = (by) => async (p) => {
  await p.wheel(by);
  await p.sleep(500);
};
const field = (p, starts) =>
  p.js(`(()=>{const i=[...document.querySelectorAll('input,textarea')].find(x=>x.placeholder.startsWith(${JSON.stringify(starts)}));i.focus();return 1})()`);

/** Nobody waits at Alex' own party after this, so the line on top of every page is gone. */
const quiet = (name) => ({ name, shot: false, go: "event/e_host_live/live", do: async (p) => {
  // Ryan is being fetched already, then Babis and Manos.
  for (let i = 0; i < 3; i++) {
    if (i > 0) {
      await p.tap("I'll get it");
      await p.sleep(1300);
    }
    await p.tap("Yes, let them in");
    await p.sleep(1500);
  }
} });

const host = [
  quiet("host-00"),
  { name: "host-01-name", go: "event/new", do: async (p) => {
    await field(p, "Neon Nights");
    await p.type("BBQ on the roof");
    await p.sleep(400);
  } },
  { name: "host-02-when", do: async (p) => {
    await p.tap("Continue");
    await p.sleep(4500);
  } },
  { name: "host-03-address", go: "event/e_house_next/edit", do: async (p) => {
    await p.tap("Time, place");
    await p.sleep(900);
    await p.scrollTo("Who sees your address, and when?", "start");
    await p.sleep(500);
  } },
  { name: "host-04-way-in", go: "event/e_house_next/edit", do: async (p) => {
    await p.tap("Guests");
    await p.sleep(900);
  } },
  { name: "host-05-extras", go: "event/e_house_next/edit", do: async (p) => {
    await p.tap("Extras");
    await p.sleep(600);
    await p.tap("Keep it simple");
    await p.sleep(600);
    await p.scrollTo("Games");
    await p.sleep(400);
  } },
  { name: "host-06-published", go: "event/e_host_empty?published=1", do: pause(1200) },
  { name: "host-07-invites", go: "event/e_host_one/invites", do: pause(700) },
  { name: "host-08-code", go: "event/e_host_one/invites", do: async (p) => {
    await p.scrollTo("Up to 10 people");
    await p.tap("Make a code");
    await p.sleep(1600);
  } },
  { name: "host-09-what-now", go: "event/e_host_one", do: pause(700) },
  { name: "host-10-requests", go: "event/e_host_busy/requests", do: pause(700) },
  { name: "host-11-with-a-job", go: "event/e_host_busy/requests", do: down(520) },
  { name: "host-12-heads", go: "event/e_host_heads/requests?tab=approved", do: pause(700) },
  { name: "host-17-end", go: "event/e_host_late/live", do: down(1500) },
  { name: "host-18-songs", go: "event/e_host_ending/live", do: pause(700) },
  { name: "host-19-notes", go: "event/e_house_past/notes", do: pause(700) },
  { name: "host-20-simple", go: "event/e_host_simple", do: pause(700) },
  { name: "host-21-shows-up", go: "event/e_host_busy/requests", do: pause(1000) },
  { name: "host-22-guests-say", go: "user/u_maria", do: down(420) },
];

/** With somebody downstairs. */
const door = [
  { name: "host-13-home", go: "home", do: pause(700) },
  { name: "host-14-downstairs", go: "event/e_host_live/live", do: pause(700) },
  { name: "host-15-arrived", go: "event/e_host_live/live", do: down(680) },
  { name: "host-16-door", go: "event/e_host_live/door", do: pause(900) },
];

const guest = [
  quiet("guest-00"),
  { name: "guest-01-home", go: "home", do: pause(800) },
  { name: "guest-02-swipe", go: "clips", do: pause(900) },
  { name: "guest-03-party", go: "event/e_open_air", do: down(330) },
  { name: "guest-04-ask", do: async (p) => {
    await p.tap("Ask for a spot");
    await p.sleep(1000);
  } },
  { name: "guest-05-sent", do: async (p) => {
    await p.tap("Send request");
    await p.sleep(1800);
  } },
  { name: "guest-06-waiting", go: "event/e_pool_sat", do: pause(800) },
  { name: "guest-07-yes", go: "event/e_yes_new", do: pause(1500) },
  { name: "guest-08-later", go: "event/e_key_later", do: down(260) },
  { name: "guest-09-confirm", go: "event/e_key_open", do: down(330) },
  { name: "guest-10-address", go: "event/e_soon_in", do: down(330) },
  { name: "guest-11-near", go: "event/e_door_live", do: down(180) },
  { name: "guest-12-told", do: async (p) => {
    await p.tap("I'm downstairs");
    await p.sleep(1100);
  } },
  { name: "guest-13-fetched", do: pause(4200) },
  { name: "guest-14-check-in", go: "event/e_door_live/live", do: pause(900) },
  { name: "guest-15-checked-in", do: async (p) => {
    await p.tap("Check in");
    await p.sleep(900);
  } },
  { name: "guest-16-clips", go: "event/e_rooftop_live/clips", do: pause(1000) },
  { name: "guest-17-leave", go: "event/e_job_now/slip-out", do: pause(800) },
  { name: "guest-18-over", go: "event/e_key_locked", do: pause(800) },
  { name: "guest-19-no", go: "event/e_boat_sat", do: pause(700) },
  { name: "guest-20-full", go: "event/e_full", do: down(430) },
  { name: "guest-21-taken-back", go: "event/e_key_back", do: down(330) },
  { name: "guest-22-called-off", go: "event/e_cancelled_in", do: pause(700) },
  { name: "guest-23-private", go: "event/e_private_new", do: down(330) },
  { name: "guest-24-code", go: "invite/DEMKEY", do: pause(900) },
  { name: "guest-25-nobody", go: "event/e_door_silent/door", do: pause(900) },
  { name: "guest-26-simple", go: "event/e_simple_in", do: down(180) },
  { name: "guest-27-notifications", go: "notifications", do: pause(800) },
  { name: "guest-28-blocked", go: "event/e_blocked", do: pause(700) },
  { name: "guest-30-meet", go: "event/e_rooftop_live/meet", do: pause(1000) },
  { name: "guest-31-talk-to", do: async (p) => {
    await p.scrollTo("A man");
    await p.tap("A man");
    await p.tap("Let's go");
    await p.sleep(1500);
    await p.tap("Who should I talk to?");
    await p.sleep(1800);
  } },
  { name: "guest-32-squares", go: "event/e_host_ending/meet", do: async (p) => {
    await p.scrollTo("Find");
    await p.tap("Find");
    await p.sleep(900);
  } },
  { name: "guest-33-duel", go: "event/e_host_ending/meet", do: pause(900) },
  { name: "guest-34-who-i-met", go: "event/e_past_in", do: async (p) => {
    await p.scrollTo("People you met", "start");
    await p.wheel(-110);
    await p.sleep(700);
  } },
  { name: "guest-35-review", go: "event/e_past_in", do: async (p) => {
    await p.scrollTo("Would you go to another", "start");
    await p.wheel(-110);
    await p.tap("Yes!");
    await p.sleep(700);
  } },
];

/** Before anybody signed in, so it comes first. */
const stranger = [{ name: "guest-29-welcome", as: null, go: "welcome", do: pause(3500) }];

module.exports = [...stranger, ...door, ...host, ...guest];
