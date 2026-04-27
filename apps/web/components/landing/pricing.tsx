import Link from "next/link";
import type { Route } from "next";
import { Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Tier {
  name: string;
  price: string;
  priceSuffix?: string;
  features: string[];
  cta: { label: string; href: Route };
  highlighted?: boolean;
}

const TIERS: Tier[] = [
  {
    name: "Free",
    price: "$0",
    priceSuffix: "/mo",
    features: ["1 repository", "Public repos only", "Community support"],
    cta: { label: "Start for free", href: "/sign-in" },
  },
  {
    name: "Team",
    price: "$20",
    priceSuffix: "/repo/mo",
    features: [
      "Unlimited repositories",
      "Private repos",
      "Custom doc templates",
      "Priority email support",
    ],
    cta: { label: "Upgrade to Team", href: "/sign-in" },
    highlighted: true,
  },
  {
    name: "Business",
    price: "Custom",
    features: ["SSO & SAML", "Dedicated support", "On-premise option"],
    cta: { label: "Contact sales", href: "/sign-in" },
  },
];

export function Pricing() {
  return (
    <section id="pricing">
      <div className="mx-auto max-w-7xl px-6 py-24">
        <div className="mb-12 text-center">
          <h2 className="text-2xl font-semibold tracking-tight text-[var(--color-foreground)] md:text-3xl">
            Pricing
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-[var(--color-muted)]">
            Flat per-repo pricing. No surprise token bills.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {TIERS.map((tier) => (
            <div
              key={tier.name}
              className={cn(
                "relative flex flex-col rounded-[var(--radius-md)] border p-6 transition-colors",
                tier.highlighted
                  ? "border-[var(--color-accent)] bg-[var(--color-surface-elevated)]"
                  : "border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-border-strong)]",
              )}
            >
              {tier.highlighted && (
                <div className="absolute right-4 top-4 rounded-[var(--radius-sm)] bg-[var(--color-accent)] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[var(--color-accent-foreground)]">
                  Popular
                </div>
              )}
              <h3 className="text-lg font-semibold text-[var(--color-foreground)]">{tier.name}</h3>
              <div className="mt-4 mb-8">
                <span className="text-3xl font-semibold tracking-tight text-[var(--color-foreground)]">
                  {tier.price}
                </span>
                {tier.priceSuffix && (
                  <span className="text-sm text-[var(--color-muted)]">{tier.priceSuffix}</span>
                )}
              </div>
              <ul className="mb-8 flex-1 space-y-2.5">
                {tier.features.map((f) => (
                  <li
                    key={f}
                    className="flex items-start gap-2 text-sm text-[var(--color-muted)]"
                  >
                    <Check className="mt-0.5 size-4 shrink-0 text-[var(--color-accent)]" />
                    {f}
                  </li>
                ))}
              </ul>
              <Button
                variant={tier.highlighted ? "primary" : "secondary"}
                size="md"
                className="w-full"
                asChild
              >
                <Link href={tier.cta.href}>{tier.cta.label}</Link>
              </Button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
