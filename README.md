# Waypoint Databook

A faceted **document library** for a stage-gate route-launch program — browse,
filter and search a controlled set of project documents, each with its full
metadata card. Vanilla JavaScript, no framework, no build.

**Live demo:** https://waypoint-databook-gsouki.vercel.app

> **This is a portfolio piece.** *Alturia Airways* is a fictional airline and
> every document in it is invented. No real client data is present. The
> engineering is real work; the content is not.

Companion to **[Waypoint Flow](https://waypoint-flow-gsouki.vercel.app)**, the
interactive process chart for the same fictional program.

---

## What it does

- **A faceted filter rail** — filter by category, area, stage, source, type and
  status; each value shows its live count, and areas carry their own colour.
- **A sortable document table** — click any column to sort; click a row to open
  a full metadata panel (code, revision, dates, areas, tags, notes…).
- **Search** across title, code and notes, all terms in any order.
- **Export CSV** of the current view.
- **Responsive** — the table collapses to cards on a phone, the filter rail
  becomes a drawer.

---

## How it was built

In the real product this is a small CRUD app: it authenticated a user and read
its documents from a hosted Postgres database at runtime, with file storage
behind each document. For this **login-free, read-only portfolio demo** the same
component runs unchanged against a tiny stand-in:

- `data.js` holds the (fictional) documents and the filter vocabulary as static
  arrays.
- `demo-backend.js` implements just the slice of the database client the
  component calls — the document/vocabulary reads, an always-signed-in session,
  and a storage layer that hands back one bundled placeholder PDF — so the login
  screen is skipped and no server is needed.
- Because there is a real file behind every document (`test-version.pdf`,
  shared by all of them), **Open, Download, Preview and Print all work** — the
  same code paths the product used against live storage, pointed at a static
  file instead.
- The component itself (`databook.js`) is the real one, with its write actions
  (upload, edit, delete) hidden in read-only mode.

This is a clean way to show a data-driven app in a portfolio without standing up
a backend or exposing any credentials.

---

## Running it

Open `index.html` — no server needed. Or serve the folder:

```bash
python3 -m http.server 8080
# then open http://127.0.0.1:8080
```

| File | What it is |
|---|---|
| `index.html` | Minimal host page. |
| `databook.js` | The component. Self-contained, no dependencies. |
| `data.js` | Static demo documents + filter vocabulary. |
| `demo-backend.js` | Tiny stand-in for the live database + storage (read-only). |
| `test-version.pdf` | The single placeholder file every document opens. |
| `config.js`, `logo.js` | Demo config and a neutral wordmark. |
| `deploy.py` | One-file static deploy to Vercel (standard library only). |

---

## Stack

Vanilla JavaScript, no framework and no build. In production the data layer was
Postgres with row-level security; here it is a static stand-in.

> The comment prose in `databook.js` is being translated from the original
> Portuguese; some of it is still in Portuguese as of this writing.
