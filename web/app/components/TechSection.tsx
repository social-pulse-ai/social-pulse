"use client";

export default function TechSection() {
  return (
    <section id="tech" data-snap style={wrap}>
      <div style={inner}>
        <header style={header}>
          <span style={eyebrow}>TECHNICAL DETAILS</span>
          <h2 style={h2}>Under the hood</h2>
          <p style={lead}>
            Key algorithms, on-chain shapes, and the exact OKX surface. Every box maps to a file
            in the repo.
          </p>
        </header>

        <div style={grid}>
          <div style={block}>
            <h3 style={blockH3}>Sentiment composition (score 0–100)</h3>
            <pre style={code}>
{`score = clamp01(
   0.4 · (polarity + 100) / 200       // paid x402 polarity
 + 0.3 · (0.5 + smDelta / 1e7)        // smart-money 24h USD
 + 0.2 · (velocityZ / 4)              // mention-rate z-score
 + 0.1 · (signalCount / 10)           // OKX signal events
) · 100`}
            </pre>
            <div style={fileRef}>agent/core/sentiment-engine.ts</div>
          </div>

          <div style={block}>
            <h3 style={blockH3}>Sybil sentinel flags</h3>
            <pre style={code}>
{`bit0  velocityZ      ≥ 3.0
bit1  clusterEntropy  < 1.2
bit2  polarity > +25 ∧ smDelta < -$500k

ok = flags === 0
// No signature produced if !ok.
// HOLD + flags still logged to X Layer.`}
            </pre>
            <div style={fileRef}>agent/core/sybil-sentinel.ts</div>
          </div>

          <div style={block}>
            <h3 style={blockH3}>EIP-7702 authorization digest</h3>
            <pre style={code}>
{`keccak256(
  0x05 ‖ rlp([
    chainId,      // 42161 (Arbitrum)
    delegate,     // SocialPulseDelegate
    nonce
  ])
)
// TEE returns { yParity, r, s }
// Assembled into authorizationList tuple.`}
            </pre>
            <div style={fileRef}>agent/lib/eip7702.ts</div>
          </div>

          <div style={block}>
            <h3 style={blockH3}>Rotation batch (GO_RISK)</h3>
            <pre style={code}>
{`executeBatch([
  Aave.withdraw(USDC, amt, delegate),
  OKXRouter.<swap>(USDC→riskAsset),
  UniV3NPM.increaseLiquidity(pos),
])
// Allowlist: {NPM, Aave Pool, OKX Router}
// Any other target → TargetNotAllowed revert`}
            </pre>
            <div style={fileRef}>contracts/src/SocialPulseDelegate.sol</div>
          </div>

          <div style={block}>
            <h3 style={blockH3}>x402 session lifecycle</h3>
            <pre style={code}>
{`POST /session/open
  { signature, authorization,
    ttlSeconds: 300, maxQueries: 1000 }
→ { sessionId, ttl, maxQueries }

GET /sentiment?session=<id>&ticker=<t>
→ { polarity, velocityZ,
    authorClusterEntropy, signalCount }

Refresh when queriesLeft < 10% or TTL < 30s.`}
            </pre>
            <div style={fileRef}>agent/clients/x402-social-session.ts</div>
          </div>

          <div style={block}>
            <h3 style={blockH3}>On-chain log Entry (X Layer)</h3>
            <pre style={code}>
{`struct Entry {
  uint64    timestamp;
  address   owner;
  address   agent;
  Direction direction;     // HOLD / GO_RISK / GO_HEDGE
  uint8     sentimentScore;// 0-100
  uint8     sybilFlags;    // bitmask
  uint256   usdAmount;
  bytes32   batchTxHash;   // Arbitrum tx
  uint256   medalTokenId;
  string    reason;
}`}
            </pre>
            <div style={fileRef}>contracts/src/SocialPulseLog.sol</div>
          </div>
        </div>

        <h3 style={stackHeader}>OKX product stack</h3>
        <div style={stackGrid}>
          {STACK.map((s) => (
            <div key={s.name} style={stackTile}>
              <div style={stackName}>{s.name}</div>
              <div style={stackRole}>{s.role}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const STACK: { name: string; role: string }[] = [
  { name: "Agentic Wallet", role: "TEE signs 7702 auth + Arbitrum batch + X Layer follow-ups" },
  { name: "X Layer", role: "Zero-gas audit ledger + soulbound medal NFT" },
  { name: "DEX Swap", role: "USDC ↔ risk-asset leg inside the 7702 batch" },
  { name: "DEX Signal", role: "Smart-money flow into sentiment score + sybil divergence check" },
  { name: "DEX Market", role: "Price / volume for risk-asset display" },
  { name: "x402 Payment", role: "Reusable-session micropayment auth for sentiment feed" },
  { name: "Security", role: "Pre-execution tx-scan gates every signature" },
  { name: "Onchain Gateway", role: "Type-4 tx broadcast + Arbitrum submission" },
];

const wrap: React.CSSProperties = {
  minHeight: "100vh",
  padding: "90px 24px 40px",
  background: "linear-gradient(180deg, #0b1220 0%, #0f172a 60%, #0b1220 100%)",
};

const inner: React.CSSProperties = {
  maxWidth: 1100,
  margin: "0 auto",
  width: "100%",
};

const header: React.CSSProperties = {
  textAlign: "center",
  marginBottom: 32,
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

const grid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
  gap: 14,
  marginBottom: 36,
};

const block: React.CSSProperties = {
  padding: 18,
  background: "rgba(17, 24, 39, 0.65)",
  border: "1px solid rgba(148, 163, 184, 0.14)",
  borderRadius: 12,
};

const blockH3: React.CSSProperties = {
  fontSize: 14,
  color: "#f8fafc",
  margin: "0 0 10px 0",
};

const code: React.CSSProperties = {
  background: "rgba(11, 18, 32, 0.8)",
  border: "1px solid rgba(148, 163, 184, 0.1)",
  borderRadius: 8,
  padding: 12,
  fontSize: 11.5,
  lineHeight: 1.55,
  color: "#cbd5e1",
  overflow: "auto",
  margin: 0,
};

const fileRef: React.CSSProperties = {
  marginTop: 8,
  fontSize: 11,
  color: "#64748b",
  fontFamily: "monospace",
};

const stackHeader: React.CSSProperties = {
  fontSize: 16,
  color: "#f8fafc",
  margin: "8px 0 14px 0",
  textAlign: "center",
};

const stackGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
  gap: 10,
};

const stackTile: React.CSSProperties = {
  padding: 14,
  background: "rgba(81, 207, 102, 0.04)",
  border: "1px solid rgba(81, 207, 102, 0.18)",
  borderRadius: 10,
};

const stackName: React.CSSProperties = {
  fontSize: 13,
  fontWeight: 600,
  color: "#51cf66",
  marginBottom: 4,
};

const stackRole: React.CSSProperties = {
  fontSize: 11.5,
  color: "#94a3b8",
  lineHeight: 1.5,
};
