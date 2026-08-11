import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Character Video Studio",
  description:
    "Turn character sheets into AI-written backstories, movie scripts, and Seedance 2.5 videos."
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-ink-950 text-slate-100 antialiased">{children}</body>
    </html>
  );
}
