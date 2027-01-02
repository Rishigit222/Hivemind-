"use client";

import {useEffect,useRef,useState} from "react";
import type {createClient} from "@/lib/supabase/client";
import {cleanDraft,parseDraft,summarizeDraft,type DraftPlan} from "@/lib/hivemind/draft.mjs";
import styles from "./duo.module.css";
import draftStyles from "./draft.module.css";

type Client=ReturnType<typeof createClient>;
type Slot=1|2;
type Fields="blue"|"red"|"bans";
const roles=["Top","Jungle","Mid","ADC","Support"];
function describeError(e:unknown) {
  if(e&&typeof e==="object"&&"code" in e&&["PGRST202","42883"].includes(String(e.code))) return "Apply the room draft migration, then retry.";
  if(e&&typeof e==="object"&&"message" in e&&typeof e.message==="string") return e.message;
  return "Draft request failed. Retry your connection.";
}

export default function DraftWorkspace({client,roomId,slot}:{client:Client;roomId:string;slot:Slot}) {
  const [open,setOpen]=useState(false);
  return <section className={styles.card}>
    <div className={styles.row}><p className={styles.kicker}>PRE-GAME PLANNING</p><button className={styles.secondary} type="button" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?"Close draft planner":"Open draft planner"}</button></div>
    <h2>Shared champion draft</h2><p className={styles.muted}>Plan both team compositions, bans and your strategic priorities together. Player A edits; Player B sees the saved plan. This is manual planning, not live game integration.</p>
    {open&&<DraftBoard client={client} roomId={roomId} slot={slot}/>}
  </section>;
}

function DraftBoard({client,roomId,slot}:{client:Client;roomId:string;slot:Slot}) {
  const [saved,setSaved]=useState<DraftPlan|null>(null);
  const [edit,setEdit]=useState<DraftPlan|null>(null);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [busy,setBusy]=useState(false);
  const [retry,setRetry]=useState(0);
  const gate=useRef(false);
  useEffect(()=>{
    let alive=true;let running=false;
    async function load(){
      if(running||gate.current)return;
      running=true;
      try{
        const result=await client.rpc("hm_get_draft_v1",{p_room_id:roomId});
        if(result.error)throw result.error;
        const plan=parseDraft(result.data);
        if(alive){setSaved(old=>old&&old.revision>plan.revision?old:plan);setError("");}
      }catch(e){if(alive)setError(describeError(e));}
      finally{running=false;}
    }
    void load();const timer=window.setInterval(()=>{if(!document.hidden)void load();},5000);
    return()=>{alive=false;window.clearInterval(timer);};
  },[client,roomId,retry]);
  const visible=edit??saved;
  const summary=visible?summarizeDraft(visible):null;
  const conflict=!!(edit&&saved&&edit.revision!==saved.revision);
  function change(field:Fields,index:number,value:string){setEdit(old=>old?{...old,[field]:old[field].map((v,i)=>i===index?value:v)}:old);}
  async function save(){
    if(!edit||gate.current||conflict||slot!==1)return;
    gate.current=true;setBusy(true);setNotice("");setError("");
    try{
      const plan=cleanDraft(edit);
      const result=await client.rpc("hm_save_draft_v1",{p_room_id:roomId,p_revision:plan.revision,p_blue:plan.blue,p_red:plan.red,p_bans:plan.bans,p_note:plan.note});
      if(result.error)throw result.error;
      const next=parseDraft(result.data);
      setSaved(next);setEdit(null);setNotice("Draft saved for both players.");
    }catch(e){setNotice(describeError(e));setRetry(v=>v+1);}
    finally{gate.current=false;setBusy(false);}
  }
  function exportPlan(){
    if(!saved)return;
    const blob=new Blob([JSON.stringify({version:1,...saved},null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="hivemind-draft.json";a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function field(group:Fields,i:number,label:string){
    return <label key={`${group}-${i}`}>{label}<input value={visible?.[group][i]??""} onChange={e=>change(group,i,e.target.value)} readOnly={!edit} disabled={busy} maxLength={40} placeholder={edit?"Champion name":"Not selected"} autoComplete="off"/></label>;
  }
  return <div className={draftStyles.board}>
    {error&&<p role="alert" className={styles.notice}>{error}</p>}
    <div className={styles.row}><button className={styles.secondary} type="button" disabled={busy} onClick={()=>setRetry(v=>v+1)}>Refresh saved draft</button>{saved&&<span className={styles.muted}>Saved revision {saved.revision} · refreshes while open</span>}</div>
    {!visible||!summary?<p role="status">{error?"Draft unavailable. Retry after checking the migration.":"Loading shared draft…"}</p>:<>
      <div className={draftStyles.metrics}><span><strong>{summary.filled}/10</strong> picks</span><span><strong>{summary.bans}/10</strong> bans</span><span>{summary.ready?"Lineups complete":"Planning in progress"}</span></div>
      {summary.duplicates.length>0&&<p role="alert" className={styles.notice}>Duplicate champion(s): {summary.duplicates.join(", ")}. Remove duplicates before saving.</p>}
      {conflict&&<p role="alert" className={styles.notice}>The saved draft changed in another tab. Cancel this edit and reopen the latest plan before saving.</p>}
      <form onSubmit={e=>{e.preventDefault();void save();}}>
        <div className={draftStyles.teams}>
          <div className={draftStyles.team}><h3>Blue side</h3>{roles.map((r,i)=>field("blue",i,r))}<h3>Blue bans</h3><div className={draftStyles.bans}>{Array.from({length:5},(_,i)=>field("bans",i,`Ban ${i+1}`))}</div></div>
          <div className={`${draftStyles.team} ${draftStyles.red}`}><h3>Red side</h3>{roles.map((r,i)=>field("red",i,r))}<h3>Red bans</h3><div className={draftStyles.bans}>{Array.from({length:5},(_,i)=>field("bans",i+5,`Ban ${i+1}`))}</div></div>
        </div>
        <label>Strategic notes<textarea rows={3} maxLength={500} value={visible.note} readOnly={!edit} disabled={busy} onChange={e=>setEdit(old=>old?{...old,note:e.target.value}:old)} placeholder="Win condition, priority lanes, teamfight plan…"/></label>
        <div className={styles.row}>
          {slot===1&&(edit?<><button type="submit" disabled={busy||conflict||summary.duplicates.length>0}>{busy?"Saving…":"Save shared draft"}</button><button type="button" disabled={busy} className={styles.secondary} onClick={()=>{setEdit(null);setNotice("");}}>Cancel edit</button></>:<button type="button" disabled={!saved||!!error} onClick={()=>{if(saved)setEdit(parseDraft(saved));setNotice("");}}>Edit draft</button>)}
          <button className={styles.secondary} type="button" disabled={!saved||busy||!!error} onClick={exportPlan}>Export saved draft</button>
        </div>
      </form>
      {notice&&<p role="status" className={styles.notice}>{notice}</p>}
      <p className={styles.muted}>Champion names are free text. This planner checks duplicate names and lineup completion, not champion availability, live patch rules or composition strength.</p>
    </>}
  </div>;
}
