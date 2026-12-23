# My-Portfolio

Personal website of Zyke R. Victoria. The full specification is in
[PROJECT_INSTRUCTIONS.md](PROJECT_INSTRUCTIONS.md).

## Status

| Step | Scope | State |
|---|---|---|
| 1 | Portfolio: intro, about, projects, skills, experience, contact | Built |
| 2 | The Forge (blade questionnaire), at `/forge` | Built |
| 3 | The Endless Trial (game), Supabase, leaderboard | Not started |
| 4 | Private blog, final security and performance pass | Not started |

## Stack

React, TypeScript, Vite, Tailwind CSS, Vitest, React Testing Library, Playwright,
ESLint, GitHub Actions. Cloudflare Pages is the planned host.

## Local setup

Needs Node.js 22.22.2 or newer.

```sh
npm ci
npm run dev        # development server
npm run lint
npm run typecheck
npm test           # unit and component tests
npm run build      # production build in dist/
npm run e2e        # browser tests; run the build first
```

The first browser test run on a new machine needs `npx playwright install chromium`.
No environment variables are needed yet.

## Where things are

- `src/content/`: all text and facts shown on the site. Edit these files to change wording.
- `src/sections/`: one component per section.
- `src/powers/`: the moving artwork behind each section, plus the opening that covers and
  reveals it (a second canvas, in front of the content). Each blade has its
  own file (`koi.ts` Enten, `storm.ts` Kuregumo, `birds.ts` Tobimune, `garden.ts` Magatsumi,
  `bloom.ts` Koyoi, `banquet.ts` Kumeyuri). `engine.ts` runs them. `motion.ts` picks full,
  reduced or no motion from the visitor's system, and `Powers.tsx` holds the control for it.
  Loaded after the page itself, and only sections on screen are drawn. The canvases lie on the
  page and scroll with it. Sections out of sight are paused, and each opening plays once per visit, when
  the visitor slows down on its section. Nothing is covered while scrolling fast.
  Openings must hide the whole `view` they are given, or their edge shows while scrolling. Scenes
  must place everything relative to their section (`box`), never to the window.
- `src/features/forge/`: The Forge. `questions.ts` holds the questions and what each answer is worth,
  `scoring.ts` the rules that turn answers into a blade, `results.ts` the result texts, and
  `result.ts` the saved result, which the game reads too.
- `src/content/techniques.ts`: technique names from the series, per blade.
- `src/components/blades/`: the swords that divide the sections. Each lies at the bottom of its own section. Colors are in `swords.css`.
- `src/components/Screenshots.tsx`: FormFix's screenshots, a row on wide screens and a self-turning carousel on narrow ones.
- `src/components/motifs.tsx`: the feather between projects and the lily beside milestones.
- `src/styles/blades.css`: neutral colors and one accent palette per blade.
- `src/styles/motion.css`: CSS animation, on only while motion is allowed.
- `public/_headers`: security headers. `npm run preview` serves them too, so the browser
  tests run under the real Content-Security-Policy.

## How The Forge picks a blade

Each round asks 10 questions drawn from the 50 in `questions.ts`, none of them from the round before.
An answer is worth 6 points: 3, 2 and 1 to three of the seven traits, 4 and 2 to two, or all 6 to one.
No two answers to a question raise the same set of traits. Every trait is then scaled from 0 to 100 by
the most points those 10 questions could have given it, so the draw is random but the scoring isn't. Each blade has three traits, and the blade with the
highest sum wins. On a tie, the higher single trait wins, then the order in `scoring.ts`. The
technique follows from which of the blade's traits is strongest, and for some from the second
strongest as well. Magatsumi gives Kodoku when its three traits are within 18 of each other. Over
200,000 random rounds each blade came up in 12% to 19%, Kodoku in 5%, and every technique in at least
1.7%. The unit tests check this on a smaller, repeatable sample.

Which traits suit a blade is this site's own idea. What the techniques do was checked on
2026-12-23 against the Kagurabachi Wiki ([Enchanted Blade](https://kagurabachi.fandom.com/wiki/Enchanted_Blade),
[Tobimune](https://kagurabachi.fandom.com/wiki/Tobimune)) and
[Moegirlpedia](https://zh.moegirl.org.cn/en/%E7%A5%9E%E4%B9%90%E9%92%B5) (Kumeyuri). Tonbo, Chou, Kodoku
and Koyoi's techniques follow the owner's descriptions.

`anvil.ts` draws the Forge's own opening and background: an ingot goes into the furnace, and the
view dives in and pulls back out to a hammer and anvil. The hammer also falls with each answer.

The last result stays in the visitor's browser (`localStorage`, key `forge-result`), as do the two switches on
the question screen (`forge-hints`, `forge-live`). Nothing is sent anywhere.

## CI/CD

`.github/workflows/ci.yml` runs on pull requests and on pushes to `main`: lint, type check,
unit tests, build, then browser tests on desktop and mobile sizes.

The deploy job is skipped until it is configured:

1. Create a Cloudflare Pages project with production branch `main`.
2. Create a Cloudflare API token with only the **Cloudflare Pages: Edit** permission.
3. In the GitHub repository settings, add the secrets `CLOUDFLARE_API_TOKEN` and
   `CLOUDFLARE_ACCOUNT_ID`, and the variable `CLOUDFLARE_PROJECT_NAME`.

After that, pull requests get a preview deployment, and `main` deploys to production once
every check passes.

## Decisions that differ from the specification

- **Supabase comes with the leaderboard**, not before The Forge, because nothing earlier needs it.
- **Motion is constant and flashy** at the owner's request (section 3.6 of the specification). It
  has three modes: full, reduced (40% of the particles, half the frame rate, lower resolution)
  and none (a still picture for each blade, no particles). "Auto" picks one from processor threads, memory, data saver and the
  reduced-motion setting, then steps down if frames keep arriving late.
- **The openings have no skip button.** Each plays once per visit, over its section, for 2 to 3 seconds; the "none"
  motion mode has no openings at all.
- **Contact uses Kumeyuri**, not Enten, so all six blades appear on the page.
- **Section backgrounds are tinted.** Each section mixes 9% of its accent into `canvas`, so the
  cut its sword makes is visible. This is darker than the tint the specification allows for panels.
- **The CI/CD showcase section is not built yet.** It must describe a real deployment and link
  to a public repository, and neither exists yet.
- **The project documentation links are left out** until the owner confirms they hold no
  personal information about other people.
