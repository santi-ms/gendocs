import { AppShell } from "@/components/app-shell/app-shell";
import { WORKSPACE } from "@/lib/mock-data";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppShell workspace={WORKSPACE}>{children}</AppShell>;
}
