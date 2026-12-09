import { StevenDashboardStructure } from "../../../components/steven/steven-dashboard-structure";
import { StevenShell } from "../../../components/steven/steven-shell";
import { loadStevenDashboard } from "../../../lib/steven-dashboard-adapter";

export const dynamic = "force-dynamic";

export default async function StevenDashboardPage() {
  const result = await loadStevenDashboard();
  return <StevenShell><StevenDashboardStructure result={result} /></StevenShell>;
}
