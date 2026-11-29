"use client";

import { Button } from "@/components/ui/button";
import { Moon, Sun } from "lucide-react";

/**
 * Icons switch with CSS (`dark:`), and the current theme is read from <html> at
 * click time, so server and client markup always match.
 */
export function ThemeToggle() {
  const toggle = () => {
    const html = document.documentElement;
    const next = html.classList.contains("dark") ? "light" : "dark";
    localStorage.setItem("theme", next);
    if (next === "light") {
      html.dataset.theme = "light";
      html.classList.remove("dark");
    } else {
      delete html.dataset.theme;
      html.classList.add("dark");
    }
  };

  return (
    <Button variant="ghost" size="icon" onClick={toggle} className="h-8 w-8" aria-label="Toggle theme">
      <Sun className="hidden h-4 w-4 dark:block" />
      <Moon className="h-4 w-4 dark:hidden" />
    </Button>
  );
}
