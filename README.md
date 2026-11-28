# Rust Systems Atlas

A static, zero-build field guide to Rust for experienced systems and C++ programmers. Six progressive
stages cover moves and slices, borrowing, `Result`, traits and iterators, smart pointers, and
lifetimes and concurrency. The 48 lessons are graded Beginner, Intermediate, and Advanced. Each is a
four-part loop: mental model, a real compiler failure and its fix, a constraint drill with a hidden
hint, and mastery controls.

- **48 lessons** across 6 stages and 3 levels, 8 lessons per stage.
- **Real `rustc` diagnostics** (`E0502`-style error codes, spans, help text) paired with idiomatic fixes.
- **Search** across titles, mental models, error codes, and drills.
- **Stage, track, level, and mastery filters.**
- **Local progress**: mastery marks and one note per lesson in `localStorage`; JSON export and a
  confirmed reset.
- **Dark/light editorial theme** that respects `prefers-color-scheme` and is saved per browser.
- No accounts, no analytics, no backend, no build step.

## Files

| File | Role |
| --- | --- |
| `index.html` | Semantic shell: masthead, progress strip, toolbar, dialog, toast. |
| `style.css` | Theme tokens, editorial typography, card and code styling, responsive rules. |
| `script.js` | Fetch + fallback, rendering, search/filtering, persistence, clipboard, Playground links. |
| `curriculum.json` | Canonical lesson dataset (metadata + 48 lessons). |

`script.js` contains a generated copy of `curriculum.json` between `/*__FALLBACK_START__*/` and
`/*__FALLBACK_END__*/`. That is why the app still works when `index.html` is opened straight from
disk, where browsers block `fetch()`, or before the JSON request resolves. If the two ever diverge,
the JSON wins when served over HTTP.

## Run locally

Any static server works:

```bash
cd rust-systems-atlas
python3 -m http.server 8000
# open http://localhost:8000
```

Opening `index.html` directly (`file://`) also works, using the built-in curriculum; the progress
strip will note that the built-in copy is active. Clipboard copy falls back to `execCommand` when the
async Clipboard API is unavailable on `file://`.

## Deploy

The folder is the deployable artifact; all paths are relative, so it works at a domain root or under
a project subpath.

- **GitHub Pages** — push the four files to a repository, then Settings → Pages → Deploy from a
  branch → root. No workflow, build command, or `.nojekyll` needed.
- **Cloudflare Pages** — framework preset “None”, build command empty, output directory `/`.

Tailwind's Play CDN is loaded as a progressive enhancement only. Every critical style is in
`style.css`, so the site renders correctly if that request is blocked or fails.

## Editing the curriculum

1. Edit `curriculum.json`.
2. Regenerate the inline fallback, or the `file://` build will show stale lessons:

```bash
node -e '
const fs = require("fs");
const json = fs.readFileSync("curriculum.json", "utf8");
JSON.parse(json);
let js = fs.readFileSync("script.js", "utf8");
const marker = /\/\*__FALLBACK_START__\*\/[\s\S]*?\/\*__FALLBACK_END__\*\//;
js = js.replace(marker, () => "/*__FALLBACK_START__*/\nconst FALLBACK_CURRICULUM = " + json.trim() + ";\n/*__FALLBACK_END__*/");
fs.writeFileSync("script.js", js);
'
```

Lesson schema: `id` (slug, used as the hash anchor), `stage` (1–6), `stage_title`, `track`, `level`
(`Beginner` | `Intermediate` | `Advanced`), `title`, `duration_minutes`, `mental_model`,
`broken_code`, `compiler_error`, `why_it_fails`, `fixed_code`, `drill_prompt`, `drill_hint`. Keep
`id` unique and URL-safe. Levels follow the stage: 1–2 Beginner, 3–4 Intermediate, 5–6 Advanced.

## Storage

- `rsa.progress.v1` — `{ schema, updated_at, status: { [id]: 1 | 2 }, notes: { [id]: string } }`.
  Status `0` is omitted; `1` is Compiles, `2` is Can Explain.
- `rsa.theme` — `"dark"` or `"light"`.

Export produces `rust-systems-atlas-progress-YYYY-MM-DD.json` with per-lesson mastery keys and notes.
Reset removes both status and notes after confirmation.

## Verification performed

- Schema audit: 48 unique slugs, eight lessons per stage, 16 per level, every required field present,
  every lesson cites an `error[EXXXX]` code, no duplicated code blocks.
- Headless Chrome interaction suite: search by error code and concept, stage/track/level/mastery
  filtering, empty state, mastery cycling, note persistence, copy feedback, theme persistence, hash
  deep links, reset dialog, export payload (including level), and zero runtime exceptions.
- Layout checks at 1440 px, 820 px, and 390 px with zero horizontal page overflow; screenshots for
  both themes.
- `file://` smoke test: 48 cards render from the inline fallback with the expected notice.
