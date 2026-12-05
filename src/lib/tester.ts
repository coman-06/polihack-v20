import "server-only";
import codeTable from "../data/tester/codes.json";
import { TESTER_REPORTS } from "../data/tester/reports";
import { predictFromTester, type TesterFinding } from "./ai";
import { db } from "./db";
import { containsPersonalData, logActivity, today } from "./workshop";

// The mechanic plugs a diagnostic tester (OBD-II scanner) into the car and the
// agent reads it: what each fault code means (from our own table, never made
// up) and what is likely to fail soon. Every prediction must cite readings that
// are really in the report; the server drops any that don't. A VIN is removed
// before anything reaches the model.

export interface TesterCode {
  code: string;
  description: string;
  status: "confirmed" | "pending" | "history" | "permanent" | "unknown";
}
export interface TesterReading {
  key: string;
  label: string;
  value: string;
  unit: string;
}
export interface TesterResult {
  jobId: string | null;
  vehicle: string | null;
  source: "demo tester" | "pasted";
  readAt: string;
  mileageKm: number | null;
  codes: TesterCode[];
  keyReadings: TesterReading[];
  findings: TesterFinding[];
  partsInStock: { partId: string; name: string; stock: number; priceRon: number }[];
}

const CODES = codeTable as Record<string, string>;
const VIN = /\b[A-HJ-NPR-Z0-9]{17}\b/gi;
// A pasted report may carry the owner's details. Lines about a person or a contact,
// and any line that looks like a phone number, email or plate, are dropped before
// parsing, so they can never become a "reading" that reaches the model. "Driver"
// counts only as a label of its own ("Driver: ...", "Driver phone ..."), because
// real readings start with it too ("Driver's demand engine torque", "Driver airbag resistance").
const PERSONAL_LABEL =
  /^(owner|customer|client|driver(?=\s*:|\s*$|\s{2}|\s+(?:name|phone|tel|mobile|e-?mail|address)\b)|name|nume|contact|phone|tel(ephone)?|mobile|e-?mail|plate|reg(istration)?|licen[cs]e|address|adresa|vin)\b/i;
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

/** Fault codes and readings from a scanner report (our demo format, and most plain-text exports). */
export function parseTesterReport(raw: string) {
  const text = raw.replace(VIN, "").replace(/\r/g, "");
  const codes: TesterCode[] = [];
  const readings: TesterReading[] = [];
  let mileageKm: number | null = null;
  let section = "";
  for (const line of text.split("\n")) {
    const l = line.trim();
    if (!l) continue;
    const head = l.match(/^==\s*(.+?)\s*==$/);
    if (head) {
      section = head[1].toLowerCase();
      continue;
    }
    if (PERSONAL_LABEL.test(l) || containsPersonalData(l)) continue;
    const km = l.match(/^(?:mileage|odometer)\s*:?\s*([\d.,\s]+)\s*km/i);
    if (km) {
      mileageKm = Number(km[1].replace(/[^\d]/g, "")) || null;
      continue;
    }
    const code = l.match(/^([PCBU][0-9A-F]{4})\b\s*(.*?)\s*(confirmed|pending|history|permanent)?(?:\s+MIL\s+\w+)?$/i);
    if (code) {
      const c = code[1].toUpperCase();
      codes.push({
        code: c,
        description: CODES[c] ?? "Unknown code (not in our table)",
        status: (code[3]?.toLowerCase() as TesterCode["status"]) ?? "unknown",
      });
      continue;
    }
    if (section.startsWith("fault")) continue;
    const r = l.match(/^(.+?)\s{2,}([-+]?[\d.,]+(?:\s*\/\s*[-+]?[\d.,]+)*)\s*(.*)$/);
    if (r) {
      const label = section.startsWith("freeze") ? `${r[1]} (at the fault)` : r[1];
      readings.push({ key: slug(label), label, value: r[2].replace(/\s+/g, " "), unit: r[3].trim() });
    }
  }
  return { codes, readings, mileageKm };
}

const RISK_ORDER = { now: 0, soon: 1, watch: 2 } as const;

// A stocked part matches a finding only if every main word of its name (before the
// comma, without "(pair)" etc.) is in the finding: "Front shock absorbers (pair)"
// needs "shock" and "absorber", so a finding about the front brake pads doesn't match it.
// Front and rear parts don't match a finding about the other axle.
const NAME_STOP = new Set(["front", "rear", "left", "right", "pair", "set", "and", "with", "for", "the", "kit", "box", "dot"]);
const axle = (s: string) => (/\bfront\b/.test(s) ? "front" : /\brear\b/.test(s) ? "rear" : null);
function matchesFinding(partName: string, findingText: string[]) {
  const name = partName.split(",")[0].toLowerCase();
  const words = name
    .replace(/\(.*?\)/g, " ")
    .split(/[^a-z]+/)
    .filter((w) => w.length >= 3 && !NAME_STOP.has(w))
    .map((w) => w.replace(/(es|s)$/, ""));
  const side = axle(name);
  return (
    words.length > 0 &&
    findingText.some((t) => words.every((w) => t.includes(w)) && (!side || !axle(t) || axle(t) === side))
  );
}

type JobRow = { id: string; vehicle_id: string; vehicle: { make: string; model: string; year: number } };

export async function readTester(input: { jobId?: string; report?: string }): Promise<TesterResult | { error: string }> {
  let job: JobRow | null = null;
  if (input.jobId) {
    const { data, error } = await db().from("jobs").select("id, vehicle_id, vehicle:vehicles(make, model, year)").eq("id", input.jobId).maybeSingle();
    if (error) return { error: "Couldn't read the job." };
    if (!data) return { error: `No job ${input.jobId}.` };
    job = data as unknown as JobRow;
  }
  let raw = input.report?.trim() ?? "";
  const source: TesterResult["source"] = raw ? "pasted" : "demo tester";
  if (!raw) {
    if (!job) return { error: "Say which job the tester is plugged into, or paste the tester's report." };
    const demo = TESTER_REPORTS[job.vehicle_id];
    if (!demo) return { error: `No tester is connected to ${job.id}'s car in this demo. Paste the tester's report instead.` };
    raw = demo.replaceAll("{{today}}", today());
  }
  const { codes, readings, mileageKm } = parseTesterReport(raw);
  if (!codes.length && !readings.length) return { error: "That doesn't look like a tester report: no fault codes or readings found." };
  const vehicle = job ? `${job.vehicle.make} ${job.vehicle.model} ${job.vehicle.year}` : null;

  const draft = await predictFromTester({ vehicle, mileageKm, codes, readings });
  // Every finding must rest on readings or codes that are really in the report. A code
  // that isn't in our table has no known meaning, so a finding can't rest on it.
  const known = new Set([...codes.filter((c) => c.code in CODES).map((c) => c.code), ...readings.map((r) => r.key)]);
  const findings = (draft ?? [])
    .map((f) => ({ ...f, basedOn: f.basedOn.filter((k) => known.has(k)) }))
    .filter((f) => f.basedOn.length > 0)
    .sort((a, b) => RISK_ORDER[a.risk] - RISK_ORDER[b.risk])
    .slice(0, 6);
  const cited = new Set(findings.flatMap((f) => f.basedOn));
  const keyReadings = readings.filter((r) => cited.has(r.key)).slice(0, 10);

  let partsInStock: TesterResult["partsInStock"] = [];
  if (job && findings.length) {
    const { data: parts } = await db().from("parts").select("id, name, fits, stock, price_ron");
    const car = `${job.vehicle.make} ${job.vehicle.model}`.toLowerCase();
    const findingText = findings.map((f) => f.part.toLowerCase());
    partsInStock = (parts ?? [])
      .filter((p) => ((p.fits as string[]).length === 0 || (p.fits as string[]).some((f) => car.includes(f.toLowerCase()))) && matchesFinding(p.name as string, findingText))
      .slice(0, 4)
      .map((p) => ({ partId: p.id as string, name: p.name as string, stock: p.stock as number, priceRon: Number(p.price_ron) }));
  }

  await logActivity({
    actor: "agent",
    action: "tester_read",
    target: job?.id,
    allowed: true,
    detail: `${codes.length} fault codes, ${findings.length} predictions (${source})`,
  });
  return {
    jobId: job?.id ?? null,
    vehicle,
    source,
    readAt: new Date().toISOString(),
    mileageKm,
    codes,
    keyReadings,
    findings: draft === null ? [] : findings,
    partsInStock,
  };
}
