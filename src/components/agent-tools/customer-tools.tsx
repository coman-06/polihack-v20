"use client";

import { useCarStatusCard } from "@/components/car-status-card";
import { useFrontDeskTools } from "@/components/frontdesk-tools";
import { useCustomerFrontendTools, useCustomerSuggestions } from "./customer-frontend-tools";

/** The front-desk agent's tools, for customers. Mounted once by AgentTools. */
export function CustomerTools() {
  useFrontDeskTools();
  useCarStatusCard();
  useCustomerFrontendTools();
  useCustomerSuggestions();
  return null;
}
