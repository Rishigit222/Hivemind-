"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import styles from "./duo.module.css";
import RoundWorkspace, { type LiveRound } from "./round-workspace";

type Client = ReturnType<typeof createClient>;
type RoomState = { room_id: string; slot: 1 | 2; member_count: 1 | 2; round: LiveRound | null };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function parseInvitation(raw: string) {
  const id = raw.trim().toLowerCase();
  if (!UUID.test(id)) throw new Error("Paste the complete room invitation UUID.");
  return id;
}

function parseState(data: unknown, roomId: string): RoomState {
  if (!data || typeof data !== "object") throw new Error("Invalid room response.");
  const state = data as Partial<RoomState>;
  if (state.room_id !== roomId || (state.slot !== 1 && state.slot !== 2) || (state.member_count !== 1 && state.member_count !== 2) || (state.slot === 2 && state.member_count !== 2)) {
    throw new Error("Invalid room response.");
  }
  const round = state.round;
  if (round != null && (!UUID.test(round.id) || typeof round.screenshot_path !== "string" || typeof round.question !== "string" || typeof round.own_submitted !== "boolean" || (round.revealed_at !== null && typeof round.revealed_at !== "string"))) {
    throw new Error("Invalid round response.");
  }
  return { room_id: roomId, slot: state.slot, member_count: state.member_count, round: round ?? null };
}

function message(error: unknown) {
  if (error && typeof error === "object" && "code" in error && ["PGRST202", "42883"].includes(String(error.code))) return "Room functions unavailable. Check the Supabase room migration.";
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error && typeof error.message === "string") return error.message;
  return "Unable to complete the request. Please try again.";
}

export default function DuoWorkspace({ userId }: { userId: string }) {
  const [client] = useState(() => createClient());
  const [invite, setInvite] = useState("");
  const [room, setRoom] = useState<RoomState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const gate = useRef(false);
  const rememberKey = `hivemind.last-room.${userId}`;

  async function enter(kind: "create" | "join" | "resume") {
    if (gate.current) return;
    gate.current = true;
    setBusy(true);
    setError("");
    try {
      const { data: auth, error: authError } = await client.auth.getUser();
      if (authError || auth.user?.id !== userId) throw new Error("Your player session changed. Return to sign-in and refresh.");
      let roomId: string;
      if (kind === "resume") {
        const lastRoom = window.localStorage.getItem(rememberKey);
        if (!lastRoom) throw new Error("No saved room for this player. Enter your invitation instead.");
        roomId = parseInvitation(lastRoom);
      } else {
        const result = kind === "create"
          ? await client.rpc("hm_create_room_v1")
          : await client.rpc("hm_join_room_v1", { p_room_id: parseInvitation(invite) });
        if (result.error) throw result.error;
        if (typeof result.data !== "string") throw new Error("Invalid room identifier returned.");
        roomId = parseInvitation(result.data);
        // Save immediately so that a failed state request does not lose a created room.
        try { window.localStorage.setItem(rememberKey, roomId); } catch { /* Optional resume storage. */ }
      }
      const { data, error: stateError } = await client.rpc("hm_room_state_v1", { p_room_id: roomId });
      if (stateError) throw stateError;
      setRoom(parseState(data, roomId));
    } catch (e) {
      setError(message(e));
    } finally {
      gate.current = false;
      setBusy(false);
    }
  }

  if (room) return <RoomPanel key={room.room_id} client={client} userId={userId} initial={room} onExit={() => setRoom(null)} />;

  return (
    <>
      {error && <p role="alert" className={styles.notice}>{error}</p>}
      <div className={styles.grid}>
        <section className={styles.card}>
          <p className={styles.kicker}>PERSPECTIVE A</p>
          <h2>Host a room</h2>
          <p>Create a private two-player room. Share the invitation only with your teammate.</p>
          <button type="button" disabled={busy} onClick={() => void enter("create")}>{busy ? "Working…" : "Create room"}</button>
        </section>
        <section className={styles.card}>
          <p className={styles.kicker}>PERSPECTIVE B</p>
          <h2>Join your duo</h2>
          <form onSubmit={e => { e.preventDefault(); void enter("join"); }}>
            <label>Invitation code<input required value={invite} disabled={busy} onChange={e => setInvite(e.target.value)} maxLength={80} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" autoComplete="off" spellCheck={false} /></label>
            <button disabled={busy || !invite.trim()}>{busy ? "Working…" : "Join room"}</button>
          </form>
        </section>
      </div>
      <section className={styles.card}>
        <h2>Resume a room</h2>
        <p>Reopen the last saved room for this player identity. Only the room ID is stored by this feature.</p>
        <button type="button" disabled={busy} className={styles.secondary} onClick={() => void enter("resume")}>Resume last room</button>
      </section>
    </>
  );
}

function RoomPanel({ client, userId, initial, onExit }: { client: Client; userId: string; initial: RoomState; onExit: () => void }) {
  const roomId = initial.room_id;
  const [state, setState] = useState<RoomState | null>(initial);
  const [error, setError] = useState("");
  const [copy, setCopy] = useState("");
  useEffect(() => {
    let alive = true;
    let running = false;
    async function poll() {
      if (running) return;
      running = true;
      try {
        const { data, error } = await client.rpc("hm_room_state_v1", { p_room_id: roomId });
        if (error) throw error;
        const next = parseState(data, roomId);
        if (alive) { setState(next); setError(""); }
      } catch (e) {
        if (alive) { setState(null); setError(message(e)); }
      } finally { running = false; }
    }
    void poll();
    const timer = window.setInterval(() => { if (!document.hidden) void poll(); }, 3000);
    return () => { alive = false; window.clearInterval(timer); };
  }, [client, roomId]);

  return (
    <>
    <section className={styles.card}>
      <div className={styles.row}>
        <h2>{state ? `Room · Player ${state.slot === 1 ? "A" : "B"}` : "Room access unavailable"}</h2>
        <button type="button" className={styles.secondary} onClick={onExit}>Back to rooms</button>
      </div>
      {error && <p role="alert" className={styles.notice}>{error}</p>}
      {state && <>
        <p className={styles.muted}>Invitation (share only with your teammate): <code>{roomId}</code></p>
        <div className={styles.row}>
          <button type="button" className={styles.secondary} onClick={async () => { try { await navigator.clipboard.writeText(roomId); setCopy("Invitation copied."); } catch { setCopy("Copy the UUID manually from the text above."); } }}>Copy invitation</button>
          <span role="status">{copy}</span>
        </div>
        <p role="status"><strong>{state.member_count}/2 members</strong> · {state.member_count === 2 ? "Duo ready" : "Waiting for teammate"}</p>
        <p className={styles.muted}>Membership is not online presence. Room state refreshes every 3 seconds while this tab is visible.</p>
        {state.member_count === 1 && <p className={styles.notice}>Share your invitation. The tactical workspace unlocks when your teammate joins.</p>}
      </>}
    </section>
    {state && state.member_count === 2 && <RoundWorkspace client={client} userId={userId} roomId={roomId} slot={state.slot} round={state.round} />}
    </>
  );
}
