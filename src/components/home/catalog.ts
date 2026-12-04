import catalog from "@/data/service-catalog.json";

export type CatalogJob = (typeof catalog)[number];

export function job(id: string): CatalogJob {
  const found = catalog.find((j) => j.id === id);
  if (!found) throw new Error(`Unknown catalog job ${id}`);
  return found;
}

export function formatPrice({ priceMinRon, priceMaxRon }: CatalogJob) {
  return priceMinRon === priceMaxRon
    ? `${priceMinRon} lei`
    : `${priceMinRon}–${priceMaxRon} lei`;
}

export function formatDuration({ durationMin }: CatalogJob) {
  if (durationMin < 60) return `${durationMin} min`;
  const h = Math.floor(durationMin / 60);
  const m = durationMin % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}
