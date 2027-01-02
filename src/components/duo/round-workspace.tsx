"use client";
/* eslint-disable @next/next/no-img-element -- Private, authenticated Blob URLs must not be sent to the Next image optimizer. */

import { useEffect, useRef, useState } from "react";
import type { createClient } from "@/lib/supabase/client";
import styles from "./duo.module.css";
import PlaybookWorkspace from "./playbook-workspace";
import DraftWorkspace from "./draft-workspace";

export type LiveRound = { id: string; screenshot_path: string; question: string; revealed_at: string | null; own_submitted: boolean };
type Client = ReturnType<typeof createClient>;
type Point = { x: number; y: number };
type Answer = { user_id: string; tap_x: number; tap_y: number; action: string; reason: string };
type Pending = { id: string; path: string; mime_type: string; question: string; uploaded: boolean };
const BUCKET = "hivemind-rounds";
const MAX = 5 * 1024 * 1024;
const MIME = ["image/png", "image/jpeg", "image/webp"];
const ACTIONS = ["Take Baron", "Take Dragon", "Push mid", "Defend", "Retreat", "Reset", "Set vision", "Rotate"];

function textError(e: unknown) {
  if (e && typeof e === "object" && "code" in e && ["PGRST202", "42883"].includes(String(e.code))) return "Private round functions unavailable. Apply the screenshot migration first.";
  if (e && typeof e === "object" && "message" in e && typeof e.message === "string") return e.message;
  return "Request failed. Check your connection and try again.";
}
function validateFile(f: File) {
  if (!MIME.includes(f.type)) throw new Error("Choose a PNG, JPEG or WebP screenshot.");
  if (!f.size || f.size > MAX) throw new Error("Screenshot must be between 1 byte and 5 MiB.");
}
function clamp(n: number) { return Math.max(0, Math.min(1, n)); }

export default function RoundWorkspace({ client, userId, roomId, slot, round }: { client: Client; userId: string; roomId: string; slot: 1 | 2; round: LiveRound | null }) {
  return (
    <div className={styles.roundArea}>
      {round && <RoundView key={`round-${round.id}`} client={client} round={round} userId={userId} slot={slot} />}
      <PlaybookWorkspace key={`playbook-${roomId}`} client={client} roomId={roomId} revealedRoundId={round?.revealed_at ? round.id : null} />
      {(!round || round.revealed_at) && (slot === 1
        ? <HostUpload key={`upload-${round?.id ?? "first"}`} client={client} roomId={roomId} next={!!round} />
        : <section className={styles.card}><p className={styles.kicker}>NEXT ROUND</p><h2>{round ? "Ready for the next call?" : "Waiting for Player A"}</h2><p>The host will share a screenshot and a strategic question. This workspace updates automatically when a round is published.</p></section>)}
      <DraftWorkspace key={`draft-${roomId}`} client={client} roomId={roomId} slot={slot} />
    </div>
  );
}

function HostUpload({ client, roomId, next }: { client: Client; roomId: string; next: boolean }) {
  const [question, setQuestion] = useState("What is our next macro call?");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [pending, setPending] = useState<Pending | null>(null);
  const [ready, setReady] = useState(false);
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const [published, setPublished] = useState(false);
  const [error, setError] = useState("");
  const gate = useRef(false);

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const { data, error } = await client.rpc("hm_pending_round_v1", { p_room_id: roomId });
        if (error) throw error;
        if (live) { setPending(data as Pending | null); setReady(true); }
      } catch (e) { if (live) setError(textError(e)); }
    })();
    return () => { live = false; };
  }, [client, roomId, retry]);

  useEffect(() => {
    return () => { if (preview) URL.revokeObjectURL(preview); };
  }, [preview]);

  function choose(f: File | null) {
    if (!f || busy || published) return;
    try { validateFile(f); if (pending && pending.mime_type !== f.type) throw new Error("Resume with the original image type: " + pending.mime_type); setFile(f); setPreview(URL.createObjectURL(f)); setError(""); }
    catch (e) { setError(textError(e)); }
  }
  async function demo() {
    try {
      const response = await fetch("/hivemind-demo-map.png");
      if (!response.ok) throw new Error("Practice map unavailable.");
      choose(new File([await response.blob()], "hivemind-demo-map.png", { type: "image/png" }));
    } catch (e) { setError(textError(e)); }
  }
  async function refreshPending() {
    const result = await client.rpc("hm_pending_round_v1", { p_room_id: roomId });
    if (result.error) throw result.error;
    const value = result.data as Pending | null;
    setPending(value);
    return value;
  }
  async function publish() {
    if (!ready || gate.current || published) return;
    gate.current = true; setBusy(true); setError("");
    try {
      let reservation = pending;
      if (!reservation) {
        if (!file) throw new Error("Select a screenshot first.");
        validateFile(file);
        if (!question.trim() || question.trim().length > 500) throw new Error("Enter a strategic question of 1 to 500 characters.");
        const result = await client.rpc("hm_reserve_round_v1", { p_room_id: roomId, p_question: question.trim(), p_mime_type: file.type });
        if (result.error) throw result.error;
        reservation = result.data as Pending;
        if (!reservation?.id || !reservation.path) throw new Error("Invalid reservation response.");
        setPending(reservation);
      }
      if (!reservation.uploaded) {
        if (!file) throw new Error("Select the image to resume the pending upload.");
        validateFile(file);
        if (file.type !== reservation.mime_type) throw new Error("Select an image of the reserved type.");
        const uploaded = await client.storage.from(BUCKET).upload(reservation.path, file, { contentType: file.type, upsert: false });
        if (uploaded.error) throw uploaded.error;
        setPending({ ...reservation, uploaded: true });
      }
      const result = await client.rpc("hm_publish_round_v1", { p_room_id: roomId, p_round_id: reservation.id });
      if (result.error) throw result.error;
      if (result.data !== reservation.id) throw new Error("Unexpected publication response. Refresh to check the room.");
      setPublished(true);
    } catch (e) {
      setError(textError(e));
      // Recover a reservation after an interrupted upload or lost response.
      try { await refreshPending(); } catch { /* Keep the original error visible. */ }
    } finally { gate.current = false; setBusy(false); }
  }
  if (published) return <section className={styles.card}><p role="status" className={styles.notice}>Round published. The shared screenshot will appear on both screens shortly.</p></section>;
  return <section className={styles.card}>
    <p className={styles.kicker}>{next ? "CONTINUE TRAINING" : "START YOUR FIRST ROUND"}</p>
    <h2>{next ? "Create the next round" : "Share a tactical scenario"}</h2>
    <p className={styles.muted}>Only Player A can publish. The screenshot is private to this room. Choose an image or paste one from your clipboard.</p>
    {error && <p role="alert" className={styles.notice}>{error}</p>}
    {!ready ? <><p>Checking pending uploads…</p><button type="button" className={styles.secondary} onClick={() => setRetry(n => n + 1)}>Retry connection</button></> : <form onSubmit={e => { e.preventDefault(); void publish(); }} onPaste={e => { const pasted = Array.from(e.clipboardData.files).find(f => MIME.includes(f.type)); if (pasted) { e.preventDefault(); choose(pasted); } }}>
      {pending ? <p className={styles.notice}>Pending round: {pending.question}. {pending.uploaded ? "Upload complete. Finish publication below." : `Select a ${pending.mime_type} image to resume.`}</p> : <label>Strategic question<input value={question} onChange={e => setQuestion(e.target.value)} maxLength={500} required disabled={busy} /></label>}
      {!pending?.uploaded && <>
        <div className={styles.dropzone} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); choose(e.dataTransfer.files[0] ?? null); }}>
          <label>Screenshot (PNG, JPEG or WebP, up to 5 MiB)<input type="file" accept={pending?.mime_type ?? MIME.join(",")} disabled={busy} onChange={e => choose(e.target.files?.[0] ?? null)} /></label>
          <p className={styles.muted}>Or drag and drop, or paste with Ctrl + V while this form is focused.</p>
          {(!pending || pending.mime_type === "image/png") && <button type="button" className={styles.secondary} disabled={busy} onClick={() => void demo()}>Use built-in practice map</button>}
        </div>
        {file && preview && <div className={styles.uploadPreview}><img src={preview} alt="Preview of the selected tactical screenshot" /><p>{file.name} · {Math.ceil(file.size / 1024)} KB</p></div>}
      </>}
      <button type="submit" disabled={busy || (!file && !pending?.uploaded)}>{busy ? "Publishing…" : pending ? "Finish pending round" : "Publish round to both players"}</button>
    </form>}
  </section>;
}

function RoundView({ client, round, userId, slot }: { client: Client; round: LiveRound; userId: string; slot: 1 | 2 }) {
  const [image, setImage] = useState("");
  const [imageError, setImageError] = useState("");
  const [imageRetry, setImageRetry] = useState(0);
  const [point, setPoint] = useState<Point | null>(null);
  const [action, setAction] = useState("");
  const [reason, setReason] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [answers, setAnswers] = useState<Answer[] | null>(null);
  const [revealError, setRevealError] = useState("");
  const [revealRetry, setRevealRetry] = useState(0);
  const imageRef = useRef<HTMLImageElement>(null);
  const gate = useRef(false);
  const locked = submitted || round.own_submitted || !!round.revealed_at;
  const revealed = !!round.revealed_at;

  useEffect(() => {
    let live = true;
    let objectUrl = "";
    void (async () => {
      try {
        const { data, error } = await client.storage.from(BUCKET).download(round.screenshot_path);
        if (error) throw error;
        if (!data) throw new Error("No screenshot returned.");
        if (!live) return;
        objectUrl = URL.createObjectURL(data);
        setImage(objectUrl); setImageError("");
      } catch (e) { if (live) setImageError(textError(e)); }
    })();
    return () => { live = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [client, round.screenshot_path, imageRetry]);

  useEffect(() => {
    if (!revealed) return;
    let live = true;
    void (async () => {
      try {
        const { data, error } = await client.from("answers").select("user_id,tap_x,tap_y,action,reason").eq("round_id", round.id);
        if (error) throw error;
        const rows = (data ?? []) as Answer[];
        if (rows.length !== 2 || !rows.some(a => a.user_id === userId)) throw new Error("Both revealed answers are not available yet. Retry.");
        if (live) { setAnswers(rows); setRevealError(""); }
      } catch (e) { if (live) setRevealError(textError(e)); }
    })();
    return () => { live = false; };
  }, [client, round.id, revealed, userId, revealRetry]);

  async function submit() {
    if (gate.current || locked || !point || !action || !reason.trim()) return;
    if (!ACTIONS.includes(action) || reason.trim().length > 280 || /[\r\n]/.test(reason)) { setError("Choose an action and a one-line reason of up to 280 characters."); return; }
    gate.current = true; setBusy(true); setError("");
    try {
      const result = await client.rpc("submit_answer", { p_round_id: round.id, p_tap_x: point.x, p_tap_y: point.y, p_action: action, p_reason: reason.trim() });
      if (result.error) throw result.error;
      if (!result.data?.submitted) throw new Error("Submission not confirmed. Refresh room status before retrying.");
      setSubmitted(true);
    } catch (e) {
      if (e && typeof e === "object" && "code" in e && e.code === "23505") setSubmitted(true);
      else setError(textError(e));
    } finally { gate.current = false; setBusy(false); }
  }
  const own = answers?.find(a => a.user_id === userId);
  const other = answers?.find(a => a.user_id !== userId);
  const a = slot === 1 ? own : other;
  const b = slot === 1 ? other : own;
  const separation = a && b ? Math.hypot(a.tap_x - b.tap_x, a.tap_y - b.tap_y) / Math.SQRT2 : null;
  const sameAction = !!(a && b && a.action.trim().toLowerCase() === b.action.trim().toLowerCase());
  const alignment = separation === null ? null : Math.round((sameAction ? 60 : 0) + 40 * (1 - clamp(separation)));
  function marker(p: Point, name: string, second = false) {
    return <span className={`${styles.pin} ${second ? styles.pinB : ""}`} style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }} aria-label={`Player ${name} marker`}>{name}</span>;
  }
  return <section className={styles.card}>
    <div className={styles.row}><p className={styles.kicker}>LIVE TACTICAL ROUND</p><strong className={styles.phase}>{revealed ? "Revealed" : locked ? "Answer locked" : "Your independent call"}</strong></div>
    <h2>{round.question}</h2>
    <p className={styles.muted}>{revealed ? "Both decisions are now visible to room members." : "Choose your own position and action. Your teammate's answer stays hidden until both submit."}</p>
    <div className={styles.workspace}>
      <div>
        {imageError && <><p role="alert" className={styles.notice}>{imageError}</p><button type="button" className={styles.secondary} onClick={() => setImageRetry(n => n + 1)}>Retry screenshot</button></>}
        {image ? <button className={styles.tacticalMap} type="button" aria-label="Tactical screenshot. Select a position, or use the coordinate sliders." aria-disabled={locked || busy} onClick={e => {
          if (locked || busy || !imageRef.current) return;
          const rect = imageRef.current.getBoundingClientRect();
          if (rect.width <= 0 || rect.height <= 0) return;
          setPoint(e.detail === 0 ? { x: .5, y: .5 } : { x: clamp((e.clientX - rect.left) / rect.width), y: clamp((e.clientY - rect.top) / rect.height) });
        }}>
          <img ref={imageRef} src={image} alt="Shared game screenshot" onError={() => setImageError("The screenshot could not be decoded. Ask the host to use a valid image in the next round.")} />
          {revealed ? <>{a && marker({ x: a.tap_x, y: a.tap_y }, "A")}{b && marker({ x: b.tap_x, y: b.tap_y }, "B", true)}</> : point && marker(point, slot === 1 ? "A" : "B", slot === 2)}
        </button> : !imageError && <p className={styles.notice}>Loading private screenshot…</p>}
        {!locked && image && <div className={styles.coordinates}>
          <label>Horizontal position · {Math.round((point?.x ?? .5) * 100)}%<input type="range" min="0" max="100" value={Math.round((point?.x ?? .5) * 100)} onChange={e => setPoint(p => ({ x: Number(e.target.value) / 100, y: p?.y ?? .5 }))} disabled={busy} /></label>
          <label>Vertical position · {Math.round((point?.y ?? .5) * 100)}%<input type="range" min="0" max="100" value={Math.round((point?.y ?? .5) * 100)} onChange={e => setPoint(p => ({ x: p?.x ?? .5, y: Number(e.target.value) / 100 }))} disabled={busy} /></label>
        </div>}
      </div>
      <div>
        {revealed ? <>
          <h3>Decision comparison</h3>
          {revealError && <><p role="alert" className={styles.notice}>{revealError}</p><button type="button" className={styles.secondary} onClick={() => setRevealRetry(n => n + 1)}>Retry reveal</button></>}
          {a && b && alignment !== null ? <>
            <p className={styles.score}>{alignment}%</p><p>{alignment >= 85 ? "Strong alignment" : alignment >= 60 ? "Partial alignment" : "Different perspectives"}</p>
            <p className={styles.muted}>60% action agreement + 40% normalized map proximity. Alignment is not a measure of which call was correct.</p>
            {([ ["A", a], ["B", b] ] as const).map(([name, item]) => <div key={name} className={styles.answer}><h3>Player {name}{item.user_id === userId ? " (you)" : ""}</h3><strong>{item.action}</strong><p>{item.reason}</p></div>)}
          </> : !revealError && <p>Loading both answers…</p>}
        </> : locked ? <><h3>Your decision is locked.</h3><p className={styles.notice}>Waiting for your teammate. Both answers will reveal automatically after the second submission.</p></> : <form onSubmit={e => { e.preventDefault(); void submit(); }}>
          <h3>Make your call</h3>
          <p className={styles.muted}>{point ? `Selected position: ${Math.round(point.x * 100)}%, ${Math.round(point.y * 100)}%` : "First click a location on the screenshot or move a coordinate slider."}</p>
          <label>Action<select value={action} onChange={e => setAction(e.target.value)} required disabled={busy}><option value="">Select a macro action</option>{ACTIONS.map(item => <option key={item}>{item}</option>)}</select></label>
          <label>One-line reasoning<input value={reason} onChange={e => setReason(e.target.value)} maxLength={280} required disabled={busy} placeholder="Why is this the best call?" /></label>
          {error && <p role="alert" className={styles.notice}>{error}</p>}
          <button type="submit" disabled={busy || !image || !!imageError || !point || !action || !reason.trim()}>{busy ? "Submitting…" : "Lock my decision"}</button>
          <p className={styles.muted}>Submitted decisions cannot be edited.</p>
        </form>}
      </div>
    </div>
  </section>;
}
