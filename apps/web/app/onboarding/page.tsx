"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { ConfigureStep } from "@/components/onboarding/configure-step";
import { InstallStep } from "@/components/onboarding/install-step";
import { ReposStep } from "@/components/onboarding/repos-step";
import { Stepper, type Step } from "@/components/ui/stepper";

const STEPS = [
  { id: "install", label: "Install" },
  { id: "repos", label: "Repos" },
  { id: "config", label: "Config" },
] as const satisfies readonly Step[];

export default function OnboardingPage() {
  const router = useRouter();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedRepo, setSelectedRepo] = useState<string | null>(null);

  return (
    <div className="w-full max-w-5xl">
      <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="border-b border-[var(--color-border)] px-6 py-5">
          <Stepper steps={STEPS} currentIndex={currentIndex} />
        </div>
        {currentIndex === 0 && <InstallStep onNext={() => setCurrentIndex(1)} />}
        {currentIndex === 1 && (
          <ReposStep
            onConnect={(repo) => {
              setSelectedRepo(repo);
              setCurrentIndex(2);
            }}
            onBack={() => setCurrentIndex(0)}
          />
        )}
        {currentIndex === 2 && selectedRepo && (
          <ConfigureStep
            repoName={selectedRepo}
            onBack={() => setCurrentIndex(1)}
            onFinish={() => {
              // TODO Phase 2: persist config to backend, then redirect to dashboard
              router.push("/repos");
            }}
          />
        )}
      </div>
    </div>
  );
}
