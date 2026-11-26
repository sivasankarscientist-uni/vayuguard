import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VayuGuard — AI Air Quality & Respiratory Health Guardian",
  description:
    "Real-time Indian CPCB NAQI telemetry, 24h safe outdoor windows, personalized Gemini health action plans, and exposure simulation. Built for Build with AI 2026.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen antialiased selection:bg-cyan-500/30 selection:text-cyan-100">
        {children}
      </body>
    </html>
  );
}
