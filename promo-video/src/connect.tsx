import { AbsoluteFill } from "remotion";
import {
  Check,
  Mail,
  Copy,
  Pencil,
  Clock3,
  ArrowUpRight,
  Search,
} from "lucide-react";
import { color as c, people, email, jobs, draft } from "./config";
import {
  row,
  pos,
  button,
  muted,
  rise,
  ease,
  pop,
  Brand,
  BrowserWindow,
  FloatingCard,
  Badge,
  AnimatedCursor,
} from "./ui";
export function RecruiterCard({ i, f }: { i: number; f: number }) {
  const [name, role] = people[i],
    show = f >= 180;
  return (
    <FloatingCard
      style={{
        marginBottom: 20,
        padding: 32,
        borderColor: i ? "#e1e9f5" : "#4297ff",
        ...rise(f, 86 + 15 * i),
      }}
    >
      <div style={row}>
        <div
          style={{
            ...row,
            justifyContent: "center",
            background: ["#d9ebff", "#ece5ff", "#d1f5ed"][i],
            color: ["#075cd1", "#6241a6", "#117862"][i],
            width: 90,
            height: 90,
            flexShrink: 0,
            borderRadius: 50,
            fontWeight: 730,
          }}
        >
          {name.split(" ").map((x) => x[0])}
        </div>
        <div>
          <div style={{ fontSize: 41, fontWeight: 730 }}>{name}</div>
          <div style={{ ...muted, marginTop: 5 }}>{role}</div>
        </div>
      </div>
      {!i && (
        <>
          <div
            style={{
              margin: "26px 0",
              fontSize: 33,
              lineHeight: 1.35,
              letterSpacing: -0.8,
            }}
          >
            Recruits new graduates for engineering roles at {jobs[0]}.
          </div>
          <div
            style={{
              ...button,
              background: show ? "#e2f6f0" : "#0967e2",
              color: show ? c.green : "white",
              transform:
                "scale(" +
                (1 - 0.035 * (ease(f, 173, 178) - ease(f, 178, 188))) +
                ")",
            }}
          >
            {show ? <Check /> : <Mail size={36} />}
            {show ? email : "Reveal Email"}
          </div>
        </>
      )}
    </FloatingCard>
  );
}
export function Connect({ f }: { f: number }) {
  const zoom = ease(f, 138, 183);
  return (
    <>
      <div
        style={{
          ...pos(674),
          textAlign: "center",
          opacity: 1 - ease(f, 39, 55),
          transform: "translateY(" + -125 * ease(f, 39, 56) + "px)",
        }}
      >
        <div
          style={{
            ...row,
            justifyContent: "center",
            margin: "0 auto 50px",
            width: 178,
            height: 178,
            borderRadius: 110,
            background: "#1ad89c",
            transform: "scale(" + pop(f) + ")",
          }}
        >
          <svg width="116" height="116">
            <path
              d="M18 57L46 84L101 27"
              fill="none"
              stroke="#052c29"
              strokeWidth="13"
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength="1"
              strokeDasharray="1"
              strokeDashoffset={1 - ease(f, 7, 24)}
            />
          </svg>
        </div>
        <div
          style={{
            fontSize: 79,
            letterSpacing: -4,
            fontWeight: 720,
            ...rise(f, 6),
          }}
        >
          Application saved.
        </div>
      </div>
      <AbsoluteFill style={{ ...rise(f, 44, 130) }}>
        <div
          style={{
            ...pos(248),
            ...row,
            fontSize: 69,
            fontWeight: 620,
            letterSpacing: -3,
          }}
        >
          <Brand w={83} />
          Connect
        </div>
        <div style={{ ...pos(378), ...row, color: c.soft, fontSize: 35 }}>
          {f < 90 ? (
            <>
              <Search
                size={41}
                style={{
                  transform: "translateX(" + 10 * Math.sin(f * 0.22) + "px)",
                }}
              />
              Finding relevant recruiters...
            </>
          ) : (
            <>{jobs[0]} &nbsp; / &nbsp; 3 recruiters</>
          )}
        </div>
        <div
          style={{
            ...pos(485, 116, 828),
            transformOrigin: "50% 28%",
            transform:
              "scale(" +
              (1 + 0.12 * zoom) +
              ") translateY(" +
              -10 * zoom +
              "px)",
          }}
        >
          {f < 99 && (
            <div
              style={{
                ...pos(0, 0, 828),
                opacity: ease(f, 48, 62) * (1 - ease(f, 82, 98)),
              }}
            >
              {people.map((_, i) => (
                <div
                  key={i}
                  style={{
                    ...row,
                    height: 170,
                    padding: 36,
                    borderRadius: 32,
                    marginBottom: 24,
                    background: "#ffffff12",
                    ...rise(f, 50 + i * 5),
                  }}
                >
                  <div
                    style={{
                      width: 85,
                      height: 85,
                      borderRadius: 64,
                      background: "#ffffff27",
                    }}
                  />
                  <div
                    style={{
                      width: 320 + 100 * Math.sin(f * 0.13 + i),
                      height: 30,
                      borderRadius: 30,
                      background: "#ffffff20",
                    }}
                  />
                </div>
              ))}
            </div>
          )}
          {people.map((_, i) => (
            <RecruiterCard key={i} f={f} i={i} />
          ))}
          <AnimatedCursor f={f - 177} x={547} y={305} />
        </div>
      </AbsoluteFill>
    </>
  );
}
export function EmailComposer({ f }: { f: number }) {
  const t = ease(f, 105, 149);
  return (
    <>
      <div
        style={{
          ...pos(199),
          fontSize: 64,
          fontWeight: 730,
          letterSpacing: -3.5,
          ...rise(f),
        }}
      >
        A personal introduction.
      </div>
      <BrowserWindow
        title="Offerly Connect   /   Draft"
        style={{
          ...pos(362),
          transform:
            "translateY(" + -74 * t + "px) scale(" + (1 + 0.025 * t) + ")",
        }}
      >
        <div
          style={{ padding: "28px 40px", fontSize: 35, letterSpacing: -0.9 }}
        >
          <div
            style={{
              ...row,
              paddingBottom: 19,
              borderBottom: "2px solid #dce6f5",
            }}
          >
            <span style={muted}>To</span>
            {email}
          </div>
          <div
            style={{
              fontWeight: 680,
              padding: "21px 0",
              borderBottom: "2px solid #dce6f5",
            }}
          >
            Software Engineer I at {jobs[0]}
          </div>
          <div
            style={{
              whiteSpace: "pre-wrap",
              lineHeight: 1.27,
              height: 446,
              marginTop: 22,
              fontSize: 34,
            }}
          >
            {draft.slice(
              0,
              Math.min(draft.length, Math.floor(Math.max(0, f - 5) * 2.15)),
            )}
            <span style={{ color: c.blue, opacity: f < 110 ? 1 : 0 }}>|</span>
          </div>
          <div
            style={{
              ...row,
              justifyContent: "space-between",
              ...rise(f, 65, 20),
            }}
          >
            <Badge>
              <Pencil size={28} />
              Edit
            </Badge>
            <Badge>
              <Copy size={28} />
              Copy
            </Badge>
            <div style={{ ...button, fontSize: 30 }}>
              Open in Gmail <ArrowUpRight size={31} />
            </div>
          </div>
        </div>
      </BrowserWindow>
      <FloatingCard
        style={{
          ...pos(1250),
          ...row,
          background: "#d7f9ef",
          border: 0,
          padding: "29px 36px",
          color: "#075340",
          ...rise(f, 107),
        }}
      >
        <Clock3 size={57} />
        <div>
          <div style={{ fontSize: 28, fontWeight: 560 }}>Set reminder</div>
          <div style={{ fontSize: 38, fontWeight: 700, marginTop: 6 }}>
            Follow up in 5 business days.
          </div>
        </div>
      </FloatingCard>
    </>
  );
}
