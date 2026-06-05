"use client";

import * as React from "react";
import type { LucideProps } from "lucide-react";
import dynamicIconImports from "lucide-react/dynamicIconImports";

// Fallback resolver for <Icon> names outside its curated map. Turns any kebab
// lucide name into a lazily-imported component. This module statically imports
// lucide's ~1,500-entry dynamic-import table, so it is intentionally code-split
// (loaded via React.lazy from Icon.tsx) and only fetched when a non-curated
// name actually appears — the common path never loads it.
const cache: Record<string, React.LazyExoticComponent<React.ComponentType<LucideProps>>> = {};

export default function DynamicIcon({ name, ...props }: { name: string } & Omit<LucideProps, "ref">) {
  const loader = dynamicIconImports[name as keyof typeof dynamicIconImports];
  if (!loader) {
    if (process.env.NODE_ENV !== "production") {
      // eslint-disable-next-line no-console
      console.warn(`[Icon] unknown lucide icon: "${name}"`);
    }
    return null;
  }
  if (!cache[name]) {
    cache[name] = React.lazy(loader as () => Promise<{ default: React.ComponentType<LucideProps> }>);
  }
  const Lazy = cache[name];
  return <Lazy {...props} />;
}
