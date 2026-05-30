# Claude Design prompt — New hand-off request composer

> Paste into Claude Design to generate the UI. After it's generated, hand me the
> fetch instruction and I'll implement it + wire the backend (insert into
> `handoff`, route it into the inbox + create notifications).
>
> **Why it's needed:** the Command Palette has a "New hand-off request" quick
> action and tasks need a way to start a hand-off, but only the *inbox*
> (`Orbit Hand-off Inbox.html`) is designed — there's no **compose** surface.

---

Design **"Orbit — New hand-off request"** in the Orbit design system. Match
`Orbit Hand-off Inbox.html` and the task slide-over: same chrome, a centered modal
or right slide-over on a dim scrim, `--sh-overlay`, Inter, deep-indigo accent,
8px radii, **light + dark**. Use only existing Orbit tokens/components (`.btn`,
the `.dd` dropdown/menu, `.dept` chips, the `.fedge` flow arrow, `.badge`/`.gate`).

A focused composer opened from the ⌘K "New hand-off request" action or from a task.
Fields, top to bottom:

- **Header:** "New hand-off request" + a one-line subtitle, and a close (×).
- **Routing row, shown visually as From → To:** *From department* (prefilled with
  the user's current department, as a `.dept` chip) → the `.fedge` arrow → *To
  department* (a `.dd` dropdown listing departments with their color swatches).
- **Type** segmented control: **Hand-off** vs **Approval gate** (reuse the
  `handoff_kind` distinction — show a tiny helper line explaining the difference).
- **Linked task** (optional): a searchable picker showing task **key + title**
  (mono key like `TOOLX-12`), so the request can attach to upstream work.
- **Title** (single line) and **Note** (textarea, markdown-ok).
- **Footer:** secondary **Cancel** + primary **Send request** (with an
  `arrow-right` icon). Show a subtle "goes to {To dept}'s inbox" confirmation hint.

Include an empty/default state and a filled example (IT → Security, type Approval
gate, linked `TOOLX-12`). Light + dark, Orbit tokens only, CSS scoped under a
`.scr-*` root class.
