# Offerly • vertical launch films

Run from the repository’s `promo-video` directory. This is a standalone Remotion project with its own lockfile. It uses a local copy of the Offerly logo, Inter Variable and fictional fixtures. It never opens Offerly, uses production credentials, sends mail or submits a form.

| Command | Result |
| --- | --- |
| npm ci | Install locked dependencies |
| npm start | Open Studio, choose a composition and scrub the timeline |
| npm run launch | output/offerly-launch.mp4 • 66 seconds |
| npm run short | output/offerly-short.mp4 • 30 seconds |
| npm run recruiter | output/offerly-recruiter.mp4 • 15 seconds |
| npm run thumbnail | output/offerly-thumbnail.png |
| npm run 4k | output/offerly-launch-4k.mp4 • 2160 × 3840 |
| npm run review | Decode all three standard exports and create contact sheets under output/review |
| npm test | Type-check the standalone project |

The full edit follows the requested end card through second 66. Standard exports use 1080 × 1920 at 30 fps, H.264, CRF 16 and yuv420p. Renders replace existing files of the same name. Back up published masters before re-rendering.

## Add recordings

Place the files below in the indicated directories. Restart Studio after adding or removing files. Missing recordings automatically use the animated demo. Supply trimmed portrait footage without letterboxing. The renderer center-crops to fill, starts at the first frame and trims at the scene boundary. Provide at least the length shown. Preview captions against your subject before posting.

| public/recordings/ | Launch time in seconds | Length |
| --- | --- | --- |
| intro.mp4 | 0–8 | 8 |
| dashboard.mp4 | 8–16.6 | 8.6 |
| discover.mp4 | 16.6–25.6 | 9 |
| autofill.mp4 | 25.6–33.8 | 8.2 |
| recruiter.mp4 | 33.8–41.7 | 7.9 |
| email.mp4 | 41.7–46.2 | 4.5 |
| tracking.mp4 | 46.2–53.8 | 7.6 |
| outro.mp4 | 53.8–63 | 9.2 |

Short uses 4 seconds of intro, 9 seconds of autofill, 8 seconds of recruiter footage and 6 seconds of email footage. The recruiter cut trims recruiter and email clips to 7 and 5.5 seconds. Use the animated versions if your recordings do not fit those cuts. Keep private files out of shared bundles, including screenshots. Check every frame for personal information.

## Sound and captions

The local launch renders include your narration. Original silent versions are in output/silent. Audio is ignored by Git, so a fresh checkout renders silently. Add your own audio under public/audio. Use voiceover.wav for Launch, short.wav for Short and recruiter.wav for Recruiter. Each starts at frame zero. Provide music.mp3 only if you have rights to use it. Adjust volume in src/config.ts. Talking-head audio plays when that cut has no separate narration. Screen recordings are muted. Mix and fade your sound files before export.

In src/config.ts, scenes contains the narration in reading order. Each cue is [seconds from scene start, words]. Play your recording in Studio, pause on each phrase, subtract the scene start from the playhead time and update the cue. The next cue ends the previous one. For example, a phrase at 36.2 seconds in Connect starts at 2.4. Keep phrases to one or two lines. The brief map overrides the script for abbreviated edits. Cue times in shortened segments scale with the animation, so a cue halfway through an 8-second source scene plays at 3.5 seconds in a 7-second cut.

Adjust scenes for the launch timeline, cuts for shorter edits, and speed for spring response. Review cue timing after changing durations. Colors, title and caption sizes, sample data and file paths are in the same file. Regenerate each affected export and check the review sheets.

## Demo scope

The UI is a portrait adaptation of the repository’s Dashboard, Discover, extension panel, question drafts, Connect, inbox, calendar and networking flows. All people, applications, scores, email addresses and example dates are illustrative. The inbox example requires forwarding and a clear match. The calendar and contact actions are shown separately. Drafts require human review. Confirm the founder statements and free beta offer before publishing.
