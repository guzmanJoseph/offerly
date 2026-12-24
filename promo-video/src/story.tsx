import { AbsoluteFill } from "remotion";
import { Mail, CalendarDays, UserRoundCheck, Check } from "lucide-react";
import { jobs, stages, counts, color as c, size } from "./config";
import {
  Brand,
  BrowserWindow,
  FloatingCard,
  LogoReveal,
  AnimatedCounter,
  Heading,
  AnimatedCursor,
  Badge,
  pos,
  rise,
  ease,
  row,
  muted,
} from "./ui";
const hues = ["#3079ee", "#9957df", "#009d89", "#df5366", "#14af63"];
export function SankeyAnimation({ f }: { f: number }) {
  const total = counts.reduce((a, b) => a + b, 0),
    t = ease(f, 0, 44);
  let y = 66;
  return (
    <svg viewBox="0 0 790 430" width="100%" style={{ display: "block" }}>
      <clipPath id="draw">
        <rect width={550 * t} height={430} />
      </clipPath>
      {counts.map((n, i) => {
        const h = (n / total) * 288,
          a = y,
          b = a - 60 + i * 30;
        y += h;
        return (
          <g key={i}>
            <path
              clipPath="url(#draw)"
              d={
                "M18 " +
                a +
                " C245 " +
                a +
                " 268 " +
                b +
                " 505 " +
                b +
                " v" +
                h +
                " C268 " +
                (b + h) +
                " 245 " +
                (a + h) +
                " 18 " +
                (a + h) +
                " Z"
              }
              fill={hues[i]}
              opacity={0.44}
            />
            <g opacity={ease(f, 25 + i * 3, 43 + i * 3)}>
              <rect
                x={502}
                width={14}
                y={b}
                height={Math.max(5, h)}
                rx={3}
                fill={hues[i]}
              />
              <text
                x={532}
                y={b + h / 2 + 10}
                fill="white"
                fontWeight={640}
                fontSize={31}
              >
                {stages[i]} · {n}
              </text>
            </g>
          </g>
        );
      })}
      <rect x="3" y="66" width="15" height="288" rx="5" fill="#7cb5ff" />
      <text x="36" y="193" fontSize={33} fill="white" fontWeight={690}>
        253 submitted
      </text>
    </svg>
  );
}
export function KanbanAnimation({
  f,
  move = true,
}: {
  f: number;
  move?: boolean;
}) {
  const t = move ? ease(f, 67, 101) : 0;
  return (
    <div style={{ position: "relative", height: 279 }}>
      <div style={{ ...row, gap: 18 }}>
        {["Applied", "Interview"].map((s, i) => (
          <div
            key={s}
            style={{
              width: "49%",
              background: "#e6eefb",
              borderRadius: 27,
              height: 277,
              padding: 23,
              fontSize: 33,
              fontWeight: 680,
            }}
          >
            <div style={row}>
              <div
                style={{
                  background: hues[i * 2],
                  width: 19,
                  height: 19,
                  borderRadius: 20,
                }}
              />
              {s}
            </div>
          </div>
        ))}
      </div>
      <FloatingCard
        style={{
          ...pos(83, 16 + 443 * t, 393),
          padding: 24,
          borderRadius: 22,
          transform:
            "translateY(" +
            -42 * Math.sin(Math.PI * t) +
            "px) rotate(" +
            -3 * Math.sin(Math.PI * t) +
            "deg)",
          fontWeight: 680,
          fontSize: 33,
        }}
      >
        {jobs[0]}
        <div style={{ ...muted, marginTop: 12 }}>Software Engineer I</div>
      </FloatingCard>
      {!move && (
        <FloatingCard
          style={{
            ...pos(83, 461, 390),
            padding: 24,
            fontSize: 33,
            fontWeight: 680,
          }}
        >
          {jobs[1]}
          <div style={{ ...muted, marginTop: 12 }}>Web developer</div>
        </FloatingCard>
      )}
    </div>
  );
}
export function Dashboard({ f }: { f: number }) {
  const t = ease(f, 85, 125);
  return (
    <>
      <div
        style={{
          ...pos(260),
          ...row,
          justifyContent: "center",
          fontSize: 62,
          fontWeight: 670,
          letterSpacing: -3,
          transform: "scale(" + (1 - 0.12 * t) + ")",
        }}
      >
        <span style={{ fontSize: 126, color: "#0864d8", letterSpacing: -7 }}>
          <AnimatedCounter f={f - 10} n={253} d={76} />
        </span>{" "}
        applications
      </div>
      {jobs.map((job, i) => (
        <FloatingCard
          key={job}
          style={{
            ...pos(480 + 160 * i, 111, 831),
            ...row,
            justifyContent: "space-between",
            height: 144,
            opacity: ease(f, 5 + 12 * i, 16 + 12 * i) * (1 - t),
            transform:
              "translate(" +
              (i % 2 ? 1 : -1) *
                (46 + 510 * (1 - ease(f, 4 + i * 12, 25 + i * 12))) *
                (1 - t) +
              "px," +
              (2 - i) * 145 * t +
              "px) rotate(" +
              (i % 2 ? 4 : -4) * (1 - t) +
              "deg)",
            fontWeight: 680,
          }}
        >
          {job}
          <Badge style={{ color: hues[i], background: hues[i] + "16" }}>
            {stages[i]}
          </Badge>
        </FloatingCard>
      ))}
      <FloatingCard
        style={{
          ...pos(462),
          background: "#101d34",
          border: 0,
          color: "white",
          ...rise(f, 96),
          fontSize: 43,
          fontWeight: 690,
        }}
      >
        Application journey
        <div style={{ marginTop: 30 }}>
          <SankeyAnimation f={f - 110} />
        </div>
      </FloatingCard>
      <div style={{ ...pos(1098), ...rise(f, 145) }}>
        <KanbanAnimation f={f} move={false} />
      </div>
    </>
  );
}
export function Tracking({ f }: { f: number }) {
  return (
    <>
      <Heading f={f}>One place to track it.</Heading>
      <div style={{ ...pos(435), ...rise(f, 4) }}>
        <KanbanAnimation f={f} />
      </div>
      <FloatingCard
        style={{
          ...pos(774 - 200 * ease(f, 89, 120)),
          ...rise(f, 16),
          ...row,
          opacity: ease(f, 16, 29) * (1 - ease(f, 90, 116)),
        }}
      >
        <Mail color={c.blue} size={63} />
        <div>
          <div style={{ ...muted, marginBottom: 10 }}>
            Inbox · Forwarded from Gmail
          </div>
          <b>Interview invitation · Northline Labs</b>
        </div>
      </FloatingCard>
      <FloatingCard style={{ ...pos(758), ...rise(f, 98), fontSize: 37 }}>
        <div style={{ ...row, ...muted }}>
          <CalendarDays size={40} color={c.blue} /> Calendar{" "}
          <Badge style={{ marginLeft: "auto" }}>
            {f < 127 ? "Add event" : "Event saved"}
          </Badge>
        </div>
        <div style={{ marginTop: 20, fontWeight: 680 }}>
          Engineering interview
        </div>
        <div style={{ ...muted, marginTop: 8 }}>Tue, May 11 · 10:30 AM</div>
      </FloatingCard>
      <AnimatedCursor x={790} y={830} f={f - 124} />
      <FloatingCard style={{ ...pos(1050), ...rise(f, 133) }}>
        <div style={row}>
          <UserRoundCheck color={c.green} size={46} />
          <b>Maya Chen</b>
          <Badge style={{ marginLeft: "auto" }}>
            {f < 165 ? "Save to Networking" : "Contact saved"}
          </Badge>
        </div>
        <div style={{ ...muted, marginTop: 22, ...rise(f, 167) }}>
          Follow up · Friday, May 14
        </div>
      </FloatingCard>
      <AnimatedCursor f={f - 162} x={766} y={1130} />
    </>
  );
}
export function Intro({ f }: { f: number }) {
  return (
    <>
      <div
        style={{
          ...pos(462),
          fontWeight: 740,
          fontSize: size.hero,
          lineHeight: 1.03,
          letterSpacing: -6,
          opacity: 1 - ease(f, 106, 126),
          transform: "scale(" + (1 + f * 0.00029) + ")",
        }}
      >
        {[
          "I landed my",
          "full-time job",
          "by reaching",
          "out to a",
          "recruiter.",
        ].map((s, i) => (
          <div
            key={s}
            style={{
              ...rise(f, [0, 10, 46, 55, 64][i]),
              color: i === 4 ? "#549fff" : "white",
              fontSize: i === 4 ? 144 : size.hero,
            }}
          >
            {s}
          </div>
        ))}
      </div>
      <div
        style={{
          ...pos(692),
          fontWeight: 750,
          fontSize: 118,
          letterSpacing: -6,
          ...rise(f, 115),
          opacity: ease(f, 115, 130) * (1 - ease(f, 155, 173)),
        }}
      >
        So I built this.
      </div>
      <div style={{ ...pos(716), ...row, justifyContent: "center" }}>
        <LogoReveal f={f - 159} w={197} />
      </div>
    </>
  );
}
export function Outro({ f }: { f: number }) {
  return (
    <div style={{ ...pos(320), ...rise(f) }}>
      <Brand w={76} />
      <div
        style={{
          fontWeight: 760,
          fontSize: 251,
          letterSpacing: -17,
          color: "#63abff",
          marginTop: 80,
          lineHeight: 1,
        }}
      >
        <AnimatedCounter n={100} f={f - 8} d={28} />
      </div>
      <div
        style={{
          fontSize: 115,
          fontWeight: 750,
          letterSpacing: -6,
          ...rise(f, 14),
        }}
      >
        beta testers.
      </div>
      {["Free beta access.", "Built for job seekers."].map((s, i) => (
        <div
          key={s}
          style={{
            ...row,
            borderTop: "2px solid #ffffff38",
            fontSize: 59,
            letterSpacing: -2.7,
            marginTop: 54,
            paddingTop: 42,
            ...rise(f, 56 + i * 51),
          }}
        >
          <Check size={59} color="#68b4ff" />
          {s}
        </div>
      ))}
    </div>
  );
}
export function Poster() {
  return (
    <AbsoluteFill
      style={{
        background: "radial-gradient(ellipse at 67% 60%,#13478c,#071329 70%)",
        fontFamily: "Inter",
        fontWeight: 740,
        color: "white",
        fontSize: 36,
      }}
    >
      <div style={{ ...pos(239) }}>
        <Brand w={83} />
      </div>
      <div
        style={{
          ...pos(434),
          fontSize: 107,
          lineHeight: 1.04,
          letterSpacing: -6,
        }}
      >
        I applied to
        <br />
        <span style={{ color: "#67afff" }}>250+ jobs.</span>
        <br />
        So I built this.
      </div>
      <BrowserWindow
        title="Offerly   /   Dashboard"
        style={{ ...pos(855), transform: "rotate(-3deg)" }}
      >
        <div style={{ padding: 38, background: "#111f38", color: "white" }}>
          Application journey
          <SankeyAnimation f={100} />
        </div>
      </BrowserWindow>
      <Badge
        style={{
          ...pos(1526, 449, 492),
          fontSize: 34,
          padding: 26,
          boxShadow: "0 15px 40px #03132855",
        }}
      >
        <Check size={41} />
        Application saved.
      </Badge>
    </AbsoluteFill>
  );
}
