
BEGIN;

-- HIVEMIND: Initial database schema

-- 1. Private duo rooms

CREATE TABLE public.rooms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_by UUID NOT NULL REFERENCES auth.users(id),
    status TEXT NOT NULL DEFAULT 'waiting'
        CHECK (status IN ('waiting', 'active', 'closed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Room membership

CREATE TABLE public.room_members (
    room_id UUID NOT NULL
        REFERENCES public.rooms(id) ON DELETE CASCADE,
    user_id UUID NOT NULL
        REFERENCES auth.users(id),
    slot SMALLINT NOT NULL CHECK (slot IN (1, 2)),
    joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    PRIMARY KEY (room_id, user_id),

    CONSTRAINT unique_room_slot
        UNIQUE (room_id, slot)
);

-- 3. Macro decision rounds

CREATE TABLE public.rounds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL
        REFERENCES public.rooms(id) ON DELETE CASCADE,
    screenshot_path TEXT NOT NULL
        CHECK (char_length(btrim(screenshot_path)) > 0),
    question TEXT NOT NULL DEFAULT 'What is our call?'
        CHECK (char_length(btrim(question)) BETWEEN 1 AND 500),
    revealed_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT unique_round_room
        UNIQUE (id, room_id)
);

-- 4. Independent player answers

CREATE TABLE public.answers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    round_id UUID NOT NULL,
    room_id UUID NOT NULL,
    user_id UUID NOT NULL,

    tap_x DOUBLE PRECISION NOT NULL
        CHECK (tap_x BETWEEN 0 AND 1),

    tap_y DOUBLE PRECISION NOT NULL
        CHECK (tap_y BETWEEN 0 AND 1),

    action TEXT NOT NULL
        CHECK (char_length(btrim(action)) BETWEEN 1 AND 80),

    reason TEXT NOT NULL
        CHECK (
            char_length(btrim(reason)) BETWEEN 1 AND 280
            AND position(chr(10) IN reason) = 0
            AND position(chr(13) IN reason) = 0
        ),

    submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT unique_player_answer
        UNIQUE (round_id, user_id),

    CONSTRAINT answer_round_fk
        FOREIGN KEY (round_id, room_id)
        REFERENCES public.rounds(id, room_id)
        ON DELETE CASCADE,

    CONSTRAINT answer_membership_fk
        FOREIGN KEY (room_id, user_id)
        REFERENCES public.room_members(room_id, user_id)
);

-- 5. Database indexes

CREATE INDEX idx_rooms_created_by
    ON public.rooms(created_by);

CREATE INDEX idx_room_members_user_id
    ON public.room_members(user_id);

CREATE INDEX idx_rounds_room_id
    ON public.rounds(room_id);

CREATE INDEX idx_answers_room_user
    ON public.answers(room_id, user_id);

-- 6. Enable Row Level Security

ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.room_members ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.rounds ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.answers ENABLE ROW LEVEL SECURITY;

-- 7. Deny client access by default

REVOKE ALL PRIVILEGES ON TABLE
    public.rooms,
    public.room_members,
    public.rounds,
    public.answers
FROM PUBLIC, anon, authenticated;

-- 8. Database documentation

COMMENT ON TABLE public.rooms IS
    'Private two-player Hivemind workspaces.';

COMMENT ON TABLE public.room_members IS
    'Authenticated player membership with two available slots.';

COMMENT ON TABLE public.rounds IS
    'Independent macro decision scenarios.';

COMMENT ON TABLE public.answers IS
    'Private player submissions protected by RLS.';

COMMENT ON COLUMN public.rounds.revealed_at IS
    'Set exclusively by trusted database logic after both players submit.';

COMMENT ON COLUMN public.answers.tap_x IS
    'Normalized horizontal screenshot coordinate from 0 to 1.';

COMMENT ON COLUMN public.answers.tap_y IS
    'Normalized vertical screenshot coordinate from 0 to 1.';

COMMIT;
