
BEGIN;

-- ============================================
-- HIVEMIND
-- Migration 002: Blind-answer security
-- ============================================

-- 1. Private schema for authorization helpers

CREATE SCHEMA IF NOT EXISTS private;

REVOKE ALL ON SCHEMA private
FROM PUBLIC, anon, authenticated;

GRANT USAGE ON SCHEMA private TO authenticated;


-- 2. Secure room membership helper

CREATE FUNCTION private.is_room_member(
    p_room_id UUID
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.room_members AS m
        WHERE m.room_id = p_room_id
          AND m.user_id = (SELECT auth.uid())
    );
$$;

REVOKE ALL ON FUNCTION private.is_room_member(UUID)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION private.is_room_member(UUID)
TO authenticated;


-- 3. Restrict table-level privileges

REVOKE ALL PRIVILEGES ON TABLE
    public.rooms,
    public.room_members,
    public.rounds,
    public.answers
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE
    public.rooms,
    public.room_members,
    public.rounds,
    public.answers
TO authenticated;


-- 4. Room visibility

CREATE POLICY rooms_select_members
ON public.rooms
FOR SELECT
TO authenticated
USING (
    private.is_room_member(id)
);


-- 5. Room membership visibility

CREATE POLICY room_members_select_members
ON public.room_members
FOR SELECT
TO authenticated
USING (
    private.is_room_member(room_id)
);


-- 6. Round visibility

CREATE POLICY rounds_select_members
ON public.rounds
FOR SELECT
TO authenticated
USING (
    private.is_room_member(room_id)
);


-- 7. Blind-answer visibility

CREATE POLICY answers_select_blind
ON public.answers
FOR SELECT
TO authenticated
USING (
    private.is_room_member(room_id)
    AND (
        user_id = (SELECT auth.uid())
        OR EXISTS (
            SELECT 1
            FROM public.rounds AS r
            WHERE r.id = answers.round_id
              AND r.room_id = answers.room_id
              AND r.revealed_at IS NOT NULL
        )
    )
);


-- 8. Atomic answer submission function

CREATE FUNCTION public.submit_answer(
    p_round_id UUID,
    p_tap_x DOUBLE PRECISION,
    p_tap_y DOUBLE PRECISION,
    p_action TEXT,
    p_reason TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user_id UUID;
    v_room_id UUID;
    v_revealed_at TIMESTAMPTZ;
    v_answer_id UUID;
    v_member_count INTEGER;
    v_answer_count INTEGER;
BEGIN

    -- Resolve authenticated player identity.

    v_user_id := auth.uid();

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required'
            USING ERRCODE = '42501';
    END IF;


    -- Validate membership and lock the round.

    SELECT r.room_id, r.revealed_at
    INTO v_room_id, v_revealed_at
    FROM public.rounds AS r
    WHERE r.id = p_round_id
      AND EXISTS (
          SELECT 1
          FROM public.room_members AS m
          WHERE m.room_id = r.room_id
            AND m.user_id = v_user_id
      )
    FOR UPDATE OF r;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Round unavailable'
            USING ERRCODE = '42501';
    END IF;


    -- Reject submissions after reveal.

    IF v_revealed_at IS NOT NULL THEN
        RAISE EXCEPTION 'Round already revealed';
    END IF;


    -- Require an active room.

    IF NOT EXISTS (
        SELECT 1
        FROM public.rooms AS rm
        WHERE rm.id = v_room_id
          AND rm.status = 'active'
    ) THEN
        RAISE EXCEPTION 'Room is not active';
    END IF;


    -- Require exactly two players.

    SELECT count(*)
    INTO v_member_count
    FROM public.room_members AS m
    WHERE m.room_id = v_room_id;

    IF v_member_count <> 2 THEN
        RAISE EXCEPTION 'Two players required';
    END IF;


    -- Validate screenshot coordinates.

    IF p_tap_x IS NULL
       OR p_tap_y IS NULL
       OR NOT (p_tap_x BETWEEN 0 AND 1)
       OR NOT (p_tap_y BETWEEN 0 AND 1)
    THEN
        RAISE EXCEPTION 'Invalid screenshot coordinates';
    END IF;


    -- Validate selected action.

    IF p_action IS NULL
       OR char_length(btrim(p_action)) NOT BETWEEN 1 AND 80
    THEN
        RAISE EXCEPTION 'Invalid action';
    END IF;


    -- Validate one-line reason.

    IF p_reason IS NULL
       OR char_length(btrim(p_reason)) NOT BETWEEN 1 AND 280
       OR position(chr(10) IN p_reason) > 0
       OR position(chr(13) IN p_reason) > 0
    THEN
        RAISE EXCEPTION 'Invalid reason';
    END IF;


    -- Prevent duplicate submissions.

    IF EXISTS (
        SELECT 1
        FROM public.answers AS a
        WHERE a.round_id = p_round_id
          AND a.user_id = v_user_id
    ) THEN
        RAISE EXCEPTION 'Answer already submitted'
            USING ERRCODE = '23505';
    END IF;


    -- Insert answer using verified identity.

    INSERT INTO public.answers (
        round_id,
        room_id,
        user_id,
        tap_x,
        tap_y,
        action,
        reason
    )
    VALUES (
        p_round_id,
        v_room_id,
        v_user_id,
        p_tap_x,
        p_tap_y,
        btrim(p_action),
        btrim(p_reason)
    )
    RETURNING id INTO v_answer_id;


    -- Count submitted answers.

    SELECT count(*)
    INTO v_answer_count
    FROM public.answers AS a
    WHERE a.round_id = p_round_id;


    -- Reveal only after both players submit.

    IF v_answer_count = 2 THEN

        UPDATE public.rounds
        SET revealed_at = now()
        WHERE id = p_round_id
          AND revealed_at IS NULL
        RETURNING revealed_at INTO v_revealed_at;

    END IF;


    -- Return submission metadata only.

    RETURN jsonb_build_object(
        'answer_id', v_answer_id,
        'submitted', true,
        'revealed', v_revealed_at IS NOT NULL
    );

END;
$$;


-- 9. Restrict function execution

REVOKE ALL ON FUNCTION public.submit_answer(
    UUID,
    DOUBLE PRECISION,
    DOUBLE PRECISION,
    TEXT,
    TEXT
)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.submit_answer(
    UUID,
    DOUBLE PRECISION,
    DOUBLE PRECISION,
    TEXT,
    TEXT
)
TO authenticated;


-- 10. Document security rules

COMMENT ON FUNCTION public.submit_answer(
    UUID,
    DOUBLE PRECISION,
    DOUBLE PRECISION,
    TEXT,
    TEXT
)
IS 'Submits one immutable answer using authenticated identity and atomically reveals the round after both players submit.';

COMMIT;
