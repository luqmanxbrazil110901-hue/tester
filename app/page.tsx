export const dynamic = "force-dynamic";

import { cookies } from "next/headers";

import { DashboardShell } from "@/components/dashboard-shell";
import { getDashboardSnapshot } from "@/lib/dashboard";
import { LOCALE_COOKIE_NAME, normalizeLocale } from "@/lib/i18n";
import { getRunManager } from "@/lib/runs/manager";

export default async function HomePage() {
  const manager = getRunManager();
  await manager.initialize();

  const locale = normalizeLocale((await cookies()).get(LOCALE_COOKIE_NAME)?.value);
  const snapshot = await getDashboardSnapshot();

  return <DashboardShell initialLocale={locale} initialSnapshot={snapshot} />;
}
