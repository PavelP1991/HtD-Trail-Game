import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Heal the Dirt: The Trail Game",
  description: "A playable regenerative-farming territory-capture game.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
