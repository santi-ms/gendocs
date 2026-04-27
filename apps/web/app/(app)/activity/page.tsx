import { Activity } from "lucide-react";

import { Placeholder } from "@/components/dashboard/placeholder";

export default function ActivityPage() {
  return (
    <Placeholder
      title="Activity"
      description="A unified feed of every job across your connected repositories."
      icon={Activity}
      crumbs={[{ label: "Activity" }]}
    />
  );
}
