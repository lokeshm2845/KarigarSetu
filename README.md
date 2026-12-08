# KarigarSetu

**Every gram of gold, agreed by both sides.** An agentic AI ledger for gold job-work between jewellers and karigars.

Tech4Bharat · GAVS 2026 · Theme: **Jeweltech** · Problem Statement **2.2**: *Gold given to karigars for job-work is tracked on trust, and disputes follow* (Agentic AI) · Team **victoryverse**

**▶ Live app:** https://karigarsetu-bhj1.onrender.com · [Guided demo](https://karigarsetu-bhj1.onrender.com/#/live?autoplay) · [Jeweller console](https://karigarsetu-bhj1.onrender.com/#/console) · [Karigar app](https://karigarsetu-bhj1.onrender.com/#/karigar/K01)  
<sub>Hosted on Render's free plan: the first visit after it has been idle takes about 30 seconds.</sub>

> ⚠️ **All data in this repository is simulated.** The jeweller and karigars are fictional, and the numbers come from a seeded synthetic dataset (`data/generate_dummy_data.py`, seed 42). They are not field results.

---

## The problem

Jewellers give gold to karigars (artisan goldsmiths) by weight and get finished pieces back after an agreed wastage. Today this is tracked in notebooks and on slips, wastage is agreed verbally, deadlines are chased by phone, and accounts are only squared up at month end. The result is unexplained gold losses, disputes, missed wedding dates, and karigars waiting weeks to be paid.

## The solution

One **two-party gold ledger** that both sides confirm, kept by **seven AI agents**, and used the way the trade already works: WhatsApp-style chat and voice notes in **11 Indian languages**: English, Hindi, Kannada, Marathi, Gujarati, Rajasthani (Marwari), Telugu, Tamil, Bengali, Punjabi and Malayalam, on any phone.

| Agent | What it does | Code |
|---|---|---|
| Intake | Turns a voice note or text ("Ravi ge 42.350 gram 22 carat haar, 20 December", "ರವಿ ಗೆ ೪೨.೩೫೦ ಗ್ರಾಂ…", "రవికి ౪౨.౩౫౦ గ్రాములు…", "ਮਹੇਸ਼ ਨੂੰ ੧੦.੫੦੦ ਗ੍ਰਾਮ…") into a structured entry. Understands tola/bhori, hallmark codes (916/750), digits and month names in 8 Indian scripts, and local item names. Asks a follow-up when something is missing. Optional Lyzr fallback. | `app/agents/intake.py` |
| Consent | Sends each entry to the other party **in their language** and understands replies such as ಸರಿ, हाँ, होय, હા, సరే, சரி, হ্যাঁ, ਹਾਂ, ശരി, OK, or ಇಲ್ಲ / नहीं / না. | `app/agents/consent.py` |
| Wastage Guard | Checks every return against the agreed wastage and the karigar's own history, and flags it straight away. | `app/agents/wastage_guard.py` |
| Deadline | Predicts the finish date from the karigar's real speed and warns early when a wedding-date order is at risk. | `app/agents/deadline.py` |
| Settlement | Drafts the gold balance and labour settlement on delivery, plus a UPI payment request. Both parties must approve it. | `app/agents/settlement.py` |
| Refinery Recon | Matches pure gold recovered from workshop scrap against what the ledger expects. | `app/agents/refinery.py` |
| Trust Profile | Builds a verifiable work passport for each karigar (on-time rate, wastage accuracy) that the karigar owns. | `app/agents/trust_profile.py` |
| + Copilot | Answers the jeweller's questions in plain language ("gold with Ravi?", "which orders are at risk?") from the confirmed ledger. | `app/agents/copilot.py` |

**The ledger** (`app/ledger.py`): every entry is a pending proposal until **both** jeweller and karigar approve it. Approved entries are appended to a SHA-256 hash chain, so any later edit breaks the chain and `verify()` reports where. SQLite triggers also block UPDATE/DELETE on the chain.

**People decide.** Agents flag problems and draft settlements; nothing is settled without both approvals, and the AI never assigns blame.

## What you can try in the prototype

Open http://127.0.0.1:8000 after starting the server.

| Screen | URL | What it shows |
|---|---|---|
| Landing | `/#/` | The idea, the seven agents, headline simulated results |
| **Live split demo** | `/#/live` | Jeweller phone + karigar phone + shared ledger side by side. Press **Play guided demo** for an 8-step captioned walkthrough (issue → Kannada consent → lock → return → wastage check → settlement + UPI → trust passport → tamper test). Add `?autoplay` to start it automatically. |
| Jeweller console | `/#/console` | KPIs, alerts with one-click actions, pending confirmations, live activity feed, orders with ledger timeline, karigars, analytics, ledger verify + tamper test, refinery reconciliation, WhatsApp panel with voice input, Copilot |
| Karigar app | `/#/karigar/K01` | Mobile chat in the karigar's language (11 to choose from) with one-tap ಸರಿ / ಇಲ್ಲ, voice input, read-aloud, his own account and trust passport |
| Trust passport | `/#/passport/K01` | Printable, verifiable work record |

Everything is **real time**: the server pushes events over Server-Sent Events (`/api/stream`), so a message typed on one screen appears on every other open screen instantly. Data is persisted in SQLite (`data/karigarsetu.db`) and survives restarts.

## Architecture

```
 Jeweller (web console / WhatsApp)      Karigar (phone app / WhatsApp)
        │ voice · text                          │ voice · text · one-tap ಸರಿ
        ▼                                       ▼
 ┌──────────────────────── FastAPI (app/main.py) ─────────────────────────┐
 │  REST API  ·  Server-Sent Events /api/stream  ·  static web app (web/) │
 └───────────────────────────────┬────────────────────────────────────────┘
                                 ▼
                 Orchestrator (app/orchestrator.py) ──► Event bus (app/events.py)
                                 │
   Intake · Consent · Wastage Guard · Deadline · Settlement · Refinery · Trust · Copilot
                                 │                      │
                                 ▼                      └─► i18n replies kn / hi / en (app/i18n.py)
     Two-party, SHA-256 hash-chained ledger + alerts + messages (app/ledger.py, SQLite WAL)
                                 │
                     Optional: Lyzr agent (Intake fallback, Copilot)
```

Production plan: PostgreSQL, WhatsApp Business Cloud API, Indian-language speech-to-text (Bhashini / IndicWhisper) in front of the Intake Agent, and a karigar-consented data share with NBFC partners.

## Quick start

Requires Python 3.10+.

```bash
pip install -r requirements.txt
uvicorn app.main:app --reload           # open http://127.0.0.1:8000
```

On first start the simulated dataset is loaded and shifted so its history ends **today** (some orders are still with karigars). Override with `DEMO_TODAY=2026-12-15`. Reset the demo data from the **Reset data** button on `/#/live`, or `POST /api/demo/reset`.

Voice input and read-aloud use the browser's Web Speech API: use Chrome or Edge.

### Languages

| Code | Language | Script | Voice input |
|---|---|---|---|
| en | English | Latin | en-IN |
| hi | Hindi | Devanagari | hi-IN |
| kn | Kannada | Kannada | kn-IN |
| mr | Marathi | Devanagari | mr-IN |
| gu | Gujarati | Gujarati | gu-IN |
| raj | Rajasthani (Marwari) | Devanagari | hi-IN (no dedicated browser model yet) |
| te | Telugu | Telugu | te-IN |
| ta | Tamil | Tamil | ta-IN |
| bn | Bengali | Bengali | bn-IN |
| pa | Punjabi | Gurmukhi | pa-IN |
| ml | Malayalam | Malayalam | ml-IN |

In the demo, the 12 fictional karigars of a Karnataka workshop use different languages (Kannada, Telugu, Marathi, Hindi, Tamil, Rajasthani, Malayalam, Gujarati, Bengali, Punjabi), as migrant karigars commonly do. Any karigar can switch language from the dropdown in their app. **All translations are first drafts and must be reviewed by native speakers before real use.** Adding a language means one entry in `LANGS`, `ITEM_NAMES` and each template in `app/i18n.py`, plus the UI labels in `web/app.js`.

### Deploy (free)

**Render (recommended).** The repo includes `render.yaml` and a `Procfile`. On [Render](https://render.com): **New + → Blueprint → select this repo**. Render runs one long-lived server, so live updates use Server-Sent Events and every screen shares one ledger. Any host that runs `uvicorn app.main:app --host 0.0.0.0 --port $PORT` works the same way (Railway, Fly.io, a VM).

**Vercel.** The repo includes `vercel.json` and `api/index.py`. On [Vercel](https://vercel.com): **Add New → Project → import this repo → Deploy** (no settings to change; Framework Preset "Other"). Or with the CLI: `npm i -g vercel`, then `vercel --prod` in this folder. On Vercel the app detects the `VERCEL` environment variable and:

- keeps the SQLite ledger in `/tmp` (the only writable folder), seeded fresh on each cold start;
- switches live updates from Server-Sent Events to polling `/api/events` every 1.5 s.

Vercel may run more than one instance, and each instance has its own `/tmp` ledger, so two screens can occasionally see different data. For judging and the demo video, Render (or a local run) is the most reliable. A production version would use PostgreSQL, shared by all instances.

### Command-line demo of one order

```bash
python scripts/run_demo.py
```

### Evaluate on the simulated dataset

```bash
python scripts/evaluate.py      # writes data/results.json
```

| Measure (SIMULATED) | Notebook today | With KarigarSetu |
|---|---|---|
| Wastage anomalies caught at return (15 seeded) | found only at month end | **14 of 15**, 0 false flags |
| Late orders warned 3+ days ahead | not tracked | **12 of 18** (11 false alarms) |
| Average karigar wait for payment after delivery | 22.1 days | **2.1 days** (modelled) |
| Voice-note transcripts parsed without a follow-up | n/a | **113 of 120 (94%)** |

The simulated dataset has 1 fictional jeweller, 12 karigars and 186 orders (4.19 kg of gold issued over three months). Baseline: 3.6 g of gold lost above agreed wastage (≈ ₹26,700 at an assumed ₹7,400/g), and 18 late orders (9.7%), 5 of them tied to a customer occasion. The 7 transcripts the Intake Agent could not parse are the deliberately noisy ones; for each, it asks a follow-up question instead of guessing.

### Tests

```bash
python -m unittest discover -s tests -v      # 23 tests
```

## API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/stream` | Server-Sent Events: `message`, `pending`, `ledger`, `alert`, `refresh`, `reset` |
| GET | `/api/summary` | KPIs and ledger integrity |
| GET | `/api/orders`, `/api/orders/{id}` | Orders projected from the ledger, with timeline and deadline forecast |
| GET | `/api/alerts` | Wastage and deadline alerts |
| GET | `/api/karigars`, `/api/karigars/{id}` | Karigars with trust profiles; one karigar's account |
| GET | `/api/passport/{id}` | Verifiable trust passport |
| GET | `/api/messages/{thread}` | Chat thread (`J01` or a karigar id), in the reader's language |
| GET | `/api/ledger`, `/api/ledger/verify` | Hash-chained entries, chain check |
| POST | `/api/ledger/tamper-test` | Edits one entry in an in-memory copy and shows the break (real ledger untouched) |
| GET | `/api/analytics` | Charts data and evaluation results |
| POST | `/api/message` | `{role, sender_id, text}`: a message into the Intake Agent |
| POST | `/api/reply` | `{party, pending_id, text}`: a confirmation reply to the Consent Agent |
| POST | `/api/copilot` | `{question}`: Copilot answer |
| POST | `/api/lang` | `{karigar_id, lang}`: switch a karigar's language (kn / hi / en) |
| POST | `/api/orders/{id}/accept-wastage` | Jeweller accepts a reviewed flag and drafts the settlement |
| POST | `/api/refinery/reconcile` | `{recovered_pure_g}`: Refinery Recon Agent |
| POST | `/api/daily-check` | Runs the Deadline Agent over open orders |
| POST | `/api/demo/reset` | Re-seeds the simulated data |

Interactive docs: http://127.0.0.1:8000/docs

## Optional: Lyzr agent

Set `LYZR_API_KEY` and `LYZR_AGENT_ID` as environment variables (see `.env.example`). When the rule-based Intake Agent leaves fields missing, the message is sent to your Lyzr agent with the extraction prompt in `app/agents/lyzr_client.py`; the Copilot also uses it for open questions. Without keys, everything runs offline.

## Repository layout

```
app/
  agents/          seven agents + Copilot + optional Lyzr client
  ledger.py        two-party, append-only, hash-chained ledger (+ alerts, messages, meta)
  orchestrator.py  routes messages through agents and the ledger, emits live events
  events.py        in-process event bus (Server-Sent Events, or polling on Vercel)
  i18n.py          reply templates in 11 languages
  names.py         karigar names in 8 Indian scripts for voice input
  state.py         projects order state from ledger entries
  seed.py          loads the simulated dataset (date-shifted) into the ledger
  main.py          FastAPI app
api/index.py       Vercel entrypoint (vercel.json routes every path here)
web/               single-page app (index.html, app.css, app.js), no build step
data/              simulated dataset generator, dataset, evaluation results
scripts/           run_demo.py, evaluate.py
docs/              demo video script, survey kit
tests/             unit and flow tests
```

## Roadmap

1. Field visits with jewellers and karigars to replace every simulated number.
2. Connect the WhatsApp Business Cloud API and Indian-language speech-to-text.
3. Pilot with one jeweller and their karigars through a wedding season.
4. With karigar consent, share verified work history with an NBFC partner for working-capital loans.

## Team

**Team victoryverse**, built for Tech4Bharat, GAVS 2026.

| Member | Role |
|---|---|
| Lokesh Magare | Team lead |
| Parth Bhoi | Member |

Contact: lokeshmagare866@gmail.com
