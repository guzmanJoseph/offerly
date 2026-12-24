export const fps = 30;
export const color = {
  blue: "#137bff",
  ink: "#0b1529",
  soft: "#afceff",
  green: "#087b5f",
  muted: "#51617a",
};
export const size = { title: 84, hero: 106, body: 35, caption: 51 };
export const speed = 1;
export const media = {
  intro: "recordings/intro.mp4",
  dashboard: "recordings/dashboard.mp4",
  discover: "recordings/discover.mp4",
  autofill: "recordings/autofill.mp4",
  connect: "recordings/recruiter.mp4",
  email: "recordings/email.mp4",
  tracking: "recordings/tracking.mp4",
  outro: "recordings/outro.mp4",
  music: "audio/music.mp3",
  voice: "audio/voiceover.wav",
  short: "audio/short.wav",
  recruiter: "audio/recruiter.wav",
};
export const volume = { voice: 1, music: 0.1, camera: 1 };
export const jobs = [
  "Northline Labs",
  "Orbit Grove",
  "Harborbyte",
  "Nova Thread",
  "Folio Works",
];
export const stages = [
  "Applied",
  "Assessment",
  "Interview",
  "Rejected",
  "Offer",
];
export const counts = [149, 22, 14, 65, 3];
export const people = [
  ["Maya Chen", "University Technical Recruiter"],
  ["Eli Brooks", "Early Careers Recruiter"],
  ["Nia Park", "Engineering Talent Acquisition Specialist"],
];
export const email = "maya.chen@example.com";
export const profile = [
  "Alex Rivera",
  "alex.rivera@example.com",
  "B.S. Computer Science",
  "Web developer intern",
  "React, TypeScript",
  "Hybrid",
];
export const draft =
  "Hi Maya,\n\nI applied for Software Engineer I at Northline Labs. In my internship, I built a React dashboard for our support team. Could we chat about your early careers program?\n\nThanks,\nAlex";
// Seconds, then scene-local [start, narration] pairs.
type Scene = { seconds: number; cues: [number, string][] };
// Animation keyframes use the original timeline, independently of speech.
export const animationSeconds = {
  intro: 8,
  dashboard: 8,
  discover: 9,
  autofill: 9,
  connect: 8,
  email: 6,
  tracking: 7,
  outro: 8,
  end: 3,
};
export const scenes = {
  intro: {
    seconds: 8,
    cues: [
      [0, "I landed my full-time job"],
      [1.96, "by reaching out to a recruiter."],
      [4.08, "So I built a tool"],
      [5.49, "that helps other people"],
      [6.7, "do the same thing."],
    ],
  },
  dashboard: {
    seconds: 8.6,
    cues: [
      [0.22, "After applying to over 250"],
      [2.35, "jobs and internships,"],
      [4.12, "I realized how frustrating"],
      [5.32, "the entire recruiting process can be."],
      [7.18, "So I built Offerly."],
    ],
  },
  discover: {
    seconds: 9,
    cues: [
      [0, "You start by uploading your resume,"],
      [2.18, "and Offerly recommends jobs"],
      [3.4, "based on your experience,"],
      [4.82, "interests and graduation date."],
      [6.76, "You can even swipe through like Tinder."],
    ],
  },
  autofill: {
    seconds: 8.2,
    cues: [
      [0.2, "Once you find a job"],
      [1.1, "that you're interested in,"],
      [2.2, "the Chrome extension fills out"],
      [3.44, "your application and helps you"],
      [4.72, "answer those open-ended questions"],
      [6.15, "using your own experiences."],
    ],
  },
  connect: {
    seconds: 7.9,
    cues: [
      [0, "But this is my favorite part."],
      [1.92, "Once you apply,"],
      [3, "Offerly can actually find"],
      [4.38, "relevant recruiters at that company"],
      [6.28, "and look up their professional"],
    ],
  },
  email: {
    seconds: 4.5,
    cues: [
      [0, "email addresses and draft"],
      [2.05, "a personalized introduction for you."],
    ],
  },
  tracking: {
    seconds: 7.6,
    cues: [
      [0.12, "It also tracks,"],
      [1, "automatically tracks your applications,"],
      [3.47, "email updates, interviews,"],
      [5.12, "and follow-ups,"],
      [6.05, "all in one place."],
    ],
  },
  outro: {
    seconds: 9.2,
    cues: [
      [0.1, "I'm currently looking for 100 people"],
      [1.95, "to beta test Offerly for free."],
      [4.05, "So if you're applying for jobs"],
      [5.58, "or internships, I'd love for you"],
      [7.02, "to try it out and"],
      [8, "let me know what you think."],
    ],
  },
  end: { seconds: 3, cues: [] },
} satisfies Record<string, Scene>;
export type Id = keyof typeof scenes;
export const cuts: Record<string, [Id, number][]> = {
  launch: (Object.keys(scenes) as Id[]).map((id) => [id, scenes[id].seconds]),
  short: [
    ["intro", 4],
    ["autofill", 9],
    ["connect", 8],
    ["email", 6],
    ["end", 3],
  ],
  recruiter: [
    ["connect", 7],
    ["email", 5.5],
    ["end", 2.5],
  ],
};
export const brief: Partial<Record<Id, [number, string][]>> = {
  intro: [[0, "One introduction changed my search."]],
  autofill: [
    [0, "Open the Offerly Chrome extension."],
    [2.5, "Autofill your application."],
    [4.8, "Draft answers from your experience."],
    [7.2, "Review before you submit."],
  ],
  connect: [
    [0, "Just applied for a job?"],
    [2, "Find recruiters at the company."],
    [4.4, "See why they match."],
    [6, "Reveal a professional email address."],
  ],
  email: [
    [0, "Draft a personal introduction."],
    [2, "Review it in your own time."],
    [4, "Set a follow-up reminder."],
  ],
};
