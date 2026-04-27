import { AppSidebar } from "@/components/app-shell/app-sidebar";
import { WORKSPACE } from "@/lib/mock-data";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-[var(--color-background)]">
      <AppSidebar workspace={WORKSPACE} />
      <div className="ml-[240px] flex w-full flex-1 flex-col">{children}</div>
    </div>
  );
}
