# Hivemind — AI-Powered Development Workflow

**Cloud9 × JetBrains: Sky’s The Limit Hackathon 2026**  
**Category 2 — League of Legends Macro Scouting & Draft Management**

[Live application](https://hivemind-pink-five.vercel.app/) · [Source repository](https://github.com/Rishigit222/Hivemind-)

## 1. The engineering challenge

Hivemind is a collaborative esports training application. Two players independently choose an action, mark a position on a shared tactical image and explain their reasoning. Once both answers are submitted, the application reveals their decisions and calculates strategic alignment. The players can then preserve lessons in a shared playbook, practice recall exercises and plan champion drafts.

The central engineering challenge was not simply presenting two answers: it was designing a system that prevents early access to a teammate’s decision while coordinating submissions from independent authenticated sessions.

## 2. Tools and their responsibilities

| Tool | Role in development |
| --- | --- |
| JetBrains WebStorm | Primary development environment for the Next.js and TypeScript application; source navigation, editing and reviewing implementation changes. |
| ChatGPT | AI-assisted planning, code drafting, SQL design, debugging, test design, documentation and deployment troubleshooting. |
| Git and GitHub | Incremental version control, source review and publication. |
| Node.js Test Runner | Automated regression tests for decision scoring and draft validation. |
| Supabase SQL Editor | Database migrations, policy inspection and authorization checks. |
| Chrome and Edge DevTools | Independent player sessions, production integration testing and troubleshooting. |

ChatGPT was used as an external development assistant. Hivemind does not require a generative AI model at runtime, and its alignment score is deterministic. This case study does not claim use of Junie, JetBrains Air or any other unverified development tool.

## 3. From AI suggestion to verified implementation

The workflow combined AI-assisted iteration with developer-controlled integration:

```mermaid
flowchart TD
    A[Define a product requirement] --> B[Draft an approach with ChatGPT]
    B --> C[Review and integrate code in WebStorm]
    C --> D[Run local tests and inspect changes]
    D --> E{Does the implementation meet the requirement?}
    E -- No --> F[Collect logs or reproduce the failure]
    F --> B
    E -- Yes --> G[Commit selected files with Git]
    G --> H[Test deployed application with separate player identities]
    H --> I[Document behavior and limitations]
```

AI was useful for turning broad requirements into small implementation tasks, proposing code and SQL, explaining failures and generating regression test ideas. The developer remained responsible for choosing the architecture, applying migrations, reviewing changes, running commands, checking live behavior and deciding what to publish.

## 4. Case study: preventing premature answer disclosure

**Problem:** A frontend-only reveal condition would not be an adequate privacy boundary. An authenticated teammate could potentially attempt a direct database request before submitting their own answer.

**Approach:** The application uses Supabase authentication, PostgreSQL row-level security and transactional RPC functions. A round-level lock coordinates submissions, while database constraints and policies support duplicate prevention and controlled visibility.

**Verification:** The implementation was exercised with two separate browser sessions. A production reveal displayed both independent decisions and their alignment score. A separate SQL audit, executed as a simulated authenticated non-member, returned zero visible rooms, members, rounds and answers for a selected populated room. A third guest was also rejected when trying to join an existing full room.

These checks demonstrate specific observed behaviors; they are not a formal penetration test or a guarantee against every possible attack.

## 5. Case study: debugging the deployed authentication flow

**Problem:** The local authentication flow worked, but the hosted application initially reported that its security check was unavailable.

**Approach:** The development assistant helped narrow the issue to production environment configuration, domain authorization and deployment behavior. The developer inspected the Vercel settings, configured the public Turnstile site key, aligned the production host configuration and redeployed.

**Outcome:** Guest access to the protected production workspace was subsequently demonstrated. Email sign-in and password recovery were also tested, and the developer reported successful registration and confirmation using a non-team email after configuring Brevo SMTP.

The lesson was that a successful production build is not sufficient proof of a working deployed authentication system. Configuration and end-to-end user behavior must be checked separately.

## 6. Case study: collaborative draft planning

**Problem:** The draft editor initially appeared to be unresponsive because champion fields were read-only in its default viewing state.

**Approach:** A targeted source inspection located the conditional edit state and the host-only Edit draft button. This explained the behavior without requiring weaker authorization or a code change.

**Outcome:** Manual champion entry, bans and strategic notes were demonstrated. All seven local draft regression tests passed, including case- and whitespace-insensitive duplicate detection and invalid lineup validation. The developer also reported testing saving and JSON export.

This reinforced the importance of investigating actual source code and permission state before changing a working implementation.

## 7. Results and limitations

- The planned MVP was deployed on Vercel.
- The development test suite reported 26 passing automated tests, including the seven draft tests.
- The database configuration audit reported 22 passing checks.
- Production room creation, tactical decisions and automatic reveal were demonstrated.
- Additional security checks and production flows were exercised during release preparation; not every individual result has retained evidence.

These are engineering and functional validation results, not proof of competitive performance improvement, measured development-time savings or comprehensive security certification. No quantitative productivity uplift is claimed because a controlled baseline was not recorded.

## 8. What this workflow taught me

AI assistance was most valuable when paired with narrow requirements, explicit acceptance criteria, source inspection and reproducible tests. WebStorm provided the development workspace where proposed changes could be understood and integrated, while local tools and deployed browser sessions provided feedback about actual behavior.

Hivemind’s development reinforced a simple principle: an AI-generated suggestion is a starting point, not proof that a feature is correct. Reliable software requires developer judgment, testing and evidence.
