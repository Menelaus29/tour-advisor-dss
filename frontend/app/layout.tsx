import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tour Advisor | Find a trip that fits",
  description:
    "Compare tours based on your destinations, budget, dates, and priorities.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
