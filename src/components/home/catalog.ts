import { catalogEntry, priceLabel, type CatalogEntry } from "@/lib/catalog";

export function job(id: string): CatalogEntry {
  const found = catalogEntry(id);
  if (!found) throw new Error(`Unknown catalog job ${id}`);
  return found;
}

export const formatPrice = priceLabel;

export function formatDuration({ durationMin }: CatalogEntry) {
  if (durationMin < 60) return `${durationMin} min`;
  const h = Math.floor(durationMin / 60);
  const m = durationMin % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}
