"use client";

import Image from "next/image";

export default function HeroSection() {
  return (
    <section id="hero" data-snap style={wrap}>
      <video
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        poster="/Social-Pulse.png"
        style={bgVideo}
      >
        <source src="/Social-Pulse.mp4" type="video/mp4" />
      </video>
      <div style={bgScrim} aria-hidden />

      <div style={inner}>
        <Image
          src="/Social-Pulse.png"
          alt="Social-Pulse"
          width={96}
          height={96}
          priority
          style={{ borderRadius: 16, boxShadow: "0 0 60px rgba(81,207,102,0.25)" }}
        />
        <h1 style={h1}>Social-Pulse</h1>
        <p style={tagline}>
          Autonomous social-sentiment rotation kernel · EIP-7702 × x402 V2 × TEE sybil sentinel
        </p>
        <p style={subtag}>
          Turn real-time social signals into machine-to-machine executable financial primitives.
          Built for the OKX Onchain OS Hackathon.
        </p>

        <div style={chipRow}>
          <Chip label="EIP-7702 Type-4" tone="risk" />
          <Chip label="x402 V2 reusable session" tone="hedge" />
          <Chip label="TEE sybil sentinel" tone="hedge" />
          <Chip label="X Layer + Arbitrum" tone="risk" />
          <Chip label="7+ OKX products" tone="hedge" />
        </div>

        <div style={ctaRow}>
          <a href="#overview" style={ctaPrimary}>↓ Why this exists</a>
          <a href="#dashboard" style={ctaSecondary}>Live dashboard →</a>
        </div>
      </div>
    </section>
  );
}

function Chip({ label, tone }: { label: string; tone: "hedge" | "risk" }) {
  const color = tone === "hedge" ? "#51cf66" : "#ff6b6b";
  return (
    <span
      style={{
        fontSize: 12,
        padding: "6px 12px",
        borderRadius: 999,
        border: `1px solid ${color}40`,
        background: `${color}12`,
        color,
        whiteSpace: "nowrap",
      }}
    >
      {label}
    </span>
  );
}

const wrap: React.CSSProperties = {
  position: "relative",
  minHeight: "100vh",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  overflow: "hidden",
};

const bgVideo: React.CSSProperties = {
  position: "absolute",
  inset: 0,
  width: "100%",
  height: "100%",
  objectFit: "cover",
  zIndex: 0,
};

const bgScrim: React.CSSProperties = {
  position: "absolute",
  inset: 0,
  zIndex: 1,
  background:
    "radial-gradient(circle at 50% 35%, rgba(11,18,32,0.3) 0%, rgba(11,18,32,0.8) 65%, rgba(11,18,32,0.97) 100%)",
};

const inner: React.CSSProperties = {
  position: "relative",
  zIndex: 2,
  textAlign: "center",
  padding: "100px 24px 60px",
  maxWidth: 880,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: 16,
};

const h1: React.CSSProperties = {
  fontSize: "clamp(40px, 7vw, 72px)",
  margin: "8px 0 0 0",
  letterSpacing: "-0.02em",
  color: "#f8fafc",
  textShadow: "0 2px 40px rgba(81,207,102,0.2)",
};

const tagline: React.CSSProperties = {
  fontSize: "clamp(14px, 1.6vw, 18px)",
  color: "#e2e8f0",
  margin: 0,
  letterSpacing: 0.4,
};

const subtag: React.CSSProperties = {
  fontSize: 14,
  color: "#94a3b8",
  margin: 0,
  maxWidth: 640,
  lineHeight: 1.6,
};

const chipRow: React.CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: 8,
  justifyContent: "center",
  marginTop: 8,
};

const ctaRow: React.CSSProperties = {
  display: "flex",
  gap: 12,
  marginTop: 16,
  flexWrap: "wrap",
  justifyContent: "center",
};

const ctaBase: React.CSSProperties = {
  padding: "10px 22px",
  borderRadius: 8,
  fontSize: 14,
  fontWeight: 500,
  border: "1px solid",
};

const ctaPrimary: React.CSSProperties = {
  ...ctaBase,
  background: "#51cf66",
  borderColor: "#51cf66",
  color: "#0b1220",
};

const ctaSecondary: React.CSSProperties = {
  ...ctaBase,
  background: "transparent",
  borderColor: "rgba(148,163,184,0.4)",
  color: "#e2e8f0",
};
