"use client";

import Image from "next/image";

const SECTIONS = [
  { id: "hero", label: "Home" },
  { id: "overview", label: "Overview" },
  { id: "architecture", label: "Architecture" },
  { id: "tech", label: "Tech" },
  { id: "dashboard", label: "Dashboard" },
  { id: "proof", label: "Proof" },
];

export default function TopNav() {
  return (
    <nav style={nav}>
      <a href="#hero" style={brand}>
        <Image src="/Social-Pulse.png" alt="Social-Pulse" width={28} height={28} style={{ borderRadius: 6 }} />
        <span style={{ fontWeight: 700, letterSpacing: 0.5 }}>Social-Pulse</span>
      </a>
      <div style={links}>
        {SECTIONS.slice(1).map((s) => (
          <a key={s.id} href={`#${s.id}`} style={link}>
            {s.label}
          </a>
        ))}
      </div>
      <span style={hackBadge}>OKX Onchain OS · 2026</span>
    </nav>
  );
}

const nav: React.CSSProperties = {
  position: "fixed",
  top: 0,
  left: 0,
  right: 0,
  height: 56,
  padding: "0 24px",
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 16,
  zIndex: 50,
  background: "rgba(11, 18, 32, 0.75)",
  backdropFilter: "blur(14px)",
  WebkitBackdropFilter: "blur(14px)",
  borderBottom: "1px solid rgba(148, 163, 184, 0.12)",
};

const brand: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  fontSize: 15,
  color: "#f8fafc",
};

const links: React.CSSProperties = {
  display: "flex",
  gap: 22,
  fontSize: 13,
};

const link: React.CSSProperties = {
  color: "#94a3b8",
  transition: "color 0.15s",
};

const hackBadge: React.CSSProperties = {
  fontSize: 11,
  padding: "4px 10px",
  borderRadius: 999,
  border: "1px solid rgba(81, 207, 102, 0.35)",
  color: "#51cf66",
  background: "rgba(81, 207, 102, 0.08)",
  letterSpacing: 0.6,
  whiteSpace: "nowrap",
};
