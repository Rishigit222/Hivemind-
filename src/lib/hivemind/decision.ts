export type Point = { x: number; y: number };
export type Decision = Point & { action: string; reason: string };
export type Scenario = { id: string; title: string; question: string; context: string; focus: string };
export const ACTIONS = ["Take Baron", "Take Dragon", "Push mid", "Defend", "Retreat", "Reset", "Set vision", "Rotate"] as const;
export const SCENARIOS: Scenario[] = [
  { id: "river", title: "River crossroads", question: "Where should your duo move next?", context: "The enemy jungler has disappeared. Your mid wave is neutral and Dragon spawns soon. Choose a location and a call based on the limited information.", focus: "Vision, tempo and objective setup" },
  { id: "baron", title: "Baron window", question: "How do you convert a numbers advantage?", context: "Two opponents are visible in the bottom lane. Your jungler and support are near Baron, but the enemy mid laner is missing. Consider risk and wave pressure.", focus: "Objective tradeoffs and information" },
  { id: "reset", title: "The reset dilemma", question: "Where do you commit your next movement?", context: "Your team has just won a skirmish, but several allies are low on health and carrying gold. The next objective is not yet available.", focus: "Reset timing and avoiding overextension" },
  { id: "siege", title: "Mid lane pressure", question: "What is your safest next macro call?", context: "Your mid wave is approaching the enemy tower. Opposing side lanes are missing and your own side wave is pushing toward you.", focus: "Wave management and threat tracking" },
];
export function normalizeTap(x: number, y: number, width: number, height: number): Point {
  if (![x,y,width,height].every(Number.isFinite) || width <= 0 || height <= 0) throw new Error("Invalid map geometry.");
  const clamp = (n: number) => Math.min(1, Math.max(0, n));
  return { x: clamp(x / width), y: clamp(y / height) };
}
export function validateDecision(input: unknown): Decision {
  if (!input || typeof input !== "object") throw new Error("A decision is required.");
  const d = input as Partial<Decision>;
  if (typeof d.x !== "number" || typeof d.y !== "number" || !Number.isFinite(d.x) || !Number.isFinite(d.y) || d.x < 0 || d.x > 1 || d.y < 0 || d.y > 1) throw new Error("Choose a valid map point.");
  if (typeof d.action !== "string" || !(ACTIONS as readonly string[]).includes(d.action)) throw new Error("Select a valid action.");
  const reason = typeof d.reason === "string" ? d.reason.trim() : "";
  if (!reason || reason.length > 160 || /[\r\n]/.test(reason)) throw new Error("Enter a one-line reason (1–160 characters).");
  return { x: d.x, y: d.y, action: d.action, reason };
}
export function compareDecisions(first: unknown, second: unknown) {
  const a = validateDecision(first), b = validateDecision(second);
  const separation = Math.hypot(a.x - b.x, a.y - b.y) / Math.SQRT2;
  const locationScore = Math.round(100 * (1 - separation));
  const sameAction = a.action === b.action;
  const score = Math.round((sameAction ? 60 : 0) + 40 * (1 - separation));
  return { score, locationScore, sameAction, distance: Math.round(separation * 1000) / 1000, label: score >= 85 ? "Strong alignment" : score >= 60 ? "Partial alignment" : "Different perspectives" };
}
export function validateImage(file: { type: string; size: number }) {
  const types: Record<string,string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
  if (!Object.hasOwn(types,file.type)) throw new Error("Choose a PNG, JPEG or WebP screenshot.");
  if (!Number.isFinite(file.size) || file.size <= 0 || file.size > 6 * 1024 * 1024) throw new Error("Screenshot must be between 1 byte and 6 MiB.");
  return types[file.type];
}
export type PlaybookEntry = { id: string; title: string; question: string; action: string; reason: string; note: string; score: number; createdAt: string };
export function makePlaybookEntry(input: { id: string; title: string; question: string; first: unknown; second: unknown; agreedAction: string; note: string; createdAt: string }): PlaybookEntry {
  const first = validateDecision(input.first), second = validateDecision(input.second);
  const note = input.note.trim();
  if (!input.id || !input.title.trim() || !input.question.trim() || !note || note.length > 500) throw new Error("Add a takeaway (1–500 characters).");
  if (!(ACTIONS as readonly string[]).includes(input.agreedAction)) throw new Error("Choose the agreed action.");
  if (!Number.isFinite(Date.parse(input.createdAt))) throw new Error("Invalid date.");
  return { id: input.id, title: input.title.trim().slice(0,120), question: input.question.trim().slice(0,240), action: input.agreedAction, reason: input.agreedAction === first.action ? first.reason : input.agreedAction === second.action ? second.reason : "Agreed in review", note, score: compareDecisions(first,second).score, createdAt: input.createdAt };
}
export function recallOptions(action: string, seed = 0): string[] {
  if (!(ACTIONS as readonly string[]).includes(action)) throw new Error("Invalid recall action.");
  const others = ACTIONS.filter(x => x !== action);
  const offset = Math.abs(Math.trunc(Number.isFinite(seed) ? seed : 0)) % others.length;
  const choices = [action, ...[0,1,2].map(i => others[(offset + i) % others.length])];
  const rotate = offset % choices.length;
  return [...choices.slice(rotate), ...choices.slice(0,rotate)];
}
export const ROLES = ["Top","Jungle","Mid","ADC","Support"] as const;
export type Draft = { blue: string[]; red: string[]; bans: string[] };
export function draftSummary(draft: Draft) {
  const names = [...draft.blue,...draft.red,...draft.bans].map(s => s.trim().toLowerCase()).filter(Boolean);
  const duplicates = [...new Set(names.filter((s,i) => names.indexOf(s) !== i))];
  return { blueFilled: draft.blue.filter(s=>s.trim()).length, redFilled: draft.red.filter(s=>s.trim()).length, banned: draft.bans.filter(s=>s.trim()).length, duplicates, ready: draft.blue.length === 5 && draft.red.length === 5 && draft.blue.every(s=>s.trim()) && draft.red.every(s=>s.trim()) && !duplicates.length };
}
