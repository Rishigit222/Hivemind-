"use client";
import { useEffect, useRef, useState } from "react";
import type { createClient } from "@/lib/supabase/client";
import styles from "./duo.module.css";

type Client = ReturnType<typeof createClient>;
type Slot = 1 | 2;
type Call = { slot: Slot; action: string; reason: string };
type Note = { slot: Slot; selected_slot: Slot; note: string; own: boolean };
type History = { id: string; question: string; revealed_at: string; calls: Call[]; notes: Note[] };
const letter = (slot: Slot) => slot === 1 ? "A" : "B";
function errorText(error: unknown) {
  if (error && typeof error === "object" && "code" in error && ["PGRST202", "42883"].includes(String(error.code))) return "Install the room playbook migration, then retry.";
  if (error && typeof error === "object" && "message" in error && typeof error.message === "string") return error.message;
  return "Could not load the playbook. Please retry.";
}
function isSlot(value: unknown): value is Slot { return value === 1 || value === 2; }
function parseHistory(data: unknown): History[] {
  if (!Array.isArray(data)) throw new Error("Unexpected playbook response.");
  for (const item of data) {
    if (!item || typeof item.id !== "string" || typeof item.question !== "string" || typeof item.revealed_at !== "string" || !Array.isArray(item.calls) || item.calls.length !== 2 || !Array.isArray(item.notes) || item.notes.length > 2) throw new Error("Unexpected round history.");
    for (const call of item.calls) if (!call || !isSlot(call.slot) || typeof call.action !== "string" || typeof call.reason !== "string") throw new Error("Invalid saved call.");
    for (const note of item.notes) if (!note || !isSlot(note.slot) || !isSlot(note.selected_slot) || typeof note.note !== "string" || typeof note.own !== "boolean") throw new Error("Invalid saved note.");
  }
  return data as History[];
}

export default function PlaybookWorkspace({ client, roomId, revealedRoundId }: {client: Client; roomId: string; revealedRoundId: string | null}) {
  const [history, setHistory] = useState<History[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [selected, setSelected] = useState("");
  const [mode, setMode] = useState<"history" | "recall">("history");
  useEffect(() => {
    let alive = true;
    let running = false;
    async function load() {
      if (running) return;
      running = true;
      try {
        const result = await client.rpc("hm_playbook_history_v1", { p_room_id: roomId });
        if (result.error) throw result.error;
        const value = parseHistory(result.data);
        if (alive) { setHistory(value); setError(""); setLoaded(true); }
      } catch (e) { if (alive) { setError(errorText(e)); setHistory([]); setLoaded(true); } }
      finally { running = false; }
    }
    void load();
    const timer = window.setInterval(() => { if (!document.hidden) void load(); }, 5000);
    return () => { alive = false; window.clearInterval(timer); };
  }, [client, roomId, refresh, revealedRoundId]);
  const active = history.find(r => r.id === selected) ?? history[0];
  const savedCount = history.reduce((n, r) => n + r.notes.length, 0);
  return <section className={`${styles.card} ${styles.playbook}`}>
    <p className={styles.kicker}>LEARN TOGETHER</p>
    <h2>Shared strategy playbook</h2>
    <p className={styles.muted}>Capture lessons from completed rounds. Both room members can read notes; each player edits only their own. Saved calls are preferences, not proven correct answers.</p>
    <div className={styles.row}><span>{history.length} revealed rounds · {savedCount} saved notes</span><button type="button" className={styles.secondary} onClick={() => setRefresh(v=>v+1)}>Refresh</button></div>
    {error ? <p role="alert" className={styles.notice}>{error}</p> : !loaded ? <p role="status">Loading room history…</p> : !history.length ? <p className={styles.notice}>Complete a tactical round to unlock your playbook.</p> : <>
      <div className={styles.row} aria-label="Playbook views"><button type="button" aria-pressed={mode==="history"} className={mode==="history" ? "" : styles.secondary} onClick={()=>setMode("history")}>Round history</button><button type="button" aria-pressed={mode==="recall"} className={mode==="recall" ? "" : styles.secondary} onClick={()=>setMode("recall")}>Recall practice</button></div>
      {mode==="history" ? <>
        <label>Revealed round<select value={active.id} onChange={e=>setSelected(e.target.value)}>{history.map((r,i)=><option key={r.id} value={r.id}>{history.length-i}. {r.question}</option>)}</select></label>
        <NoteEditor key={active.id} client={client} roomId={roomId} round={active} onSaved={()=>setRefresh(v=>v+1)}/>
      </> : <RecallPractice history={history}/>}
    </>}
  </section>;
}

function NoteEditor({client,roomId,round,onSaved}:{client:Client;roomId:string;round:History;onSaved:()=>void}) {
  const own = round.notes.find(n=>n.own);
  const [choice,setChoice]=useState<Slot | "">(own?.selected_slot ?? "");
  const [note,setNote]=useState(own?.note ?? "");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [failure,setFailure]=useState(false);
  const gate=useRef(false);
  async function save() {
    if(gate.current || !choice || !note.trim()) return;
    gate.current=true; setBusy(true); setMessage("");
    try {
      const result=await client.rpc("hm_save_playbook_v1",{p_room_id:roomId,p_round_id:round.id,p_selected_slot:choice,p_note:note.trim()});
      if(result.error) throw result.error;
      setFailure(false);setMessage("Saved to your shared playbook.");onSaved();
    } catch(e) {setFailure(true);setMessage(errorText(e));}
    finally {gate.current=false;setBusy(false);}
  }
  return <>
    <h3>{round.question}</h3>
    <div className={styles.playbookCalls}>{round.calls.map(c=><div key={c.slot}><strong>Player {letter(c.slot)} · {c.action}</strong><p>{c.reason}</p></div>)}</div>
    <form onSubmit={e=>{e.preventDefault();void save();}}>
      <label>Call to remember<select required value={choice} disabled={busy} onChange={e=>setChoice(e.target.value==="1"?1:e.target.value==="2"?2:"")}><option value="">Choose a call</option>{round.calls.map(c=><option key={c.slot} value={c.slot}>Player {letter(c.slot)} · {c.action}</option>)}</select></label>
      <label>Your takeaway<textarea required rows={3} maxLength={500} value={note} disabled={busy} onChange={e=>setNote(e.target.value)} placeholder="When should we use this call next time?"/></label>
      <button type="submit" disabled={busy || !choice || !note.trim()}>{busy?"Saving…":own?"Update my strategy note":"Save to shared playbook"}</button>
      {message&&<p role={failure?"alert":"status"} className={styles.notice}>{message}</p>}
    </form>
    <h3>Room notes</h3>
    {round.notes.length===0?<p className={styles.muted}>No notes yet. Be the first to capture a lesson.</p>:round.notes.map(n=><article key={n.slot} className={styles.answer}><strong>Player {letter(n.slot)}{n.own?" (you)":""}</strong><p>Remember: {round.calls.find(c=>c.slot===n.selected_slot)?.action}</p><p>{n.note}</p></article>)}
  </>;
}

function RecallPractice({history}:{history:History[]}) {
  const items=history.flatMap(r=>r.notes.map(n=>({round:r,note:n,id:`${r.id}:${n.slot}`})));
  const [index,setIndex]=useState(0);
  const active=items.length?items[index%items.length]:undefined;
  if(!active) return <p className={styles.notice}>Save a strategy note to generate your first recall question.</p>;
  return <RecallQuestion key={active.id} round={active.round} note={active.note} position={index%items.length+1} total={items.length} next={()=>setIndex(i=>i+1)}/>;
}
function RecallQuestion({round,note,position,total,next}:{round:History;note:Note;position:number;total:number;next:()=>void}) {
  const [choice,setChoice]=useState<Slot | null>(null);
  return <div className={styles.recall}>
    <p className={styles.kicker}>RECALL {position} / {total}</p><h3>{round.question}</h3>
    <p>Which call did Player {letter(note.slot)} save in their strategy note?</p>
    <div className={styles.row}>{round.calls.map(c=><button key={c.slot} type="button" disabled={choice!==null} className={styles.secondary} onClick={()=>setChoice(c.slot)}>Player {letter(c.slot)} · {c.action}</button>)}</div>
    {choice!==null&&<><p role="status" className={styles.notice}>{choice===note.selected_slot?"Correct recall!":"Not quite."} Saved choice: Player {letter(note.selected_slot)} · {round.calls.find(c=>c.slot===note.selected_slot)?.action}.</p><p><strong>Takeaway:</strong> {note.note}</p><p className={styles.muted}>This tests memory of a saved preference, not objective decision quality.</p><button type="button" onClick={total===1?()=>setChoice(null):next}>{total===1?"Try again":"Next question"}</button></>}
  </div>;
}
