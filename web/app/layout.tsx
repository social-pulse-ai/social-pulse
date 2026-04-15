import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Social-Pulse — autonomous social-sentiment rotation agent",
  description:
    "EIP-7702 + x402 V2 reusable sessions + TEE sybil sentinel. Built for the OKX Onchain OS Hackathon.",
  icons: {
    icon: "/Social-Pulse.png",
    apple: "/Social-Pulse.png",
  },
  openGraph: {
    title: "Social-Pulse",
    description:
      "Social-sentiment-driven autonomous rotation agent · X Layer · Arbitrum",
    images: ["/Social-Pulse.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Social-Pulse",
    description: "Autonomous social-sentiment rotation agent on X Layer + Arbitrum.",
    images: ["/Social-Pulse.png"],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          fontFamily:
            "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
        }}
      >
        {children}
      </body>
    </html>
  );
}
