import * as React from "react";
import { icons, type LucideProps } from "lucide-react";

// Maps the prototype's kebab-case `data-lucide="arrow-right"` names to the
// PascalCase lucide-react components. CSS rules (ported from the design) govern
// final icon sizing in most contexts; `size` is a sensible fallback.
const pascalCache: Record<string, string> = {};
function toPascal(name: string): string {
  if (pascalCache[name]) return pascalCache[name];
  const p = name
    .split(/[-_ ]+/)
    .filter(Boolean)
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join("");
  pascalCache[name] = p;
  return p;
}

export interface IconProps extends Omit<LucideProps, "ref"> {
  name: string;
}

export function Icon({ name, size = 16, ...props }: IconProps) {
  const Cmp = (icons as Record<string, React.ComponentType<LucideProps>>)[toPascal(name)];
  if (!Cmp) {
    if (process.env.NODE_ENV !== "production") {
      // eslint-disable-next-line no-console
      console.warn(`[Icon] unknown lucide icon: "${name}"`);
    }
    return null;
  }
  return <Cmp size={size} {...props} />;
}
