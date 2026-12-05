"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * Light/dark switch for the header. Both icons are rendered and CSS shows the right
 * one (`dark:`), so the server and client render the same markup: no hydration
 * mismatch and no "mounted" flag.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const toggle = () => setTheme(resolvedTheme === "dark" ? "light" : "dark");

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            onClick={toggle}
            aria-label="Switch between light and dark theme"
            className={cn(
              "relative inline-flex size-9 shrink-0 items-center justify-center rounded-md max-sm:size-11 text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
              className,
            )}
          />
        }
      >
        <Moon aria-hidden className="size-4.5 dark:hidden" />
        <Sun aria-hidden className="hidden size-4.5 dark:block" />
      </TooltipTrigger>
      <TooltipContent side="bottom">
        <span className="dark:hidden">Dark theme</span>
        <span className="hidden dark:inline">Light theme</span>
      </TooltipContent>
    </Tooltip>
  );
}
