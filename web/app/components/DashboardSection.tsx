"use client";

import { useEffect, useState } from "react";

interface Heartbeat {
  tick: number;
  ticker: string;
  score: number;
  side: "HEDGE" | "RISK";
  verdict: "HOLD" | "GO_RISK" | "GO_HEDGE";
  queriesLeft: number;
}

interface LastRotation {
  direction: "GO_RISK" | "GO_HEDGE";
  score: number;
  arbTxHash: string;
  medalTokenId: string;
  atIso: string;
}

const AGENT_API = process.env.NEXT_PUBLIC_AGENT_API ?? "http://localhost:4312";

export default function DashboardSection() {
  const [hb, setHb] = useState<Heartbeat | null>(null);
  const [rot, setRot] = useState<LastRotation | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const es = new EventSource(`${AGENT_API}/api/stream`);
    es.addEventListener("open", () => setConnected(true));
    es.addEventListener("heartbeat", (evt) => {
      try { setHb(JSON.parse((evt as MessageEvent).data)); } catch {}
    });
    es.addEventListener("rotation", (evt) => {
      try { setRot(JSON.parse((evt as MessageEvent).data)); } catch {}
    });
    es.addEventListener("error", () => setConnected(false));
    return () => es.close();
  }, []);

  return (
    <section id="dashboard" data-snap style={wrap}>
      <div style={inner}>
        <header style={header}>
          <span style={eyebrow}>LIVE DASHBOARD</span>
          <h2 style={h2}>Agent runtime, real time</h2>
          <p style={lead}>
            Streamed over SSE from the monitor loop. Heartbeat tick, composed score, last rotation
            card, and the addresses of the deployed on-chain infra.
          </p>
          <span style={connected ? pillOn : pillOff}>
            {connected ? "● LIVE" : "○ OFFLINE — start with pnpm agent:start"}
          </span>
        </header>

        <div style={grid}>
          <div style={panel}>
            <h3 style={panelH3}>Live monitor</h3>
            <Row label="Ticker" value={hb?.ticker ?? "—"} />
            <Row
              label="Side"
              value={hb?.side ?? "—"}
              color={hb?.side === "RISK" ? "#ff6b6b" : hb?.side === "HEDGE" ? "#51cf66" : undefined}
            />
            <Row label="Score (0-100)" value={hb ? String(hb.score) : "—"} />
            <Row label="Latest verdict" value={hb?.verdict ?? "—"} />
            <Row label="x402 queries left" value={hb ? String(hb.queriesLeft) : "—"} />
            <Row label="Tick #" value={hb ? String(hb.tick) : "—"} />
          </div>

          <div style={panel}>
            <h3 style={panelH3}>Last rotation</h3>
            {rot ? (
              <>
                <Row
                  label="Direction"
                  value={rot.direction}
                  color={rot.direction === "GO_RISK" ? "#ff6b6b" : "#51cf66"}
                />
                <Row label="Score at decision" value={String(rot.score)} />
                <Row label="Arbitrum tx" value={rot.arbTxHash} mono />
                <Row label="Medal tokenId" value={rot.medalTokenId} />
                <Row label="When" value={rot.atIso} />
              </>
            ) : (
              <p style={{ color: "#94a3b8", margin: 0, fontSize: 13 }}>
                No rotation yet — agent is in HEDGE-only heartbeat mode. Fire one from the
                <code style={inlineCode}>social-pulse-action</code> skill or set
                <code style={inlineCode}>DEMO_MODE=true</code> and inject a sentiment score.
              </p>
            )}
          </div>

          <div style={{ ...panel, gridColumn: "1 / -1" }}>
            <h3 style={panelH3}>The four skills (MCP surface)</h3>
            <div style={skillsGrid}>
              {SKILLS.map((s) => (
                <div key={s.name} style={skillTile}>
                  <div style={skillName}>{s.name}</div>
                  <div style={skillDesc}>{s.desc}</div>
                  <div style={skillTriggers}>{s.triggers.join(" · ")}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const SKILLS: { name: string; desc: string; triggers: string[] }[] = [
  {
    name: "social-pulse-fund",
    desc: "Cross-chain USDC → Arbitrum Aave hedge (initial position).",
    triggers: ["fund social-pulse", "deposit 200 USDC", "bridge to Aave"],
  },
  {
    name: "social-pulse-analyze",
    desc: "Read-only sentiment + smart-money divergence report.",
    triggers: ["analyze sentiment", "score this ticker", "social report OKB"],
  },
  {
    name: "social-pulse-action",
    desc: "Force one bidirectional rotation, respects the sybil gate.",
    triggers: ["rotate now", "go risk", "force one rotation"],
  },
  {
    name: "social-pulse-monitor",
    desc: "24/7 autonomous loop — poll, decide, sybil-check, rotate.",
    triggers: ["start social-pulse", "autopilot", "begin monitoring"],
  },
];

function Row({ label, value, mono, color }: { label: string; value: string; mono?: boolean; color?: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", fontSize: 13.5, gap: 12 }}>
      <span style={{ color: "#94a3b8", flexShrink: 0 }}>{label}</span>
      <span
        style={{
          color: color ?? "#e2e8f0",
          fontFamily: mono ? "monospace" : "inherit",
          textAlign: "right",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          minWidth: 0,
        }}
        title={value}
      >
        {value}
      </span>
    </div>
  );
}

const wrap: React.CSSProperties = {
  minHeight: "100vh",
  padding: "90px 24px 40px",
  background: "#0b1220",
  display: "flex",
  alignItems: "center",
};

const inner: React.CSSProperties = {
  maxWidth: 1100,
  margin: "0 auto",
  width: "100%",
};

const header: React.CSSProperties = {
  textAlign: "center",
  marginBottom: 28,
};

const eyebrow: React.CSSProperties = {
  fontSize: 12,
  color: "#ff6b6b",
  letterSpacing: 2.4,
  fontWeight: 600,
};

const h2: React.CSSProperties = {
  fontSize: "clamp(26px, 3.5vw, 40px)",
  margin: "10px 0 14px 0",
  color: "#f8fafc",
  letterSpacing: "-0.01em",
};

const lead: React.CSSProperties = {
  fontSize: 14,
  color: "#94a3b8",
  margin: "0 auto 12px",
  maxWidth: 720,
  lineHeight: 1.7,
};

const grid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
  gap: 14,
};

const panel: React.CSSProperties = {
  padding: 18,
  background: "rgba(17, 24, 39, 0.72)",
  border: "1px solid rgba(148, 163, 184, 0.16)",
  borderRadius: 12,
  backdropFilter: "blur(10px)",
  WebkitBackdropFilter: "blur(10px)",
};

const panelH3: React.CSSProperties = {
  fontSize: 15,
  margin: "0 0 10px 0",
  color: "#f8fafc",
};

const pillBase: React.CSSProperties = {
  display: "inline-block",
  fontSize: 11,
  padding: "4px 12px",
  borderRadius: 999,
  letterSpacing: 0.8,
  fontWeight: 600,
  border: "1px solid",
};
const pillOn: React.CSSProperties = {
  ...pillBase,
  color: "#51cf66",
  borderColor: "rgba(81,207,102,0.4)",
  background: "rgba(81,207,102,0.08)",
};
const pillOff: React.CSSProperties = {
  ...pillBase,
  color: "#94a3b8",
  borderColor: "rgba(148,163,184,0.3)",
  background: "rgba(148,163,184,0.05)",
};

const inlineCode: React.CSSProperties = {
  background: "rgba(148,163,184,0.12)",
  padding: "1px 6px",
  borderRadius: 4,
  margin: "0 4px",
  fontSize: 11.5,
};

const skillsGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: 10,
};

const skillTile: React.CSSProperties = {
  padding: 14,
  background: "rgba(11, 18, 32, 0.55)",
  border: "1px solid rgba(148, 163, 184, 0.12)",
  borderRadius: 10,
};

const skillName: React.CSSProperties = {
  fontFamily: "monospace",
  fontSize: 13,
  color: "#51cf66",
  marginBottom: 4,
};

const skillDesc: React.CSSProperties = {
  fontSize: 12.5,
  color: "#cbd5e1",
  lineHeight: 1.5,
  marginBottom: 6,
};

const skillTriggers: React.CSSProperties = {
  fontSize: 10.5,
  color: "#64748b",
  fontStyle: "italic",
};
