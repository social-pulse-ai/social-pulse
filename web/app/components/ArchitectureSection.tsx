"use client";

export default function ArchitectureSection() {
  return (
    <section id="architecture" data-snap style={wrap}>
      <div style={inner}>
        <header style={header}>
          <span style={eyebrow}>ARCHITECTURE</span>
          <h2 style={h2}>Two chains, one autonomous loop</h2>
          <p style={lead}>
            Rotation executes on Arbitrum (where Uniswap V3 + Aave V3 live). Audit + medal mint
            land on X Layer (zero gas, high throughput). Both sides sign through the same TEE.
          </p>
        </header>

        <pre style={diagram}>
{`   ┌────────────────── Social-Pulse Agent (TypeScript) ──────────────────┐
   │                                                                      │
   │   x402 V2 session ──► sentiment-engine ──► decide ──► sybil-sentinel │
   │   OKX DEX Signal ───►                        │                        │
   │                                      HOLD | GO_RISK | GO_HEDGE        │
   │                                                                      │
   │             TEE (Agentic Wallet) signs Type-4 tx + follow-ups         │
   └────────────┬──────────────────────────────────────────┬──────────────┘
                │ Arbitrum                                 │ X Layer (zero gas)
                ▼                                          ▼
 ┌────────────────────────────────┐        ┌──────────────────────────────────┐
 │ SocialPulseDelegate            │        │ SocialPulseLog   append-only log │
 │   executeBatch([NPM,OKX,Aave]) │        │ SocialPulseMedal ERC-721 receipt │
 └────────────────────────────────┘        └──────────────────────────────────┘`}
        </pre>

        <div style={pillars}>
          <Pillar
            tag="x402 V2"
            title="Reusable Session Intelligence Net"
            body="Opens a session with a single EIP-3009 payment auth. Subsequent GET /sentiment hits are quota-metered, TTL-capped, and auto-refresh when ≤10% queries remain. $0.005 USDC per query. Protocol-level session semantics are real even against the local mock."
          />
          <Pillar
            tag="EIP-7702"
            title="JIT Account Upgrade (Pectra Type-4)"
            body="The EOA authorizes SocialPulseDelegate via an authorizationList tuple signed over keccak256(0x05 ‖ rlp([chainId, address, nonce])). Within a single Type-4 tx, executeBatch runs Aave.withdraw → OKX DEX swap → UniV3 increaseLiquidity. Reverts to pure EOA after — no idle-gas tax."
          />
          <Pillar
            tag="TEE"
            title="Pre-signing Sybil Sentinel"
            body="Three parallel checks gate every signature: (1) velocity z-score vs trailing hour, (2) author cluster Shannon entropy, (3) paid-sentiment vs smart-money divergence. Flagged? The agent refuses to call sign-typed-data. HOLD + flags still hit the on-chain log for audit."
          />
          <Pillar
            tag="DeFi"
            title="Bidirectional Aave ⇄ Uniswap V3"
            body="GO_RISK = Aave.withdraw → OKX Router swap USDC→risk-asset → NPM.increaseLiquidity. GO_HEDGE = NPM.decreaseLiquidity + collect → OKX Router swap risk→USDC → Aave.supply. SocialPulseDelegate allowlist is immutable, checked on-chain."
          />
        </div>
      </div>
    </section>
  );
}

function Pillar({ tag, title, body }: { tag: string; title: string; body: string }) {
  return (
    <div style={pillar}>
      <span style={pillarTag}>{tag}</span>
      <h3 style={pillarTitle}>{title}</h3>
      <p style={pillarBody}>{body}</p>
    </div>
  );
}

const wrap: React.CSSProperties = {
  minHeight: "100vh",
  padding: "90px 24px 40px",
  display: "flex",
  alignItems: "center",
  background: "#0b1220",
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
  fontSize: 15,
  color: "#94a3b8",
  margin: "0 auto",
  maxWidth: 720,
  lineHeight: 1.7,
};

const diagram: React.CSSProperties = {
  background: "rgba(17, 24, 39, 0.65)",
  border: "1px solid rgba(148, 163, 184, 0.14)",
  borderRadius: 12,
  padding: "20px 16px",
  fontSize: 11,
  color: "#cbd5e1",
  overflow: "auto",
  lineHeight: 1.4,
  margin: "0 0 28px 0",
};

const pillars: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
  gap: 14,
};

const pillar: React.CSSProperties = {
  padding: 18,
  background: "rgba(17, 24, 39, 0.55)",
  border: "1px solid rgba(148, 163, 184, 0.14)",
  borderRadius: 12,
};

const pillarTag: React.CSSProperties = {
  fontSize: 10,
  padding: "3px 8px",
  borderRadius: 999,
  background: "rgba(81, 207, 102, 0.12)",
  color: "#51cf66",
  border: "1px solid rgba(81, 207, 102, 0.3)",
  letterSpacing: 0.6,
  fontWeight: 600,
};

const pillarTitle: React.CSSProperties = {
  fontSize: 15,
  color: "#f8fafc",
  margin: "10px 0 8px 0",
  lineHeight: 1.3,
};

const pillarBody: React.CSSProperties = {
  fontSize: 12.5,
  color: "#94a3b8",
  margin: 0,
  lineHeight: 1.6,
};
