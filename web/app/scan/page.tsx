import ScanClient from "./ScanClient";

export const metadata = { title: "Gate scanner · Mizani", manifest: "/manifest.webmanifest" };

export default function ScanPage() {
  return <ScanClient />;
}
