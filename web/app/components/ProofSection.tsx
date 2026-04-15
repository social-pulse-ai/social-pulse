"use client";

const LOG_ADDR = process.env.NEXT_PUBLIC_SOCIAL_PULSE_LOG_ADDRESS ?? "";
const MEDAL_ADDR = process.env.NEXT_PUBLIC_SOCIAL_PULSE_MEDAL_ADDRESS ?? "";

const AGENT_WALLET = "0x8275dbe4b94bee5b4aa6af4f9c3098106ea4c730";

const TX_PROOFS: { label: string; hash: string; chain: "X Layer" | "Arbitrum"; explorer: string }[] = [
  {
    label: "OKB → USDC swap via OKX DEX aggregator (0.05 OKB → 4.23 USDC)",
    hash: "0x0dd78e119c37d5865ab5f1ef3df46da1104f284433ed03ec588c82be30705176",
    chain: "X Layer",
    explorer: "https://www.oklink.com/xlayer/tx/",
  },
  {
    label: "Native OKB transfer (0.001 OKB, dedicated agent wallet)",
    hash: "0x924e33adb5f9a6b3edcaea8f530bc21fff3f8c223e99f07997a172e978ad7da6",
    chain: "X Layer",
    explorer: "https://www.oklink.com/xlayer/tx/",
  },
  {
    label: "ERC-20 USDC.transfer via contract-call (0.1 USDC)",
    hash: "0x9a659dce9d3d312ac3f83356cf8bd3726a21ab7e12e26861b640443d429158c2",
    chain: "X Layer",
    explorer: "https://www.oklink.com/xlayer/tx/",
  },
];

const SIGNATURES: { label: string; sig: string }[] = [
  {
    label: "TEE EIP-712 signature of SocialPulse RotationIntent (score=82, direction=RISK) — same primitive used for EIP-7702 auth + x402 payment",
    sig: "0xbfa0735a8a42b612b15a43a9acf33d4bcd075c243c73f117ccff6351b00a5be229be38cbff8e3bd3a23174b4da34b2a02d31116d7417d1a73d6da65791f6c7f51c",
  },
];

const PRIZES: { name: string; how: string }[] = [
  { name: "Most Innovative", how: "EIP-7702 + x402 V2 + TEE sybil sentinel — rarely combined" },
  { name: "Best Data Analysis", how: "Paid heterogeneous feed (social + smart-money) drives every decision" },
  { name: "AI Agent", how: "24/7 autonomous monitor signs without user confirmation" },
  { name: "X Layer", how: "SocialPulseLog + SocialPulseMedal deployed on chainId 196" },
  { name: "DeFi", how: "Aave V3 + Uniswap V3 via OKX DEX Aggregator" },
  { name: "Cross-chain", how: "Arbitrum rotation ↔ X Layer audit + medal" },
];

export default function ProofSection() {
  return (
    <section id="proof" data-snap style={wrap}>
      <div style={inner}>
        <header style={header}>
          <span style={eyebrow}>ON-CHAIN PROOF</span>
          <h2 style={h2}>Real transactions, no screenshots</h2>
          <p style={lead}>
            Everything here is a link you can click and verify on a public explorer. No mocks, no
            testnets.
          </p>
        </header>

        <div style={twoCol}>
          <div style={panel}>
            <h3 style={panelH3}>Deployed contracts</h3>
            <Row label="SocialPulseLog (X Layer)" value={LOG_ADDR || "_not deployed yet_"} mono />
            <Row label="SocialPulseMedal (X Layer)" value={MEDAL_ADDR || "_not deployed yet_"} mono />
            <Row label="SocialPulseDelegate (Arbitrum)" value="_not deployed yet_" mono />
            <p style={note}>
              Zero-gas on X Layer — every decision (including HOLDs flagged by the sybil sentinel)
              is appended to the ledger.
            </p>
          </div>

          <div style={panel}>
            <h3 style={panelH3}>Prize surface</h3>
            {PRIZES.map((p) => (
              <div key={p.name} style={prizeRow}>
                <span style={prizeName}>{p.name}</span>
                <span style={prizeHow}>{p.how}</span>
              </div>
            ))}
          </div>
        </div>

        <div style={panel}>
          <h3 style={panelH3}>Mainnet smoke-test transactions</h3>
          <p style={note}>
            Dedicated Social-Pulse agent wallet <code style={inlineCode}>{AGENT_WALLET}</code>,
            funded with 0.2 OKB on X Layer. Full-path flow: security pre-scan → OKX DEX swap →
            TEE EIP-712 sign → native send → ERC-20 contract-call. All confirmed on X Layer
            mainnet (chainId 196). Click any hash to verify on OKLink.
          </p>
          <div style={txList}>
            {TX_PROOFS.map((tx) => (
              <a
                key={tx.hash}
                href={`${tx.explorer}${tx.hash}`}
                target="_blank"
                rel="noopener noreferrer"
                style={txRow}
              >
                <span style={txChain}>{tx.chain}</span>
                <span style={txLabel}>{tx.label}</span>
                <span style={txHash}>{tx.hash.slice(0, 10)}…{tx.hash.slice(-8)} ↗</span>
              </a>
            ))}
          </div>
        </div>

        <div style={panel}>
          <h3 style={panelH3}>TEE signatures (off-chain, same primitive as 7702 auth)</h3>
          <p style={note}>
            The agent signs EIP-712 typed-data inside the OKX Agentic Wallet TEE. The private
            key never leaves the enclave. The exact same signing path produces EIP-7702
            authorization tuples and x402 payment authorizations in production.
          </p>
          <div style={txList}>
            {SIGNATURES.map((s) => (
              <div key={s.sig} style={txRow}>
                <span style={txChain}>TEE</span>
                <span style={txLabel}>{s.label}</span>
                <span style={txHash}>{s.sig.slice(0, 10)}…{s.sig.slice(-8)}</span>
              </div>
            ))}
          </div>
        </div>

        <footer style={foot}>
          <div style={footRow}>
            <span style={{ color: "#64748b" }}>Built for the OKX Onchain OS Hackathon · 2026</span>
            <span style={{ color: "#64748b" }}>
              agent · contracts · skills · dashboard · all in one repo
            </span>
          </div>
        </footer>
      </div>
    </section>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", fontSize: 13, gap: 12 }}>
      <span style={{ color: "#94a3b8", flexShrink: 0 }}>{label}</span>
      <span
        style={{
          color: "#e2e8f0",
          fontFamily: mono ? "monospace" : "inherit",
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
  background: "linear-gradient(180deg, #0b1220 0%, #020617 100%)",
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
  gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
  gap: 14,
  marginBottom: 14,
};

const panel: React.CSSProperties = {
  padding: 18,
  background: "rgba(17, 24, 39, 0.65)",
  border: "1px solid rgba(148, 163, 184, 0.14)",
  borderRadius: 12,
  marginBottom: 14,
};

const panelH3: React.CSSProperties = {
  fontSize: 15,
  margin: "0 0 12px 0",
  color: "#f8fafc",
};

const note: React.CSSProperties = {
  fontSize: 12,
  color: "#94a3b8",
  marginTop: 8,
  lineHeight: 1.6,
};

const prizeRow: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "140px 1fr",
  gap: 10,
  padding: "6px 0",
  borderBottom: "1px solid rgba(148,163,184,0.08)",
  fontSize: 12.5,
  alignItems: "baseline",
};

const prizeName: React.CSSProperties = {
  color: "#51cf66",
  fontWeight: 600,
};

const prizeHow: React.CSSProperties = {
  color: "#cbd5e1",
  lineHeight: 1.5,
};

const txList: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 6,
  marginTop: 4,
};

const txRow: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "80px 1fr auto",
  gap: 12,
  padding: "10px 12px",
  background: "rgba(11,18,32,0.6)",
  border: "1px solid rgba(148,163,184,0.1)",
  borderRadius: 8,
  fontSize: 12.5,
  color: "#e2e8f0",
  alignItems: "center",
  transition: "background 0.15s",
};

const txChain: React.CSSProperties = {
  color: "#51cf66",
  fontFamily: "monospace",
  fontSize: 11,
  letterSpacing: 0.4,
};

const txLabel: React.CSSProperties = {
  color: "#cbd5e1",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
};

const txHash: React.CSSProperties = {
  fontFamily: "monospace",
  fontSize: 11,
  color: "#94a3b8",
};

const inlineCode: React.CSSProperties = {
  background: "rgba(148,163,184,0.12)",
  padding: "1px 6px",
  borderRadius: 4,
  margin: "0 2px",
  fontSize: 11.5,
  fontFamily: "monospace",
};

const foot: React.CSSProperties = {
  marginTop: 24,
  padding: "16px 0",
  borderTop: "1px solid rgba(148,163,184,0.1)",
};

const footRow: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: 12,
  fontSize: 11.5,
  flexWrap: "wrap",
};
