# Personal Website: Master Project Specification

This is the primary product and technical specification.

## 1. Governing rules

Build a personal website for **Zyke R. Victoria**: a professional portfolio and creative side project, not a fictional-brand website. Refer to it simply as the personal website.

- **No fabrication:** do not invent personal achievements, client details, project outcomes, Kagurabachi canon, technical capabilities, metrics, or test and deployment results.
- **No silent changes:** if a requirement is ambiguous, infeasible, unsafe, or conflicts with the existing code, explain why, propose the smallest reasonable alternative, and document the deviation before proceeding.
- **Real functionality:** placeholder interfaces, decorative diagrams, and simulated behavior do not count as working features.

**Experience goal:** dynamic, but clean and organized. Each area has its own color and motion character, held together by one layout, type, and spacing system. The portfolio stays professional and readable; The Forge and the game may be more expressive.

## 2. Owner profile and approved content

Use only these facts unless the owner supplies updates.

### About

- **Name:** Zyke R. Victoria
- **Education:** BS Information Technology, University of Santo Tomas, College of Information and Computing Sciences, 2021–2025; Cum Laude.
- **Current role:** Security Managed Services Associate, Accenture, Taguig, Philippines, May 2026–Present.
- **Previous role:** UI/UX Developer / IT Course Development Intern, CloudSwyft Global Systems, Ltd., Makati, February–May 2025.
- **Training:**
  - ATCP Cybersecurity University (ACU) Foundational Training, a 15-day bootcamp, June 10 – July 2, 2026. Topics included SOC and Incident Response, Digital Forensics, Threat Hunting, Threat Intelligence, Vulnerability Management, Penetration Testing, GRC, IAM, Microsoft Security, Cloud Security, SAP, IT Service Management, and Cyber AI.
  - SAP Security Foundational Training (completed).
  - Agentic AI Level 1–4 training/certifications (completed).

### Experience

**Accenture, Security Managed Services Associate** (May 2026–Present, Taguig). Keep descriptions general and confidentiality-safe.

**CloudSwyft Global Systems, Ltd., UI/UX Developer / IT Course Development Intern** (February–May 2025, Makati)
- Developed UI/UX work using React and Figma.
- Contributed to IT course development modules.

### Confidentiality

Treat all employer and client information as confidential. Never include client names, internal systems, security operations details, proprietary processes, screenshots, documents, identifiers, architecture diagrams, or other non-public information. Do not imply access, responsibility, ownership, or expertise the owner has not confirmed. Focus on transferable skills and learning.

### Projects

**FormFix (2024)**
- Title: "FormFix: A Web and Mobile-Based Exercise Monitoring and Form Corrector Application Using Image Detection."
- Role: Project Manager & Developer.
- An Android fitness application in Kotlin and Java, built by a team of four on RepDetect (https://github.com/giaongo/RepDetect), an open-source app under the Apache License 2.0 (owner, 2026-12-28). Always credit it. Pose recognition runs on Google's ML Kit (built on BlazePose, as in MediaPipe), with RepDetect's version of Google's sample classifier adapted to the exercises. OpenCV gathered the movement data (owner, 2026-12-28).
- Features: exercise form-correctness estimation, repetition counting, real-time visual and text-to-speech feedback, workout planning, a fitness journal, dashboard summaries, and Firebase authentication/Realtime Database.
- Contributions: adapted RepDetect's pose recognition and repetition counting to the team's exercises; added a live form score to each exercise; worked on Firebase storage, the weekly planner, the journal and the progress charts; coordinated with the course coordinator, technical adviser, panelists, and validators; helped set team goals and decisions; refined features; prepared documentation; deployed the app and promotional website.
- GitHub: https://github.com/Zykezyke/PoseExercise
- Documentation: https://drive.google.com/file/d/1vBSJLQCOmnlxHABr_BIxctNi13ClXzgh/view?usp=sharing

**This website (2026)**, listed first (owner decision, 2026-12-28)
- Role: direction, design decisions and testing. The owner set the requirements, decided the design, tested the changes and approved what went live. Claude, Anthropic's AI, wrote the code, and the entry says so.
- GitHub: https://github.com/Zykezyke/My-Portfolio

**Selene Printing Studio Website (2023–2024)**
- Built with C#, ASP.NET Core, Entity Framework Core and PostgreSQL. Customer accounts, an admin area and messaging.
- Role: Project Developer & QA Tester. UST Software Engineering project.
- GitHub: https://github.com/Zykezyke/Selene_Website-main
- Documentation: https://drive.google.com/drive/folders/1P7cqAZsqOy18Z12EvHArpiPtMJN7Jllb?usp=sharing
- Screenshots: https://drive.google.com/drive/folders/1rFGsDXrmrk6ITXtFDcY2YoWNkk4ORVAn?usp=sharing

Before linking any shared document or folder publicly, the owner should confirm it contains no personal information about teammates, advisers, or validators.

### Skills and strengths

Present these honestly and appropriately qualified:
- HTML, CSS, JavaScript, PHP, React, Node.js, Python, Java, C#, Kotlin, ASP.NET Core, PostgreSQL. Not TypeScript: the TypeScript here was written by Claude.
- Object-oriented programming, Agile, Git, UI/UX, Figma, QA/testing, technical documentation.
- Foundational SAP Security knowledge and enterprise technology exposure.
- Strengths: analytical thinking, problem-solving, attention to detail, critical thinking, work ethic, fast learning, collaboration, communication.

### Contact

- GitHub: https://github.com/Zykezyke
- LinkedIn: https://www.linkedin.com/in/zyke-victoria/
- Resume: the public copy only, `public/zyke-victoria-resume.pdf`, which shows LinkedIn in place of the phone number.
- Email: victoriazyke@gmail.com
- Location: Quezon City, Philippines
- No phone number unless the owner explicitly provides one.

## 3. Visual design system

### 3.1 Principles

- **One structure, many colors.** Layout, typography, spacing, and components stay the same everywhere. Only accent tokens and signature motifs change by blade.
- **Easy on the eyes.** No pure black or pure white surfaces, no large saturated fills, no neon glow, no heavy shadows or dense textures.
- **One blade at a time.** A view uses one blade palette. Overview screens (such as Forge or game blade selection) may show several as small swatches or edges.
- **Color is free, within these rules.** There is no fixed site-wide accent. Palettes may be tuned if they stay true to the blade, stay soft, and pass contrast checks.

### 3.2 Shared neutrals

| Token | Value | Use |
|---|---|---|
| `canvas` | `#141519` | Page background (soft ink) |
| `surface` | `#1C1D23` | Panels and cards |
| `raised` | `#25262E` | Menus, dialogs, hover |
| `divider` | `#34353F` | Decorative separators only |
| `control-border` | `#74727F` | Input and control outlines |
| `text` | `#E6E3DD` | Primary text (warm off-white) |
| `text-muted` | `#A9A6AE` | Secondary text |

### 3.3 Blade palettes

These are original design interpretations of each blade's themes, not official or canonical colors.

| Blade | Site area | Theme | `accent` | `accent-2` | Signature motif |
|---|---|---|---|---|---|
| Enten | Intro / hero | Goldfish: black, red, combined | `#DB7A7C` soft vermilion | `#C9A66B` muted gold | Single slash with a drifting fin-like trail |
| Kuregumo | About | Storm: lightning, ice, water | `#85B4CC` mist blue | `#A99FD0` storm lavender | Slow cloud band; thin branching line on entry |
| Tobimune | Projects | Birds: crow, owl, Suzaku | `#D9966C` ember | `#B5A48F` owl taupe | Feather-edge wipe between project items |
| Kumeyuri | Skills, The Forge | Banquet and play | `#CC8BA6` plum rose | `#7DAEA6` silk teal | Soft ripple or sway as answers are chosen |
| Koyoi | Experience & achievements | Flowers: lily, mimosa | `#D3BB72` mimosa | `#D4A5B0` lily blush | A few petals settling once beside milestones |
| Magatsumi | Contact | Insects and arthropods | `#AC97CC` dusk violet | `#93B08C` moss | Fine web or segmented lines around the contact details |

- **Order:** wherever the blades are listed, they follow the table above, with Magatsumi always last (owner decision, 2026-12-25).
- **Public blog:** each post wears one blade, chosen by the owner: its palette, sword, opening and power, kept to the top of the page so the text is read on a plain background. The blog's front page wears the blade of the main pinned post, or of the newest post when none is pinned.
- **Blog admin** uses neutrals plus one calm accent (Kuregumo mist blue), with no motifs.
- **Game** follows the equipped blade; enemy attacks and hazards must stay distinguishable from it by shape and motion, not only color.
- **The Forge** uses Kumeyuri while asking questions, then switches to the palette of the resulting blade.

Implement palettes as CSS variables (for example, `data-blade="enten"`) consumed through Tailwind, not hard-coded values in components. Derive soft tints by mixing the accent into `surface` at about 8–14%.

The listed text and accent colors pass 4.5:1 against all three neutral backgrounds; `control-border` passes 3:1. Use `canvas` as the text color on accent-filled buttons. Recheck contrast for any new color, tint, or state.

Approximate balance per view: 80% neutral surfaces, 12% text and imagery, at most 8% accent.

### 3.4 Typography and layout

- Condensed display type for selected headings; clean sans-serif for body text; monospace for metadata, labels, and technical details.
- A consistent grid and a 4/8 px spacing scale.
- Clear hierarchy, generous negative space, and restrained borders. Editorial asymmetry is welcome in heroes and headings; lists, forms, and data stay aligned.
- Cards only where they group related content.

### 3.5 Motion

Dynamic means responsive and intentional, not constant.

- Cross-fade the accent as the active section changes (about 300–500 ms).
- One brief signature motif per section, played on first entry, never looping behind text.
- Small hover, focus, and press feedback (about 120–200 ms); gentle reveals that never hide content while it loads.
- Prefer CSS transforms and opacity. Add a motion library only where it clearly helps.
- No persistent particles, constant background effects, full-screen transitions between sections, or rapid flashing.
- With reduced motion enabled, show the same content and colors without motion effects.

### 3.6 Owner direction, 2026-12-23

Where this differs from sections 3.1 to 3.5, this wins.

- The powers are the main visual. The swords divide the sections: each section's own sword lies along the slanted border at its bottom, with its unique hilt in full view. Enten's is the first, under the intro.
- One ink style everywhere: dark outlines, flat color and hatching. No blurs or soft glows, except Koyoi's smoke and Kumeyuri's drunken haze.
- Keep the background calm. Openings can be flashy; what stays afterwards should not be noisy.
- Each section has an opening that covers it and then reveals the content, like a scene transition. Until its opening starts, a section's content is completely hidden, by a cover that is part of the page and scrolls with it. The opening starts once the section fills most of the window (or the visitor stops on it) and the visitor slows down. Once started it plays to its end, even if the visitor scrolls away. It plays by itself only the first time, and again when the visitor clicks the hilt of the sword at the bottom of the section, an easter egg with no visible button. A section picked from the menu shows at once, without its opening (owner decision, 2026-12-28). With motion off there are no covers, openings or replays. Sections out of sight are paused. The power then stays and keeps moving in that section only.
- Three motion modes: none (one still picture per blade that best shows its power, no particles), reduced and full. The site picks one from the visitor's system and steps down if it struggles. Visitors can choose their own. The modes differ in the amount of particles as well as in motion.
- Artwork stays fixed to the page while scrolling, in every mode.
- The artwork reacts to the cursor: the koi avoid it, mimosa leaves close near it, the large butterfly comes to rest on it, the cloud dragon follows it, and it pushes the pagoda's pieces away.
- Enten: the opening's black screen is a packed shoal of black fish. A cut parts them and they swim off, taking the dark with them; one stays. Three koi roam: one black, one red, one tricolor, with bulging eyes, slim bodies and long curling tails. The name is not cut.
- Kuregumo: one inked line of lightning strikes, splitting only near its end, and the clouds part the moment it lands. The strike runs from the top of the section to its bottom. Then a prominent bank of clouds along the top, light rain, small sparks around the dragon, and now and then a strike from the clouds down to the bottom of the section; blue lightning, white smoke, frosty cyan ice. The dragon is a stream of outlined smoke.
- Tobimune: black feathers cover the section. A flaming slash cuts across them, and its flames burn them away to both sides. An owl with yellow eyes stays in the sky. Black feathers fall slowly, and some are on fire and burn up on the way down. Suzaku itself is never shown: only small embers blown by the wind and the burning feathers hint at it.
- Magatsumi: Centipede slashes the section open with a heavy impact. It is pressed flat along its path, leaving a bright slash that then splits the section, with no cracks. A bed of purple, white-lily and yellow flowers lines the bottom, petals rise from it, and the insects are pure black.
- Koyoi: a pink mimosa pops into smoke to reveal the section, under a giant white lily. The guard is not symmetrical, and the sword is a slightly long wakizashi.
- Kumeyuri: its wielder's strapped hat is sliced open. The banquet behind it is blurred and drifts slightly, then steadies into focus; it must not be dizzying. No confetti.
- Links to other websites open in a new tab.
- Sound: each opening has its own effects and each section a subtle ambience, all made in code. Off until the visitor turns it on, and the choice is remembered.
- No "Inspired by" labels in the sections: the disclaimer in the footer covers it.
- On mobile, FormFix's screenshots are a carousel that turns by itself and can be swiped, stepped through or paused.
- The Forge has its own opening and background instead of Kumeyuri's, whose palette it keeps while asking: an ingot goes into a furnace, the view zooms in, then out to a hammer forging the hot ingot on an anvil, together with the content. Each blade is tied to at least three traits.
- The hero photo is a plain square with a solid border.
- Hilts are based on the owner's reference photos, redrawn from scratch rather than traced.

## 4. Kagurabachi inspiration and IP boundaries

The inspiration guides visual and interaction direction. It does not permit reproducing protected work.

### Names

Owner decision, 2026-12-24: visitors read this site's own names, not the official ones or their usual English translations. The rest of this document, the code's ids, the sound files and the database keep the series' terms.

| In code and in this document | What visitors read | Techniques, in the order of the canon list below |
|---|---|---|
| Enten | Inkwater | Inkstream, Scarlet Maw, Threefold Veil |
| Kuregumo | Stormcoil | Skybreak, Frostlock, Floodwall |
| Tobimune | Emberwing | Plumeshift, Golden Gaze, Pyre Mantle |
| Kumeyuri | Nightrevel | Heady Haze, Puppet Waltz |
| Magatsumi | Thornswarm | Snareweb, Needle Flight, Carapace Rush, Flutterfall, Devouring Garden |
| Koyoi | Palebloom | White Requiem, White Requiem: Unbound, Blinding Blush, Blinding Blush: Unbound |

True Realm reads as "Awakened". The special boss is The Nameless Shadow.

### Canon terms

- **Enten:** Kuro, Aka, Nishiki
- **Kuregumo / Cloud Gouger:** Mei, Yui, Kou
- **Tobimune:** Karasu, Fukuro, Suzaku
- **Kumeyuri:** En, Yu; the third technique is unrevealed
- **Magatsumi / Shin'uchi:** Kumo, Tonbo, Mukade, Chou, Kodoku
- **Koyoi** (prototype blade): Yuri, Yuri: Type 0, Mimosa, Mimosa: Type 0
- **True Realm / Honryō** terminology

Verify canon against current sources before publishing, since the series is ongoing. Do not invent names, powers, or facts for unrevealed blades or techniques. Label any original placeholder clearly as a website/game concept, not canon. UI effects are not canonical abilities.

The section-to-blade mapping in 3.3 is an original design choice. Keep plain section labels; the theme never replaces them. Consider a short spoiler notice where recent manga material appears.

### Assets

Create original artwork, icons, effects, sounds, and compositions. Do not use or trace official panels, portraits, logos, weapon illustrations, promotional art, copied compositions, or soundtrack recordings.

### Disclaimer

Display unobtrusively:

> This is an unofficial, non-commercial personal portfolio and fan-inspired project referencing Kagurabachi by Takeru Hokazono. Kagurabachi and its associated characters, terminology, and fictional concepts belong to their respective rights holders. This website is independently created and is not affiliated with, sponsored by, or endorsed by the author or publisher. All original website artwork, code, animations, and interface designs are independently created.

Do not claim the disclaimer guarantees legal protection.

## 5. Portfolio: opening, navigation, and sections

### Opening and navigation

- An optional, brief slash/reveal intro with an always-available skip. Never delay or trap the visitor.
- Simple navigation with a visible active-section indicator.
- Keyboard navigation, visible focus, and mobile layouts.
- Smooth scrolling only where it does not harm accessibility.

### Sections

1. Intro / hero
2. About
3. Projects
4. Skills
5. Experience and achievements
6. Contact

Content must be scannable. Each project states its purpose, role, technologies, and meaningful contributions. The portfolio must not feel like a game interface.

## 6. The Forge: blade questionnaire

A functional questionnaire that assigns a blade from the visitor's answers.

- Each round draws 10 questions from a pool of about 50. An answer raises three traits, or one or two by more, and no two answers to a question raise the same set.
- Deterministic, transparent, test-covered scoring: only the draw is random. Define a fixed tie-break rule.
- Optional switches show what each answer raises, and the visitor's traits as they change.
- Trait dimensions: Precision, Adaptability, Aggression, Control, Resilience, Versatility, Instinct.
- Map scores to a curated set of known blades/techniques. Where canon is insufficient, use a clearly labeled original concept or omit the result.
- No sensitive, intrusive, or identifying questions.
- Explain results in an entertaining, non-diagnostic way; make no claims about real personality or mental health.
- Allow replay without an account.
- Before the first round, ask for a username. No two visitors may have the same one, whatever its capitals. It stays with the visitor until they clear the site's data.
- The Forge is connected to the game: see "Forged blade" in section 7.
- Keyboard-accessible, responsive, and fully usable without motion.

## 7. The Endless Trial: playable game

An original, non-graphic 2D side-scrolling fantasy beat-'em-up, genuinely playable.

### Technology and loading

- Phaser 3, integrated cleanly with React.
- Load Phaser and the game bundle only when the visitor explicitly enters the game.
- On exit, destroy the Phaser instance and remove listeners and resources.
- The portfolio stays usable if the game fails to load.

### Controls

- `A`/`D` or arrow keys: move. `Space`: jump. `J`, `K`, `L`, `I`: configured actions/techniques. `F`: parry, or block while held. `Shift`: dash. `Esc`: pause/menu.
- Players can map their own keys. Two actions never share a key.
- On-screen mobile controls with adequately sized touch targets.
- In-game explanation of controls.
- The game has its own sound switch, separate from the site's.

### Combat and progression

- Each blade has three ability slots: primary, secondary, special. These are game classifications, not canon claims. Where a blade has fewer than three known techniques, fill the gap with a clearly labeled original ability.
- **Technique cards:** equip up to five. They may modify cooldown, range, behavior, effects, or synergy. At capacity, the player replaces one or declines.
- **True Realm cards:** very rare, but the fifth ability card is always one. Each changes one technique, and each technique can hold one of its two versions, so a run can have up to three.
- **Card choice:** five cards on every fourth player level. Each place can be dealt again twice. Copies of an ability stack up to five, and its next copy is on offer right after one is taken. The blade's techniques level up by themselves.
- **Difficulty:** Calm, Steady, Fierce or Peerless, picked on the menu and part of the recorded run.
- **Movement:** attacks don't stop the player. Up and slash leaps, down slams from the air, crouches or drops from a ledge, and a dash from a crouch slides.
- **Stat cards:** unlimited collection, with stat caps and diminishing returns. Example stats: HP, damage, speed, recovery, defense, cooldown.
- **Enemies:** ranged, mid-range extended-melee, short-range basic, and rare high-HP heavies.
- Mini-boss every 5 levels; major boss every 15 levels, which takes priority when both coincide.
- **Leaving a level:** once everyone on a normal level is beaten, a gate past its right end opens, and the player runs through it to the next one. Boss levels end when the boss falls.
- Rotating pool of original bosses.
- Level 50: a special boss inspired by Akemura Soga as an original fan interpretation, using no official art and implying no official canon. Repeat this milestone every 50 levels.
- Scale difficulty through mechanics and encounter variety, not only HP.
- Keep effects stylized and non-graphic; offer effect/motion settings where practical.

### Tutorial

- Optional, from the menu, and always played with Inkwater, whichever blade is picked.
- Each lesson shows something, stops time and asks for a button. The player then does it five times before the next one.
- During the lessons nothing hurts and cooldowns are very short. Neither is true at the end: a large crowd, then an easier version of a boss.
- It saves nothing: a run in progress, the best score and the leaderboard stay as they are.

### Forged blade

- The blade a visitor forged in The Forge starts the game with bonus stats and a free ability card when they choose it.
- The blade selection highlights the last forged blade as boosted.

### Scores and leaderboard

- Runs are listed under the username picked in The Forge. The game asks for one only if The Forge hasn't set it.
- The leaderboard is shown on the game's page.
- Supabase-backed, pseudonymous; never expose emails or account identifiers.
- Validate and rate-limit submissions server-side; never trust client scores.
- Local/offline mode when the backend is unavailable.
- No paid loot boxes, gambling mechanics, or real-money rewards.
- Explain what leaderboard data is stored and collect no more than necessary.

## 8. Blog: public posts, private CMS

Owner decision, 2026-12-24: published posts are public, on a Kagurabachi-themed blog at `/blog`. Drafts, scheduled and archived posts, the editor, and the media library stay visible only to the owner. This replaces the earlier rule that all posts are private.

The CMS is a complete content-management system for the owner, not a password-gated text box.

### Public blog

- A front page listing published posts, newest first, filtered by category or tag. Two posts can be pinned above the list (owner decision, 2026-12-28): a main one, which leads the page, and a secondary one.
- A page per post, with its cover, media, labels, and links to the posts before and after it.
- Visitors can read published posts, the categories and tags those posts use, and the media those posts use. Nothing else.
- Themed like the portfolio: same ink style, swords, and three motion modes.

### Access

- Protected route such as `/admin/blog`; no public admin registration.
- Only the authorized owner can access the admin interface, drafts, and the media library.
- Supabase Auth with an explicit owner allowlist or role, backend authorization, and RLS. Frontend route guards are not a security boundary.

### Dashboard

- Overview of published posts and drafts.
- Post list with status, category, and date; search, sorting, filtering.
- Management of categories and tags.
- Media library.
- Create, edit, preview, publish/unpublish, delete, and archive if supported.
- Session and account controls.

"Published" makes a post public from its publication date. A later date schedules it. Edits to a published post stay private until the owner updates it.

### Editor

- Title, slug, body, excerpt, cover image, categories, tags, publication date, status.
- Rich text or Markdown: headings, bold/italic, lists, links, quotes, code blocks, separators, inline media.
- Autosave with clear status, safe draft recovery where feasible, unsaved-changes warning.
- Preview before publishing; explicit save/publish confirmation.
- Confirmation before destructive actions.

### Media

| Type | Formats (where browsers support them) | Requirements |
|---|---|---|
| Images | JPG/JPEG, PNG, WebP, AVIF | Previews, captions, alt text, cover selection |
| Audio | MP3, WAV, OGG, M4A | Native or lightweight player |
| Video | MP4, WebM | Responsive player, optional captions, poster image |

- Upload, preview, embed, replace, and delete for every type; never autoplay.
- Configurable size limits per category, with type and size validated on the backend (not by extension alone).
- Upload progress and failure feedback.
- Searchable, reusable library showing file type, size, and post references; warn before deleting referenced media.
- Account for storage and bandwidth cost, especially for video.

### Organization and data model

- The owner can create, rename, and remove categories and tags. Example starting categories (not mandatory, not hard-coded): Technical Notes, Personal Writing, Development Logs, Cybersecurity, Tutorials, Reflections.
- Normalized tables: `posts`, `media`, `categories`, `tags`, `post_categories`, `post_tags`. The `sections` tables exist but are no longer used.
- Foreign keys, unique constraints, timestamps, indexes, ownership and status fields.
- Define deletion behavior deliberately; never silently cascade-delete referenced media.

## 9. Backend and security (Supabase)

Use Supabase PostgreSQL, Auth, Storage, Row Level Security, and Edge Functions where server logic is needed.

- Enable and test RLS on every table holding private or user-associated data, for both authorized and unauthorized users.
- Private storage buckets; authenticated access or short-lived signed URLs. No permanent public URLs, including for media in public posts.
- Anonymous users can read published posts and the labels and media those posts use. They cannot read drafts, scheduled or archived posts, unused labels, or the rest of the library. Test both sides.
- Never expose the service-role key or other secrets in frontend code, public environment variables, source control, or bundles.
- The publishable/anon key is acceptable only with correct RLS.
- Commit `.env.example` with placeholder values only.
- Treat free-tier limits as finite and changeable; use storage, bandwidth, database, and functions efficiently.

## 10. Architecture

### Stack

React, TypeScript, Tailwind CSS, Phaser 3, Supabase, Vitest, React Testing Library, Playwright, ESLint, GitHub Actions, Cloudflare Pages.

### Modules

Keep the portfolio, The Forge, The Endless Trial, the public blog, and the blog admin as separate, independently maintainable modules in one React application, with clear interfaces, separate state and logic, and shared utilities only where they genuinely fit. Inspect and preserve useful existing code; adapt this layout rather than forcing a rewrite.

```text
/
├── public/
├── src/
│   ├── app/
│   ├── components/
│   ├── sections/
│   ├── features/
│   │   ├── forge/
│   │   ├── game/
│   │   ├── blog/
│   │   └── blog-admin/
│   ├── hooks/
│   ├── lib/
│   │   ├── supabase/
│   │   └── validation/
│   ├── styles/        # neutrals, blade palettes, motion tokens
│   └── types/
├── supabase/
│   ├── migrations/
│   └── functions/
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── .github/workflows/
├── .env.example
├── AGENTS.md
└── PROJECT_INSTRUCTIONS.md
```

## 11. Performance, accessibility, and reliability

### Performance

- Small initial bundle; code splitting and route/section-level lazy loading.
- Optimized SVG and compressed WebP/AVIF; optimized fonts and media.
- No large autoplaying video, unnecessary 3D, or unnecessary dependencies.
- Reserve media dimensions to avoid layout shift.
- Measure performance and fix avoidable regressions.

### Accessibility

- Mobile, tablet, and desktop layouts.
- Semantic HTML, accessible names, keyboard navigation, visible focus.
- Readable contrast and text sizes; never rely on color alone (this includes blade identity and status).
- Respect reduced motion.
- Labeled forms with useful validation messages.
- Blog editor usable on small screens, even if advanced workflows favor desktop.

### Reliability

- Handle loading, empty, network-failure, and unexpected-error states.
- Optional features must never break the core portfolio.

## 12. CI/CD and deployment

GitHub for source, GitHub Actions for CI/CD, Cloudflare Pages for the frontend, Supabase for backend services.

### Branching

`main` is production-ready; `develop` if useful for staging; short-lived `feature/*` and `fix/*`. Use pull requests for meaningful changes, with branch protection and required checks where available.

### Continuous integration

On pushes and pull requests: checkout, set up the supported Node.js version, `npm ci`, ESLint, TypeScript checks, Vitest/React Testing Library unit and component tests, configured integration tests, production build, and Playwright end-to-end tests in a suitable job. If the existing repository uses another package manager, raise it before changing anything.

### Continuous deployment

- Preview deployments for pull requests where supported.
- Production deploys from protected `main` only after required checks pass.
- Separate development, staging, and production environments where practical.
- Protected production secrets with approval where appropriate.
- Reproducible, documented configuration.

### Migrations

- Stored in `supabase/migrations/`, validated in CI, applied to staging first.
- Production migrations need a protected environment or explicit approval.
- Never run destructive changes on production without review and a recovery plan.

### Secrets and status

Keep Cloudflare and Supabase deployment credentials in GitHub Actions secrets or protected environment variables. Show only real status badges and metrics.

### Portfolio showcase

Include a small CI/CD showcase: a simple workflow diagram, what runs on pull requests, what triggers production deployment, links to public repository and workflow files, and real badges. It must reflect the actual pipeline and expose no secrets, private logs, or internal details.

## 13. Implementation phases

Inspect the repository first. Build in small, tested increments, resolving regressions and keeping the site usable throughout.

1. **Foundation and portfolio:** design tokens, blade palettes, navigation, responsive layout, core sections.
2. **CI early:** GitHub Actions checks and a working build/deploy path.
3. **Supabase foundation:** environments, migrations, auth, storage, RLS.
4. **The Forge:** scoring, results, tests.
5. **Game foundation:** lazy-loaded Phaser and a playable core loop.
6. **Endless progression:** schedules, cards, stats, milestones, scoring, validated leaderboard.
7. **Blog:** public pages, auth, RLS, private media, editor, organization, CRUD.
8. **Security and optimization:** access-policy review, upload validation, responsive and accessibility testing, bundle and media optimization, deployment verification.

## 14. Acceptance criteria

A feature is complete only when it works, is tested, and is secure where applicable, not merely when its interface looks finished.

### Visual design
- Each area uses its blade palette through shared tokens, with consistent layout and type.
- Contrast checks pass; no pure black/white surfaces or large saturated fills.
- Motion is brief, purposeful, and respects reduced motion.

### Portfolio
- Clearly a personal portfolio: lightweight, professional, responsive, readable.
- Claims match approved information; navigation and contact links work.

### Forge
- Deterministic and repeatable; scoring, tie-breaks, and mapping are tested.
- No fabricated canon; replay works without an account.

### Game
- Phaser is absent from the initial view; resources are cleaned up on exit.
- Playable with desktop and mobile controls.
- Progression and milestone schedules behave as specified.
- Scores are validated server-side; combat is non-graphic.

### Blog
- Visitors can read published posts and their media, and nothing else.
- Only the owner can access admin routes and private content.
- Full post management and image, audio, and video attachments work.
- Destructive actions are confirmed; referenced media is protected.

### Backend and security
- RLS enabled and tested; no secrets reach the browser.
- Migrations versioned; upload validation and private storage documented.

### CI/CD
- Pull requests run all required checks, and failures block production.
- Preview and production deployments are configured and documented.
- Migrations are reviewed and staged; badges and metrics are truthful.

## 15. Documentation and handover

Keep the README current with: overview and features, technology stack, local setup, environment variables and `.env.example`, test/lint/build commands, deployment, Supabase setup and migrations, blog owner setup, CI/CD explanation and links, architecture description or diagram, and known limitations and future work. Never include real credentials.
