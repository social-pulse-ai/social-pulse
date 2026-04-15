"use client";

export default function OverviewSection() {
  return (
    <section id="overview" data-snap style={wrap}>
      <div style={inner}>
        <header style={header}>
          <span style={eyebrow}>OVERVIEW</span>
          <h2 style={h2}>SocialFi, reframed as a financial primitive</h2>
          <p style={lead}>
            Today&apos;s SocialFi ends at &quot;launch a token.&quot; Social-Pulse treats social signals as a
            paid data stream that an autonomous agent consumes, validates, and converts into
            atomic on-chain rotations — without ever holding the user&apos;s private key.
          </p>
        </header>

        <div style={twoCol}>
          <Panel title="The Problem">
            <ul style={ul}>
              <li>Public social feeds lag 10–30 minutes and are cheap to manipulate.</li>
              <li>Reacting in time means polling APIs + manually signing trades — users sleep, miss windows.</li>
              <li>Bot clusters and sybil campaigns make raw sentiment actively dangerous to trade on.</li>
              <li>Traditional AA wallets (ERC-4337) carry idle-gas overhead that bleeds small accounts.</li>
            </ul>
          </Panel>

          <Panel title="Our Answer">
            <ul style={ul}>
              <li><b style={{ color: "#51cf66" }}>x402 V2 reusable sessions</b> — pay $0.005 USDC per query to a premium sentiment stream, cached session-wide.</li>
              <li><b style={{ color: "#51cf66" }}>TEE sybil sentinel</b> — refuse to sign when velocity, author entropy, or smart-money divergence flags firing.</li>
              <li><b style={{ color: "#ff6b6b" }}>EIP-7702 Type-4</b> — JIT-upgrade the EOA, run the whole rotation in one atomic batch, revert to pure EOA after.</li>
              <li><b style={{ color: "#ff6b6b" }}>X Layer ledger + medal</b> — every decision (including HOLDs) committed to a zero-gas audit ledger with a soulbound NFT receipt.</li>
            </ul>
          </Panel>
        </div>

        <div style={metricsRow}>
          <Metric value="4" label="MCP skills" />
          <Metric value="2" label="chains wired" />
          <Metric value="3" label="smart contracts" />
          <Metric value="7+" label="OKX products" />
          <Metric value="60s" label="decision tick" />
          <Metric value="0 gas" label="on X Layer" />
        </div>
      </div>
    </section>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={panel}>
      <h3 style={panelH3}>{title}</h3>
      {children}
    </div>
  );
}

function Metric({ value, label }: { value: string; label: string }) {
  return (
    <div style={metric}>
      <div style={metricValue}>{value}</div>
      <div style={metricLabel}>{label}</div>
    </div>
  );
}

const wrap: React.CSSProperties = {
  minHeight: "100vh",
  padding: "90px 24px 40px",
  display: "flex",
  alignItems: "center",
  background:
    "linear-gradient(180deg, #0b1220 0%, #0f172a 100%)",
};

const inner: React.CSSProperties = {
  maxWidth: 1100,
  margin: "0 auto",
  width: "100%",
};

const header: React.CSSProperties = {
  textAlign: "center",
  marginBottom: 36,
};

const eyebrow: React.CSSProperties = {
  fontSize: 12,
  color: "#51cf66",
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
  fontSize: 15,
  color: "#94a3b8",
  margin: "0 auto",
  maxWidth: 720,
  lineHeight: 1.7,
};

const twoCol: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
  gap: 16,
  marginBottom: 28,
};

const panel: React.CSSProperties = {
  padding: 22,
  background: "rgba(17, 24, 39, 0.65)",
  border: "1px solid rgba(148, 163, 184, 0.14)",
  borderRadius: 12,
};

const panelH3: React.CSSProperties = {
  fontSize: 16,
  margin: "0 0 12px 0",
  color: "#f8fafc",
};

const ul: React.CSSProperties = {
  margin: 0,
  paddingLeft: 18,
  fontSize: 13.5,
  lineHeight: 1.75,
  color: "#cbd5e1",
};

const metricsRow: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
  gap: 10,
};

const metric: React.CSSProperties = {
  padding: "16px 12px",
  background: "rgba(17, 24, 39, 0.5)",
  border: "1px solid rgba(148, 163, 184, 0.1)",
  borderRadius: 10,
  textAlign: "center",
};

const metricValue: React.CSSProperties = {
  fontSize: 22,
  fontWeight: 700,
  color: "#51cf66",
  lineHeight: 1.1,
};

const metricLabel: React.CSSProperties = {
  fontSize: 11,
  color: "#94a3b8",
  marginTop: 4,
  letterSpacing: 0.6,
  textTransform: "uppercase",
};
