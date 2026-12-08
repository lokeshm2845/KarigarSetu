/* KarigarSetu front end: landing, jeweller console, karigar app, live split demo, trust passport.
   Plain JS, no build step. Talks to the FastAPI backend and listens to /api/stream for live updates. */
"use strict";

// ------------------------------------------------------------------ utilities
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const g3 = (x) => Number(x || 0).toFixed(3);
const inr = (x) => "₹" + Math.round(x || 0).toLocaleString("en-IN");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const fmtD = (iso) => { if (!iso) return "–"; const d = new Date(iso + "T00:00:00"); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
const fmtT = (iso) => { if (!iso) return ""; const d = new Date(iso); return isNaN(d) ? "" : d.toTimeString().slice(0, 5); };
const addDays = (iso, n) => { const d = new Date(iso + "T00:00:00"); d.setDate(d.getDate() + n); return d; };
const spoken = (d) => `${d.getDate()} ${MONTHS_LONG[d.getMonth()]}`;
const COLORS = ["#A3402A", "#2F5D8A", "#2F7D4F", "#8A6214", "#6B4C9A", "#B7791F", "#1F3B33", "#C25A3F", "#4A6FA5", "#7A6456", "#3E7C6B", "#9C4F2E"];
const avatarColor = (id) => COLORS[(parseInt(String(id).replace(/\D/g, ""), 10) || 0) % COLORS.length];

async function api(path, body) {
  const opt = body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
  const r = await fetch(path, opt);
  if (!r.ok) { const t = await r.text(); throw new Error(t || r.statusText); }
  return r.json();
}
function toast(msg, kind = "") {
  const el = document.createElement("div");
  el.className = "toast " + kind; el.textContent = msg;
  $("#toasts").appendChild(el);
  setTimeout(() => el.remove(), 3800);
}

const LOGO = `<span class="logo-mark"><svg viewBox="0 0 24 24" fill="none"><path d="M3.5 15c3.5-7 13.5-7 17 0" stroke="#2A1A14" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="8.5" r="2.4" fill="#2A1A14"/><path d="M6 18.5h12" stroke="#2A1A14" stroke-width="2" stroke-linecap="round"/></svg></span>`;

const AGENTS = [
  { k: "intake", ic: "🎙️", n: "Intake", d: "Reads voice/text in 11 Indian languages and scripts; asks when something is missing." },
  { k: "consent", ic: "🤝", n: "Consent", d: "Nothing is recorded until the other side says ಸರಿ / हाँ / సరే / சரி / হ্যাঁ." },
  { k: "wastage", ic: "⚖️", n: "Wastage Guard", d: "Compares loss with the agreed wastage and the karigar's own history." },
  { k: "deadline", ic: "⏳", n: "Deadline", d: "Predicts late orders from each karigar's real speed." },
  { k: "settlement", ic: "💸", n: "Settlement", d: "Drafts gold balance + labour, sends a UPI request." },
  { k: "refinery", ic: "🔥", n: "Refinery Recon", d: "Checks refinery recovery against scrap in the ledger." },
  { k: "trust", ic: "🪪", n: "Trust Profile", d: "Gives every karigar a verifiable work passport." },
];

// ------------------------------------------------------------------ language for the karigar app
const L = {
  en: { chat: "Chat", account: "My account", passport: "Passport", yes: "Yes, correct", no: "No", yesWord: "OK", noWord: "No",
    goldHeld: "Gold with you", open: "Open orders", earned: "Earned so far", due: "Awaiting payment", type: "Type or speak…",
    confirmed: "You confirmed · waiting for the other side", locked: "Locked in the ledger", closed: "Closed", orders: "My orders",
    score: "Trust score", ordersDone: "orders completed", ontime: "on time", listen: "Listen", over: "over agreed wastage",
    st: { WITH_KARIGAR: "With you", RETURNED: "Returned", SETTLED: "Settled" }, due_on: "due", lang: "Language",
    passNote: "This record belongs to you. Any jeweller or lender can verify it against the ledger hash." },
  kn: { chat: "ಚಾಟ್", account: "ನನ್ನ ಖಾತೆ", passport: "ಪಾಸ್‌ಪೋರ್ಟ್", yes: "ಸರಿ", no: "ಇಲ್ಲ", yesWord: "ಸರಿ", noWord: "ಇಲ್ಲ",
    goldHeld: "ನಿಮ್ಮ ಬಳಿ ಇರುವ ಚಿನ್ನ", open: "ಬಾಕಿ ಆರ್ಡರ್", earned: "ಇಲ್ಲಿಯವರೆಗಿನ ಗಳಿಕೆ", due: "ಬರಬೇಕಾದ ಹಣ", type: "ಟೈಪ್ ಮಾಡಿ ಅಥವಾ ಮಾತನಾಡಿ…",
    confirmed: "ನೀವು ಖಚಿತಪಡಿಸಿದ್ದೀರಿ · ಇನ್ನೊಬ್ಬರಿಗಾಗಿ ಕಾಯಲಾಗುತ್ತಿದೆ", locked: "ಲೆಡ್ಜರ್‌ನಲ್ಲಿ ಲಾಕ್ ಆಗಿದೆ", closed: "ಮುಗಿದಿದೆ", orders: "ನನ್ನ ಆರ್ಡರ್‌ಗಳು",
    score: "ನಂಬಿಕೆ ಅಂಕ", ordersDone: "ಆರ್ಡರ್ ಪೂರ್ಣ", ontime: "ಸಮಯಕ್ಕೆ", listen: "ಕೇಳಿ", over: "ಒಪ್ಪಿದ ವೇಸ್ಟೇಜ್‌ಗಿಂತ ಹೆಚ್ಚು",
    st: { WITH_KARIGAR: "ನಿಮ್ಮ ಬಳಿ", RETURNED: "ಹಿಂತಿರುಗಿಸಲಾಗಿದೆ", SETTLED: "ಲೆಕ್ಕ ಮುಗಿದಿದೆ" }, due_on: "ಕೊನೆಯ ದಿನ", lang: "ಭಾಷೆ",
    passNote: "ಈ ದಾಖಲೆ ನಿಮ್ಮದು. ಯಾವುದೇ ಜ್ಯುವೆಲ್ಲರ್ ಅಥವಾ ಸಾಲದಾತರು ಲೆಡ್ಜರ್ ಹ್ಯಾಶ್ ಮೂಲಕ ಪರಿಶೀಲಿಸಬಹುದು." },
  hi: { chat: "चैट", account: "मेरा खाता", passport: "पासपोर्ट", yes: "हाँ, सही", no: "नहीं", yesWord: "हाँ", noWord: "नहीं",
    goldHeld: "आपके पास सोना", open: "चालू ऑर्डर", earned: "अब तक कमाई", due: "बकाया भुगतान", type: "लिखें या बोलें…",
    confirmed: "आपने पुष्टि की · दूसरी तरफ़ का इंतज़ार", locked: "लेजर में लॉक", closed: "बंद", orders: "मेरे ऑर्डर",
    score: "भरोसा अंक", ordersDone: "ऑर्डर पूरे", ontime: "समय पर", listen: "सुनें", over: "तय वेस्टेज से ज़्यादा",
    st: { WITH_KARIGAR: "आपके पास", RETURNED: "वापस किया", SETTLED: "हिसाब पूरा" }, due_on: "आख़िरी तारीख़", lang: "भाषा",
    passNote: "यह रिकॉर्ड आपका है। कोई भी ज्वेलर या लोन देने वाला इसे लेजर हैश से जाँच सकता है।" },
};
const ITEM = {
  kn: { chain: "ಸರ", bangle: "ಬಳೆ", ring: "ಉಂಗುರ", haar: "ಹಾರ", mangalsutra: "ತಾಳಿ", jhumka: "ಜುಮ್ಕಿ" },
  hi: { chain: "चेन", bangle: "कंगन", ring: "अंगूठी", haar: "हार", mangalsutra: "मंगलसूत्र", jhumka: "झुमका" },
};
const itemName = (it, lang) => (ITEM[lang] && ITEM[lang][it]) || (it ? it[0].toUpperCase() + it.slice(1) : "");
const VOICE = { en: "en-IN", hi: "hi-IN", kn: "kn-IN", mr: "mr-IN", gu: "gu-IN", raj: "hi-IN", te: "te-IN", ta: "ta-IN", bn: "bn-IN", pa: "pa-IN", ml: "ml-IN" };
const LANG_LABEL = { en: "English", hi: "हिंदी", kn: "ಕನ್ನಡ", mr: "मराठी", gu: "ગુજરાતી", raj: "राजस्थानी", te: "తెలుగు", ta: "தமிழ்", bn: "বাংলা", pa: "ਪੰਜਾਬੀ", ml: "മലയാളം" };
const LANG_EN = { en: "English", hi: "Hindi", kn: "Kannada", mr: "Marathi", gu: "Gujarati", raj: "Rajasthani", te: "Telugu", ta: "Tamil", bn: "Bengali", pa: "Punjabi", ml: "Malayalam" };
const lx = (chat, account, passport, yes, no, yesWord, noWord, goldHeld, open, earned, due, type, confirmed, locked, closed, orders, score, ordersDone, ontime, listen, over, st, due_on, lang, passNote) =>
  ({ chat, account, passport, yes, no, yesWord, noWord, goldHeld, open, earned, due, type, confirmed, locked, closed, orders, score, ordersDone, ontime, listen, over,
     st: { WITH_KARIGAR: st[0], RETURNED: st[1], SETTLED: st[2] }, due_on, lang, passNote });
Object.assign(L, {
  mr: lx("चॅट", "माझे खाते", "पासपोर्ट", "हो, बरोबर", "नाही", "हो", "नाही", "तुमच्याकडील सोने", "चालू ऑर्डर", "आतापर्यंत कमाई", "येणे बाकी", "लिहा किंवा बोला…",
    "तुम्ही खात्री केली · दुसऱ्या बाजूची वाट", "लेजरमध्ये लॉक", "बंद", "माझ्या ऑर्डर", "विश्वास गुण", "ऑर्डर पूर्ण", "वेळेवर", "ऐका", "ठरलेल्या घटीपेक्षा जास्त",
    ["तुमच्याकडे", "परत केले", "हिशोब पूर्ण"], "शेवटची तारीख", "भाषा", "हा रेकॉर्ड तुमचा आहे. कोणताही सराफ किंवा कर्ज देणारा लेजर हॅशने तपासू शकतो."),
  gu: lx("ચેટ", "મારું ખાતું", "પાસપોર્ટ", "હા, બરાબર", "ના", "હા", "ના", "તમારી પાસેનું સોનું", "ચાલુ ઓર્ડર", "અત્યાર સુધીની કમાણી", "બાકી ચુકવણી", "લખો અથવા બોલો…",
    "તમે ખાતરી કરી · સામેના પક્ષની રાહ", "લેજરમાં લૉક", "બંધ", "મારા ઓર્ડર", "વિશ્વાસ સ્કોર", "ઓર્ડર પૂરા", "સમયસર", "સાંભળો", "નક્કી ઘટ કરતાં વધુ",
    ["તમારી પાસે", "પરત કર્યું", "હિસાબ પૂરો"], "છેલ્લી તારીખ", "ભાષા", "આ રેકોર્ડ તમારો છે. કોઈપણ ઝવેરી કે ધિરાણકર્તા લેજર હેશથી ચકાસી શકે છે."),
  raj: lx("चैट", "म्हारो खातो", "पासपोर्ट", "हां, सही", "ना", "हां", "ना", "थांरै कनै सोनो", "चालू ऑर्डर", "अबार तांई कमाई", "बाकी भुगतान", "लिखो या बोलो…",
    "थे पक्को कर दियो · दूजै री उडीक", "लेजर में लॉक", "बंद", "म्हारा ऑर्डर", "भरोसो अंक", "ऑर्डर पूरा", "टैम पर", "सुणो", "तय छीजत सूं ज्यादा",
    ["थांरै कनै", "पाछो दियो", "हिसाब पूरो"], "आखरी तारीख", "भासा", "ओ रिकॉर्ड थांरो है। कोई भी सुनार या उधार देवणियो लेजर हैश सूं जांच सकै।"),
  te: lx("చాట్", "నా ఖాతా", "పాస్‌పోర్ట్", "సరే", "కాదు", "సరే", "కాదు", "మీ దగ్గర ఉన్న బంగారం", "తెరిచి ఉన్న ఆర్డర్లు", "ఇప్పటివరకు సంపాదన", "రావలసిన డబ్బు", "టైప్ చేయండి లేదా మాట్లాడండి…",
    "మీరు నిర్ధారించారు · అవతలి వారి కోసం వేచి ఉంది", "లెడ్జర్‌లో లాక్ అయింది", "ముగిసింది", "నా ఆర్డర్లు", "నమ్మక స్కోర్", "ఆర్డర్లు పూర్తి", "సమయానికి", "వినండి", "ఒప్పుకున్న తరుగు కంటే ఎక్కువ",
    ["మీ దగ్గర", "తిరిగి ఇచ్చారు", "లెక్క పూర్తి"], "గడువు", "భాష", "ఈ రికార్డు మీది. ఏ నగల వ్యాపారి లేదా రుణదాత అయినా లెడ్జర్ హ్యాష్‌తో ధృవీకరించవచ్చు."),
  ta: lx("அரட்டை", "என் கணக்கு", "பாஸ்போர்ட்", "சரி", "இல்லை", "சரி", "இல்லை", "உங்களிடம் உள்ள தங்கம்", "நடப்பு ஆர்டர்கள்", "இதுவரை சம்பாதித்தது", "வர வேண்டிய பணம்", "தட்டச்சு செய்யவும் அல்லது பேசவும்…",
    "நீங்கள் உறுதிப்படுத்தினீர்கள் · மறுதரப்புக்காக காத்திருக்கிறது", "லெட்ஜரில் பூட்டப்பட்டது", "முடிந்தது", "என் ஆர்டர்கள்", "நம்பிக்கை மதிப்பெண்", "ஆர்டர்கள் முடிந்தன", "நேரத்தில்", "கேளுங்கள்", "ஒப்புக்கொண்ட சேதாரத்தை விட அதிகம்",
    ["உங்களிடம்", "திருப்பித் தரப்பட்டது", "கணக்கு முடிந்தது"], "கடைசி தேதி", "மொழி", "இந்தப் பதிவு உங்களுடையது. எந்த நகைக்கடைக்காரரும் கடன் தருபவரும் லெட்ஜர் ஹாஷ் மூலம் சரிபார்க்கலாம்."),
  bn: lx("চ্যাট", "আমার হিসাব", "পাসপোর্ট", "হ্যাঁ, ঠিক", "না", "হ্যাঁ", "না", "আপনার কাছে সোনা", "চলতি অর্ডার", "এখন পর্যন্ত আয়", "বাকি পাওনা", "লিখুন বা বলুন…",
    "আপনি নিশ্চিত করেছেন · অন্য পক্ষের অপেক্ষা", "লেজারে লক", "বন্ধ", "আমার অর্ডার", "বিশ্বাস স্কোর", "অর্ডার সম্পূর্ণ", "সময়মতো", "শুনুন", "ঠিক করা ঘাটতির বেশি",
    ["আপনার কাছে", "ফেরত দেওয়া", "হিসাব শেষ"], "শেষ তারিখ", "ভাষা", "এই রেকর্ড আপনার। যেকোনো জুয়েলার বা ঋণদাতা লেজার হ্যাশ দিয়ে যাচাই করতে পারেন।"),
  pa: lx("ਚੈਟ", "ਮੇਰਾ ਖਾਤਾ", "ਪਾਸਪੋਰਟ", "ਹਾਂ, ਸਹੀ", "ਨਹੀਂ", "ਹਾਂ", "ਨਹੀਂ", "ਤੁਹਾਡੇ ਕੋਲ ਸੋਨਾ", "ਚਾਲੂ ਆਰਡਰ", "ਹੁਣ ਤੱਕ ਕਮਾਈ", "ਬਕਾਇਆ ਭੁਗਤਾਨ", "ਲਿਖੋ ਜਾਂ ਬੋਲੋ…",
    "ਤੁਸੀਂ ਪੁਸ਼ਟੀ ਕੀਤੀ · ਦੂਜੇ ਪਾਸੇ ਦੀ ਉਡੀਕ", "ਲੈਜਰ ਵਿੱਚ ਲੌਕ", "ਬੰਦ", "ਮੇਰੇ ਆਰਡਰ", "ਭਰੋਸਾ ਅੰਕ", "ਆਰਡਰ ਪੂਰੇ", "ਸਮੇਂ ਸਿਰ", "ਸੁਣੋ", "ਤੈਅ ਘਾਟੇ ਤੋਂ ਵੱਧ",
    ["ਤੁਹਾਡੇ ਕੋਲ", "ਵਾਪਸ ਕੀਤਾ", "ਹਿਸਾਬ ਪੂਰਾ"], "ਆਖਰੀ ਤਾਰੀਖ", "ਭਾਸ਼ਾ", "ਇਹ ਰਿਕਾਰਡ ਤੁਹਾਡਾ ਹੈ। ਕੋਈ ਵੀ ਜਿਊਲਰ ਜਾਂ ਕਰਜ਼ਾ ਦੇਣ ਵਾਲਾ ਲੈਜਰ ਹੈਸ਼ ਨਾਲ ਜਾਂਚ ਸਕਦਾ ਹੈ।"),
  ml: lx("ചാറ്റ്", "എന്റെ അക്കൗണ്ട്", "പാസ്‌പോർട്ട്", "ശരി", "ഇല്ല", "ശരി", "ഇല്ല", "നിങ്ങളുടെ കൈവശമുള്ള സ്വർണം", "തുറന്ന ഓർഡറുകൾ", "ഇതുവരെയുള്ള വരുമാനം", "കിട്ടാനുള്ള തുക", "ടൈപ്പ് ചെയ്യുക അല്ലെങ്കിൽ സംസാരിക്കുക…",
    "നിങ്ങൾ ഉറപ്പാക്കി · മറുപക്ഷത്തിനായി കാത്തിരിക്കുന്നു", "ലെഡ്ജറിൽ ലോക്ക് ചെയ്തു", "അവസാനിച്ചു", "എന്റെ ഓർഡറുകൾ", "വിശ്വാസ സ്കോർ", "ഓർഡറുകൾ പൂർത്തിയായി", "സമയത്ത്", "കേൾക്കുക", "സമ്മതിച്ച പണിക്കുറവിനേക്കാൾ കൂടുതൽ",
    ["നിങ്ങളുടെ കൈവശം", "തിരികെ നൽകി", "കണക്ക് തീർന്നു"], "അവസാന തീയതി", "ഭാഷ", "ഈ രേഖ നിങ്ങളുടേതാണ്. ഏത് ജ്വല്ലറിക്കും വായ്പ നൽകുന്നവർക്കും ലെഡ്ജർ ഹാഷ് ഉപയോഗിച്ച് പരിശോധിക്കാം."),
});
Object.assign(ITEM, {
  mr: { chain: "चेन", bangle: "बांगडी", ring: "अंगठी", haar: "हार", mangalsutra: "मंगळसूत्र", jhumka: "झुमका" },
  gu: { chain: "ચેન", bangle: "બંગડી", ring: "વીંટી", haar: "હાર", mangalsutra: "મંગળસૂત્ર", jhumka: "ઝુમખાં" },
  raj: { chain: "चेन", bangle: "चूड़ी", ring: "बींटी", haar: "हार", mangalsutra: "मंगलसूत्र", jhumka: "झुमको" },
  te: { chain: "గొలుసు", bangle: "గాజు", ring: "ఉంగరం", haar: "హారం", mangalsutra: "మంగళసూత్రం", jhumka: "జుంకీ" },
  ta: { chain: "சங்கிலி", bangle: "வளையல்", ring: "மோதிரம்", haar: "ஆரம்", mangalsutra: "தாலி", jhumka: "ஜிமிக்கி" },
  bn: { chain: "চেন", bangle: "চুড়ি", ring: "আংটি", haar: "হার", mangalsutra: "মঙ্গলসূত্র", jhumka: "ঝুমকো" },
  pa: { chain: "ਚੇਨ", bangle: "ਚੂੜੀ", ring: "ਮੁੰਦਰੀ", haar: "ਹਾਰ", mangalsutra: "ਮੰਗਲਸੂਤਰ", jhumka: "ਝੁਮਕਾ" },
  ml: { chain: "ചെയിൻ", bangle: "വള", ring: "മോതിരം", haar: "നെക്ലേസ്", mangalsutra: "താലി", jhumka: "ജിമിക്കി" },
});
const langOptions = (sel) => Object.keys(LANG_LABEL).map((l) => `<option value="${l}" ${sel === l ? "selected" : ""}>${LANG_LABEL[l]}${l === "en" ? "" : " · " + LANG_EN[l]}</option>`).join("");

// ------------------------------------------------------------------ app state
const S = {
  summary: null, karigars: [], chats: {}, feed: [], live: false, refreshTimer: null, view: null,
  orderFilter: "ALL", orderSearch: "", rail: "chat", jVoice: "en", showClosed: false, demoRunning: false,
};

// ------------------------------------------------------------------ live events (SSE)
function connectStream() {
  if (location.search.includes("nostream")) { S.live = true; return; }   // static screenshots
  fetch("/api/config").then((r) => r.json()).then((c) => (c.realtime === "poll" ? pollEvents() : openSSE()))
    .catch(() => openSSE());
}
// Serverless hosts (Vercel) can't hold a stream open, so there we poll for the same events.
function pollEvents() {
  let after = -1;
  const tick = async () => {
    try {
      const r = await fetch(`/api/events?after=${after}`, { cache: "no-store" });
      const d = await r.json();
      setLive(true);
      if (d.resync) { Object.values(S.chats).flat().forEach((c) => c.reload()); scheduleRefresh(); }
      d.events.forEach((ev) => onEvent(ev));
      after = d.seq;
    } catch (_) { setLive(false); }
    setTimeout(tick, document.hidden ? 6000 : 1500);
  };
  tick();
}
function openSSE() {
  let es;
  const open = () => {
    es = new EventSource("/api/stream");
    es.onopen = () => setLive(true);
    es.onerror = () => setLive(false);
    es.onmessage = (e) => { try { onEvent(JSON.parse(e.data)); } catch (_) { /* ignore */ } };
  };
  open();
}
function setLive(on) {
  S.live = on;
  $$(".js-live").forEach((el) => { el.innerHTML = `<span class="dot ${on ? "live" : "off"}"></span>${on ? "Live" : "Reconnecting…"}`; });
}
function onEvent(ev) {
  const { kind, data } = ev;
  if (kind === "hello") return;
  if (kind === "message") {
    if (data.thread && S.chats[data.thread]) S.chats[data.thread].forEach((c) => c.reload());
    return;
  }
  if (kind === "ledger") pushFeed(`🔒 Entry #${String(data.seq).padStart(4, "0")} locked · ${data.entry_type}`, "ok");
  if (kind === "alert") pushFeed(`${data.kind === "WASTAGE" ? "⚖️" : "⏳"} ${data.message}`, "warn");
  if (kind === "pending") pushFeed(`🤝 Confirmation #${data.pending_id} updated`, "");
  if (kind === "reset") { toast("Demo data reset"); S.feed = []; }
  Object.values(S.chats).flat().forEach((c) => c.reload());
  scheduleRefresh();
}
function pushFeed(text, kind) {
  S.feed.unshift({ text, kind, at: new Date().toTimeString().slice(0, 5) });
  S.feed = S.feed.slice(0, 40);
  const box = $("#feed");
  if (box) box.innerHTML = feedHTML();
}
function feedHTML() {
  if (!S.feed.length) return `<div class="empty">Waiting for activity… send a message from the WhatsApp panel or a karigar's phone.</div>`;
  return S.feed.map((f) => `<div class="feed-item"><span class="tm">${f.at}</span><span>${esc(f.text)}</span></div>`).join("");
}
function scheduleRefresh() {
  clearTimeout(S.refreshTimer);
  S.refreshTimer = setTimeout(() => { if (S.view && S.view.refresh) S.view.refresh(); }, 250);
}

// ------------------------------------------------------------------ voice
function startVoice(lang, onText, btn) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast("Voice input needs Chrome or Edge. You can type instead.", "bad"); return; }
  const rec = new SR();
  rec.lang = VOICE[lang] || "en-IN"; rec.interimResults = true; rec.maxAlternatives = 1;
  btn.classList.add("rec");
  rec.onresult = (e) => onText([...e.results].map((r) => r[0].transcript).join(" "), e.results[e.results.length - 1].isFinal);
  rec.onerror = (e) => toast("Voice: " + e.error, "bad");
  rec.onend = () => btn.classList.remove("rec");
  rec.start();
}
function speak(text, lang) {
  if (!window.speechSynthesis) return toast("Read-aloud is not supported in this browser", "bad");
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = VOICE[lang] || "en-IN"; u.rate = 0.95;
  const v = speechSynthesis.getVoices().find((x) => x.lang === u.lang);
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}

// ------------------------------------------------------------------ chat component
/* opts: {thread, role:'jeweller'|'karigar', lang, title, subtitle, suggestions:()=>[...], showEn, compact} */
function mountChat(el, opts) {
  const c = { el, opts, last: "" };
  const lang = () => opts.lang || "en";
  const t = () => L[lang()] || L.en;
  el.innerHTML = `
    <div class="chat-head">
      <div class="avatar">${esc(opts.avatar || "KS")}</div>
      <div><b>${esc(opts.title)}</b><small>${esc(opts.subtitle || "")}</small></div><div class="sp"></div>
      ${opts.headRight || ""}
    </div>
    <div class="chat"></div>
    <div class="suggest"></div>
    <form class="composer" autocomplete="off">
      <input class="input" placeholder="${esc(opts.role === "karigar" ? t().type : "Speak or type: Ravi ge 42.350 gram 22 carat haar…")}">
      <button type="button" class="round mic" title="Speak">🎙</button>
      <button type="submit" class="round" title="Send">➤</button>
    </form>`;
  const box = $(".chat", el), input = $("input", el), form = $("form", el), mic = $(".mic", el), sug = $(".suggest", el);

  c.renderSuggestions = () => {
    const list = opts.suggestions ? opts.suggestions() : [];
    sug.innerHTML = list.map((s) => `<button type="button">${esc(s)}</button>`).join("");
    sug.style.display = list.length ? "" : "none";
    $$("button", sug).forEach((b) => (b.onclick = () => { input.value = b.textContent; input.focus(); }));
  };
  c.send = async (text) => {
    text = (text ?? input.value).trim();
    if (!text) return null;
    input.value = "";
    const typing = document.createElement("div");
    typing.className = "typing"; typing.innerHTML = "<i></i><i></i><i></i>";
    box.appendChild(typing); box.scrollTop = box.scrollHeight;
    try {
      const res = await api("/api/message", { role: opts.role, sender_id: opts.thread, text });
      await c.reload();
      return res;
    } catch (e) { toast("Could not send: " + e.message, "bad"); typing.remove(); return null; }
  };
  form.onsubmit = (e) => { e.preventDefault(); c.send(); };
  mic.onclick = () => startVoice(opts.role === "jeweller" ? S.jVoice : lang(), (txt) => { input.value = txt; }, mic);

  c.reload = async () => {
    let msgs;
    try { msgs = await api(`/api/messages/${opts.thread}?limit=60`); } catch (_) { return; }
    const ids = [...new Set(msgs.filter((m) => m.pending_id).map((m) => m.pending_id))];
    const st = ids.length ? await api(`/api/pending/status?ids=${ids.join(",")}`) : {};
    const party = opts.role;
    const key = JSON.stringify([msgs.length, msgs.length && msgs[msgs.length - 1].id, st, lang()]);
    if (key === c.last) return;
    c.last = key;
    let lastDay = "";
    box.innerHTML = msgs.map((m) => {
      const mine = m.sender === opts.thread;
      const day = (m.at || "").slice(0, 10);
      let sep = "";
      if (day && day !== lastDay) { sep = `<div class="daysep">${fmtD(day)}</div>`; lastDay = day; }
      const showEn = !mine && opts.showEn !== false && m.lang !== "en" && m.text_en && m.text_en !== m.text;
      let acts = "";
      if (m.kind === "confirm" && m.pending_id) {
        const p = st[m.pending_id];
        if (p && p.status === "PENDING") {
          const me = party === "jeweller" ? p.jeweller_ok : p.karigar_ok;
          acts = me ? `<div class="state" style="color:var(--warn)">✓ ${esc(t().confirmed)}</div>`
            : `<div class="acts"><button class="btn yes" data-p="${m.pending_id}" data-v="yes">✓ ${esc(t().yes)}</button><button class="btn no" data-p="${m.pending_id}" data-v="no">✗ ${esc(t().no)}</button></div>`;
        } else if (p && p.status === "LOCKED") acts = `<div class="state" style="color:var(--ok)">🔒 ${esc(t().locked)}</div>`;
        else if (p) acts = `<div class="state" style="color:var(--bad)">✗ ${esc(t().closed)}</div>`;
      }
      if (m.kind === "payment" && m.upi_link) {
        acts = `<div class="acts"><a class="btn sm" style="background:var(--blue);color:#fff;border-color:var(--blue)" href="${esc(m.upi_link)}">Pay ${inr(m.amount)} via UPI</a></div>
                <div class="muted" style="font-size:11px;margin-top:4px">Opens GPay / PhonePe / Paytm on a phone</div>`;
      }
      const spk = !mine ? `<button class="speak" title="${esc(t().listen)}" data-say="${esc(m.text)}" data-lang="${esc(m.lang)}">🔊</button>` : "";
      return `${sep}<div class="msg ${mine ? "out" : "in"} ${esc(m.kind)}">
          <div>${esc(m.text)}</div>${showEn ? `<div class="en">${esc(m.text_en)}</div>` : ""}${acts}
          <div class="meta">${spk}<span>${fmtT(m.at)}</span>${mine ? "<span style='color:#4FA3E0'>✓✓</span>" : ""}</div></div>`;
    }).join("") || `<div class="daysep">No messages yet</div>`;
    $$(".acts .btn[data-p]", box).forEach((b) => (b.onclick = () => c.answer(+b.dataset.p, b.dataset.v === "yes")));
    $$(".speak", box).forEach((b) => (b.onclick = () => speak(b.dataset.say, b.dataset.lang)));
    box.scrollTop = box.scrollHeight;
    c.renderSuggestions();
  };
  c.answer = async (pid, yes) => {
    const word = yes ? t().yesWord : t().noWord;
    try {
      const r = await api("/api/reply", { party: opts.role, pending_id: pid, text: word });
      if (r.status === "LOCKED") toast("Both confirmed · entry locked in the ledger", "ok");
      await c.reload();
      return r;
    } catch (e) { toast(e.message, "bad"); }
  };
  c.typeAndSend = async (text, speed = 28) => {
    input.value = "";
    for (const ch of text) { input.value += ch; await sleep(speed); }
    await sleep(350);
    return c.send(text);
  };
  c.clickYes = async () => {
    const b = await waitFor(() => $$(".acts .yes", box).pop(), 8000);
    if (!b) return null;
    b.style.transform = "scale(1.06)"; b.style.boxShadow = "0 0 0 4px rgba(47,125,79,.35)";
    await sleep(700);
    return c.answer(+b.dataset.p, true);
  };
  (S.chats[opts.thread] = S.chats[opts.thread] || []).push(c);
  c.reload();
  return c;
}
async function waitFor(fn, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) { const v = fn(); if (v) return v; await sleep(150); }
  return null;
}
function unmountChats() { S.chats = {}; }

// ------------------------------------------------------------------ small charts (SVG)
function barChart(rows, { w = 620, h = 200, color = "#D9A441", fmt = (v) => v, label = (r) => r.label, highlightLast = true, colorFn = null } = {}) {
  if (!rows.length) return `<div class="empty">No data yet</div>`;
  const pad = { l: 34, r: 8, t: 14, b: 26 };
  const max = Math.max(...rows.map((r) => r.value)) * 1.15 || 1;
  const bw = (w - pad.l - pad.r) / rows.length;
  const y = (v) => pad.t + (h - pad.t - pad.b) * (1 - v / max);
  const ticks = [0, max / 2, max].map((v) => `<line x1="${pad.l}" x2="${w - pad.r}" y1="${y(v)}" y2="${y(v)}" stroke="#EADCC8" stroke-dasharray="3 3"/><text x="${pad.l - 6}" y="${y(v) + 4}" text-anchor="end">${Math.round(v)}</text>`).join("");
  const bars = rows.map((r, i) => {
    const x = pad.l + i * bw + bw * 0.18, bh = h - pad.b - y(r.value);
    return `<g><rect x="${x}" y="${y(r.value)}" width="${bw * 0.64}" height="${Math.max(bh, 1)}" rx="4" fill="${colorFn ? colorFn(r.value) : highlightLast && i === rows.length - 1 ? "#A3402A" : color}"><title>${esc(label(r))}: ${fmt(r.value)}</title></rect>
      <text x="${x + bw * 0.32}" y="${h - 8}" text-anchor="middle">${esc(label(r))}</text></g>`;
  }).join("");
  return `<svg viewBox="0 0 ${w} ${h}">${ticks}${bars}</svg>`;
}
function divergingBars(rows) {
  const w = 620, rowH = 24, h = rows.length * rowH + 20, mid = 330, scale = 200;
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.value)));
  const body = rows.map((r, i) => {
    const y = 10 + i * rowH, len = Math.abs(r.value) / max * scale, pos = r.value > 0;
    return `<text x="${mid - 215}" y="${y + 15}" text-anchor="end" style="fill:#2A1A14;font-weight:600">${esc(r.label)}</text>
      <rect x="${pos ? mid : mid - len}" y="${y + 4}" width="${Math.max(len, 1.5)}" height="14" rx="3" fill="${pos ? "#B23A2A" : "#2F7D4F"}"/>
      <text x="${pos ? mid + len + 6 : mid - len - 6}" y="${y + 15}" text-anchor="${pos ? "start" : "end"}">${r.value > 0 ? "+" : ""}${r.value.toFixed(2)} pp</text>`;
  }).join("");
  return `<svg viewBox="0 0 ${w} ${h}"><line x1="${mid}" x2="${mid}" y1="4" y2="${h - 4}" stroke="#7A6456"/>${body}</svg>`;
}
function donut(entries) {
  const total = entries.reduce((a, [, v]) => a + v, 0) || 1;
  let acc = 0; const r = 60, c = 2 * Math.PI * r;
  const segs = entries.map(([k, v], i) => {
    const len = v / total * c, s = `<circle r="${r}" cx="80" cy="80" fill="none" stroke="${COLORS[i % COLORS.length]}" stroke-width="22" stroke-dasharray="${len} ${c - len}" stroke-dashoffset="${-acc}" transform="rotate(-90 80 80)"><title>${k}: ${v} g</title></circle>`;
    acc += len; return s;
  }).join("");
  const legend = entries.map(([k, v], i) => `<span><i style="background:${COLORS[i % COLORS.length]}"></i>${esc(itemName(k, "en"))} · ${v} g</span>`).join("");
  return `<div style="display:flex;gap:18px;align-items:center"><svg viewBox="0 0 160 160" style="width:160px;flex:none">${segs}<text x="80" y="78" text-anchor="middle" style="font-size:20px;font-weight:700;fill:#2A1A14">${Math.round(total)}</text><text x="80" y="96" text-anchor="middle">grams out</text></svg><div class="legend" style="flex-direction:column;gap:6px">${legend}</div></div>`;
}
const ring = (score, size = 58) => {
  const c = score == null ? "#B9A897" : score >= 85 ? "#2F7D4F" : score >= 70 ? "#D9A441" : "#B23A2A";
  return `<div class="ring" style="--p:${score || 0};--c:${c};width:${size}px;height:${size}px" data-v="${score ?? "–"}"></div>`;
};
const statusChip = (s) => ({ WITH_KARIGAR: `<span class="chip blue">With karigar</span>`, RETURNED: `<span class="chip warn">Returned</span>`, SETTLED: `<span class="chip ok">Settled</span>` }[s] || `<span class="chip">${esc(s)}</span>`);

// ------------------------------------------------------------------ router
const routes = [
  [/^#?\/?$/, renderLanding],
  [/^#\/console(?:\/(\w+))?$/, renderConsole],
  [/^#\/karigar\/(K\d+)(?:\/(\w+))?$/, renderKarigar],
  [/^#\/live$/, renderLive],
  [/^#\/passport\/(K\d+)$/, renderPassport],
];
async function route() {
  unmountChats();
  $$(".drawer, .drawer-bg").forEach((x) => x.remove());
  S.view = null;
  window.scrollTo(0, 0);
  const h = location.hash || "#/";
  for (const [re, fn] of routes) {
    const m = h.match(re);
    if (m) { try { await fn(...m.slice(1)); } catch (e) { console.error(e); $("#app").innerHTML = `<div class="empty">Could not load: ${esc(e.message)}</div>`; } setLive(S.live); return; }
  }
  location.hash = "#/";
}
async function loadBasics() {
  [S.summary, S.karigars] = await Promise.all([api("/api/summary"), api("/api/karigars")]);
}

// ------------------------------------------------------------------ landing
async function renderLanding() {
  await loadBasics();
  const ev = await api("/api/analytics").then((a) => a.evaluation || {}).catch(() => ({}));
  const s = S.summary, b = ev.baseline || {}, k = ev.with_karigarsetu || {};
  $("#app").innerHTML = `
  <div class="landing">
    <nav class="land-nav"><a class="logo" href="#/">${LOGO}KarigarSetu</a>
      <div class="links"><a class="btn ghost" href="#/live">Live demo</a><a class="btn ghost" href="#/karigar/K01">Karigar app</a><a class="btn primary" href="#/console">Open console →</a></div></nav>
    <section class="hero">
      <div>
        <div class="eyebrow">Tech4Bharat · Jeweltech · Agentic AI</div>
        <h1>Every gram of gold, <em>agreed by both sides.</em></h1>
        <p class="lead">Gold given to karigars for job-work is tracked on trust, and disputes follow. KarigarSetu turns a WhatsApp voice note into a two-party, tamper-evident ledger, in 11 Indian languages (Kannada, Hindi, Marathi, Gujarati, Rajasthani, Telugu, Tamil, Bengali, Punjabi, Malayalam, English) on any phone.</p>
        <div class="cta"><a class="btn terra" href="#/live">▶ Watch it work live</a><a class="btn primary" href="#/console">Jeweller console</a><a class="btn" href="#/karigar/K01">Karigar phone app</a></div>
        <p class="muted" style="margin-top:16px;font-size:12.5px">Prototype on simulated data: ${s.karigars} fictional karigars, ${s.orders_total} orders, ${s.ledger.length} hash-chained entries. Ledger ${s.ledger.ok ? "verified intact ✓" : "BROKEN ✗"}.</p>
      </div>
      <div class="hero-card">
        <div style="font-family:var(--serif);font-size:20px;margin-bottom:6px">How one order flows</div>
        <div class="flow-step"><span class="flow-num">1</span><div><b>Owner speaks</b><span>“Ravi ge 42.350 gram 22 carat haar, 20 December”</span></div></div>
        <div class="flow-step"><span class="flow-num">2</span><div><b>Karigar confirms in Kannada</b><span>One tap: ಸರಿ. Only then is the entry locked and hash-chained.</span></div></div>
        <div class="flow-step"><span class="flow-num">3</span><div><b>Return is checked</b><span>Wastage Guard compares loss with the agreed % and his own history.</span></div></div>
        <div class="flow-step"><span class="flow-num">4</span><div><b>Settled the same day</b><span>Gold balance + labour, UPI request, trust passport updated.</span></div></div>
      </div>
    </section>
    <section class="land-stats">
      <div class="stat"><div class="v">${s.gold_with_karigars_g.toFixed(0)} g</div><div class="l">gold with karigars right now</div></div>
      <div class="stat"><div class="v">${esc(k.wastage_anomalies_caught_at_return || "–")}</div><div class="l">excess-wastage returns caught <span class="chip gold">SIMULATED</span></div></div>
      <div class="stat"><div class="v">${b.avg_payment_wait_days ?? "–"} → ${k.avg_payment_wait_days ?? "–"} days</div><div class="l">karigar payment wait <span class="chip gold">SIMULATED</span></div></div>
      <div class="stat"><div class="v">${esc((k.voice_notes_parsed_without_followup || "–").split(" (")[0])}</div><div class="l">voice notes understood first time <span class="chip gold">SIMULATED</span></div></div>
    </section>
    <section class="agents-row"><div class="eyebrow">Seven agents, one ledger</div>
      <div class="agents-grid">${AGENTS.map((a) => `<div class="agent"><span class="ic">${a.ic}</span><b>${a.n}</b>${esc(a.d)}</div>`).join("")}</div></section>
    <footer class="land-foot"><span>KarigarSetu prototype · Team victoryverse · Tech4Bharat at GAVS 2026</span><span>All names, orders and figures are simulated. Not financial advice.</span></footer>
  </div>`;
}

// ------------------------------------------------------------------ console shell
const NAV = [
  ["overview", "◎", "Overview"], ["orders", "▤", "Orders"], ["karigars", "👥", "Karigars"], ["alerts", "⚠", "Alerts"],
  ["ledger", "⛓", "Ledger"], ["analytics", "📈", "Analytics"], ["refinery", "🔥", "Refinery"],
];
async function renderConsole(view = "overview") {
  await loadBasics();
  const s = S.summary;
  const counts = { alerts: s.open_alerts, orders: s.pending || "" };
  $("#app").innerHTML = `
  <div class="shell">
    <aside class="side">
      <a class="logo" href="#/">${LOGO}KarigarSetu</a>
      <div class="shop"><b>${esc(s.jeweller.name)}</b>${esc(s.jeweller.town)} · Jeweller console</div>
      ${NAV.map(([k, ic, n]) => `<a class="nav-item ${k === view ? "on" : ""}" href="#/console/${k}"><span>${ic}</span>${n}${counts[k] ? `<span class="n">${counts[k]}</span>` : ""}</a>`).join("")}
      <div class="nav-sep"></div>
      <a class="nav-item" href="#/live"><span>▶</span>Live split demo</a>
      <a class="nav-item" href="#/karigar/K01"><span>📱</span>Karigar app</a>
      <div class="foot">Simulated data · gold rate ${inr(s.gold_rate_inr_per_g)}/g (not live)<br>${s.lyzr ? "Lyzr agent connected" : "Offline agents (Lyzr optional)"}</div>
    </aside>
    <main class="main" id="main"></main>
    <aside class="rail">
      <div class="rail-tabs"><button data-r="chat" class="${S.rail === "chat" ? "on" : ""}">💬 WhatsApp</button><button data-r="copilot" class="${S.rail === "copilot" ? "on" : ""}">✨ Copilot</button></div>
      <div class="rail-body" id="rail"></div>
    </aside>
  </div>`;
  $$(".rail-tabs button").forEach((b) => (b.onclick = () => { S.rail = b.dataset.r; $$(".rail-tabs button").forEach((x) => x.classList.toggle("on", x === b)); renderRail(); }));
  renderRail();
  const views = { overview: viewOverview, orders: viewOrders, karigars: viewKarigars, alerts: viewAlerts, ledger: viewLedger, analytics: viewAnalytics, refinery: viewRefinery };
  const fn = views[view] || viewOverview;
  S.view = { refresh: async () => { await loadBasics(); updateNavCounts(); await fn(true); } };
  await fn(false);
}
function updateNavCounts() {
  const s = S.summary;
  $$(".nav-item").forEach((a) => {
    const k = (a.getAttribute("href") || "").split("/").pop();
    const n = { alerts: s.open_alerts, orders: s.pending }[k];
    let b = $(".n", a);
    if (n) { if (!b) { b = document.createElement("span"); b.className = "n"; a.appendChild(b); } b.textContent = n; } else if (b) b.remove();
  });
}
function topbar(title, extra = "") {
  return `<div class="topbar"><h2>${title}</h2><span class="sim-banner">SIMULATED DATA</span><div class="sp"></div>${extra}
    <span class="livebox">📅 ${fmtD(S.summary.today)} ${new Date(S.summary.today).getFullYear()}</span><span class="livebox js-live"></span></div>`;
}
function renderRail() {
  const el = $("#rail");
  if (!el) return;
  if (S.rail === "chat") {
    el.style.overflow = "hidden";
    const due = spoken(addDays(S.summary.today, 12));
    mountChat(el, {
      thread: "J01", role: "jeweller", lang: "en", title: "KarigarSetu", subtitle: "Your gold ledger on WhatsApp", avatar: "KS",
      headRight: `<select class="input" style="padding:3px 6px;font-size:11px;background:#2B4A41;color:#fff;border-color:#3E6157" title="Voice language">
        ${Object.keys(LANG_LABEL).map((l) => `<option value="${l}" ${S.jVoice === l ? "selected" : ""}>🎙 ${LANG_LABEL[l]}</option>`).join("")}</select>`,
      suggestions: () => [`Ravi ge 42.350 gram 22 carat haar, ${due} ge beku`, `Imran ko 2 tola 22 carat chain dena hai, ${due} tak`, `Issue 18.200 g 22K bangle to Suresh, due ${due}`],
    });
    $("select", el).onchange = (e) => (S.jVoice = e.target.value);
  } else {
    el.innerHTML = `<div class="chat-head" style="background:var(--ink)"><div class="avatar">✨</div><div><b>Copilot</b><small>Ask about your gold, karigars, payments</small></div></div>
      <div class="copilot" id="cp"><div class="cp-a"><span class="tag">Copilot</span>Namaskara! I read your confirmed ledger. Ask me anything below.</div></div>
      <div class="suggest">${["Summary", "Which orders are at risk?", "Any wastage flags?", "Gold with Ravi", "Who are my most reliable karigars?", "What payments are due?"].map((q) => `<button type="button">${q}</button>`).join("")}</div>
      <form class="composer"><input class="input" placeholder="Ask the Copilot…"><button type="button" class="round mic">🎙</button><button class="round">➤</button></form>`;
    const ask = async (q) => {
      if (!q.trim()) return;
      const cp = $("#cp");
      cp.insertAdjacentHTML("beforeend", `<div class="cp-q">${esc(q)}</div>`);
      const r = await api("/api/copilot", { question: q });
      cp.insertAdjacentHTML("beforeend", `<div class="cp-a"><span class="tag">${esc(r.intent)}</span>${esc(r.answer)}</div>`);
      cp.scrollTop = cp.scrollHeight;
    };
    $$(".suggest button", el).forEach((b) => (b.onclick = () => ask(b.textContent)));
    const inp = $("input", el);
    $("form", el).onsubmit = (e) => { e.preventDefault(); ask(inp.value); inp.value = ""; };
    $(".mic", el).onclick = (e) => startVoice(S.jVoice, (t, fin) => { inp.value = t; if (fin) { ask(t); inp.value = ""; } }, e.currentTarget);
  }
}

// ------------------------------------------------------------------ overview
async function viewOverview(isRefresh) {
  const [alerts, pending, an] = await Promise.all([api("/api/alerts"), api("/api/pending"), api("/api/analytics")]);
  const s = S.summary;
  const html = `${topbar("Good day, " + esc(s.jeweller.name.split(" (")[0]), `<a class="btn sm" href="#/live">▶ Live demo</a>`)}
    <div class="grid kpis">
      <div class="kpi accent"><div class="l">Gold with karigars</div><div class="v">${s.gold_with_karigars_g.toFixed(1)}<small> g</small></div><div class="s">≈ ${inr(s.gold_with_karigars_g * s.gold_rate_inr_per_g)} at simulated rate</div></div>
      <div class="kpi"><span class="bar"></span><div class="l">Open orders</div><div class="v">${s.orders_open}</div><div class="s">${s.karigars} karigars</div></div>
      <div class="kpi"><span class="bar" style="background:var(--warn)"></span><div class="l">Awaiting settlement</div><div class="v">${s.awaiting_settlement}</div><div class="s">${s.pending} confirmation(s) pending</div></div>
      <div class="kpi"><span class="bar" style="background:var(--bad)"></span><div class="l">Open alerts</div><div class="v">${s.open_alerts}</div><div class="s">${s.wastage_flags} wastage · ${s.deadline_alerts} deadline</div></div>
      <div class="kpi"><span class="bar" style="background:${s.ledger.ok ? "var(--ok)" : "var(--bad)"}"></span><div class="l">Ledger integrity</div><div class="v" style="color:${s.ledger.ok ? "var(--ok)" : "var(--bad)"}">${s.ledger.ok ? "✓ Intact" : "✗ Broken"}</div><div class="s">${s.ledger.length} hash-chained entries</div></div>
    </div>
    <div class="grid two" style="margin-top:16px">
      <div class="card"><div class="card-h"><h3>Needs your attention</h3><a class="sub" href="#/console/alerts">All alerts →</a></div>
        <div class="card-b">${alerts.length ? alerts.slice(0, 6).map(alertRow).join("") : `<div class="empty">All clear. No open alerts.</div>`}</div></div>
      <div class="grid" style="gap:16px">
        <div class="card"><div class="card-h"><h3>Waiting for confirmation</h3><span class="sub">two-party consent</span></div>
          <div class="card-b">${pending.length ? pending.slice(0, 5).map(pendingRow).join("") : `<div class="empty">Nothing waiting. Every entry is agreed by both sides.</div>`}</div></div>
        <div class="card"><div class="card-h"><h3>Live activity</h3><span class="livebox js-live"></span></div><div class="card-b feed" id="feed">${feedHTML()}</div></div>
      </div>
    </div>
    <div class="grid two" style="margin-top:16px">
      <div class="card"><div class="card-h"><h3>Gold issued per week</h3><span class="sub">grams · last 12 weeks</span></div>
        <div class="card-b chart">${barChart(an.weekly_issued_g.map((w) => ({ label: fmtD(w.week), value: w.grams })), { fmt: (v) => v + " g" })}</div></div>
      <div class="card"><div class="card-h"><h3>Most reliable karigars</h3><a class="sub" href="#/console/karigars">All →</a></div>
        <div class="card-b">${an.karigars.slice(0, 5).map((k) => `<div class="alert-row" style="align-items:center">${ring(k.score, 44)}<div class="t"><b>${esc(k.name)}</b>${k.orders} orders · ${Math.round(k.on_time * 100)}% on time · ${k.avg_excess_pp > 0 ? "+" : ""}${k.avg_excess_pp} pp vs agreed</div><a class="btn sm" href="#/passport/${k.id}">Passport</a></div>`).join("")}</div></div>
    </div>`;
  $("#main").innerHTML = html;
  bindAlertActions($("#main"));
}
function alertRow(a) {
  const w = a.kind === "WASTAGE";
  return `<div class="alert-row"><div class="alert-ic ${w ? "w" : "d"}">${w ? "⚖️" : "⏳"}</div>
    <div class="t"><b>${w ? "Wastage over agreed" : "Deadline at risk"} · #${esc(a.order_id)}</b>${esc(a.message)}<div class="muted" style="font-size:11px;margin-top:3px">${fmtD(a.date)}${a.open ? "" : " · closed"}</div></div>
    <div style="display:flex;flex-direction:column;gap:6px">${w && a.open ? `<button class="btn sm gold" data-accept="${esc(a.order_id)}">Accept & settle</button>` : ""}<button class="btn sm" data-order="${esc(a.order_id)}">Open</button></div></div>`;
}
function pendingRow(p) {
  const who = p.jeweller_ok ? "Waiting for karigar" : p.karigar_ok ? "Waiting for you" : "Waiting for both";
  const pl = p.payload;
  const what = p.entry_type === "ISSUE" ? `${esc(pl.karigar_name)} · ${g3(pl.issued_g)} g ${pl.karat}K ${esc(pl.item)}` :
    p.entry_type === "RETURN" ? `Return #${esc(pl.order_id)} · piece ${g3(pl.piece_g)} g, scrap ${g3(pl.scrap_g)} g` :
      `Settlement #${esc(pl.order_id)} · net ${inr(pl.net_payable_inr)}`;
  return `<div class="alert-row" style="align-items:center"><div class="alert-ic" style="background:#FBEFD3">🤝</div><div class="t"><b>${p.entry_type} · ${what}</b><span class="muted">${who}</span></div>
    ${!p.jeweller_ok ? `<button class="btn sm primary" data-confirm="${p.id}">Confirm</button>` : `<span class="chip warn">sent</span>`}</div>`;
}
function bindAlertActions(root) {
  $$("[data-accept]", root).forEach((b) => (b.onclick = async () => {
    b.disabled = true;
    await api(`/api/orders/${b.dataset.accept}/accept-wastage`, {});
    toast(`Excess accepted for #${b.dataset.accept}. Settlement sent to both for confirmation.`, "ok");
  }));
  $$("[data-order]", root).forEach((b) => (b.onclick = () => openOrder(b.dataset.order)));
  $$("[data-confirm]", root).forEach((b) => (b.onclick = async () => {
    b.disabled = true;
    const r = await api("/api/reply", { party: "jeweller", pending_id: +b.dataset.confirm, text: "OK" });
    toast(r.status === "LOCKED" ? "Locked in the ledger" : "Confirmed. Waiting for the karigar.", "ok");
  }));
}

// ------------------------------------------------------------------ order drawer
async function openOrder(oid) {
  const o = await api(`/api/orders/${oid}`);
  const k = S.karigars.find((x) => x.id === o.karigar_id) || {};
  const close = () => { $(".drawer-bg")?.remove(); $(".drawer")?.remove(); };
  close();
  document.body.insertAdjacentHTML("beforeend", `<div class="drawer-bg"></div><div class="drawer">
    <div style="display:flex;justify-content:space-between;align-items:start"><div><div class="eyebrow">Order #${esc(o.order_id)}</div><h3>${esc(itemName(o.item, "en"))} · ${g3(o.issued_g)} g ${o.karat}K</h3>
    <div class="muted">${esc(o.karigar_name)} · issued ${fmtD(o.issued_on)} · due ${fmtD(o.due_date)}</div></div><button class="btn sm" id="dclose">✕</button></div>
    <div style="margin-top:10px">${statusChip(o.status)}</div>
    <div class="kv">
      <div><span>Issued</span><b>${g3(o.issued_g)} g</b></div><div><span>Returned piece</span><b>${o.returned_on ? g3(o.returned_g) + " g" : "–"}</b></div>
      <div><span>Scrap returned</span><b>${g3(o.scrap_g)} g</b></div><div><span>Loss</span><b>${o.returned_on ? `${g3(o.loss_g)} g · ${o.loss_pct}%` : "–"}</b></div>
      <div><span>Agreed wastage</span><b>${o.agreed_wastage_pct}%</b></div><div><span>Labour</span><b>${inr(o.labour_inr)}</b></div>
    </div>
    ${o.deadline ? `<div class="card" style="margin-top:12px;padding:12px"><b>⏳ Deadline Agent</b><div class="muted">${esc(o.deadline.message || o.deadline.status)}</div></div>` : ""}
    ${o.settlement ? `<div class="card" style="margin-top:12px;padding:12px"><b>💸 Settlement</b><div class="muted">Gold balance ${o.settlement.gold_balance_g > 0 ? "+" : ""}${g3(o.settlement.gold_balance_g)} g · deduction ${inr(o.settlement.gold_adjust_inr)} · net paid ${inr(o.settlement.net_payable_inr)}</div></div>` : ""}
    <h4 style="margin:18px 0 0">Ledger timeline</h4>
    <div class="tl">${o.entries.map((e) => `<div class="tl-item"><b>${e.entry_type}</b> <span class="muted">· entry #${String(e.seq).padStart(4, "0")} · ${esc(e.approved_at.replace("T", " "))}</span>
      <div class="mono muted" style="margin-top:3px;word-break:break-all">hash ${esc(e.hash.slice(0, 32))}…<br>prev ${esc(e.prev_hash.slice(0, 32))}…</div></div>`).join("")}</div>
    <div style="display:flex;gap:8px;margin-top:8px"><a class="btn" href="#/karigar/${esc(o.karigar_id)}">Open ${esc(k.name || "karigar")}'s app</a><a class="btn" href="#/passport/${esc(o.karigar_id)}">Trust passport</a></div>
  </div>`);
  $(".drawer-bg").onclick = close; $("#dclose").onclick = close;
  $$(".drawer a").forEach((a) => a.addEventListener("click", close));
}

// ------------------------------------------------------------------ orders
async function viewOrders() {
  const rows = await api("/api/orders");
  const counts = { ALL: rows.length, WITH_KARIGAR: 0, RETURNED: 0, SETTLED: 0 };
  rows.forEach((o) => counts[o.status]++);
  const q = S.orderSearch.toLowerCase();
  const list = rows.filter((o) => (S.orderFilter === "ALL" || o.status === S.orderFilter) &&
    (!q || `${o.order_id} ${o.karigar_name} ${o.item}`.toLowerCase().includes(q)));
  $("#main").innerHTML = `${topbar("Orders")}
    <div class="toolbar"><div class="chips">${[["ALL", "All"], ["WITH_KARIGAR", "With karigar"], ["RETURNED", "Returned"], ["SETTLED", "Settled"]].map(([k, n]) => `<span class="chip ${S.orderFilter === k ? "on" : ""}" data-f="${k}">${n} · ${counts[k]}</span>`).join("")}</div>
      <div style="flex:1"></div><input class="input" id="osearch" placeholder="Search order, karigar, item…" value="${esc(S.orderSearch)}"></div>
    <div class="card" style="overflow:auto;max-height:calc(100vh - 150px)"><table class="t"><thead><tr><th>Order</th><th>Karigar</th><th>Item</th><th>Issued</th><th>Issued on</th><th>Due</th><th>Status</th><th>Loss vs agreed</th></tr></thead>
    <tbody>${list.slice(0, 250).map((o) => {
      const ex = o.returned_on ? o.loss_pct - o.agreed_wastage_pct : null;
      return `<tr class="click" data-order="${o.order_id}"><td class="mono"><b>#${o.order_id}</b></td><td><span class="avatar" style="width:24px;height:24px;font-size:11px;border-radius:7px;display:inline-grid;vertical-align:middle;margin-right:6px;background:${avatarColor(o.karigar_id)}">${esc(o.karigar_name[0])}</span>${esc(o.karigar_name)}</td>
        <td>${esc(itemName(o.item, "en"))} · ${o.karat}K</td><td class="num">${g3(o.issued_g)} g</td><td>${fmtD(o.issued_on)}</td><td>${fmtD(o.due_date)}</td><td>${statusChip(o.status)}</td>
        <td>${ex == null ? `<span class="muted">–</span>` : `<span class="chip ${ex > 0.25 ? "bad" : "ok"}">${o.loss_pct}% / ${o.agreed_wastage_pct}%</span>`}</td></tr>`;
    }).join("")}</tbody></table>${list.length ? "" : `<div class="empty">No orders match.</div>`}</div>`;
  $$("[data-f]").forEach((c) => (c.onclick = () => { S.orderFilter = c.dataset.f; viewOrders(); }));
  const inp = $("#osearch");
  inp.oninput = () => { S.orderSearch = inp.value; clearTimeout(inp._t); inp._t = setTimeout(async () => { await viewOrders(); const i = $("#osearch"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); };
  $$("tr[data-order]").forEach((tr) => (tr.onclick = () => openOrder(tr.dataset.order)));
}

// ------------------------------------------------------------------ karigars
async function viewKarigars() {
  const ks = S.karigars.slice().sort((a, b) => (b.trust.score || 0) - (a.trust.score || 0));
  $("#main").innerHTML = `${topbar("Karigars")}
    <div class="k-grid">${ks.map((k) => `<div class="k-card">
      <div class="k-top"><div class="avatar" style="background:${avatarColor(k.id)}">${esc(k.name[0])}</div><div style="flex:1"><b>${esc(k.name)}</b><span class="muted">${esc(k.id)} · ${LANG_LABEL[k.language] || k.language}</span></div>${ring(k.trust.score)}</div>
      <div class="k-stats"><div><b>${k.gold_held_g.toFixed(1)}</b><span>g with him</span></div><div><b>${k.open_orders}</b><span>open</span></div><div><b>${Math.round((k.trust.on_time_rate || 0) * 100)}%</b><span>on time</span></div></div>
      <div class="chips">${k.alerts ? `<span class="chip bad">${k.alerts} alert(s)</span>` : `<span class="chip ok">No alerts</span>`}<span class="chip">${k.trust.tier}</span><span class="chip">${k.trust.orders_completed} done</span></div>
      <div class="k-actions"><a class="btn sm" href="#/karigar/${k.id}">📱 His app</a><a class="btn sm" href="#/passport/${k.id}">🪪 Passport</a></div></div>`).join("")}</div>`;
}

// ------------------------------------------------------------------ alerts
async function viewAlerts() {
  const list = await api(`/api/alerts?open_only=${!S.showClosed}`);
  $("#main").innerHTML = `${topbar("Alerts", `<button class="btn sm" id="dcheck">Run daily deadline check</button><button class="btn sm" id="toggleClosed">${S.showClosed ? "Hide" : "Show"} closed</button>`)}
    <div class="card"><div class="card-b" style="padding-top:12px">${list.length ? list.map(alertRow).join("") : `<div class="empty">No alerts.</div>`}</div></div>`;
  bindAlertActions($("#main"));
  $("#toggleClosed").onclick = () => { S.showClosed = !S.showClosed; viewAlerts(); };
  $("#dcheck").onclick = async () => { const r = await api("/api/daily-check", {}); toast(`${r.new_alerts.length} new deadline alert(s)`, "ok"); };
}

// ------------------------------------------------------------------ ledger
async function viewLedger(isRefresh) {
  const [v, entries] = await Promise.all([api("/api/ledger/verify"), api("/api/ledger?limit=40")]);
  const keep = isRefresh ? $("#tamper")?.innerHTML : "";
  $("#main").innerHTML = `${topbar("Ledger", `<button class="btn sm" id="vbtn">Verify chain</button><button class="btn sm terra" id="tbtn">Run tamper test</button>`)}
    <div class="verify-box ${v.ok ? "ok" : "bad"}"><span class="big">${v.ok ? "🔒" : "⚠️"}</span><div><b>${v.ok ? "Chain intact" : "Chain broken at entry " + v.broken_at}</b><div class="muted">${v.length} entries re-hashed with SHA-256. Each entry stores the hash of the one before it, so changing any past gram breaks every hash after it.</div>
      <div class="mono muted" style="margin-top:4px">head ${esc((v.head || "").slice(0, 48))}…</div></div></div>
    <div id="tamper">${keep || ""}</div>
    <div class="chain">${entries.map((e) => {
      const p = e.payload;
      const what = e.entry_type === "ISSUE" ? `${esc(p.karigar_name)} · ${g3(p.issued_g)} g ${p.karat}K ${esc(p.item)}` : e.entry_type === "RETURN" ? `piece ${g3(p.piece_g)} g · scrap ${g3(p.scrap_g)} g` : `net ${inr(p.net_payable_inr)} · gold ${p.gold_balance_g > 0 ? "+" : ""}${g3(p.gold_balance_g)} g`;
      return `<div class="block"><span class="seq">#${String(e.seq).padStart(4, "0")}</span><span>${e.entry_type === "ISSUE" ? `<span class="chip blue">ISSUE</span>` : e.entry_type === "RETURN" ? `<span class="chip warn">RETURN</span>` : `<span class="chip ok">SETTLEMENT</span>`}</span>
        <span><b class="mono">#${esc(p.order_id)}</b> ${what}<div class="muted" style="font-size:11px">${esc(e.approved_at.replace("T", " "))} · confirmed by jeweller + karigar</div></span><span class="h" title="${esc(e.hash)}">${esc(e.hash.slice(0, 26))}…<br>← ${esc(e.prev_hash.slice(0, 22))}…</span></div>`;
    }).join("")}</div>`;
  $("#vbtn").onclick = async () => { const r = await api("/api/ledger/verify"); toast(r.ok ? `Verified ${r.length} entries ✓` : `Broken at ${r.broken_at}`, r.ok ? "ok" : "bad"); };
  $("#tbtn").onclick = async () => {
    const r = await api("/api/ledger/tamper-test", {});
    $("#tamper").innerHTML = `<div class="verify-box bad"><span class="big">🕵️</span><div><b>Tamper test: ${esc(r.changed)} on entry #${r.seq}</b><div>${esc(r.message)}</div>
      <div class="muted" style="font-size:12px;margin-top:4px">Run on a copy in memory. The real ledger is untouched and still verifies: ${r.original.ok ? "✓ intact" : "✗"}.</div></div></div>`;
  };
  if (!isRefresh && location.search.includes("tamper")) $("#tbtn").click();
}

// ------------------------------------------------------------------ analytics
async function viewAnalytics() {
  const an = await api("/api/analytics");
  const ev = an.evaluation || {}, b = ev.baseline || {}, k = ev.with_karigarsetu || {};
  const byExcess = an.karigars.slice().sort((x, y) => y.avg_excess_pp - x.avg_excess_pp).map((r) => ({ label: r.name, value: r.avg_excess_pp }));
  $("#main").innerHTML = `${topbar("Analytics")}
    <div class="grid two">
      <div class="card"><div class="card-h"><h3>Average wastage vs agreed, per karigar</h3><span class="sub">percentage points · red = above agreed</span></div><div class="card-b chart">${divergingBars(byExcess)}</div></div>
      <div class="card"><div class="card-h"><h3>Gold currently out, by item</h3><span class="sub">open orders</span></div><div class="card-b">${donut(Object.entries(an.gold_by_item_g))}</div></div>
    </div>
    <div class="grid two" style="margin-top:16px">
      <div class="card"><div class="card-h"><h3>On-time delivery</h3><span class="sub">share of returns on or before due date</span></div>
        <div class="card-b chart">${barChart(an.karigars.map((r) => ({ label: r.name.slice(0, 7), value: Math.round(r.on_time * 100) })), { fmt: (v) => v + "%", highlightLast: false, colorFn: (v) => (v >= 85 ? "#2F7D4F" : v >= 70 ? "#D9A441" : "#B23A2A") })}</div></div>
      <div class="card"><div class="card-h"><h3>Before vs with KarigarSetu</h3><span class="chip gold">SIMULATED · reproducible</span></div>
        <div class="card-b"><div class="compare">
          <div class="h">Measure</div><div class="h">Paper / trust</div><div class="h">With KarigarSetu</div>
          <div>Excess-wastage returns caught</div><div>found later, in disputes</div><div class="good">${esc(k.wastage_anomalies_caught_at_return || "–")} at return</div>
          <div>False wastage flags</div><div>–</div><div class="good">${k.wastage_false_flags ?? "–"}</div>
          <div>Late orders warned ≥3 days early</div><div>0 of ${b.late_orders ?? "–"}</div><div class="good">${esc(k.late_orders_warned_3plus_days_ahead || "–")}</div>
          <div>Karigar payment wait</div><div>${b.avg_payment_wait_days ?? "–"} days</div><div class="good">${k.avg_payment_wait_days ?? "–"} days</div>
          <div>Unexplained gold gap</div><div>${b.unexplained_gold_gap_g ?? "–"} g (${inr(b.unexplained_gold_gap_inr)})</div><div class="good">every gram has a two-party entry</div>
          <div>Voice notes understood first time</div><div>–</div><div class="good">${esc(k.voice_notes_parsed_without_followup || "–")}</div>
        </div><p class="muted" style="font-size:11.5px;margin:10px 0 0">From <span class="mono">scripts/evaluate.py</span> on seeded synthetic data (12 fictional karigars, 186 orders). Not field results.</p></div></div>
    </div>`;
}

// ------------------------------------------------------------------ refinery
async function viewRefinery() {
  const ex = await api("/api/refinery/expected");
  $("#main").innerHTML = `${topbar("Refinery reconciliation")}
    <div class="grid two"><div class="card"><div class="card-h"><h3>What the ledger expects</h3></div><div class="card-b">
      <div class="kv"><div><span>Scrap lots in ledger</span><b>${ex.scrap_lots}</b></div><div><span>Scrap gold</span><b>${g3(ex.scrap_g)} g</b></div>
      <div><span>Expected pure gold (97% recovery)</span><b>${g3(ex.expected_pure_g)} g</b></div><div><span>Tolerance</span><b>± 2%</b></div></div>
      <form id="rform" style="display:flex;gap:8px;margin-top:16px"><input class="input" id="rg" type="number" step="0.001" placeholder="Pure gold the refinery returned (g)" style="flex:1" value="${(ex.expected_pure_g * 0.96).toFixed(3)}"><button class="btn primary">Reconcile</button></form>
      <div id="rres" style="margin-top:14px"></div></div></div>
      <div class="card"><div class="card-h"><h3>How it works</h3></div><div class="card-b muted">Every return records scrap separately from the finished piece, confirmed by both sides. When the scrap is sent to the refinery, the Refinery Reconciliation Agent converts it to pure gold by karat (22K = 91.6%), applies the usual recovery rate, and compares it with what the refinery reports. A gap beyond 2% is flagged for review before anyone is blamed.</div></div></div>`;
  $("#rform").onsubmit = async (e) => {
    e.preventDefault();
    const r = await api("/api/refinery/reconcile", { recovered_pure_g: parseFloat($("#rg").value || "0") });
    $("#rres").innerHTML = `<div class="verify-box ${r.ok ? "ok" : "bad"}"><span class="big">${r.ok ? "✓" : "⚠️"}</span><div><b>${esc(r.message)}</b><div class="muted">Expected ${g3(r.expected_pure_g)} g · recovered ${g3(r.recovered_pure_g)} g · gap ${r.gap_g > 0 ? "+" : ""}${g3(r.gap_g)} g (${r.gap_pct}%)</div></div></div>`;
  };
}

// ------------------------------------------------------------------ karigar phone app
function phoneShell(inner) {
  return `<div class="phone"><div class="phone-screen"><div class="notch"></div><div class="statusbar"><span>${new Date().toTimeString().slice(0, 5)}</span><span>4G ▮▮▮ 🔋</span></div>${inner}</div></div>`;
}
async function renderKarigar(kid, tab = "chat") {
  await loadBasics();
  const k = S.karigars.find((x) => x.id === kid);
  if (!k) { location.hash = "#/"; return; }
  const lang = k.language;
  const t = L[lang] || L.en;
  $("#app").innerHTML = `<div class="phone-page"><div style="display:flex;gap:28px;align-items:center">
    ${phoneShell(`<div class="ptabs">${[["chat", t.chat], ["account", t.account], ["passport", t.passport]].map(([x, n]) => `<button data-t="${x}" class="${tab === x ? "on" : ""}">${n}</button>`).join("")}</div><div class="pbody" id="pbody"></div>`)}
    <div class="karigar-side" style="max-width:300px">
      <a class="logo" href="#/">${LOGO}KarigarSetu</a>
      <p class="muted">This is the <b>karigar's own app</b> (works as a WhatsApp chat too). Every gold entry needs his confirmation, in his language. He can see his full account any time.</p>
      <label class="muted" style="font-size:12px">Viewing as</label>
      <select class="input" id="kpick" style="width:100%;margin:4px 0 12px">${S.karigars.map((x) => `<option value="${x.id}" ${x.id === kid ? "selected" : ""}>${esc(x.name)} (${LANG_LABEL[x.language]})</option>`).join("")}</select>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn sm" href="#/console">← Jeweller console</a><a class="btn sm" href="#/live">▶ Live demo</a></div>
      <p class="muted" style="font-size:11.5px;margin-top:14px">Translations are drafts for review by native speakers. Voice input and read-aloud use the browser's speech engine (best in Chrome/Edge).</p>
    </div></div></div>`;
  $("#kpick").onchange = (e) => (location.hash = `#/karigar/${e.target.value}/${tab}`);
  $$(".ptabs button").forEach((b) => (b.onclick = () => (location.hash = `#/karigar/${kid}/${b.dataset.t}`)));
  await mountKarigarTab($("#pbody"), k, tab, true);
  S.view = { refresh: async () => { if (tab !== "chat") { await loadBasics(); await mountKarigarTab($("#pbody"), S.karigars.find((x) => x.id === kid), tab, true); } } };
}
function langSwitch(k) {
  return `<select class="langsel" title="Language / ಭಾಷೆ / भाषा">${langOptions(k.language)}</select>`;
}
function bindLang(root, k, after) {
  $$(".langsel", root).forEach((sel) => (sel.onchange = async () => {
    await api("/api/lang", { karigar_id: k.id, lang: sel.value });
    k.language = sel.value;
    const kk = S.karigars.find((x) => x.id === k.id); if (kk) kk.language = sel.value;
    after();
  }));
}
async function mountKarigarTab(el, k, tab, standalone) {
  const t = L[k.language] || L.en;
  delete S.chats[k.id];
  if (tab === "chat") {
    const chat = mountChat(el, {
      thread: k.id, role: "karigar", lang: k.language, title: "KarigarSetu", subtitle: `${k.name} · ${t.chat}`, avatar: "KS",
      headRight: langSwitch(k),
      suggestions: () => (k._open || []).slice(0, 2).map((o) => `${o.order_id} return ${(o.issued_g * 0.975).toFixed(3)} g, scrap 0.150 g`),
    });
    bindLang(el, k, () => (standalone ? route() : mountKarigarTab(el, k, tab, standalone)));
    api(`/api/orders?status=WITH_KARIGAR&karigar_id=${k.id}`).then((o) => { k._open = o; chat.renderSuggestions(); });
    return chat;
  }
  const acc = await api(`/api/karigars/${k.id}`);
  if (tab === "account") {
    el.innerHTML = `<div class="chat-head"><div class="avatar" style="background:${avatarColor(k.id)};color:#fff">${esc(k.name[0])}</div><div><b>${esc(k.name)}</b><small>${t.account}</small></div><div class="sp"></div>${langSwitch(k)}</div>
      <div class="pscroll">
        <div class="acct-hero"><div style="font-size:12.5px;color:#D8C8B6">${t.goldHeld}</div><div class="big">${acc.gold_held_g.toFixed(3)} g</div>
          <div class="row"><div>${t.open}<b>${acc.open_orders}</b></div><div>${t.earned}<b>${inr(acc.earned_inr)}</b></div><div>${t.due}<b>${inr(acc.awaiting_payment_inr)}</b></div></div></div>
        <div style="display:flex;justify-content:space-between;align-items:center"><b>${t.orders}</b><button class="btn sm" id="readacct">🔊 ${t.listen}</button></div>
        ${acc.orders.slice(0, 20).map((o) => `<div class="mini-order"><div><b>#${o.order_id} · ${esc(itemName(o.item, k.language))} · ${g3(o.issued_g)} g</b><span class="muted">${t.due_on} ${fmtD(o.due_date)}</span></div>${o.status === "SETTLED" ? `<span class="chip ok">${t.st.SETTLED}</span>` : o.status === "RETURNED" ? `<span class="chip warn">${t.st.RETURNED}</span>` : `<span class="chip blue">${t.st.WITH_KARIGAR}</span>`}</div>`).join("")}
      </div>`;
    $("#readacct").onclick = () => speak(`${t.goldHeld}: ${acc.gold_held_g.toFixed(1)} g. ${t.open}: ${acc.open_orders}. ${t.due}: ${Math.round(acc.awaiting_payment_inr)} ₹.`, k.language);
  } else {
    const p = await api(`/api/passport/${k.id}`);
    el.innerHTML = `<div class="chat-head"><div class="avatar" style="background:${avatarColor(k.id)};color:#fff">${esc(k.name[0])}</div><div><b>${esc(k.name)}</b><small>${t.passport}</small></div><div class="sp"></div>${langSwitch(k)}</div>
      <div class="pscroll">${passportCard(p, t)}</div>`;
  }
  bindLang(el, k, () => (standalone ? route() : mountKarigarTab(el, k, tab, standalone)));
}
function passportCard(p, t = L.en) {
  return `<div class="passport"><div class="eyebrow">KarigarSetu · Work passport</div>
    <div style="display:flex;align-items:center;gap:14px;margin-top:10px">${ring(p.score, 76)}<div><div class="tier">${esc(p.name)}</div><span class="chip ${p.tier === "Gold" ? "gold" : p.tier === "Silver" ? "blue" : ""}">${esc(p.tier)} tier</span></div></div>
    <div class="kv"><div><span>${t.score}</span><b>${p.score ?? "–"}/100</b></div><div><span>${t.ordersDone}</span><b>${p.orders_completed}</b></div>
      <div><span>${t.ontime}</span><b>${Math.round((p.on_time_rate || 0) * 100)}%</b></div><div><span>${t.over}</span><b>${p.returns_over_agreed ?? 0}</b></div>
      <div><span>Gold handled</span><b>${(p.gold_handled_g || 0).toFixed(1)} g</b></div><div><span>Wastage vs agreed</span><b>${p.avg_wastage_vs_agreed_pp > 0 ? "+" : ""}${p.avg_wastage_vs_agreed_pp ?? 0} pp</b></div></div>
    <p class="muted" style="font-size:12px;margin:12px 0 0">${esc(t.passNote)}</p>
    <div class="hash">Ledger head ${esc(p.ledger_head || "")}<br>Verified ${p.ledger_ok ? "✓" : "✗"} · as of ${esc(p.as_of)} · issued via ${esc(p.issued_by)}</div></div>`;
}

// ------------------------------------------------------------------ passport page
async function renderPassport(kid) {
  const p = await api(`/api/passport/${kid}`);
  $("#app").innerHTML = `<div class="phone-page"><div style="width:min(520px,94vw)"><a class="logo" href="#/" style="margin-bottom:14px">${LOGO}KarigarSetu</a>${passportCard(p)}
    <div style="display:flex;gap:8px;margin-top:14px"><a class="btn" href="#/console/karigars">← Karigars</a><a class="btn" href="#/karigar/${kid}/passport">Open in his app</a><button class="btn" onclick="window.print()">Print / save PDF</button></div></div></div>`;
}

// ------------------------------------------------------------------ live split demo
async function renderLive() {
  await loadBasics();
  const kid = "K01";
  const k = S.karigars.find((x) => x.id === kid);
  $("#app").innerHTML = `<div class="livepage">
    <div class="live-top"><a class="logo" href="#/">${LOGO}KarigarSetu</a><span class="chip gold">Live · simulated data</span><span class="livebox js-live"></span><div class="sp"></div>
      <button class="btn terra" id="play">▶ Play guided demo</button><button class="btn" id="reset">↺ Reset data</button><a class="btn" href="#/console">Console →</a></div>
    <div class="stage">
      <div><div class="phone-label">Jeweller · Sri Lakshmi Jewellers</div>${phoneShell(`<div class="pbody" id="jphone"></div>`)}</div>
      <div class="middle">
        <div class="agent-strip">${AGENTS.map((a) => `<div class="agent-pill" data-a="${a.k}"><span class="ic">${a.ic}</span>${a.n}</div>`).join("")}</div>
        <div class="card" id="tamperCard" style="display:none"></div>
        <div class="card" style="flex:1;display:flex;flex-direction:column"><div class="card-h"><h3>⛓ Shared ledger</h3><span class="sub" id="lverify"></span></div><div class="ledger-live" id="lliv"></div></div>
      </div>
      <div><div class="phone-label">Karigar · ${esc(k.name)} (${LANG_LABEL[k.language]})</div>${phoneShell(`<div class="ptabs">${[["chat", "Chat"], ["account", "Account"], ["passport", "Passport"]].map(([x, n]) => `<button data-t="${x}" class="${x === "chat" ? "on" : ""}">${(L[k.language] || L.en)[x]}</button>`).join("")}</div><div class="pbody" id="kphone"></div>`)}</div>
    </div>
    <div class="caption idle" id="cap">Type or speak on either phone, or press <b>Play guided demo</b>. Both screens and the ledger update live.</div>
  </div>`;
  const due = spoken(addDays(S.summary.today, 12));
  const jchat = mountChat($("#jphone"), {
    thread: "J01", role: "jeweller", lang: "en", title: "KarigarSetu", subtitle: "Sri Lakshmi Jewellers", avatar: "KS",
    suggestions: () => [`Ravi ge 42.350 gram 22 carat haar, ${due} ge beku`],
  });
  let kchat = await mountKarigarTab($("#kphone"), k, "chat", false);
  const setTab = async (tab) => {
    $$("#app .ptabs button").forEach((b) => b.classList.toggle("on", b.dataset.t === tab));
    const r = await mountKarigarTab($("#kphone"), S.karigars.find((x) => x.id === kid), tab, false);
    if (tab === "chat") kchat = r;
  };
  $$("#app .ptabs button").forEach((b) => (b.onclick = () => setTab(b.dataset.t)));
  const lastSeq = { v: 0 };
  const loadLedger = async () => {
    const [entries, v] = await Promise.all([api("/api/ledger?limit=6"), api("/api/ledger/verify")]);
    $("#lverify").innerHTML = v.ok ? `<span class="chip ok">✓ ${v.length} entries verified</span>` : `<span class="chip bad">broken at ${v.broken_at}</span>`;
    const box = $("#lliv");
    if (!box) return;
    box.innerHTML = entries.map((e) => {
      const p = e.payload, isNew = e.seq > lastSeq.v && lastSeq.v;
      const what = e.entry_type === "ISSUE" ? `${esc(p.karigar_name)} · ${g3(p.issued_g)} g ${p.karat}K ${esc(p.item)} · due ${fmtD(p.due_date)}` : e.entry_type === "RETURN" ? `piece ${g3(p.piece_g)} g · scrap ${g3(p.scrap_g)} g` : `gold ${p.gold_balance_g > 0 ? "+" : ""}${g3(p.gold_balance_g)} g · labour ${inr(p.labour_inr)} · net ${inr(p.net_payable_inr)}`;
      return `<div class="lblock" style="${isNew ? "border-color:var(--gold);box-shadow:0 0 0 3px rgba(217,164,65,.25)" : "animation:none"}"><div class="top"><b class="mono">#${String(e.seq).padStart(4, "0")} · ${e.entry_type} · #${esc(p.order_id)}</b><span class="chip ok">🔒 both agreed</span></div>
        <div style="font-size:13px;margin-top:4px">${what}</div><div class="mono muted" style="font-size:10.5px;margin-top:4px">${esc(e.hash.slice(0, 40))}… ← ${esc(e.prev_hash.slice(0, 12))}…</div></div>`;
    }).join("");
    lastSeq.v = Math.max(lastSeq.v, ...entries.map((e) => e.seq));
  };
  lastSeq.v = 0;
  await loadLedger();
  lastSeq.v = (await api("/api/ledger/verify")).length;
  S.view = { refresh: loadLedger };

  const cap = (html) => { const c = $("#cap"); c.classList.toggle("idle", !html); c.innerHTML = html || `Demo finished. Try it yourself: type on either phone.`; };
  const agent = (...names) => $$(".agent-pill").forEach((p) => p.classList.toggle("on", names.includes(p.dataset.a)));

  $("#reset").onclick = async () => { if (S.demoRunning) return; await api("/api/demo/reset", {}); route(); };
  $("#play").onclick = async () => {
    if (S.demoRunning) return;
    S.demoRunning = true; $("#play").disabled = true;
    try {
      await setTab("chat");
      cap(`<b>1 · Issue.</b> The owner gives Ravi 42.350 g of 22K gold for a haar, and just says it on WhatsApp.`); agent("intake");
      await sleep(1800);
      const r1 = await jchat.typeAndSend(`Ravi ge 42.350 gram 22 carat haar, ${due} ge beku`, 30);
      const oid = r1 && r1.payload ? r1.payload.order_id : null;
      if (!oid) throw new Error("Issue was not understood");
      cap(`<b>2 · Consent.</b> The Intake Agent understood it. Nothing is recorded yet: Ravi gets the request <b>in Kannada</b> on his phone.`); agent("intake", "consent");
      await sleep(3800);
      cap(`<b>3 · Both agree.</b> Ravi taps <b>ಸರಿ</b>. Now the entry is locked and hash-chained. The Deadline Agent checks Ravi's real speed.`); agent("consent", "deadline");
      await kchat.clickYes();
      await sleep(3800);
      cap(`<b>4 · Return.</b> Days later Ravi brings back the haar and the scrap, and says so in his own words.`); agent("intake");
      await sleep(1500);
      const r2 = await kchat.typeAndSend(`${oid} vapas 41.320 gram, scrap 0.180 gram`, 30);
      if (!r2 || r2.status !== "PENDING_CONFIRMATION") throw new Error("Return was not understood");
      await sleep(2200);
      cap(`<b>5 · Check.</b> The owner confirms. The <b>Wastage Guard</b> compares the loss with the agreed 3% and Ravi's own history.`); agent("consent", "wastage");
      await jchat.clickYes();
      await sleep(3600);
      cap(`<b>6 · Settle.</b> The <b>Settlement Agent</b> drafts gold balance + labour. Both confirm, and a UPI request goes out the same day.`); agent("settlement", "consent");
      await sleep(1200);
      await jchat.clickYes();
      await sleep(1500);
      await kchat.clickYes();
      await sleep(3800);
      cap(`<b>7 · Trust.</b> Ravi's work passport updates. It is his record, verifiable by any jeweller or lender.`); agent("trust");
      await setTab("passport");
      await sleep(4500);
      await setTab("chat");
      cap(`<b>8 · Tamper-proof.</b> What if someone quietly edits a past entry? We remove 1 g from a copy of the ledger…`); agent();
      await sleep(2200);
      const tr = await api("/api/ledger/tamper-test", {});
      const tc = $("#tamperCard");
      tc.style.display = ""; tc.innerHTML = `<div class="verify-box bad" style="margin:0"><span class="big">🕵️</span><div><b>${esc(tr.changed)} · entry #${tr.seq}</b><div style="font-size:13px">${esc(tr.message)}</div></div></div>`;
      cap(`<b>Caught instantly.</b> Verification breaks at entry #${tr.seq}. Every gram is agreed by both sides, and nobody can rewrite it later.`);
      await sleep(6000);
      tc.style.display = "none";
      cap("");
    } catch (e) {
      cap(`Demo stopped: ${esc(e.message)}. Press <b>Reset data</b> and try again.`);
    } finally {
      S.demoRunning = false; agent(); const p = $("#play"); if (p) p.disabled = false;
    }
  };
  if (location.search.includes("autoplay")) setTimeout(() => $("#play").click(), 1200);
}

// ------------------------------------------------------------------ boot
window.addEventListener("hashchange", route);
connectStream();
route();
