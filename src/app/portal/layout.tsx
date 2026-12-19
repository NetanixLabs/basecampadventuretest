import type { Metadata } from "next";
import { DialogHost } from "@/components/dialog";

export const metadata: Metadata = {
  title: { default: "My trip · Base Camp Adventure", template: "%s · My trip · Base Camp Adventure" },
  robots: { index: false, follow: false, nocache: true },
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "My trip", statusBarStyle: "default" },
};

export default function PortalRoot({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh bg-[color-mix(in_oklab,var(--pine)_4%,var(--snow))] text-ink">{children}<DialogHost /></div>;
}
