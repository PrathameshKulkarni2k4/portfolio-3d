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
