import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Antfarm — AI Colony Simulation",
  description:
    "A living ant colony simulation guided by Claude AI. Watch ants dig tunnels, forage, and raise brood.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
