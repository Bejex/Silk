"use client";

import { Icon } from "@/components/Icon";
import { useTheme } from "@/components/ThemeProvider";

export function ThemeToggle() {
  const { theme, toggle } = useTheme();

  return (
    <button
      className="icon-btn"
      type="button"
      onClick={toggle}
      aria-label="Toggle theme"
      data-testid="theme-toggle"
    >
      <Icon name={theme === "dark" ? "sun" : "moon-star"} />
    </button>
  );
}
