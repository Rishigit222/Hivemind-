/** @typedef {{revision:number,blue:string[],red:string[],bans:string[],note:string}} DraftPlan */
/** @param {unknown} value @returns {DraftPlan} */
export function parseDraft(value) {
  if (!value || typeof value !== 'object') throw new Error('Invalid draft response.');
  const d = /** @type {Partial<DraftPlan>} */ (value);
  if (!Number.isSafeInteger(d.revision) || typeof d.revision !== 'number' || d.revision < 0 || typeof d.note !== 'string' || d.note.length > 500) throw new Error('Invalid draft response.');
  /** @param {unknown} arr @param {number} count @returns {arr is string[]} */
  function valid(arr,count) { return Array.isArray(arr) && arr.length === count && arr.every(v => typeof v === 'string' && v.length <= 40 && !Array.from(v).some(ch => ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127)); }
  if (!valid(d.blue,5) || !valid(d.red,5) || !valid(d.bans,10)) throw new Error('Invalid draft response.');
  return {revision:d.revision,blue:[...d.blue],red:[...d.red],bans:[...d.bans],note:d.note};
}
/** @param {DraftPlan} draft */
export function summarizeDraft(draft) {
  const names = [...draft.blue,...draft.red,...draft.bans].map(v=>v.trim().toLowerCase()).filter(Boolean);
  const duplicates = [...new Set(names.filter((v,i)=>names.indexOf(v)!==i))];
  const filled = draft.blue.filter(v=>v.trim()).length + draft.red.filter(v=>v.trim()).length;
  return {duplicates,filled,bans:draft.bans.filter(v=>v.trim()).length,ready:filled===10 && !duplicates.length};
}
/** @param {DraftPlan} draft @returns {DraftPlan} */
export function cleanDraft(draft) {
  const d = parseDraft(draft);
  const cleaned = {revision:d.revision,blue:d.blue.map(v=>v.trim()),red:d.red.map(v=>v.trim()),bans:d.bans.map(v=>v.trim()),note:d.note.trim()};
  if (summarizeDraft(cleaned).duplicates.length) throw new Error('Remove duplicate champion picks and bans.');
  return cleaned;
}
