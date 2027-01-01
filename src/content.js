// ---------------------------------------------------------------------------
// Shared portfolio content. Nothing here touches the DOM or three.js, so it is
// safe to import anywhere — including the tiny read-mode entry that must run
// before the 3D bundle has finished loading.
//
// NOTES is the single source of truth for the eight lore notes in the ruins
// AND for the project lines in the Read mode overlay.
// ---------------------------------------------------------------------------

export const NOTES = [
  {
    title: "TiffinSplit",
    text: "A calculator-only tiffin splitter. Supabase and Vercel, no payments, built because splitting a mess bill should not need an app store.",
  },
  {
    title: "RoomBuddy",
    text: "Student room booking around PCMC and Pune — listings, map, booking flow, modelled on Stanza Living and Zolo.",
  },
  {
    title: "DigiPanchayat",
    text: "A panchayat portal: grievances with NLP, scheme eligibility, OCR form filling, a voice assistant and tax payments.",
  },
  {
    title: "This ruin",
    text: "three.js, Rapier physics in WASM, a day-night cycle, weather, a boss fight — built free and deployed on GitHub Pages.",
  },
  {
    title: "Lamplighter",
    text: "A Rust and Bevy roguelike. You carry a lamp and plant it to hold back shadows; oil is the only currency.",
  },
  {
    title: "Wanderer",
    text: "A GTA-like Lohagad fort game in Rust and Bevy, compiled to WASM and played in the browser.",
  },
  {
    title: "Freefall",
    text: "An open-source Windows automation agent. I work on the Rust port and the Windows verification path.",
  },
  {
    title: "The plain portfolio",
    text: "The fast, recruiter-first site — the escape hatch from this ruin. Add ?classic to the URL to jump to it.",
  },
];

// The lore card for Lamplighter's Lane — chapter 8 of the district's brief,
// verbatim. The note is read at the landmark; the station panel is the short
// version. Both are shown together, one after the other.
export const LANE_LORE = {
  title: "LAMPLIGHTER",
  note: [
    "I made a game where the only money is oil and the only thing to buy with it is light.",
    "",
    "You carry one lamp. You can put it down on a post and it burns for a while and pushes the shadows back. Then it goes out, and the shadows come back, and you have to decide whether to plant another one there or walk further in the dark with the oil still in your hand.",
    "",
    "Oil is the only currency. There is no health bar, no coins, no score. You lose by running out of oil, which means you lose by spending your light in the wrong place.",
    "",
    "It is a roguelike, so the run is meant to end. That was the part I had to get used to: the light is supposed to run out.",
    "",
    "This lane is the same game, laid out flat. Nine posts. Forty oil in the big lamp at the end. If you light the lane, the bell rings and the ledger gets another notch.",
    "",
    "— [date: not stated; the owner must confirm]",
  ].join("\n"),
  station: [
    "Rust · Bevy · roguelike",
    "",
    "Carry a lamp. Plant it to hold back the shadows. Oil is the only currency.",
    "",
    "The district rule: oil is the only money here too. Ten oil plants a lamp. A lamp burns forty-five seconds. Shadows move at 1.2 units a second and take five oil a touch.",
    "",
    "Nine posts. One lamp at the end that takes forty oil.",
    "",
    "Built: not stated — the owner must confirm.",
  ].join("\n"),
};
