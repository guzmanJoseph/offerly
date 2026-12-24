import ffmpeg from "ffmpeg-static";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
const times = {
  launch: [
    0.7, 3, 4.8, 6.7, 10.7, 14.8, 17.6, 19.4, 21.6, 23.2, 24.6, 26.2, 28.7,
    30.3, 33.5, 35, 36.4, 38.6, 41, 43.2, 47, 49, 51.5, 54.3, 57, 61, 64.6,
  ],
  short: [2.6, 5, 8, 12, 17, 20, 26, 29],
  recruiter: [0.8, 2.2, 4.5, 6.6, 9, 11.8, 14],
};
mkdirSync("output/review", { recursive: true });
for (const cut of process.argv.length > 2
  ? process.argv.slice(2)
  : Object.keys(times)) {
  const video = "output/offerly-" + cut + ".mp4";
  const filter = times[cut]
    .map((t) => "eq(n," + Math.round(t * 30) + ")")
    .join("+");
  const columns = cut === "launch" ? 5 : 4;
  execFileSync(
    ffmpeg,
    [
      "-hide_banner",
      "-y",
      "-i",
      video,
      "-vf",
      "select='" +
        filter +
        "',scale=270:480,tile=" +
        columns +
        "x" +
        (cut === "launch" ? 3 : 2),
      "-fps_mode",
      "vfr",
      "-q:v",
      "2",
      "output/review/" + cut + "-%d.jpg",
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
  const raw = execFileSync(
    ffmpeg,
    [
      "-v",
      "error",
      "-xerror",
      "-i",
      video,
      "-vf",
      "scale=54:96,format=gray",
      "-f",
      "rawvideo",
      "-",
    ],
    { maxBuffer: 30000000 },
  );
  const frames = raw.length / (54 * 96);
  let low = 0;
  for (let i = 0; i < frames; i++) {
    const pixels = raw.subarray(i * 5184, (i + 1) * 5184);
    if (Math.max(...pixels) - Math.min(...pixels) < 15) {
      low++;
      console.log("check frame", i);
    }
  }
  console.log(cut, frames, "decoded frames;", low, "low contrast frames");
}
