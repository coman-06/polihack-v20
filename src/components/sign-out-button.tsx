"use client";

import { Button } from "@/components/ui/button";

export function SignOutButton() {
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={async () => {
        await fetch("/api/session", { method: "DELETE" });
        // Full page load, so the chat forgets the previous user's agent.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load is the point
        window.location.assign("/");
      }}
    >
      Sign out
    </Button>
  );
}
