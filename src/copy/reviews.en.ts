/** What guests say about a host, and what a host sees about a guest. `copy.reviews`. */
export const reviews = {
  /** On the party's page, the days after. */
  question: (host: string) => `Would you go to another party of ${host}'s?`,
  again: { yes: "Yes!", maybe: "Maybe", no: "No" },
  good: "What was good?",
  upTo: (n: number) => `Pick up to ${n}, or nothing`,
  goods: { safe: "I felt safe", warm: "Warm welcome", music: "Good music", people: "I met people", described: "As promised" },
  secret: (host: string) => `${host} never sees who said what. All answers are counted together, five days after the party.`,
  send: "Send",
  save: "Save",
  failed: "Couldn't send that",
  thanks: "Thank you!",
  thanksNote: (answer: string) => `You said: ${answer}`,
  change: "Change it",

  score: {
    title: "What guests say",
    again: (again: number, of: number) => `${again} of ${of} guests would come again`,
    short: (again: number, of: number) => `${again} of ${of} would come again`,
    newHost: "New host",
    newHostNote: "Not enough guests have said something yet.",
    hosted: (n: number) => (n === 1 ? "Hosted 1 party" : `Hosted ${n} parties`),
  },

  record: {
    came: (came: number, of: number) => `Came to ${came} of ${of} parties`,
  },
};
