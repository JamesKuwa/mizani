import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mizani",
  description: "Verified Kenyan getaways, M-Pesa split-pay, offline passes.",
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
