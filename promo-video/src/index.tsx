import { Discover, AutofillAnimation } from "./product";
import { Intro, Dashboard, Tracking, Outro, Poster } from "./story";
import {
  registerRoot,
  Composition,
  Still,
  AbsoluteFill,
  Sequence,
  getStaticFiles,
  staticFile,
  OffthreadVideo,
  Audio,
  useCurrentFrame,
} from "remotion";
import {
  color,
  size,
  cuts,
  scenes,
  animationSeconds,
  brief,
  fps,
  volume,
  media,
  Id,
} from "./config";
import { AnimatedCaption, SceneTransition, LogoReveal, pos, rise } from "./ui";
import { Connect, EmailComposer } from "./connect";
const available = (path: string) =>
  getStaticFiles().some((a) => a.name === path);
const base = { width: 1080, height: 1920 };
function EndCard({ f }: { f: number }) {
  return (
    <div
      style={{
        ...pos(592, 50, 980),
        display: "flex",
        alignItems: "center",
        flexDirection: "column",
      }}
    >
      <LogoReveal f={f} w={165} />
      <div
        style={{ fontWeight: 560, fontSize: 52, marginTop: 42, ...rise(f, 2) }}
      >
        Don't just apply. Get noticed.
      </div>
      <div
        style={{
          fontWeight: 750,
          fontSize: 78,
          marginTop: 95,
          color: "#77b8ff",
          letterSpacing: -3,
          ...rise(f, 3, 25),
        }}
      >
        www.offerlyjob.com
      </div>
      <div style={{ marginTop: 40, fontSize: 39, ...rise(f, 7) }}>
        Free beta access
      </div>
    </div>
  );
}
const parts: Record<Id, React.FC<{ f: number }>> = {
  intro: Intro,
  dashboard: Dashboard,
  discover: Discover,
  autofill: AutofillAnimation,
  tracking: Tracking,
  outro: Outro,
  connect: Connect,
  email: EmailComposer,
  end: EndCard,
};
function Segment({
  id,
  d,
  cut,
  voice,
}: {
  id: Id;
  d: number;
  cut: string;
  voice: boolean;
}) {
  const frame = useCurrentFrame(),
    scene = scenes[id],
    f = (frame * animationSeconds[id] * fps) / d;
  const cueSeconds = cut === "launch" ? scene.seconds : animationSeconds[id];
  const cueFrame = (frame * cueSeconds * fps) / d;
  const src = id === "end" ? "" : media[id],
    camera = id === "intro" || id === "outro",
    record = src && available(src);
  const View = parts[id]!;
  const cues = cut === "launch" ? scene.cues : (brief[id] ?? scene.cues);
  const i = cues.findLastIndex(([time]) => time * fps <= cueFrame);
  return (
    <SceneTransition
      f={frame}
      d={d}
      dark={["connect", "email", "intro", "end", "outro"].includes(id)}
    >
      {record ? (
        <OffthreadVideo
          src={staticFile(src)}
          muted={!camera || voice}
          volume={volume.camera}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      ) : (
        <View f={f + 8 * (1 - Math.min(f / 60, 1))} />
      )}
      {i >= 0 && (
        <AnimatedCaption
          text={cues[i][1]}
          f={cueFrame - cues[i][0] * fps}
          d={((cues[i + 1]?.[0] ?? cueSeconds) - cues[i][0]) * fps}
        />
      )}
    </SceneTransition>
  );
}
const font = () => (
  <style>
    {"@font-face{font-family:Inter;src:url(" +
      staticFile("fonts/inter.woff2") +
      ') format("woff2");font-weight:100 900}*{box-sizing:border-box}'}
  </style>
);
function Movie({ cut }: { cut: string }) {
  const path =
    cut === "launch"
      ? media.voice
      : cut === "short"
        ? media.short
        : media.recruiter;
  const voice = available(path);
  let at = 0;
  return (
    <AbsoluteFill
      style={{
        fontFamily: "Inter",
        fontSize: size.body,
        letterSpacing: -1.2,
        fontWeight: 510,
        color: color.ink,
      }}
    >
      {font()}
      {cuts[cut].map(([id, s]) => {
        const from = at,
          d = Math.round(s * fps);
        at += d;
        return (
          <Sequence key={id} from={from} durationInFrames={d}>
            <Segment id={id} d={d} voice={voice} cut={cut} />
          </Sequence>
        );
      })}
      {voice && <Audio src={staticFile(path)} volume={volume.voice} />}
      {available(media.music) && (
        <Audio src={staticFile(media.music)} volume={volume.music} />
      )}
    </AbsoluteFill>
  );
}
const Thumbnail = () => (
  <>
    {font()}
    <Poster />
  </>
);
const Root = () => (
  <>
    <Still id="OfferlyThumbnail" {...base} component={Thumbnail} />
    {Object.entries(cuts).map(([cut, list]) => (
      <Composition
        key={cut}
        id={"Offerly" + cut[0].toUpperCase() + cut.slice(1)}
        {...base}
        fps={fps}
        durationInFrames={list.reduce((n, [, s]) => n + Math.round(s * fps), 0)}
        component={Movie}
        defaultProps={{ cut }}
      />
    ))}
  </>
);
registerRoot(Root);
