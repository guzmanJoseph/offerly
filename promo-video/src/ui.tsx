import type { CSSProperties as CSS, ReactNode } from "react";
import {
  AbsoluteFill,
  Img,
  staticFile,
  spring,
  interpolate,
  Easing,
} from "remotion";
import { MousePointer2 } from "lucide-react";
import { color as c, size, speed, fps } from "./config";
type Box = { children?: ReactNode; style?: CSS };
export const ease = (f: number, a = 0, b = 22) =>
  interpolate(f, [a, b], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.32, 0, 0.16, 1),
  });
export const pop = (f: number, d = 0) =>
  spring({
    frame: Math.max(0, f - d) * speed,
    fps,
    config: { damping: 21, stiffness: 134 },
  });
export const rise = (f: number, d = 0, y = 65) => ({
  opacity: ease(f, d, d + 12),
  transform: "translateY(" + y * (1 - pop(f, d)) + "px)",
});
export const row: CSS = { display: "flex", alignItems: "center", gap: 20 };
export const panel: CSS = {
  background: "white",
  color: c.ink,
  border: "2px solid #e3eaf6",
  borderRadius: 38,
  padding: 40,
  boxShadow: "0 32px 65px -32px #102e6844,0 6px 15px #1a448409",
};
export const button: CSS = {
  ...row,
  justifyContent: "center",
  background: "#0967e2",
  color: "white",
  padding: "22px 30px",
  fontWeight: 670,
  borderRadius: 24,
  fontSize: 34,
};
export const muted: CSS = {
  color: c.muted,
  fontSize: 31,
  fontWeight: 510,
  letterSpacing: -0.6,
};
export const pos = (top: number, left = 96, width = 868): CSS => ({
  position: "absolute",
  top,
  left,
  width,
});
export const Logo = ({ w = 58 }: { w?: number }) => (
  <Img src={staticFile("logos/offerly.svg")} style={{ width: w, height: w }} />
);
export const Brand = ({ w = 56 }: { w?: number }) => (
  <div
    style={{
      ...row,
      gap: w * 0.21,
      fontSize: w * 0.86,
      fontWeight: 780,
      letterSpacing: -w * 0.055,
    }}
  >
    <Logo w={w} />
    Offerly
  </div>
);
export function LogoReveal({ f, w = 155 }: { f: number; w?: number }) {
  return (
    <div
      style={{
        opacity: ease(f, 0, 15),
        transform: "scale(" + (0.72 + 0.28 * pop(f)) + ")",
      }}
    >
      <Brand w={w} />
    </div>
  );
}
export const FloatingCard = ({ children, style }: Box) => (
  <div style={{ ...panel, ...style }}>{children}</div>
);
export const BrowserWindow = ({
  children,
  style,
  title,
}: { title: string } & Box) => (
  <FloatingCard style={{ padding: 0, overflow: "hidden", ...style }}>
    <div
      style={{
        ...row,
        padding: "26px 36px",
        background: "#f7f9fe",
        borderBottom: "2px solid #e0e8f6",
        fontSize: 32,
        fontWeight: 660,
      }}
    >
      <Logo w={44} />
      {title}
      <div style={{ ...row, marginLeft: "auto", gap: 10 }}>
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            style={{
              width: 14,
              height: 14,
              borderRadius: 10,
              background: "#c0cde1",
            }}
          />
        ))}
      </div>
    </div>
    {children}
  </FloatingCard>
);
export function AnimatedCursor({
  f,
  x,
  y,
}: {
  f: number;
  x: number;
  y: number;
}) {
  const t = ease(f, -20, 0);
  return (
    <div
      style={{
        position: "absolute",
        left: x + 155 * (1 - t),
        top: y + 184 * (1 - t),
        zIndex: 8,
        opacity: ease(f, -20, -11) * (1 - ease(f, 10, 23)),
        transform:
          "scale(" + (1 - 0.23 * (ease(f, -4, 1) - ease(f, 1, 8))) + ")",
        transformOrigin: "top left",
      }}
    >
      <div
        style={{
          position: "absolute",
          width: 128,
          height: 128,
          left: -54,
          top: -54,
          borderRadius: 80,
          border: "5px solid #78bcff",
          transform: "scale(" + ease(f, 0, 16) + ")",
          opacity: 1 - ease(f, 4, 16),
        }}
      />
      <MousePointer2
        size={76}
        strokeWidth={1.3}
        color="white"
        fill="#101929"
        style={{ filter: "drop-shadow(0 5px 5px #0004)" }}
      />
    </div>
  );
}
export const AnimatedCounter = ({
  f,
  n,
  d = 60,
}: {
  f: number;
  n: number;
  d?: number;
}) => (
  <span style={{ fontVariantNumeric: "tabular-nums" }}>
    {Math.round(n * ease(f, 0, d))}
  </span>
);
export function AnimatedCaption({
  text,
  f,
  d,
}: {
  text: string;
  f: number;
  d: number;
}) {
  return (
    <div
      style={{
        ...pos(1460, 90, 880),
        textAlign: "center",
        ...rise(f, 0, 14),
        opacity: Math.min(1, (d - f) / 3, (f + 1) / 3),
      }}
    >
      <div
        style={{
          display: "inline-block",
          background: "#08152bf5",
          padding: "18px 29px",
          borderRadius: 27,
          color: "white",
          fontSize: size.caption,
          fontWeight: 630,
          lineHeight: 1.21,
          letterSpacing: -1.7,
          textWrap: "balance",
        }}
      >
        {text.split(" ").map((word, i) => (
          <span
            key={i}
            style={{
              color:
                /recruit|offerly|250|100|resume|interview|personalized|free|extension|email|experience|swipe|job|favorite/i.test(
                  word,
                )
                  ? "#66adff"
                  : "white",
            }}
          >
            {i ? " " : ""}
            {word}
          </span>
        ))}
      </div>
    </div>
  );
}
export function SceneTransition({
  f,
  d,
  dark,
  children,
}: { f: number; d: number; dark: boolean } & Box) {
  return (
    <AbsoluteFill
      style={{
        overflow: "hidden",
        color: dark ? "white" : c.ink,
        background: dark ? "#071329" : "#f2f6ff",
      }}
    >
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse at " +
            (32 + f * 0.14) +
            "% 44%, " +
            (dark ? "#103773" : "#c7ddff") +
            ",transparent 65%)",
        }}
      />
      <AbsoluteFill
        style={{ transform: "translateY(" + (1 - ease(f, 0, 20)) * 34 + "px)" }}
      >
        {children}
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          background: dark ? "#071329" : "#eaf2ff",
          opacity: Math.max(
            0.28 * (1 - ease(f, 0, 7)),
            0.72 * ease(f, d - 8, d),
          ),
        }}
      />
    </AbsoluteFill>
  );
}
export const Heading = ({ children, f }: { f: number } & Box) => (
  <div
    style={{
      ...pos(255),
      fontSize: size.title,
      lineHeight: 1.03,
      fontWeight: 750,
      letterSpacing: -4.6,
      ...rise(f),
    }}
  >
    {children}
  </div>
);
export const Badge = ({ children, style }: Box) => (
  <div
    style={{
      ...row,
      gap: 10,
      background: "#e7f1ff",
      color: "#095fc8",
      padding: "12px 19px",
      borderRadius: 60,
      fontSize: 29,
      fontWeight: 650,
      ...style,
    }}
  >
    {children}
  </div>
);
