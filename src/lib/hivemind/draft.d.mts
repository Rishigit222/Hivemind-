export type DraftPlan = {revision:number;blue:string[];red:string[];bans:string[];note:string};
export function parseDraft(value:unknown):DraftPlan;
export function summarizeDraft(draft:DraftPlan):{duplicates:string[];filled:number;bans:number;ready:boolean};
export function cleanDraft(draft:DraftPlan):DraftPlan;
