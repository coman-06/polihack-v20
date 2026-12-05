"use client";

// Stub from #84; #91 fills it in. Called once from staff-tools.tsx.

/** Frontend tools for the workshop agent (show_on_board, set_agent_view for the lead): handlers run in this browser. */
export function useWorkshopFrontendTools(role: "mechanic" | "lead") {
  void role;
}

/** Prompt suggestions in the staff chats, shown before the first message. */
export function useWorkshopSuggestions(role: "mechanic" | "lead") {
  void role;
}
