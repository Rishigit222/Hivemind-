# Hivemind

> **Think independently. Win together.**
>
> One shared field. Your own perspective.

![Hivemind — two paths, one shared field](public/images/hivemind-valley.webp)

[![Live demo](https://img.shields.io/badge/Live%20Demo-Hivemind-216da2)](https://hivemind-pink-five.vercel.app/)
[![Next.js](https://img.shields.io/badge/Next.js-App%20Router-111111)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Frontend-3178C6)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E)](https://supabase.com/)
[![Tests](https://img.shields.io/badge/Unit%20Tests-26%2F26%20passed-brightgreen)](#17-testing-and-quality-assurance)
[![License](https://img.shields.io/badge/License-MIT-blue)](LICENSE)

**Positioning statement:** Hivemind is a collaborative macro-strategy training and pre-game draft planning platform for League of Legends duos. It combines private two-player rooms, database-enforced blind decision submission, synchronized tactical comparison, an explicit agreement metric, shared strategy recall and revision-controlled champion planning. Its purpose is to make a team's reasoning visible *after* independent decisions have been committed, so differences in strategic thinking become material for deliberate practice rather than arguments during a match.

**Live application:** [hivemind-pink-five.vercel.app](https://hivemind-pink-five.vercel.app/)

**Repository:** [Rishigit222/Hivemind-](https://github.com/Rishigit222/Hivemind-)

**Hackathon track:** Cloud9 x JetBrains: Sky's The Limit — Category 2, macro strategy and draft management.

## Scope and project limitations

Hivemind is an independently developed, deployed MVP for human-led strategic practice. It does not read a live match, control the game client, predict match outcomes or provide real-time competitive assistance.

> [!NOTE]
> **Defensive engineering and analytical scope**
>
> - Blind decisions are protected by authenticated membership checks, row-level security (RLS) and transactional database functions; the guarantee depends on the deployed policies, grants and session security.
> - The alignment metric measures agreement between two submitted calls, not which call is correct or which player is more skilled.
> - Champion planning uses manually entered names. It does not validate the official champion roster, current patch balance or tournament-specific draft rules.
> - The current implementation is not an AI coach, a Riot API integration or a comprehensive scouting database. Those capabilities are not presented as shipped features.
> - A successful deployment and passing unit tests do not constitute an independent penetration test or a production security certification. See the verification matrix in Section 17.

## At a glance

| Dimension | Specification | Implementation detail |
| --- | --- | --- |
| System status | Deployed hackathon MVP | Public HTTPS application on Vercel; two-player reveal and public registration exercised. |
| Frontend | Next.js 16.5.3, React, TypeScript | App Router, server-rendered auth entry points, client-side interactive workspaces, CSS modules and Tailwind. |
| Backend | Supabase PostgreSQL + PostgREST RPC | Relational persistence, restricted SQL functions, explicit membership checks and transactional row locks. |
| Authentication | Supabase Auth + SSR cookies | Guest identity, email/password registration, confirmation, sign-in and password recovery. |
| Abuse prevention | Cloudflare Turnstile | Public site key on the client; server-side CAPTCHA verification configured in Supabase. |
| Email delivery | Brevo SMTP | Transactional confirmation and recovery messages; public non-team email registration tested by the maintainer. |
| Session isolation | Room-scoped RLS | Two unique player slots; non-members cannot read tested room records. |
| Screenshot ingestion | Private Supabase Storage | PNG, JPEG and WebP, up to 5 MiB per live screenshot; host-bound upload reservation. |
| Decision protocol | Submit independently, reveal together | One locked answer per player per round; reveal timestamp set when the second answer is committed. |
| Alignment metric | 60% action agreement + 40% spatial proximity | Deterministic, symmetric score from 0 to 100; independent of answer text quality. |
| Learning loop | Shared playbook + recall | Revealed-round history and one strategy note per player per round. |
| Draft planner | 10 picks, 10 bans, revision control | Host-only writes; duplicate-name validation, conflict detection and JSON export. |
| Synchronization | Periodic polling | Room state approximately every 3 seconds; open draft approximately every 5 seconds in visible tabs. |
| Quality evidence | 26 unit tests; 22 database audit checks | Both unit suites passed; supplied audit export contains 22 PASS rows. |

## Table of contents

1. [Overview](#1-overview)
2. [Why Macro Coordination Matters](#2-why-macro-coordination-matters)
3. [Key Features](#3-key-features)
4. [Flagship Workflow: Blind Tactical Decisions](#4-flagship-workflow-blind-tactical-decisions)
5. [Additional Workflows](#5-additional-workflows)
6. [How Hivemind Works](#6-how-hivemind-works)
7. [System Architecture](#7-system-architecture)
8. [Relational Data and Round Lifecycle](#8-relational-data-and-round-lifecycle)
9. [Mathematical Alignment Engine](#9-mathematical-alignment-engine)
10. [Web Application](#10-web-application)
11. [Backend Application](#11-backend-application)
12. [API Reference](#12-api-reference)
13. [Technology Stack](#13-technology-stack)
14. [Repository Structure](#14-repository-structure)
15. [Quick Start and Installation](#15-quick-start-and-installation)
16. [Configuration and Environment Variables](#16-configuration-and-environment-variables)
17. [Testing and Quality Assurance](#17-testing-and-quality-assurance)
18. [Decision Integrity and Reproducibility](#18-decision-integrity-and-reproducibility)
19. [Security Model](#19-security-model)
20. [Deployment Guide](#20-deployment-guide)
21. [Scientific and Technical Limitations](#21-scientific-and-technical-limitations)
22. [Development Roadmap](#22-development-roadmap)
23. [Contributing](#23-contributing)
24. [License](#24-license)
25. [Acknowledgments](#25-acknowledgments)

---

## 1. Overview

Two players can observe the same League of Legends situation and develop fundamentally different plans. One player prioritizes a neutral objective while the other prioritizes tempo, vision, lane pressure or disengagement. Those differences are difficult to reconstruct from chat logs or unstructured post-match conversations.

Hivemind turns a tactical scenario into a repeatable learning protocol:

- A shared screenshot gives both players the same visual reference.
- Each participant independently chooses a map position, macro action and one-line explanation.
- The application withholds the partner's answer until both players have committed.
- A deterministic comparison highlights spatial agreement and action agreement.
- Players save a preferred call and a transferable strategic lesson into their room's playbook.
- Recall questions revisit those lessons, while a shared draft board supports pre-game planning.

Unlike a conventional replay viewer, Hivemind structures the reasoning exercise itself. Unlike an automated coach, it leaves tactical interpretation to the players.

## 2. Why Macro Coordination Matters

Macro decisions involve trade-offs between objective timing, lane pressure, positioning, resources and uncertainty about the opposing team. A technically skilled pair may still disagree on what should happen next.

| Training problem | Hivemind response |
| --- | --- |
| Anchoring on a teammate's answer | Independent commitment before either call is shared. |
| Ambiguous pings or verbal instructions | A normalized location, explicit action and short rationale. |
| Retrospective disagreement | A side-by-side record of what each player actually submitted. |
| Repeated strategic mistakes | Saved room-specific lessons and recall practice. |
| Fragmented champion planning | A shared, revision-controlled draft with picks, bans and strategic notes. |

The intended learning cycle is **Observe → Decide → Commit → Compare → Reflect → Recall**. Its educational value is a product hypothesis; controlled studies of retention or competitive improvement have not yet been conducted.

## 3. Key Features

### 3.1 Private Duo Rooms

- Create a room with a guest or permanent account; the creator occupies Player A's slot.
- Share a UUID invitation with one teammate. A successful second join activates the room.
- Existing members can reopen their room. A third distinct identity cannot occupy an already full room.
- Resume a locally remembered room for the same identity; membership is still checked by the backend.

### 3.2 Screenshot-Based Tactical Exercises

- Publish a user-supplied screenshot or the bundled original practice map.
- Supported live uploads: PNG, JPEG and WebP, up to 5 MiB.
- The host reserves a specific object path, uploads the file and publishes the round through separate authorized operations.
- Both players can select a position by clicking the image or using keyboard-accessible coordinate sliders.
- One unfinished round and one pending upload reservation per room; at most 30 published rounds.

### 3.3 Blind Decision Submission

Each answer contains normalized `tap_x` and `tap_y`, a macro action and a short reason. The live interface offers eight actions: Take Baron, Take Dragon, Push mid, Defend, Retreat, Reset, Set vision and Rotate.

The browser validates the form; the database independently checks identity, membership, active room status, coordinate bounds, field lengths and uniqueness. The existing submission RPC accepts nonempty action text up to 80 characters rather than enforcing the frontend's eight-action enumeration.

### 3.4 Synchronized Reveal and Comparison

- The first submission remains private to its author.
- A round-level PostgreSQL lock serializes submissions.
- The second committed answer sets `revealed_at` in the same transaction.
- Both room members may then retrieve both answers and compare map markers, actions and reasons.
- The UI calculates an interpretable alignment percentage without invoking an external model.

### 3.5 Shared Playbook and Recall Training

- Browse completed rounds and their revealed calls.
- Each member can select a preferred call and save a 1–500-character takeaway.
- A member can update their own note, not their partner's note.
- Recall practice asks which saved call was preferred and displays the associated takeaway after the response.

### 3.6 Revision-Controlled Champion Draft

- Five roles per side: Top, Jungle, Mid, ADC and Support.
- Five bans per side, with up to 500 characters of strategic notes.
- Player A activates **Edit draft** and saves; Player B reads the saved revision.
- Nonempty champion names are checked for duplicates across picks and bans after trimming and case normalization.
- A stale revision cannot overwrite a newer saved plan. Export the saved plan as `hivemind-draft.json`.

### 3.7 Account Access and Visual Design

- Guest entry, email registration, confirmation, sign-in, sign-out and password recovery.
- Cloudflare Turnstile integration and server-side CAPTCHA enforcement.
- Public transactional email delivery via custom SMTP.
- Day/night landscape themes, responsive layouts and a separate authentication experience.

## 4. Flagship Workflow: Blind Tactical Decisions

The following sequence describes the deployed multiplayer protocol. Polling refreshes the interface; it is not the mechanism that grants permission to read an answer.

```mermaid
sequenceDiagram
    actor A as Player A / host
    participant App as Hivemind UI
    participant DB as Supabase PostgreSQL
    participant Store as Private Storage
    actor B as Player B
    A->>App: Create room
    App->>DB: hm_create_room_v1()
    DB-->>App: Room UUID, slot A
    A-->>B: Share invitation privately
    B->>DB: hm_join_room_v1(room)
    DB-->>B: Join as slot B
    A->>DB: Reserve screenshot path
    A->>Store: Upload image to reserved path
    A->>DB: Publish round
    DB-->>B: Published round metadata on poll
    B->>Store: Authenticated screenshot download
    A->>DB: submit_answer(A)
    DB-->>A: Submitted, not revealed
    B->>DB: Read visible answers
    DB-->>B: No A answer before reveal
    B->>DB: submit_answer(B)
    Note over DB: Round lock; second answer sets revealed_at
    DB-->>A: Revealed answers on refresh
    DB-->>B: Revealed answers on refresh
    A->>App: Compare positions and calls
    B->>App: Save strategy takeaway
```

**Try it:** Open the [live demo](https://hivemind-pink-five.vercel.app/) in two independent browser profiles. Use separate identities. Create a room in the first profile, join with its invitation in the second, and publish a practice map. Lock one call, observe the blind state, then lock the other and inspect the comparison.

## 5. Additional Workflows

### 5.1 Strategy capture and recall

```mermaid
flowchart LR
    R[Revealed round] --> C[Review both calls]
    C --> S[Select preferred call]
    S --> N[Save personal takeaway]
    N --> H[Shared room history]
    H --> Q[Recall question]
    Q --> F[Feedback and saved lesson]
    F --> Q
```

A preference is a human judgment about a recorded scenario. It does not become a universally correct game rule merely because it was saved. The recall quiz checks memory of that preference.

### 5.2 Shared champion planning

```mermaid
flowchart LR
    A[Player A opens planner] --> E[Edit saved revision]
    E --> V{Names and arrays valid?}
    V -->|No| E
    V -->|Yes| S[Save RPC]
    S --> C{Revision current?}
    C -->|No| R[Reload and edit again]
    R --> E
    C -->|Yes| N[Persist next revision]
    N --> B[Player B sees saved plan]
    N --> J[Export saved JSON]
```

Drafting is available within a two-player room. The planner supports partial lineups, completion indicators and manual notes, but does not automate pick order, counterpicks or patch-specific recommendations.

### 5.3 Authentication and account recovery

A guest can enter without supplying email credentials. Permanent accounts use email/password sign-in and confirmation. The callback route exchanges the authorization code for a session and redirects to a fixed local destination. Recovery redirects to the reset page and allows the user to set a new password. The current guest identity cannot be automatically migrated into a permanent account.

## 6. How Hivemind Works

Hivemind separates visual interaction from authoritative data transitions:

```text
   PLAYER A                            PLAYER B
   map point + call + reason          map point + call + reason
          |                                    |
          +----------- authenticated RPC ------+
                               |
                               v
                 PostgreSQL round-level lock
                               |
                  validate + insert own answer
                               |
                +--------------+--------------+
                |                             |
            1 answer                      2 answers
          blind remains               set revealed_at
                |                             |
                +--------------+--------------+
                               |
                    RLS-filtered answer reads
                               |
                    deterministic comparison
                               |
                    playbook / recall / draft
```

The client never receives the partner's hidden decision through the room-state function. The database derives the acting identity using `auth.uid()` and controls whether rows may be read. The interface reflects these authorized results rather than relying on a cosmetic hidden-answer state alone.

## 7. System Architecture

```mermaid
flowchart TB
    subgraph Clients[Browser clients]
        A[Player A]
        B[Player B]
        C[Unaffiliated user]
    end
    subgraph Web[Vercel / Next.js App Router]
        UI[Landing, authentication and duo workspace]
        SSR[SSR session and callback handling]
        Logic[Decision comparison and draft validation]
    end
    subgraph Backend[Supabase]
        Auth[Auth and session management]
        API[PostgREST API and RPC functions]
        PG[(PostgreSQL / RLS)]
        ST[(Private screenshot storage)]
    end
    CF[Cloudflare Turnstile]
    Mail[Brevo SMTP]
    A --> UI
    B --> UI
    C --> UI
    UI --> SSR
    UI --> Logic
    UI --> Auth
    SSR --> Auth
    UI --> API
    UI --> ST
    API --> PG
    ST --> PG
    CF -->|CAPTCHA token| UI
    Auth -->|Server verification| CF
    Auth -->|Transactional email| Mail
```

| Layer | Responsibility | Trust boundary |
| --- | --- | --- |
| Next.js UI | Rendering, inputs, polling, client validation | Untrusted user-controlled input. |
| Supabase Auth | Identity, session issuance and recovery | Authenticated user identity. |
| SQL RPC layer | Membership, host permission, validation and transactions | Authoritative business rules. |
| PostgreSQL RLS | Row visibility and table permissions | Authoritative data-access policy. |
| Storage | Private object bytes and object policy checks | Membership-bound file access. |
| Turnstile / Brevo | Abuse resistance and email delivery | External configured service dependencies. |

The project intentionally uses a managed backend instead of a separate custom REST server. The database is the source of truth; polling is a bounded client synchronization mechanism. No WebSocket or Supabase Realtime channel is required by the current implementation.

## 8. Relational Data and Round Lifecycle

### 8.1 Logical data model

```mermaid
erDiagram
    AUTH_USERS ||--o{ ROOM_MEMBERS : joins
    ROOMS ||--o{ ROOM_MEMBERS : contains
    ROOMS ||--o{ ROUNDS : hosts
    ROUNDS ||--o{ ANSWERS : receives
    ROOM_MEMBERS ||--o{ ANSWERS : submits
    ROOMS ||--o| ROUND_UPLOADS : reserves
    ROUNDS ||--o{ PLAYBOOK_NOTES : documents
    ROOM_MEMBERS ||--o{ PLAYBOOK_NOTES : authors
    ROOMS ||--o| ROOM_DRAFT : owns
    ROUNDS ||--|| SCREENSHOT_OBJECT : references
```

The diagram is a logical model, not a complete SQL DDL representation. Screenshot objects are matched by path and storage policy rather than a conventional foreign key.

| Schema and entity | Purpose | Important invariant |
| --- | --- | --- |
| `public.rooms` | Creator and room status | Waiting, active or closed. |
| `public.room_members` | Player identity and slot | Unique `(room_id, user_id)` and `(room_id, slot)`; slot 1 or 2. |
| `public.rounds` | Screenshot path, question, reveal timestamp | Published rounds belong to a room; at most one unfinished round by RPC contract. |
| `public.answers` | Position, action, reason, author and timestamp | One answer per `(round_id, user_id)`; room/round/member linkage. |
| `private.hm_round_uploads_v1` | Host's pending image reservation | One reservation per room; unique round ID and object path. |
| `private.hm_playbook_notes_v1` | Per-author strategy preference and note | One note per `(round_id, author_id)`; revealed-round writes only. |
| `private.hm_room_draft_v1` | Picks, bans, notes and revision | One saved draft per room, with positive stored revision. |

### 8.2 State progression

```mermaid
stateDiagram-v2
    [*] --> Waiting
    Waiting --> Active: second player joins
    Active --> Reserved: host reserves upload
    Reserved --> Published: object uploaded and published
    Published --> FirstCommitted: first answer
    FirstCommitted --> Revealed: second answer
    Revealed --> Reserved: next exercise, below round limit
```

This diagram combines room activation with the repeated round lifecycle. It does not imply that a separate close-room or cancellation UI exists. An outstanding upload is resumed instead of silently replaced.

## 9. Mathematical Alignment Engine

The live comparison uses a deterministic weighted score. Let the two selected image locations be `pA = (xA, yA)` and `pB = (xB, yB)`, where each coordinate belongs to the interval `[0, 1]`. Let `aA` and `aB` be the submitted action strings.

$$
 d = \min\left(1,\max\left(0,\frac{\sqrt{(x_A-x_B)^2+(y_A-y_B)^2}}{\sqrt{2}}\right)\right)
$$

$$
 S = \operatorname{round}\left(60\cdot\mathbf{1}_{a_A=a_B}+40(1-d)\right)
$$

- `d` is the normalized Euclidean separation, bounded by 0 and 1.
- The action term is 60 for exact agreement, otherwise 0.
- The location term varies continuously from 40 at the same point to 0 at opposite corners.
- The result is rounded to a whole percentage using JavaScript `Math.round`.

| Scenario | Alignment |
| --- | ---: |
| Same action and same point | 100% |
| Same action, opposite corners | 60% |
| Different actions, same point | 40% |
| Different actions, opposite corners | 0% |

The UI labels scores of 85–100 as **Strong alignment**, 60–84 as **Partial alignment**, and below 60 as **Different perspectives**. The score is symmetric and independent of submission order. As a consequence of the weights, different actions cannot score above 40. Reasoning is displayed for human discussion but does not change the number.

The weights and thresholds are design choices, not empirically calibrated measures of team skill. The live implementation normalizes by the image's unit-square diagonal; it does not model in-game pathing, map geometry or travel time.

## 10. Web Application

Built with Next.js App Router, React and TypeScript. The public entry point is deliberately separated from the authenticated collaboration workspace.

| Route | Purpose | Access |
| --- | --- | --- |
| `/` | Landing page and product introduction | Public |
| `/auth` | Guest, email sign-in, registration and forgotten password | Public authentication entry |
| `/auth/callback` | Exchange confirmation/recovery code and redirect | Valid provider code |
| `/auth/reset` | Set a new password after recovery | Session required for password update |
| `/duo` | Create/join rooms, tactical rounds, playbook, draft | Authenticated user |
| `/hivemind-lab/index.html` | Standalone practice lab, separate from live multiplayer | Static local simulation |

The frontend uses role-aware components, accessible coordinate sliders, native form controls, in-app notices, a day/night landscape design and CSS modules. It polls room state while the tab is visible and refreshes the draft while the planner is open. The static practice lab is a separate simulation and must not be mistaken for authenticated multiplayer.

## 11. Backend Application

### 11.1 Database-driven business logic

Supabase provides PostgreSQL, PostgREST, Auth and Storage. Versioned `hm_*_v1` RPC functions supplement the original `submit_answer` function. SQL functions with elevated execution privileges explicitly restrict access, use an empty `search_path` and schema-qualified names where required, and grant execute to authenticated users rather than the unauthenticated role.

### 11.2 Concurrency control

- Joining locks the room row before assigning Player B, avoiding simultaneous assignment of the same slot.
- Round reservation and publication lock the room row and validate host membership.
- Answer submission locks the round before checking duplicates, inserting and deciding whether to reveal.
- Draft saving locks the room and checks the caller's expected revision before writing the next revision.

These mechanisms are present in the reviewed SQL implementation. They are not a substitute for a dedicated concurrent-request stress test.

### 11.3 Validation and storage

The database enforces referential integrity, bounded fields and role-specific operations. Storage accepts PNG/JPEG/WebP types and a configured maximum of 5 MiB; this is not a claim of malware scanning or full binary authenticity verification. Browser storage uploads disable upsert. Published images have no browser update/delete policy in the reviewed migration.

## 12. API Reference

The browser uses the Supabase JavaScript client with a publishable key and the current authenticated user's session. The RPCs below are available through `POST /rest/v1/rpc/<function_name>`; the SDK uses `client.rpc(name, payload)`. They are **not** separate Next.js `/api` routes.

### 12.1 Room management

| RPC | Parameters | Result | Authorization |
| --- | --- | --- | --- |
| `hm_create_room_v1` | None | Room UUID | Authenticated user |
| `hm_join_room_v1` | `p_room_id: uuid` | Room UUID | Available slot or existing member |
| `hm_room_state_v1` | `p_room_id: uuid` | Room metadata, own slot, member count, current round and own submitted flag | Room member |

### 12.2 Screenshot reservation and publication

| RPC | Parameters | Result | Authorization |
| --- | --- | --- | --- |
| `hm_reserve_round_v1` | `p_room_id: uuid`, `p_question: text`, `p_mime_type: text` | Reservation JSON | Active host |
| `hm_pending_round_v1` | `p_room_id: uuid` | Pending reservation JSON or null | Active host |
| `hm_upload_allowed_v1` | `p_path: text` | Boolean | Authenticated caller; validates own reservation |
| `hm_publish_round_v1` | `p_room_id: uuid`, `p_round_id: uuid` | Published round UUID | Active host, uploaded object required |

Storage bucket: `hivemind-rounds`. Reserved object paths have the form `<room-uuid>/<round-uuid>.<extension>`. Use the authenticated storage client for upload and download. The object becomes readable to room members after publication.

### 12.3 Blind decision submission

| RPC | Parameters | Result | Authorization |
| --- | --- | --- | --- |
| `submit_answer` | `p_round_id: uuid`, `p_tap_x: double precision`, `p_tap_y: double precision`, `p_action: text`, `p_reason: text` | JSON containing `answer_id`, `submitted`, `revealed` | Active room member, one submission per player |

Example using an already authenticated browser client and an existing round ID:

```ts
const { data, error } = await supabase.rpc("submit_answer", {
  p_round_id: roundId,
  p_tap_x: 0.43,
  p_tap_y: 0.58,
  p_action: "Take Baron",
  p_reason: "We have objective control and lane priority."
});
```

The response contains submission metadata, not the partner's answer. Read authorized rows from `public.answers` using the current round ID. Before reveal, the RLS policy permits the member's own answer only; after reveal, both room members can read both answers. Non-members see no authorized answer rows.

### 12.4 Playbook and recall

| RPC | Parameters | Result | Authorization |
| --- | --- | --- | --- |
| `hm_playbook_history_v1` | `p_room_id: uuid` | JSON history of revealed rounds, calls and notes | Room member |
| `hm_save_playbook_v1` | `p_room_id: uuid`, `p_round_id: uuid`, `p_selected_slot: smallint`, `p_note: text` | Void | Active member, own note, revealed round |

### 12.5 Shared draft

| RPC | Parameters | Result | Authorization |
| --- | --- | --- | --- |
| `hm_get_draft_v1` | `p_room_id: uuid` | Draft JSON; revision 0 and empty arrays if not yet saved | Active room member |
| `hm_save_draft_v1` | `p_room_id: uuid`, `p_revision: integer`, `p_blue: text[]`, `p_red: text[]`, `p_bans: text[]`, `p_note: text` | Saved draft with incremented revision | Player A only |

Example payload shape for the initial revision of a room:

```json
{
  "p_room_id": "<room-uuid>",
  "p_revision": 0,
  "p_blue": ["Ornn", "Vi", "Ahri", "Jinx", "Braum"],
  "p_red": ["Gnar", "Lee Sin", "Orianna", "Ashe", "Leona"],
  "p_bans": ["Yasuo", "Zed", "Master Yi", "Lux", "Morgana", "Yone", "Akali", "Katarina", "Draven", "Nautilus"],
  "p_note": "Coordinate teamfight initiation and objective control."
}
```

This is illustrative data, not a recommendation about the current competitive patch. Use the revision returned by the get RPC when modifying an existing draft.

### 12.6 Error behavior

| SQLSTATE / condition | Meaning |
| --- | --- |
| `42501` | Authorization rejected, such as an unavailable room or non-host draft write. |
| `23505` | Duplicate answer submission before reveal. |
| `40001` | Stale draft revision; reload before retrying. |
| Invalid fields or lifecycle | Application/database validation rejects the requested operation. |

PostgREST maps database errors to HTTP responses. Do not assume that every rejected object read returns a particular HTTP status; unauthorized RLS-filtered reads may return empty results.

## 13. Technology Stack

| Component | Technology |
| --- | --- |
| Application framework | Next.js 16.5.3 / App Router |
| UI | React, TypeScript, Tailwind CSS, CSS modules |
| Authentication SDK | `@supabase/ssr`, `@supabase/supabase-js` |
| Database | Supabase PostgreSQL, PL/pgSQL, PostgREST |
| Data protection | PostgreSQL RLS, restricted RPC execution, relational constraints |
| Object storage | Supabase Storage |
| CAPTCHA | Cloudflare Turnstile, `@marsidev/react-turnstile` |
| Transactional email | Brevo SMTP, Supabase Auth |
| Testing | Node.js built-in test runner, ESLint, TypeScript compiler, SQL audit |
| Hosting and version control | Vercel, Git, GitHub |
| Development environment | Windows CMD, JetBrains WebStorm, Node.js 24.14.0 in maintainer tests |

The dependency manifest and lockfile are authoritative for exact installed dependency versions. The archived source is not a substitute for inspecting the latest Git checkout.

## 14. Repository Structure

Key paths from the project implementation and release packages (not an exhaustive listing):

```text
Hivemind-/
├── src/
│   ├── app/
│   │   ├── page.tsx                  # Landing page
│   │   ├── auth/
│   │   │   ├── page.tsx              # Authentication portal
│   │   │   ├── callback/route.ts     # Code-to-session exchange
│   │   │   └── reset/page.tsx        # Password recovery
│   │   └── duo/page.tsx              # Protected workspace
│   ├── components/
│   │   ├── auth/                     # Access and reset forms
│   │   ├── landing/                  # Landscape theme and landing UI
│   │   └── duo/
│   │       ├── duo-workspace.tsx      # Room creation, join, resume, polling
│   │       ├── round-workspace.tsx    # Upload, submission, reveal, score
│   │       ├── playbook-workspace.tsx # History and recall
│   │       ├── draft-workspace.tsx    # Shared draft editor and export
│   │       ├── duo.module.css
│   │       └── draft.module.css
│   ├── lib/
│   │   ├── supabase/                 # Browser and server clients
│   │   └── hivemind/                 # Decision and draft utilities
│   └── proxy.ts                     # Session refresh integration
├── public/
│   ├── images/hivemind-valley.webp   # Original generated landscape
│   ├── hivemind-demo-map.png          # Original abstract practice map
│   └── hivemind-lab/                  # Standalone local practice simulator
├── supabase/
│   ├── migrations/
│   │   ├── 20261229000100_initial_schema.sql
│   │   ├── ...                        # Reviewed prerequisite migrations
│   │   ├── 20270102000100_room_rpcs.sql
│   │   ├── 20270102000200_private_rounds.sql
│   │   ├── 20270102000300_room_playbook.sql
│   │   └── 20270102000400_room_draft.sql
│   └── tests/
│       └── release_audit.sql
├── tests/
│   ├── hivemind-decision.test.mjs
│   └── hivemind-draft.test.mjs
├── docs/
│   └── HIVEMIND_RELEASE.md
├── start-hivemind-lab.cjs
├── .env.example
├── package.json
├── package-lock.json
├── LICENSE
└── README.md
```

## 15. Quick Start and Installation

### 15.1 Prerequisites

Node.js 22 or newer (use the version supported by the project's Next.js release; the maintainer tested Node.js 24), npm, Git, a Supabase project and a Cloudflare Turnstile widget. A custom SMTP service is required for public email delivery.

### 15.2 Clone and install

```cmd
git clone https://github.com/Rishigit222/Hivemind-.git Hivemind
cd Hivemind
npm ci
```

### 15.3 Configure environment

Windows CMD, from the repository root:

```cmd
if not exist .env.local copy .env.example .env.local
notepad .env.local
```

Linux/macOS equivalent:

```bash
[ -f .env.local ] || cp .env.example .env.local
```

Fill only the required public configuration variables in Section 16. Do not overwrite existing working settings.

### 15.4 Provision the database

For a **new isolated Supabase project**, review and apply the checked-in migrations in chronological order, including the original blind-answer contract and its RLS policies before the versioned room RPCs. Some migrations intentionally reject unexpected existing schema or storage policies. Stop if a migration fails; inspect prerequisites instead of deleting existing policies or rerunning migration files blindly.

Enable anonymous and email authentication, configure allowed redirects and Turnstile verification, and set up a custom SMTP provider as needed. The existing production database already has the migrations installed; do not reapply them there. Do not execute unreviewed proposal SQL.

### 15.5 Start the application

```cmd
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). For multiplayer verification, use independent browser profiles rather than two tabs sharing the same authentication identity.

### 15.6 Standalone local practice lab (optional)

```cmd
node start-hivemind-lab.cjs
```

Open [http://localhost:4173/hivemind-lab/index.html](http://localhost:4173/hivemind-lab/index.html). This is a separate local simulation for exploring the decision mechanics; it does not exercise the deployed multiplayer authorization protocol.

## 16. Configuration and Environment Variables

### 16.1 Browser-safe environment values

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key
NEXT_PUBLIC_TURNSTILE_SITE_KEY=your_turnstile_site_key
```

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Base URL of the intended Supabase project. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Client-facing key; actual data authorization relies on session and RLS. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Public site key for the approved hostnames. |

### 16.2 Service-side settings

| Setting | Where to configure |
| --- | --- |
| Turnstile secret | Supabase Auth CAPTCHA settings |
| Allowed website hostnames | Cloudflare Turnstile widget settings |
| Site URL and allowed redirect URLs | Supabase Auth URL Configuration |
| SMTP username, key and verified sender | Supabase Auth custom SMTP settings / Brevo |

The application does not need a service-role key in its browser environment. Never place SMTP keys, service-role keys, Turnstile secrets, database passwords or personal access tokens in `NEXT_PUBLIC_*` variables, source code, README files or screen recordings. `.env.local` must remain ignored by Git.

## 17. Testing and Quality Assurance

### 17.1 Automated regression suites

```cmd
node --test tests/hivemind-decision.test.mjs tests/hivemind-draft.test.mjs
```

| Suite | Tests | Recorded result | Coverage |
| --- | ---: | --- | --- |
| `hivemind-decision.test.mjs` | 19 | 19 passed | Local lab geometry, validation, score invariants, image checks, playbook and recall helpers. |
| `hivemind-draft.test.mjs` | 7 | 7 passed | Draft parsing, array lengths, field limits, duplicate picks/bans, readiness and non-mutating cleanup. |
| **Total** | **26** | **26 passed, 0 failed** | Unit-level logic. |

The 26 tests were reported passing by the maintainer and rerun successfully against the available archived source packages during documentation preparation. The standalone lab has its own validation bounds; its unit tests do not prove the live 5 MiB/280-character upload and answer contracts, RLS or concurrent behavior.

### 17.2 Static analysis and production build

```cmd
npm run lint
npm run build
npx tsc --noEmit
```

Recorded maintainer results: successful Next.js production build and TypeScript check; ESLint reported **0 errors and 4 warnings** related to intentional full-page authentication navigation. Dependency installation also emitted peer-dependency warnings for ESLint plugins. These are documented maintenance items, not a claim of a warning-free build.

### 17.3 Database configuration audit

Run `supabase/tests/release_audit.sql` through Supabase SQL Editor. The supplied audit export records:

| Audit group | Checks | Result |
| --- | ---: | --- |
| Core/private tables: RLS and grants | 7 | 7 PASS |
| Public RPC execution permissions | 12 | 12 PASS |
| Core/storage policy inventories | 2 | 2 PASS |
| Private screenshot bucket | 1 | 1 PASS |
| **Total** | **22** | **22 PASS** |

This is a configuration and drift audit, not an exploit or load test.

### 17.4 Functional and security evidence

Status reflects the available development-session evidence through January 2, 2027. “User-confirmed” means the maintainer reported success without a complete independently recorded result in the available material.

| Check | Evidence / status |
| --- | --- |
| Production guest authentication | Successful workspace screenshot. |
| Email sign-in, recovery and public registration via SMTP | User-confirmed successful, including a non-team email address. |
| Missing CAPTCHA rejection | Observed API response `captcha_failed`. |
| Two-player session and full-room third-player rejection | Observed gameplay and `Room unavailable` screenshots. |
| Custom image upload and two-answer reveal | Observed production comparison screenshots. |
| Outsider SQL read isolation | Observed `authenticated`, identity verified, zero visible rooms/members/rounds/answers for the selected completed room. |
| Duplicate answer rejection | Recorded earlier database/API rejection; no new complete production trace. |
| Pre-reveal direct answer visibility | User-confirmed; raw response not retained here. |
| Shared playbook and recall | User-confirmed functional checks. |
| Champion editing, save, duplicate validation and export | Editing screenshot, passing unit tests and user-confirmed functional checks. |
| Storage metadata RLS | User-confirmed; full member/outsider result not retained here. |
| Draft server-side authorization | Rollback-only test provided and reported run; PASS row and error details not retained here. |
| HTTP private screenshot download isolation | Test reported run; actual member/outsider HTTP codes not retained here. |
| Mobile responsiveness | Authentication layout observed at 400 px; complete cross-screen/device matrix not retained. |
| Concurrent submissions, stale revision API, playbook authorization, full negative-access matrix | Additional recorded regression evidence needed. |

The implemented MVP is deployed; the remaining evidence gaps should be closed before claiming comprehensive production readiness. For the complete release checklist see [`docs/HIVEMIND_RELEASE.md`](docs/HIVEMIND_RELEASE.md).

## 18. Decision Integrity and Reproducibility

Hivemind maintains a transactional commitment protocol rather than a cryptographic commitment scheme.

- **Independent commitment:** each participant submits once per round under their own authenticated identity.
- **Transactionally controlled reveal:** the second accepted answer and reveal timestamp are committed together by the database function.
- **Reproducible comparison:** the same two coordinate/action pairs produce the same alignment score regardless of submission order.
- **Room-scoped reflection:** strategy notes reference revealed calls; saved draft revisions track successive updates.

The application blocks direct browser edits to locked answers through the reviewed grants. It does not implement an append-only cryptographic audit ledger, a commitment hash protocol, independent timestamp attestation or a guarantee against privileged database administrator modification. It also cannot prevent participants communicating outside the application.

## 19. Security Model

### 19.1 Roles and permissions

| Operation | No session | Player A | Player B | Authenticated outsider |
| --- | --- | --- | --- | --- |
| Create own room | Denied | Allowed | Allowed | Allowed |
| Read selected private room | Denied | Allowed | Allowed | Denied |
| Join selected full room | Denied | Existing member | Existing member | Denied |
| Reserve/publish screenshot | Denied | Allowed in active room | Denied | Denied |
| Download published screenshot | Denied | Allowed | Allowed | Denied |
| Submit own answer | Denied | Once per round | Once per round | Denied |
| Read partner answer before reveal | Denied | Denied | Denied | Denied |
| Read both answers after reveal | Denied | Allowed | Allowed | Denied |
| Read revealed playbook / edit own note | Denied | Allowed | Allowed | Denied |
| Read shared draft | Denied | Allowed | Allowed | Denied |
| Save shared draft | Denied | Allowed | Denied | Denied |

This table describes the intended and reviewed authorization contract; verification coverage is reported separately in Section 17.

### 19.2 Defensive controls

- **Object-level authorization:** `auth.uid()` and room membership govern access rather than trusting a caller-supplied user ID.
- **Least privilege:** direct writes to core tables are not granted to browser users; private implementation tables are inaccessible directly to browser roles.
- **Scoped definer functions:** explicit caller checks, narrow execute grants and an empty search path reduce privilege misuse risk.
- **Private screenshot access:** storage read policy requires membership in the room associated with the published object; write policy requires a host-bound reservation.
- **Session handling:** Supabase Auth manages sessions; SSR integration refreshes authentication cookies, and the callback redirects only to fixed local paths.
- **Abuse resistance:** Turnstile verification is configured on Supabase Auth. It is not a comprehensive per-room rate limiter or a denial-of-service defense.
- **Credential separation:** public client keys are distinct from service-side secrets. Sensitive credentials remain in their respective provider settings.

A UUID invitation is a shared capability to request the available second slot, not an identity credential. Share it privately. Once a room is full, membership checks still apply even if its identifier or storage path is known. Privileged service access is outside this browser-role isolation model.

## 20. Deployment Guide

### 20.1 Vercel application deployment

1. Push the reviewed repository to GitHub.
2. Import the repository at [Vercel](https://vercel.com/new), select Next.js and use the repository root.
3. Configure the three public environment variables from Section 16 for Production (and Preview only when intended).
4. Deploy from `main`. Redeploy after changing public build-time environment variables.
5. Confirm the stable production hostname. The current deployed app uses `hivemind-pink-five.vercel.app`.

### 20.2 Supabase and Cloudflare configuration

- Set the Supabase Auth Site URL to `https://hivemind-pink-five.vercel.app` for this deployment.
- Allow exact callbacks `https://hivemind-pink-five.vercel.app/auth/callback` and `https://hivemind-pink-five.vercel.app/auth/callback?next=reset`.
- Retain the equivalent localhost callbacks only if needed for development.
- Add the bare production hostname to the Turnstile widget; configure its matching secret in Supabase Auth.
- Enable anonymous and email sign-in, keep email confirmation and CAPTCHA enabled, and test the production HTTPS origin.

### 20.3 Transactional SMTP

Configure the verified sender and Brevo SMTP credentials in Supabase Auth's custom SMTP settings:

| Field | Value |
| --- | --- |
| Sender name | Hivemind |
| Sender address | A sender verified with the provider |
| SMTP host | `smtp-relay.brevo.com` |
| SMTP port | `587` |
| SMTP username | The assigned Brevo SMTP login |
| SMTP password | The generated SMTP key, kept private |

Test a new non-team email address and recovery delivery. Use an authenticated sending domain you control for long-term deliverability, and manage key expiry and rotation. No application redeploy is required solely for a server-side SMTP configuration change.

### 20.4 Release gates

Confirm mobile usability, authentication, outsider access, blind submission, private storage, draft authorization, concurrent behavior and test evidence before declaring comprehensive readiness. Verify the current hackathon submission rules separately. Demo recording and event submission are external to the application deployment.

Configuration references: [Vercel environment variables](https://vercel.com/docs/environment-variables) · [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Supabase CAPTCHA](https://supabase.com/docs/guides/auth/auth-captcha) · [Auth redirects](https://supabase.com/docs/guides/auth/redirect-urls) · [Custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) · [Turnstile hostnames](https://developers.cloudflare.com/turnstile/additional-configuration/hostname-management/).

## 21. Scientific and Technical Limitations

| Limitation | Implication |
| --- | --- |
| Alignment is not tactical correctness | A shared mistake can score 100%; different valid calls may score low. |
| Static screenshot input | No timeline, fog-of-war reconstruction, objective timer ingestion or automatic match analysis. |
| Normalized image geometry | Distance is image-relative, not world-space distance or pathfinding. |
| Manual champion text | Misspelled/nonexistent names can pass if they satisfy text and uniqueness rules. |
| Two-player scope | No five-player team rooms, coach permissions or cross-room scouting data. |
| Polling synchronization | Visibility-dependent refresh introduces latency and does not indicate online presence. |
| Fixed room and media limits | 30 rounds, 5 MiB live files; retention/cleanup and scaling need further work. |
| Guest identity isolation | Signing out or switching accounts may lose access to earlier guest rooms. No automatic migration. |
| Security evidence | Several negative-path and concurrent tests lack preserved full output; no independent penetration test. |
| Service dependencies | Availability, email delivery, rate limits and quotas depend on configured external providers. |

Hivemind is a practice tool, not an official game service, esports ranking system or guarantee of competitive performance.

## 22. Development Roadmap

### Implemented MVP phases

| Phase | Scope | Status |
| --- | --- | --- |
| 1 | Next.js foundation, identity, session protection and CAPTCHA | Implemented |
| 2 | Private rooms, invitations and membership RPCs | Implemented |
| 3 | Screenshot reservations, upload and blind decisions | Implemented |
| 4 | Transactional reveal and alignment comparison | Implemented |
| 5 | Room playbook and recall practice | Implemented |
| 6 | Shared draft, validation, optimistic revision checks and JSON export | Implemented |
| 7 | Vercel deployment, email service and release audit | Deployed; verification evidence remains to be completed |

### Proposed next phases (not implemented)

- **Training depth:** curated tactical scenario packs, spaced repetition, difficulty tagging and coach-reviewed explanations.
- **Team collaboration:** five-player rooms, coach roles, invited team memberships and session history beyond a single duo room.
- **Draft intelligence:** verified champion roster, patch-aware rules and matchup/composition analysis, using authorized data sources subject to Riot's developer policies.
- **Learning analytics:** evaluate agreement and recall over time without conflating them with correctness or game skill; test educational outcomes with participants.
- **Operational maturity:** guest-account linking, retention cleanup, quotas, monitoring, accessibility audit and comprehensive concurrency/security regression tests.

## 23. Contributing

Contributions are welcome. Keep the blind-answer protocol and authorization boundaries intact when changing the application.

```cmd
git checkout -b feature/your-improvement
node --test tests/hivemind-decision.test.mjs tests/hivemind-draft.test.mjs
npm run lint
npm run build
npx tsc --noEmit
```

Add regression tests for new logic. Review SQL changes against membership, direct API access, concurrency and unauthorized identities in an isolated test database. Do not silently broaden grants or remove RLS to resolve a frontend error. Never commit secret keys, private screenshots, room invitations or session tokens. Submit a pull request describing the change, validation performed and outstanding risks.

## 24. License

The project source is distributed under the [MIT License](LICENSE). Third-party libraries and assets retain their respective licenses. The League of Legends name, game content and champion names belong to their respective rights holders. Users should upload only screenshots they are permitted to share.

## 25. Acknowledgments

- **Cloud9 and JetBrains** — the hackathon context that inspired the project.
- **Riot Games / League of Legends** — the competitive strategy domain; Hivemind is an independent project, not affiliated with or endorsed by Riot Games.
- **Next.js, React and TypeScript** — the application foundation.
- **PostgreSQL and Supabase** — managed data, authentication, object storage and authorization infrastructure.
- **Cloudflare Turnstile, Brevo and Vercel** — abuse prevention, transactional email and hosting.
- **Open-source contributors and playtesters** — tools, feedback and practical validation.

---

**[Launch Hivemind](https://hivemind-pink-five.vercel.app/) · [View source](https://github.com/Rishigit222/Hivemind-)**
