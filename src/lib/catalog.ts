import catalogJson from "@/data/service-catalog.json";

// The service catalog: the ONLY jobs the agent may offer a customer without a
// mechanic's diagnosis. Anything else becomes a diagnostic appointment (CAT-DIAG).

export interface CatalogEntry {
  id: string;
  name: string;
  customerPhrases: string[];
  skill: string;
  needsLiftKind: "two-post" | "four-post" | "alignment" | "any";
  durationMin: number;
  priceMinRon: number;
  priceMaxRon: number;
  note: string;
}

export const CATALOG = catalogJson as CatalogEntry[];
export const DIAGNOSTIC_ID = "CAT-DIAG";

export function catalogEntry(id: string): CatalogEntry | undefined {
  return CATALOG.find((e) => e.id === id);
}

export function priceLabel(e: CatalogEntry): string {
  return e.priceMinRon === e.priceMaxRon
    ? `${e.priceMinRon} RON`
    : `${e.priceMinRon}–${e.priceMaxRon} RON`;
}
