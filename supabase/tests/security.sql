
BEGIN;

-- ============================================
-- HIVEMIND
-- Database security test suite
-- All test data is rolled back at the end.
-- ============================================

-- 1. Create temporary test identities

INSERT INTO auth.users (id, aud, role)
VALUES
    ('00000000-0000-4000-8000-000000000001',
     'authenticated', 'authenticated'),

    ('00000000-0000-4000-8000-000000000002',
     'authenticated', 'authenticated'),

    ('00000000-0000-4000-8000-000000000003',
     'authenticated', 'authenticated');


-- 2. Create a temporary active room

INSERT INTO public.rooms (
    id,
    created_by,
    status
)
VALUES (
    '10000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000001',
    'active'
);


-- 3. Add Player A and Player B

INSERT INTO public.room_members (
    room_id,
    user_id,
    slot
)
VALUES
    (
        '10000000-0000-4000-8000-000000000001',
        '00000000-0000-4000-8000-000000000001',
        1
    ),
    (
        '10000000-0000-4000-8000-000000000001',
        '00000000-0000-4000-8000-000000000002',
        2
    );


-- 4. Create a test round

INSERT INTO public.rounds (
    id,
    room_id,
    screenshot_path,
    question
)
VALUES (
    '20000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    'tests/mock-screenshot.png',
    'What is our call?'
);


-- 5. Simulate Player A

SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    '00000000-0000-4000-8000-000000000001',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}',
    true
);


-- TEST 1: Player A submits successfully

DO $$
DECLARE
    result JSONB;
BEGIN
    result := public.submit_answer(
        '20000000-0000-4000-8000-000000000001',
        0.60,
        0.40,
        'Take Baron',
        'Enemy jungler is unavailable'
    );

    IF result->>'submitted' IS DISTINCT FROM 'true'
       OR result->>'revealed' IS DISTINCT FROM 'false'
    THEN
        RAISE EXCEPTION 'FAIL: First submission';
    END IF;

    RAISE NOTICE 'PASS 01: Player A submitted; round locked';
END;
$$;


-- TEST 2: Player A sees only their own answer

DO $$
BEGIN
    IF (
        SELECT count(*)
        FROM public.answers
        WHERE round_id =
            '20000000-0000-4000-8000-000000000001'
    ) <> 1 THEN
        RAISE EXCEPTION 'FAIL: Own answer visibility';
    END IF;

    RAISE NOTICE 'PASS 02: Player A sees own answer';
END;
$$;


-- TEST 3: Duplicate submission rejected

DO $$
BEGIN
    BEGIN
        PERFORM public.submit_answer(
            '20000000-0000-4000-8000-000000000001',
            0.20,
            0.30,
            'Retreat',
            'Duplicate attempt'
        );

        RAISE EXCEPTION 'FAIL: Duplicate submission allowed';

    EXCEPTION
        WHEN unique_violation THEN
            RAISE NOTICE 'PASS 03: Duplicate rejected';
    END;
END;
$$;


-- TEST 4: Direct answer modification rejected

DO $$
BEGIN
    BEGIN
        UPDATE public.answers
        SET action = 'Modified answer'
        WHERE round_id =
            '20000000-0000-4000-8000-000000000001';

        RAISE EXCEPTION 'FAIL: Direct update allowed';

    EXCEPTION
        WHEN insufficient_privilege THEN
            RAISE NOTICE 'PASS 04: Answer update denied';
    END;
END;
$$;


-- TEST 5: Manual reveal rejected

DO $$
BEGIN
    BEGIN
        UPDATE public.rounds
        SET revealed_at = now()
        WHERE id =
            '20000000-0000-4000-8000-000000000001';

        RAISE EXCEPTION 'FAIL: Manual reveal allowed';

    EXCEPTION
        WHEN insufficient_privilege THEN
            RAISE NOTICE 'PASS 05: Manual reveal denied';
    END;
END;
$$;


-- 6. Simulate Player B

SELECT set_config(
    'request.jwt.claim.sub',
    '00000000-0000-4000-8000-000000000002',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}',
    true
);


-- TEST 6: Player B cannot see Player A's answer

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.answers
        WHERE round_id =
            '20000000-0000-4000-8000-000000000001'
    ) THEN
        RAISE EXCEPTION 'FAIL: Premature answer disclosure';
    END IF;

    RAISE NOTICE 'PASS 06: Partner answer remains hidden';
END;
$$;


-- 7. Simulate unauthorized Player C

SELECT set_config(
    'request.jwt.claim.sub',
    '00000000-0000-4000-8000-000000000003',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}',
    true
);


-- TEST 7: Outsider cannot access room

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.rooms
        WHERE id =
            '10000000-0000-4000-8000-000000000001'
    ) THEN
        RAISE EXCEPTION 'FAIL: Unauthorized room access';
    END IF;

    RAISE NOTICE 'PASS 07: Outsider cannot read room';
END;
$$;


-- TEST 8: Outsider cannot submit

DO $$
BEGIN
    BEGIN
        PERFORM public.submit_answer(
            '20000000-0000-4000-8000-000000000001',
            0.50,
            0.50,
            'Push mid',
            'Unauthorized attempt'
        );

        RAISE EXCEPTION 'FAIL: Outsider submitted';

    EXCEPTION
        WHEN insufficient_privilege THEN
            RAISE NOTICE 'PASS 08: Outsider submission denied';
    END;
END;
$$;


-- 8. Switch back to Player B

SELECT set_config(
    'request.jwt.claim.sub',
    '00000000-0000-4000-8000-000000000002',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}',
    true
);


-- TEST 9: Second submission triggers reveal

DO $$
DECLARE
    result JSONB;
BEGIN
    result := public.submit_answer(
        '20000000-0000-4000-8000-000000000001',
        0.30,
        0.70,
        'Push mid',
        'Enemy team is rotating'
    );

    IF result->>'submitted' IS DISTINCT FROM 'true'
       OR result->>'revealed' IS DISTINCT FROM 'true'
    THEN
        RAISE EXCEPTION 'FAIL: Automatic reveal';
    END IF;

    RAISE NOTICE 'PASS 09: Second submission revealed round';
END;
$$;


-- TEST 10: Player B sees both answers

DO $$
BEGIN
    IF (
        SELECT count(*)
        FROM public.answers
        WHERE round_id =
            '20000000-0000-4000-8000-000000000001'
    ) <> 2 THEN
        RAISE EXCEPTION 'FAIL: Player B reveal visibility';
    END IF;

    RAISE NOTICE 'PASS 10: Player B sees both answers';
END;
$$;


-- 9. Switch back to Player A

SELECT set_config(
    'request.jwt.claim.sub',
    '00000000-0000-4000-8000-000000000001',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}',
    true
);


-- TEST 11: Player A sees both answers

DO $$
BEGIN
    IF (
        SELECT count(*)
        FROM public.answers
        WHERE round_id =
            '20000000-0000-4000-8000-000000000001'
    ) <> 2 THEN
        RAISE EXCEPTION 'FAIL: Player A reveal visibility';
    END IF;

    RAISE NOTICE 'PASS 11: Player A sees both answers';
END;
$$;


-- 10. Switch back to Player C

SELECT set_config(
    'request.jwt.claim.sub',
    '00000000-0000-4000-8000-000000000003',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}',
    true
);


-- TEST 12: Outsider still cannot read revealed answers

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.answers
        WHERE round_id =
            '20000000-0000-4000-8000-000000000001'
    ) THEN
        RAISE EXCEPTION 'FAIL: Outsider read revealed answers';
    END IF;

    RAISE NOTICE 'PASS 12: Outsider cannot read revealed answers';
END;
$$;


-- 11. Finish testing

RESET ROLE;

SELECT
    'ALL 12 DATABASE SECURITY TESTS PASSED'
    AS test_result;

-- Remove all temporary test data

ROLLBACK;
