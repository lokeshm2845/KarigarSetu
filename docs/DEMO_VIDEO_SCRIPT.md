# KarigarSetu · Demo video script (3–4 minutes)

Target length: **3:30**. Record at 1920×1080. Upload to YouTube as **Public** (or Unlisted if the form accepts it; the form asks for a public URL).

## Before you record

1. Start the app: `uvicorn app.main:app` and open `http://127.0.0.1:8000` in **Chrome or Edge**.
2. Open `/#/live` and press **↺ Reset data** so the demo starts clean.
3. Browser zoom 90–100%, hide bookmarks bar, full screen (F11).
4. Recorder: OBS Studio (free), Xbox Game Bar (`Win + Alt + R`), or Loom. Record system audio off, microphone on.
5. Keep this script open on a second screen or phone. Speak slowly; you can re-record each scene separately and join them.

## Scene plan

| Time | Screen | What you do | What you say (voiceover) |
|---|---|---|---|
| 0:00–0:20 | Landing `/#/` | Slow scroll from headline to the seven agents | "In India's jewellery trade, gold worth lakhs is handed to karigars every day for job-work, tracked in notebooks and on trust. When the piece comes back lighter than expected, nobody can prove what was agreed. Disputes follow. We built KarigarSetu." |
| 0:20–0:35 | Landing | Hover the "How one order flows" card | "KarigarSetu is a two-party gold ledger kept by seven AI agents. It works the way the trade already works: a WhatsApp message or a voice note, in Kannada, Hindi or English." |
| 0:35–2:05 | Live demo `/#/live` | Press **▶ Play guided demo** and let it run. Captions appear at the bottom. | Talk over each step as it happens:<br>1. "The owner gives Ravi 42.350 grams of 22-carat gold for a haar, and just says it."<br>2. "The Intake Agent understands it. But nothing is recorded yet. Ravi gets the request in Kannada on his own phone."<br>3. "Ravi taps Sari. Only now, with both sides agreeing, is the entry locked into a hash-chained ledger. The Deadline Agent already warns this haar may finish late, based on Ravi's real speed."<br>4. "When Ravi returns the piece and the scrap, he says it in his own words."<br>5. "The owner confirms. The Wastage Guard compares the loss with the agreed three percent and Ravi's own history."<br>6. "The Settlement Agent drafts the gold balance and labour. Both approve, and a UPI request goes out the same day, not at month end."<br>7. "Ravi's work passport updates. It is his record, which he can show any jeweller or lender."<br>8. "And if anyone quietly edits a past entry, even one gram, the chain breaks and we know exactly where." |
| 2:05–2:40 | Console `/#/console` | Show KPIs, click a wastage alert → **Open**, show the order timeline with hashes; close; open **Analytics** | "The jeweller's console shows how much gold is with each karigar right now, every alert, and every order's full timeline. On our simulated dataset, the agents caught 14 of 15 excess-wastage returns and cut the karigar's payment wait from 22 days to about 2." |
| 2:40–3:00 | Console right panel **Copilot** | Click "Gold with Ravi", then "Which orders are at risk?" | "The owner can simply ask: how much gold is with Ravi? Which orders are at risk? The Copilot answers from the confirmed ledger." |
| 3:00–3:15 | Karigar app `/#/karigar/K11` | Show the Bengali chat, tap **আমার হিসাব** (account), then change the language dropdown to Tamil, Telugu, Gujarati | "Karigars get the same truth in their own language. Eleven Indian languages today: what gold they hold, what they are owed, and a trust score they own." |
| 3:15–3:30 | Landing or a title card | — | "KarigarSetu: every gram of gold, agreed by both sides. Built on FastAPI, a hash-chained ledger, and agents that run on any phone. Team victoryverse, Tech4Bharat 2026. Thank you." |

## Optional live voice moment (adds wow, ~15 s)

In the console WhatsApp panel, click 🎙, say: *"Imran ko do tola bais carat chain dena hai, twenty December tak"*, send it, then open `/#/karigar/K05` and show the Hindi confirmation arriving. (Voice recognition quality depends on the browser and microphone; rehearse once.)

## Honesty lines to keep in the video

- Say "simulated data" once when you mention any number.
- Do not claim pilots, partners or users that do not exist yet.

## YouTube upload checklist

- Title: `KarigarSetu – Agentic AI gold job-work ledger | Tech4Bharat 2026 | Team victoryverse`
- Description: one-line pitch, GitHub link, "All data is simulated", timestamps (0:00 Problem, 0:35 Live demo, 2:05 Console, 2:40 Copilot, 3:00 Karigar app).
- Visibility: **Public**. Copy the `https://youtu.be/...` link into the form.
