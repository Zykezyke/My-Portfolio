# Agent Instructions

Before planning, editing, generating, or deleting project files, read
`PROJECT_INSTRUCTIONS.md` in full. It is the primary source of truth for
product requirements, approved portfolio content, design constraints,
architecture, security, implementation phases, and acceptance criteria.

## Required working process

1.  Inspect the existing repository before making changes. Identify the
    framework, package manager, directory structure, current features,
    tests, and deployment setup.
2.  Summarize the relevant existing architecture and propose a small
    implementation plan before substantial changes.
3.  Follow `PROJECT_INSTRUCTIONS.md`. Do not silently omit, weaken,
    reinterpret, or contradict requirements.
4.  Work incrementally. Prefer focused changes that can be tested and
    reviewed independently.
5.  Run the relevant lint, type-check, unit, integration, end-to-end,
    and build checks available in the repository. Report exactly which
    checks ran and whether they passed.
6.  Update documentation and tests when behavior or configuration
    changes.
7.  If a requirement is ambiguous, technically infeasible, unsafe, or
    conflicts with the existing architecture, explain the issue and
    propose the smallest reasonable alternative. Do not invent missing
    facts or silently make a major product decision.
8.  Do not claim that a feature, test, deployment, migration, or
    security control works unless you have actually verified it.

## Non-negotiable constraints

-   The project is a personal website and portfolio.
-   Keep the main portfolio clean, professional, organized, and
    lightweight, with purposeful (not constant) motion.
-   Use the neutral and per-blade color tokens in section 3 of
    `PROJECT_INSTRUCTIONS.md`. Keep colors soft: no pure black or white
    surfaces, neon glow, or large saturated fills. Check contrast and
    respect reduced-motion preferences.
-   Treat Kagurabachi as inspiration only. Do not reproduce official
    artwork, panels, character portraits, logos, copied compositions, or
    soundtrack recordings. Do not invent unrevealed canon.
-   Do not fabricate the owner's experience, skills, achievements,
    responsibilities, client work, or metrics. Keep current enterprise
    work confidential.
-   Do not load Phaser or the game bundle on the initial portfolio view;
    lazy-load it when the visitor enters the game.
-   The Forge must use deterministic, testable scoring rather than
    random selection.
-   The game must be a genuinely playable original experience, not a
    static mockup, and its combat presentation must remain non-graphic.
-   Published blog posts are public. Blog administration, drafts and the
    media library are owner-only. Frontend route guards are not
    sufficient: enforce authorization in backend logic and Supabase RLS.
-   Keep all blog media in private storage and use authenticated access
    or short-lived signed URLs. Visitors may only open media that a
    published post uses.
-   Never expose Supabase service-role keys, deployment tokens,
    passwords, or other secrets in client code or source control.
-   Do not run destructive production database migrations automatically
    without review and an explicit protected deployment step.
-   Do not fabricate CI/CD status, test results, uptime, coverage,
    performance metrics, or successful deployments.

## Security and privacy

-   Treat all client input, uploaded files, and client-submitted scores
    as untrusted.
-   Validate authorization and sensitive operations server-side.
-   Test RLS policies for both authorized and unauthorized users.
-   Avoid collecting unnecessary personal information.
-   Do not expose visitor email addresses or account identifiers on the
    leaderboard.
-   Use environment variables and safe example placeholders; never
    commit real secrets.

## Completion report

At the end of each substantial task, report: - What changed. - Important
files created or modified. - Tests and checks actually run, including
failures or skipped checks. - Any security, migration, configuration, or
deployment steps that still require the owner's action. - Any deviation
from `PROJECT_INSTRUCTIONS.md` and why it was necessary.

Do not mark a task complete while required checks are failing or
unverified.
