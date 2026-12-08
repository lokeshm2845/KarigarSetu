"""Native-script spellings of the (fictional) karigar names, so voice input in any supported language resolves.

Devanagari spellings serve Hindi, Marathi and Rajasthani.
"""
from __future__ import annotations

SCRIPT_OF = {"hi": "deva", "mr": "deva", "raj": "deva", "kn": "knda", "gu": "gujr", "te": "telu",
             "ta": "taml", "bn": "beng", "pa": "guru", "ml": "mlym"}

# name: deva, knda, gujr, telu, taml, beng, guru, mlym
_ROWS = {
    "Ravi":      ("रवि", "ರವಿ", "રવિ", "రవి", "ரவி", "রবি", "ਰਵੀ", "രവി"),
    "Manjunath": ("मंजुनाथ", "ಮಂಜುನಾಥ್", "મંજુનાથ", "మంజునాథ్", "மஞ்சுநாத்", "মঞ্জুনাথ", "ਮੰਜੂਨਾਥ", "മഞ്ജുനാഥ്"),
    "Suresh":    ("सुरेश", "ಸುರೇಶ್", "સુરેશ", "సురేష్", "சுரேஷ்", "সুরেশ", "ਸੁਰੇਸ਼", "സുരേഷ്"),
    "Prakash":   ("प्रकाश", "ಪ್ರಕಾಶ್", "પ્રકાશ", "ప్రకాష్", "பிரகாஷ்", "প্রকাশ", "ਪ੍ਰਕਾਸ਼", "പ്രകാശ്"),
    "Imran":     ("इमरान", "ಇಮ್ರಾನ್", "ઇમરાન", "ఇమ్రాన్", "இம்ரான்", "ইমরান", "ਇਮਰਾਨ", "ഇമ്രാൻ"),
    "Venkatesh": ("वेंकटेश", "ವೆಂಕಟೇಶ್", "વેંકટેશ", "వెంకటేష్", "வெங்கடேஷ்", "ভেঙ্কটেশ", "ਵੈਂਕਟੇਸ਼", "വെങ്കിടേഷ്"),
    "Gopal":     ("गोपाल", "ಗೋಪಾಲ್", "ગોપાલ", "గోపాల్", "கோபால்", "গোপাল", "ਗੋਪਾਲ", "ഗോപാൽ"),
    "Shankar":   ("शंकर", "ಶಂಕರ್", "શંકર", "శంకర్", "சங்கர்", "শংকর", "ਸ਼ੰਕਰ", "ശങ്കർ"),
    "Anil":      ("अनिल", "ಅನಿಲ್", "અનિલ", "అనిల్", "அனில்", "অনিল", "ਅਨਿਲ", "അനിൽ"),
    "Basavaraj": ("बसवराज", "ಬಸವರಾಜ್", "બસવરાજ", "బసవరాజ్", "பசவராஜ்", "বসবরাজ", "ਬਸਵਰਾਜ", "ബസവരാജ്"),
    "Kiran":     ("किरण", "ಕಿರಣ್", "કિરણ", "కిరణ్", "கிரண்", "কিরণ", "ਕਿਰਨ", "കിരൺ"),
    "Mahesh":    ("महेश", "ಮಹೇಶ್", "મહેશ", "మహేష్", "மகேஷ்", "মহেশ", "ਮਹੇਸ਼", "മഹേഷ്"),
}
_SCRIPTS = ("deva", "knda", "gujr", "telu", "taml", "beng", "guru", "mlym")
NATIVE = {name: dict(zip(_SCRIPTS, row)) for name, row in _ROWS.items()}
_VIRAMAS = ("्", "್", "્", "్", "்", "্", "੍", "്")


def local_name(name: str, lang: str) -> str:
    """The name written in the script of `lang` (falls back to the Latin spelling)."""
    return NATIVE.get(name, {}).get(SCRIPT_OF.get(lang, ""), name)


def aliases(names: list[str]) -> dict[str, str]:
    out: dict[str, str] = {}
    for name in names:
        for native in NATIVE.get(name, {}).values():
            out[native] = name
            if native.endswith(_VIRAMAS):        # speech output often drops the final virama
                out[native[:-1]] = name
    return out
