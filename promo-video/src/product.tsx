import { AbsoluteFill } from "remotion";
import {
  Bookmark,
  ArrowUpRight,
  Check,
  FileText,
  ChevronDown,
  Pencil,
  X,
  MapPin,
} from "lucide-react";
import { color as c, jobs, profile } from "./config";
import {
  AnimatedCounter,
  AnimatedCursor,
  Badge,
  BrowserWindow,
  FloatingCard,
  Heading,
  Logo,
  button,
  ease,
  muted,
  pop,
  pos,
  rise,
  row,
} from "./ui";
export function JobCard({ f, i }: { f: number; i: number }) {
  const n = [81, 92, 88][i],
    t = ease(f, 0, 36);
  return (
    <FloatingCard style={{ padding: 48, height: 817 }}>
      <div style={row}>
        <div
          style={{
            ...button,
            width: 90,
            height: 90,
            fontSize: 49,
            background: ["#6938b3", "#112747", "#12816f"][i],
          }}
        >
          {jobs[[1, 0, 2][i]][0]}
        </div>
        <div style={{ fontSize: 39, fontWeight: 680 }}>
          {jobs[[1, 0, 2][i]]}
        </div>
      </div>
      <div
        style={{
          marginTop: 37,
          fontWeight: 740,
          fontSize: 57,
          letterSpacing: -2.8,
        }}
      >
        {["Frontend Developer", "Software Engineer I", "Product Engineer"][i]}
      </div>
      <div style={{ ...row, ...muted, marginTop: 18 }}>
        <MapPin size={33} />
        {["Miami, Florida", "Tampa, Florida", "Orlando, Florida"][i]} · Hybrid
      </div>
      <div
        style={{
          marginTop: 44,
          padding: "29px 0",
          borderBlock: "2px solid #e0e8f4",
        }}
      >
        <div
          style={{
            ...row,
            justifyContent: "space-between",
            fontSize: 36,
            fontWeight: 650,
          }}
        >
          Compatibility{" "}
          <span style={{ color: "#0967e2", fontSize: 49 }}>
            <AnimatedCounter f={f} n={n} d={36} />%
          </span>
        </div>
        <div style={{ background: "#edf2fa", borderRadius: 15, marginTop: 15 }}>
          <div
            style={{
              height: 17,
              width: n * t + "%",
              borderRadius: 15,
              background: c.blue,
            }}
          />
        </div>
      </div>
      {["React and TypeScript", "New graduate · May 2027"].map((s, k) => (
        <div
          key={s}
          style={{
            ...row,
            fontSize: 35,
            marginTop: 21,
            ...rise(f, 9 + k * 8, 20),
          }}
        >
          <Check color={c.green} size={39} />
          {s}
        </div>
      ))}
      <div style={{ ...button, marginTop: 36 }}>
        View job <ArrowUpRight size={38} />
      </div>
    </FloatingCard>
  );
}
export function SwipeAnimation({ f }: { f: number }) {
  const dx = -1200 * ease(f, 106, 137),
    save = ease(f, 180, 211),
    open = ease(f, 228, 254);
  return (
    <div style={{ ...pos(499, 127, 805), ...rise(f, 64, 110) }}>
      {[2, 1, 0].map((i) => {
        const x = [dx, save * 1210, 0][i],
          s =
            i === 0
              ? 1
              : i === 1
                ? 0.91 + 0.09 * ease(f, 107, 134)
                : 0.84 + 0.13 * save;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              width: "100%",
              opacity: i === 2 ? 1 - ease(f, 191, 208) : 1,
              transform:
                "translate(" +
                x +
                "px," +
                (1 - s) * 930 +
                "px) rotate(" +
                x / 67 +
                "deg) scale(" +
                s +
                ")",
              transformOrigin: "50% 90%",
            }}
          >
            <JobCard f={f - [68, 117, 197][i]} i={i} />
            {Math.abs(x) > 10 && (
              <Badge
                style={{
                  ...pos(58, x < 0 ? 492 : 58, 230),
                  justifyContent: "center",
                  color: x < 0 ? "#b23a48" : c.green,
                  background: x < 0 ? "#ffe4e7" : "#ddfff1",
                  fontSize: 44,
                  transform: "rotate(" + (x < 0 ? 10 : -10) + "deg)",
                }}
              >
                {x < 0 ? <X /> : <Bookmark />}
                {x < 0 ? "Pass" : "Saved"}
              </Badge>
            )}
          </div>
        );
      })}
      <div
        style={{
          ...pos(0, 0, 805),
          opacity: ease(f, 198, 208),
          transform:
            "translateY(" +
            (1 - ease(f, 198, 217)) * 320 +
            "px) scale(" +
            (1 + 0.045 * open) +
            ")",
        }}
      >
        <BrowserWindow title="Saved jobs">
          <div style={{ padding: 42 }}>
            <div style={muted}>Northline Labs</div>
            <div
              style={{ fontWeight: 740, fontSize: 55, margin: "15px 0 32px" }}
            >
              Software Engineer I
            </div>
            <div style={button}>
              Open job <ArrowUpRight />
            </div>
            <div style={{ ...rise(f, 229), marginTop: 35, lineHeight: 1.45 }}>
              <b>About the role</b>
              <p>
                Build accessible dashboards with React and TypeScript on our
                Tampa engineering team.
              </p>
            </div>
          </div>
        </BrowserWindow>
      </div>
      <AnimatedCursor f={f - 226} x={510} y={325} />
    </div>
  );
}
export function Discover({ f }: { f: number }) {
  return (
    <>
      <Heading f={f < 65 ? f : f - 65}>
        {f < 65 ? "Start with a resume." : "Find your next move."}
      </Heading>
      <div
        style={{
          ...pos(500),
          ...rise(f, 4),
          opacity: ease(f, 4, 14) * (1 - ease(f, 57, 75)),
        }}
      >
        <BrowserWindow title="Autofill Profile">
          <div style={{ padding: 45 }}>
            <div
              style={{
                ...row,
                background: "#edf5ff",
                padding: 32,
                borderRadius: 25,
              }}
            >
              <FileText color={c.blue} size={66} />
              Alex_Rivera.pdf{" "}
              <div style={{ marginLeft: "auto", ...button }}>
                {f < 20 ? "Upload" : <Check size={39} />}
              </div>
            </div>
            {[
              "Web developer intern",
              "React, TypeScript",
              "Graduation · May 2027",
            ].map((v, i) => (
              <div
                style={{ margin: "38px 0", ...rise(f, 17 + 7 * i, 26) }}
                key={v}
              >
                <div style={{ ...muted, marginBottom: 9 }}>
                  {["Experience", "Skills", "Education"][i]}
                </div>
                {v}
              </div>
            ))}
          </div>
        </BrowserWindow>
        <AnimatedCursor f={f - 17} x={715} y={225} />
      </div>
      <SwipeAnimation f={f} />
    </>
  );
}
export function AutofillAnimation({ f }: { f: number }) {
  const zoom = ease(f, 115, 151);
  const answer =
    "I built a React dashboard during my internship. I’d love to bring that experience to Northline’s engineering team and make complex data easier to use.";
  return (
    <>
      <Heading f={f < 132 ? f : f - 132}>
        {f < 132 ? "Fill in the details." : "Make it yours."}
      </Heading>
      <AbsoluteFill style={{ transform: "translateY(" + -980 * zoom + "px)" }}>
        <BrowserWindow
          title="Northline Labs   /   Application"
          style={{
            ...pos(427, 83 + 51 * ease(f, 44, 69), 770),
            ...rise(f, 4),
            opacity: ease(f, 4, 15) * (1 - ease(f, 115, 137)),
          }}
        >
          <div style={{ padding: "18px 35px 36px" }}>
            {profile.map((v, i) => {
              const progress = ease(f, 42 + 10 * i, 59 + 10 * i);
              return (
                <div key={v} style={{ marginTop: 15 }}>
                  <div style={{ ...muted, fontSize: 28, marginBottom: 6 }}>
                    {
                      [
                        "Full name",
                        "Email",
                        "Education",
                        "Experience",
                        "Skills",
                        "Work preference",
                      ][i]
                    }
                  </div>
                  <div
                    style={{
                      ...row,
                      justifyContent: "space-between",
                      height: 78,
                      padding: "0 22px",
                      border:
                        "2px solid " +
                        (progress > 0 && progress < 1 ? c.blue : "#dfe6f0"),
                      borderRadius: 17,
                      fontSize: 32,
                    }}
                  >
                    {v.slice(0, Math.ceil(v.length * progress))}
                    {i === 5 ? (
                      <ChevronDown />
                    ) : progress === 1 ? (
                      <Check color={c.green} />
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </BrowserWindow>
        <FloatingCard
          style={{
            ...pos(581, 606, 364),
            ...rise(f, 9),
            opacity: ease(f, 9, 20) * (1 - ease(f, 43, 65)),
            padding: 27,
            transform:
              "translateX(" +
              (ease(f, 43, 65) * 540 + 80 * (1 - pop(f, 9))) +
              "px)",
          }}
        >
          <div style={{ ...row, fontWeight: 720 }}>
            <Logo w={43} />
            Offerly
          </div>
          <div style={{ ...muted, margin: "20px 0" }}>Chrome extension</div>
          <div style={button}>Autofill</div>
        </FloatingCard>
        <AnimatedCursor f={f - 37} x={812} y={807} />
        <BrowserWindow
          title="Offerly   /   Application questions"
          style={{
            ...pos(1420),
            transform: "scale(" + (0.94 + 0.06 * zoom) + ")",
            opacity: zoom,
          }}
        >
          <div style={{ padding: 40 }}>
            <div
              style={{
                fontWeight: 700,
                fontSize: 48,
                letterSpacing: -2,
                lineHeight: 1.17,
              }}
            >
              Why are you interested in this position?
            </div>
            <div style={{ ...row, margin: "35px 0 18px", color: "#0861cf" }}>
              <Pencil size={33} />
              {f < 182 ? "Draft an answer" : "Edit your draft"}
            </div>
            <div
              style={{
                border: "3px solid #96bcff",
                background: "#f7faff",
                borderRadius: 22,
                padding: 28,
                height: 375,
                lineHeight: 1.32,
                fontSize: 37,
              }}
            >
              {answer.slice(0, Math.floor(Math.max(0, f - 168) * 2.24))}
              <span style={{ color: c.blue }}>|</span>
            </div>
            <div
              style={{ ...button, marginTop: 28, opacity: f < 232 ? 0.43 : 1 }}
            >
              Insert Answer
            </div>
          </div>
        </BrowserWindow>
        <AnimatedCursor f={f - 165} x={355} y={1711} />
      </AbsoluteFill>
    </>
  );
}
