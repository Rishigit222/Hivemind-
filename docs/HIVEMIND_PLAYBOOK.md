# Room playbook and recall

Install only after the existing private-round migration. Apply `20270102000300_room_playbook.sql` once in Supabase. It creates a private note table and two restricted RPCs. Existing room, storage and blind-answer policies are unchanged.

1. Resume the same room in both browser profiles. Open the revealed round's shared strategy playbook.
2. Player A selects a revealed call, enters a takeaway and saves. Refresh Player B's playbook; the note should appear. B saves their own note. Both should see two notes. A updates their own note; B's note should not change.
3. Open Recall practice. Select the saved player's call, review the takeaway, move to the next question. This is memory practice, not a judgment of tactical correctness.
4. Publish a second round. The history must not show that round before the second answer. After reveal, it appears as a new history item.
5. Test as a third guest outside the room: the history and save RPCs must reject their request, even with a known room ID. Test a member trying to save for an unrevealed or unrelated round. Test direct note table access (must be denied). These are required production checks, not completed live tests.

Limits: room-scoped, at most two notes per revealed round, one per player. No cross-room aggregation, spaced repetition or measured skill analytics yet. Existing 30-round room limit remains. No new dependency or secret key.
