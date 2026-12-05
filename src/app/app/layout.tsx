import { Suspense } from "react";
import { AppTabs } from "@/components/app-tabs";
import { SiteFooter } from "@/components/site-footer";
import { Glow, SiteHeader } from "@/components/site-header";
import { ViewOnlyNote } from "@/components/view-only-note";

// Everything under /app: the menu bar with the three tabs, over the same glow as the landing page.
export default function AppLayout({ children }: LayoutProps<"/app">) {
  return (
    <div className="relative flex min-h-dvh flex-col">
      <Glow />
      <SiteHeader href="/app">
        <AppTabs />
      </SiteHeader>
      <Suspense fallback={null}>
        <ViewOnlyNote />
      </Suspense>
      {children}
      <SiteFooter />
    </div>
  );
}
