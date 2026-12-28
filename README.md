# zrvictoria.com

[![The site's preview picture](public/share/portfolio-2.jpg)](https://zrvictoria.com)

The personal website of Zyke R. Victoria: a portfolio, a blog with a private editor, and two things to play with, in one codebase.
It is live at **[zrvictoria.com](https://zrvictoria.com)**.

| Part | What it is |
|---|---|
| [Portfolio](https://zrvictoria.com) | Projects, skills and experience. Each section has moving artwork drawn in code, inspired by the swords of the manga *Kagurabachi* |
| [Blog](https://zrvictoria.com/blog) | Public posts, written in a private editor with drafts, a media library and a second sign-in step |
| [The Forge](https://zrvictoria.com/forge) | Ten questions that decide which of six blades is yours, by fixed and tested rules |
| [The Endless Trial](https://zrvictoria.com/trial) | A side-scrolling fighting game with a leaderboard |

Worth a look for anyone reading the code:

- **The leaderboard doesn't trust the browser.** A run is sent as the buttons held, and the server plays it again to get the
  score. See [The game's leaderboard](#the-games-leaderboard).
- **The database decides who reads what.** Drafts and files are kept private by row-level security, with
  [tests](tests/integration/access.test.ts) for visitors, strangers and the owner. See [Blog](#blog).
- **Nothing goes live untested.** A merge is tested, then the server is updated, then the site. See [CI/CD](#cicd), or the post
  [How a change reaches this site](https://zrvictoria.com/blog/how-a-change-reaches-this-site).

**Who did what:** Zyke set the requirements, decided the design, tested the changes and approved what went live. Claude, Anthropic's
AI, wrote the code. The full specification is in [PROJECT_INSTRUCTIONS.md](PROJECT_INSTRUCTIONS.md).

## Stack

React, TypeScript, Vite and Tailwind CSS. Phaser 3 draws the game. Supabase (PostgreSQL, storage and Edge Functions) runs the blog,
the usernames and the leaderboard. Cloudflare Pages hosts the site. Vitest, React Testing Library and Playwright test it in GitHub Actions.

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
The portfolio needs no environment variables. The blog needs the two in `.env.example`; without
them the site builds and works, and has no blog link.

## Where things are

- `src/content/`: all text and facts shown on the site. Edit these files to change wording.
- `src/sections/`: one component per section.
- `src/sound/`: the site's sound. Only the files a visitor is about to need download by themselves; loops for other
  sections wait until sound has started, and longer still on a slow connection. A sound with a file in
  `src/sound/files/` plays that file, and any other is made in the browser as it plays. `files/README.md` says how to
  add one. In the game, `src/features/game/sounds.ts` says which file goes with what, and nothing is made in the browser. `sound.ts` is what the rest of the site uses:
  `play(name)` for the short sounds in `cues.ts`, `setAmbience(blade)` for the quiet background in
  `ambience.ts`. `SoundToggle.tsx` is the button. The game has a switch of its own (`ownSwitch`), which starts on.
- `src/powers/`: the moving artwork behind each section, plus the opening that covers and
  reveals it (a second canvas, in front of the content). Each blade has its
  own file (`koi.ts` Enten, `storm.ts` Kuregumo, `birds.ts` Tobimune, `garden.ts` Magatsumi,
  `bloom.ts` Koyoi, `banquet.ts` Kumeyuri). `engine.ts` runs them. `motion.ts` picks full,
  reduced or no motion from the visitor's system, and `Powers.tsx` holds the control for it.
  Loaded after the page itself, and only sections on screen are drawn. The canvases lie on the
  page and scroll with it. Sections out of sight are paused, and each opening plays once per visit, when
  the visitor slows down on its section, and again when the hilt of the section's sword is clicked (`replay.ts`).
  Two quick clicks or taps on empty space skip the opening on screen, with its sound (`skip.ts`, which other pages can use too).
  A section picked from the menu shows at once, without its opening. The hilt still plays it.
  Until then a cover hides the section. It is an element of its own, so it scrolls with the page.
  Openings must hide the whole `view` they are given, or their edge shows while scrolling. Scenes
  must place everything relative to their section (`box`), never to the window.
- `src/components/Header.tsx`: the navigation bar every page shares, with links to the portfolio's sections, the blog, The Forge and
  The Endless Trial. Below the `lg` width it is a Menu button.
- `src/features/forge/`: The Forge. `questions.ts` holds the questions and what each answer is worth,
  `scoring.ts` the rules that turn answers into a blade, `results.ts` the result texts, and
  `result.ts` the saved result, which the game reads too.
- `src/features/game/`: The Endless Trial. `rules/` holds everything to tune: blades, cards, enemies, bosses and
  levels, as data, with the four difficulties in `difficulty.ts`. `sim/` is the fight itself, with no drawing: fixed steps of 1/60 second, driven only by the buttons
  held and seeded random numbers, so a run always replays the same (`ground.ts` spreads what grows on the ground
  over the edges of ledges). Magatsumi has a life pool instead of the special gauge: its numbers are in `rules/pool.ts`, with
  what each of the four stages gives its techniques and their Awakened versions. Its garden is drawn
  in `view/garden.ts` and its final form in `view/ascended.ts`. Holding slash charges an attack:
  each blade's time, strength and distance, and the cuts of Koyoi's flurry, are in `rules/charge.ts`, its poses in `view/charge.ts`, the enemies thrown into the air in `rules/juggle.ts`, and the normal attack's own levels in
  `rules/growth.ts`. Each blade's health and toughness, and what Awakened and fully levelled
  techniques add to them, are there too, along with the health every blade but Magatsumi heals by itself and how far techniques
  reach at each level. Kuregumo's effects react with each other: `zap`, `chill` and `react` in `sim/combat.ts` hold that, and
  `weakens` lists the effects that halve an enemy's damage. `playtest.ts` and `Playtest.tsx` are a page at `/trial?playtest` that starts a fight at any stage with any
  awakenings, for the blades listed in `tested`. Only test copies have it: `vite.config.ts` leaves it out of the live site. `sim/clones.ts` moves Last Call's copies of the player. The optional tutorial's lessons, crowd and easier boss are in `rules/lessons.ts`; `sim/coach.ts` runs
  them on the same fight, and `Tutorial.tsx` is its page. It saves nothing. `view/` draws it with Phaser, from pictures made in
  code (`figure.ts` and `poses.ts` for the fighters, `places.ts` for the scenery, `art.ts` for the rest). `signs.ts` draws every
  warning: red where an attack lands, green where it is safe, gold for what protects a boss. `phaser.ts` picks the parts of Phaser the game
  uses, less than half of it, so a new kind of object may have to be added there. It and `view/start.ts` download only
  when a visitor presses start. `moves.ts` blends the fighter's poses into motion, `body.ts` carries the speed of one move into the next, and `TrialScene.ts` adds the camera and
  effects. Neither can change a fight. `controls.ts` holds the default keys and refuses to give two actions the same one, and
  `Controls.tsx` lets players change them. `icons.ts` holds the drawing of every icon on cards, techniques and buttons, and `Signs.tsx` shows them. `saves.ts` keeps the run, the best score and the keys in the browser.
- `src/content/techniques.ts`: technique names from the series, per blade.
- `src/components/blades/`: the swords that divide the sections. Each lies at the bottom of its own section. Colors are in `swords.css`.
- `src/components/Screenshots.tsx`: FormFix's screenshots, a row on wide screens and a self-turning carousel on narrow ones.
- `src/components/motifs.tsx`: the feather between projects and the lily beside milestones.
- `src/styles/blades.css`: neutral colors and one accent palette per blade.
- `src/styles/motion.css`: CSS animation, on only while motion is allowed.
- `public/_headers`: security headers, and a year of browser caching for the files under `/assets`, whose names change with their
  contents. `npm run preview` serves them too, so the browser
  tests run under the real Content-Security-Policy.
  Cloudflare Pages adds the Web Analytics script to the live site by itself, and the two `cloudflareinsights.com` addresses there let it run.
- `src/components/NotFound.tsx`: what an address without a page shows. The build writes it to `404.html`, which Cloudflare Pages answers with, and
  `public/_redirects` sends the admin's own addresses to `admin/blog.html` instead. `npm run preview` answers such addresses with 200.
- `public/zyke-victoria-resume.pdf`: the resume visitors can download. It has to stay the copy without a phone number.
- `public/assets/404.html`: makes Cloudflare Pages answer "not found" for a missing file under `/assets`, instead of the
  site's own page, which browsers would then keep for a year. Files can be missing for a moment while an update goes
  live. The script in `index.html` then loads the page again, once.
- `index.html`: sends visitors of the site's old addresses, zyke-victoria.pages.dev and www.zrvictoria.com, to the same page on
  zrvictoria.com. Their username, forged blade and game progress go along, since browsers keep those apart for each address.

## Search engines and link previews

Neither can be relied on to run the site, so each page's title, description, picture and address are in its HTML.

- `src/content/pages.ts` holds them, and what search engines get as [structured data](https://schema.org). The roles in the main page's
  title are written there; the position in its description comes from the first entry of `milestones` in `src/content/profile.ts`. The build writes `forge.html`, `trial.html` and `blog.html` beside `index.html`, each naming the files its page needs so the browser fetches them at once.
- `functions/` holds three small programs that Cloudflare Pages runs by itself, on its free plan: `/blog/<address>` puts the post's own
  details in the page and answers 404 when there is no such post, `/blog/<address>/cover` gives its cover a lasting address, and
  `/sitemap.xml` lists every page and public post. They read as a visitor does. What a post says about itself is remembered
  at Cloudflare for up to a day and looked up again after a minute, behind whoever asks: a changed title or a post taken down
  shows in the address's title and preview one visit later. The post itself is always read fresh. When Supabase doesn't answer, the page is served as it is.
  `npm run preview` doesn't run them; `npx wrangler pages dev dist` does.
- `public/share/` holds the preview pictures, 1200 by 630 pixels. Give a changed one a new name, since other sites keep the old one by its address. `public/favicon.svg` is the logo; `favicon.ico` and
  `apple-touch-icon.png` are made from it.

## How The Forge picks a blade

Each round asks 10 questions drawn from the 50 in `questions.ts`, none of them from the round before.
An answer is worth 6 points: 3, 2 and 1 to three of the seven traits, 4 and 2 to two, or all 6 to one.
No two answers to a question raise the same set of traits. Every trait is then scaled from 0 to 100 by
the most points those 10 questions could have given it, so the draw is random but the scoring isn't. Each blade has
three traits, and the blade with the highest sum wins. On a tie, the higher single trait wins, then the order in `scoring.ts`. The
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
view dives in and pulls back out to a hammer and anvil. After that the hammer stays raised,
and falls only when a question is answered.
With sound on, `anvil.ts` also makes the furnace and the hammer heard. Clicking the hilt of the unfinished
blade plays the opening again, as on the portfolio.

The last result stays in the visitor's browser (`localStorage`, key `forge-result`), as do the two switches on
the question screen (`forge-hints`, `forge-live`).

### Usernames

The Forge asks for a username before the first round, and the game uses the same one. There is no
account and no way to change it. It lasts until the visitor clears the site's data.

- `src/lib/player.ts` keeps `{ v, name, key, claimed }` in `localStorage` under `player`. The key is
  random and proves the name is theirs. The rules for names are in `src/lib/playerName.ts`.
- The `claim-name` Edge Function (`supabase/functions/claim-name/`) checks that a person is asking (see below), then
  `claim_name_for` in `supabase/migrations/` sets the name aside, whatever its capitals, and stores only a
  hash of the key. It allows 20 tries an hour for each visitor. `private.holds_name` lets other
  database functions check a name and key.
- Without a Supabase project, or while it or the bot check can't be reached, the name is kept unclaimed and duplicates
  can't be noticed. It is claimed on a later visit. If someone was faster, the visitor picks another.
- A cleared browser has lost its key, so its old name stays taken. To free one, delete its row from
  `private.players`. The word filter is short, so delete rude names there too.

### Bot check

Claiming a username and posting a run first pass [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/).
`src/lib/botCheck.ts` runs it in the browser, only at that moment, and `passedCheck` in `supabase/functions/_shared/server.ts`
asks Cloudflare whether it was passed. Most visitors never see it. Without its keys no name can be claimed and no run posted;
the names wait in the browser. The local stack uses Cloudflare's public test keys, which always pass.

## The game's leaderboard

A run is the same every time for the same seed and the same buttons, so the browser keeps a **tape**
of the buttons held (`src/features/game/sim/tape.ts`). Posting a run sends the tape and the player's username, never a
score. The `trial-scores` Edge Function (`supabase/functions/trial-scores/`) plays the tape with the game's
own code and stores the score it gets.

- **Rules version:** raise `RULES` in `tape.ts` with any change that affects fights. A unit test fails as a reminder. The release
  updates the function before the site (see CI/CD), and runs under the last two earlier rules are still taken. Scores already on the board stay.
- **Names** are the usernames from The Forge (see above). Someone who skipped The Forge picks one before the first run. The
  browser sends the name's key along, and `trial_post` refuses a name that isn't theirs.
- **One row for each player**, with their best run.
- **Stored:** name, blade, level, score, date, the run's random seed (not readable by visitors) and the rules version. For the
  limit of 10 posts an hour per visitor and 300 in total, a keyed hash of the day and the IP address. A hash over
  a day old is deleted when the next run is posted.
- **Access:** visitors can only read. Only the function can write (`supabase/migrations/20261223220000_trial_scores.sql`).
- **Without Supabase** the page says the leaderboard isn't open yet. When it can't be reached, the game says so, and the best run
  stays in the browser to be posted later.

A tape counts once, whoever posts it. Runs over 90 minutes of fighting can't be posted, because checking them could pass the
2 seconds of processor time an Edge Function gets.

## Blog

- `/blog` and `/blog/<address>`: public pages, in `src/features/blog/`. Each post wears one blade, picked by its hilt in the editor. Preview there plays its opening.
- `/admin/blog`: sign-in, posts, editor, media library, categories and account, in `src/features/blog-admin/`.
- `supabase/migrations/`: tables, access rules and storage buckets. **The access rules there are the
  security boundary.** Hiding the admin pages is only a convenience.
- Both are separate downloads, so the portfolio doesn't carry them.

How it behaves:

- A post is public when its status is Published and its publication date has passed. A later date schedules it.
- Two posts can be pinned at the top of the blog, a main one and a secondary one, from the list of posts in the admin. A pinned post
  that isn't public stays hidden until it is.
- Autosave on a live post goes to `post_drafts`. Visitors see the change only after **Update post**.
- All files are in private buckets. Visitors get signed addresses that last an hour, and only for files that
  a published post uses. After a post is unpublished, an address already handed out works until it expires.
- A file in use can't be deleted. Deleting a category or tag takes it off its posts and keeps the posts.
- Limits: images 10 MB, audio 30 MB, video 50 MB. To change them, add a migration that updates `storage.buckets`,
  and edit `src/lib/validation/media.ts` to match.

### The owner's login

After the password, a device needs a code from an authenticator app, once. It is then remembered: it keeps a random key in
`localStorage` (`src/features/blog-admin/device.ts`), and the database keeps the key's hash. `private.is_owner()`
(`supabase/migrations/20261225130000_trusted_devices.sql`) refuses a session without either, so the password alone opens nothing.

- The first sign-in sets up the app. Do that right after connecting a project, since whoever signs in first does it.
- The Account page lists the remembered devices. Removing one signs it out.
- Supabase asks for a code again to change the password, and signs the other devices out when a code is entered. Remembered ones
  come back with the password alone.
- **Lost the app?** A remembered device still gets in. To set up a new app, remove the old one in the SQL editor, then sign in
  on a device that isn't remembered:

  ```sql
  delete from auth.mfa_factors where user_id in (select user_id from private.blog_owners);
  ```

### Local Supabase

Needs Docker.

```sh
npm run db:start      # starts Supabase on this computer and writes .env.local
npm run test:access   # who can read and change what. Empties the local blog and leaderboard.
npm run build && npm run e2e:blog   # the blog and leaderboard in a real browser. Also empties them.
npm run db:reset      # rebuilds the local database from the migrations
npm run db:types      # after changing a migration
```

The tests refuse to run against anything but a local stack.

### Connecting a real project

1. Create a Supabase project. Under **Authentication > Sign In / Providers**, turn **off** new user sign-ups, and set
   the minimum password length to 12.
2. Under **Authentication > URL Configuration**, set the Site URL to the site's address and add
   `https://<site>/admin/blog/account` as a redirect URL, for password resets.
3. Review the migrations, then apply them: `npx supabase link`, then `npx supabase db push`. Deploy the
   functions with `npx supabase functions deploy claim-name trial-scores backup`. After that, every release deploys them.
   For the bot check, add a Turnstile widget in Cloudflare for the site's address, in managed mode, and store its secret with
   `npx supabase secrets set TURNSTILE_SECRET_KEY=...`.
4. **Blog owner setup:** add your user under **Authentication > Users**, then run this in the SQL editor:

   ```sql
   insert into private.blog_owners (user_id) select id from auth.users where email = 'you@example.com';
   ```

5. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` and `VITE_TURNSTILE_SITE_KEY` (the widget's site key) where the site
   is built, in the settings of the Cloudflare Pages project. All are public by design. Never use a secret key here. The build adds the project's
   address to the Content-Security-Policy.

The site's project is `txtuahpxsrcuklkooshw`. Its first three migrations were applied through Supabase's connector, which
recorded them under other version numbers than their files have. Before the first `npx supabase db push`, compare them with
`npx supabase migration list` and correct the record with `npx supabase migration repair`.

### Known limits

- Storage enforces each file's size and declared type. Only the browser compares the type with the file's
  contents. Doing that on the server needs an Edge Function, and only the owner can upload.
- Link previews show a post's cover as a JPEG only if `public/share/covers/<media id>.jpg` exists. Other covers go out as they
  were uploaded, mostly WebP, which LinkedIn doesn't name among the formats it shows.
- A picture is made smaller in the browser before it's uploaded: at most 1920 pixels on its longest side, as WebP. Pictures that
  are small already, or that move, are sent as they are. Pictures uploaded before this stay the size they were.
- A page's opening waits until its fonts, first pictures, artwork and short sounds have loaded, for up to 6 seconds
  (`src/powers/ready.ts`). Browsers allow no sound before a visitor's first tap, click or key, so its sound joins in then.

## Backups

Supabase's free plan keeps no backups, so a Cloudflare Worker, `portfolio-backup` (`workers/backup/`), makes one every day at
3:10 AM Manila time, in private key-value storage on the owner's Cloudflare account, where only that account can open it. It costs nothing: past
the free plan's limits (1 GB in all) a backup fails instead of being billed.

- **In it:** posts with their unpublished edits, categories, tags, the media library with its files, usernames with the hashes of
  their keys, and the leaderboard. A new table in `public` or `private` is included by itself.
- **Not in it:** the owner's login and remembered devices, rate limits, and settings made in Supabase, Cloudflare or GitHub.
- **Kept:** every day for 30 days, and the first of each month for a year. A file deleted from the blog is kept for another year. If
  backups stop, the old ones stay.
- **How it reads:** the `backup` Edge Function (`supabase/functions/backup/`) can only read, and only answers the Worker's key. The key
  was made at random inside Cloudflare, and the function holds just its hash. To replace it, set a new one with
  `npx wrangler secret put BACKUP_KEY -c workers/backup/wrangler.jsonc` and put its SHA-256 in the function as `KEY_HASH`.
- **Alarm:** `.github/workflows/backup-check.yml` asks https://zrvictoria.com/backup-status every day when the last complete backup was made,
  and fails if that was over two days ago. GitHub then emails the owner. GitHub also turns such daily checks off after 60 days
  without a commit, and says so by email: turn it on again under Actions.

A release deploys the function but not the Worker. After changing the Worker: `npx wrangler deploy -c workers/backup/wrangler.jsonc`.

### Putting a backup back

```sh
npx wrangler login
node scripts/backup.mjs get 2026-12-26 backup     # downloads that day into the folder backup/
SUPABASE_URL=... SUPABASE_SECRET_KEY=... SUPABASE_DB_URL=... node scripts/backup.mjs restore backup
```

Restoring adds back what is missing and never changes or deletes what is there. To return a post to an older version, delete the
post first. For a new project, first follow "Connecting a real project" up to the blog owner. The posts then go to that owner.
Never commit a downloaded backup: this repository is public, and a backup holds drafts.

## CI/CD

`.github/workflows/ci.yml` runs on pull requests and on pushes to `main`: lint, type check,
unit tests, build, then browser tests on desktop and mobile sizes. A separate job starts a local
Supabase, applies the migrations, and runs the blog's access-rule and browser tests. No migration is
applied to a real project automatically.

### How something goes live

Nothing reaches the live site without passing those tests. Cloudflare Pages publishes the branch `live`, not `main`, and
only the `release` job moves `live`, after a merge to `main` has passed.

1. **Tests.** If the merge holds exactly the files its pull request was tested with, those results count and this takes
   seconds. Otherwise everything runs again, about 15 minutes.
2. **The server.** `trial-scores`, `claim-name` and `backup` are deployed to Supabase. `trial-scores` keeps the game's last two earlier rules
   too (`scripts/past-rules.mjs` takes them from the history), so a run started before the release can still be posted.
3. **A check.** The job asks `trial-scores` which rules it accepts, and goes on only if the new ones are among them.
4. **The site.** `live` moves to the tested commit, and Cloudflare builds and publishes it.

If a step fails, the later ones don't run and visitors keep the site they had. Other branches get a public test copy each.

Setup, once:

- In Cloudflare Pages, connect the repository, with the production branch `live` and without a test copy of `main`.
- In Supabase, make an access token for this project alone, with **Edge Functions** read and write and **Project settings** read only, and store it
  as the GitHub Actions secret `SUPABASE_ACCESS_TOKEN`. If it expires or is deleted, releases stop at step 2.

To take back a release, roll back to an earlier deployment in Cloudflare Pages, then fix `main`. Don't push to `live` by hand.
Database migrations are never applied by this. Apply them before merging what needs them.

## Decisions that differ from the specification

- **The game has a dash (Shift)**, which the specification's controls don't list. `W` and the up arrow also jump.
- **The game has a parry and True Realms**, both added at the owner's request. `F` parries, and
  blocks while held. Parries in a row build strength, up to three steps (`rules/parry.ts`), and shots go back to whoever
  fired them. Players can move any action to another key. A True Realm card changes one of the blade's techniques
  for the rest of a run. Each technique has two, a first and a variant, 36 in all, and can hold one, so a run can have
  three. Until it does, each place of an offer is one 20% of the time, 30% after a boss, with at most three in an offer.
  They take none of the five technique slots. Each has a way of playing and two ability cards made for it: each of those that is held
  has the technique ready 10% sooner, and once a run has a True Realm, new ability cards are often ones that go with it.
  `rules/realms.ts` lists them, and `sim/abilities.ts` is what they do. A card dealt away stays away for the rest of that offer. Stat cards are only dealt
  once all five technique slots are taken.
- **Enemies gain extra health and damage from level 10 to 18** (`STIRRED` in `rules/levels.ts`), to keep up with techniques that awaken early.
- **The game steps the fight itself** instead of using Phaser's physics, so it can be tested without a browser and
  replayed exactly. Phaser does the drawing.
- **The blade The Forge gives has an advantage in the game**, at the owner's request: three stat cards and one technique
  card from the start (`src/features/game/rules/forged.ts`).
- **Visitors read this site's own names** for the blades and techniques, at the owner's request. `src/content/sections.ts` and
  `src/content/techniques.ts` hold them. The ids behind them (`enten`, `kuro`) stay, because saved results, the database and
  the sound files use them. `/trial?blade=` takes both the new name and the old id.
- **Techniques in the game are its own versions** of the series' ones, and the page says so. Kumeyuri's third is
  unrevealed in the series, so its special, Last Call, is this site's own.
- **Supabase comes with the blog and the leaderboard**, not before The Forge, because nothing earlier needed it.
- **Posts have categories and tags, but no sections**, at the owner's request: sections did the same job as categories. The
  `sections` tables stay in the database, and the editor saves a post's old sections back unchanged.
- **The blog was built alongside The Forge and the game**, at the owner's request.
- **Motion is constant and flashy** at the owner's request (section 3.6 of the specification). It
  has three modes: full, reduced (40% of the particles, half the frame rate, lower resolution)
  and none (a still picture for each blade, no particles). "Auto" picks one from processor threads, memory, data saver and the
  reduced-motion setting. If frames keep arriving late, the artwork is first drawn at a lower resolution, and only if that
  isn't enough does it step down a mode.
- **The openings have no skip button.** Two quick clicks or taps on empty space skip one. Each plays once per visit, over its section, for 2 to 3 seconds; the "none"
  motion mode has no openings at all.
- **Skills uses Kumeyuri and Contact uses Magatsumi**, at the owner's request: Magatsumi is always the last blade, on every
  page. `bladeNames` in `src/content/sections.ts` holds the order the pages list them in.
- **Section backgrounds are tinted.** Each section mixes 9% of its accent into `canvas`, so the
  cut its sword makes is visible. This is darker than the tint the specification allows for panels.
- **There is no CI/CD section on the site.** The first project entry and a blog post cover it.
- **The project documentation links are left out** until the owner confirms they hold no
  personal information about other people.
