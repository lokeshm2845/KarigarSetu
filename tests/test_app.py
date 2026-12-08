"""Tests for the Round 2 additions: native-script intake, localized replies, persistence, Copilot, tamper test."""
import os
import sys
import tempfile
import unittest
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.agents import copilot, intake  # noqa: E402
from app.i18n import t  # noqa: E402
from app.names import aliases  # noqa: E402
from app.seed import open_ledger  # noqa: E402

TODAY = date(2026, 12, 8)
NAMES = ["Ravi", "Imran", "Suresh"]


class NativeScriptIntake(unittest.TestCase):
    def test_kannada_script_issue(self):
        p = intake.parse("ರವಿ ಗೆ ೪೨.೩೫೦ ಗ್ರಾಂ 22 ಕ್ಯಾರೆಟ್ ಹಾರ 20 ಡಿಸೆಂಬರ್", NAMES, TODAY, name_aliases=aliases(NAMES))
        self.assertEqual((p["intent"], p["karigar"], p["weight_g"], p["item"]), ("ISSUE", "Ravi", 42.35, "haar"))
        self.assertEqual(p["due_date"], "2026-12-20")

    def test_hindi_script_issue(self):
        p = intake.parse("इमरान को 2 तोला 22 कैरेट चेन 20 दिसंबर तक", NAMES, TODAY, name_aliases=aliases(NAMES))
        self.assertEqual((p["karigar"], p["item"]), ("Imran", "chain"))
        self.assertAlmostEqual(p["weight_g"], 23.328, places=3)


class MoreLanguages(unittest.TestCase):
    CASES = {
        "te": "రవికి ౪౨.౩౫౦ గ్రాములు 22 క్యారెట్ హారం 20 డిసెంబర్",
        "ta": "ரவிக்கு 42.350 கிராம் 22 கேரட் ஆரம் 20 டிசம்பர்",
        "bn": "রবিকে ৪২.৩৫০ গ্রাম 22 ক্যারেট হার 20 ডিসেম্বর",
        "gu": "રવિને ૪૨.૩૫૦ ગ્રામ 22 કેરેટ હાર 20 ડિસેમ્બર",
        "pa": "ਰਵੀ ਨੂੰ ੪੨.੩੫੦ ਗ੍ਰਾਮ 22 ਕੈਰੇਟ ਹਾਰ 20 ਦਸੰਬਰ",
        "ml": "രവിക്ക് 42.350 ഗ്രാം 22 കാരറ്റ് നെക്ലേസ് 20 ഡിസംബർ",
        "mr": "रवि ला ४२.३५० ग्रॅम 22 कॅरेट हार 20 डिसेंबर",
    }

    def test_issue_in_every_script(self):
        for lang, text in self.CASES.items():
            with self.subTest(lang=lang):
                p = intake.parse(text, NAMES, TODAY, name_aliases=aliases(NAMES))
                self.assertEqual((p["karigar"], p["weight_g"], p["item"], p["due_date"]),
                                 ("Ravi", 42.35, "haar", "2026-12-20"), p.get("normalized"))

    def test_consent_words(self):
        from app.agents import consent
        for w in ("సరే", "சரி", "হ্যাঁ", "હા", "ਹਾਂ", "ശരി", "होय", "हां"):
            self.assertTrue(consent.interpret(w), w)
        for w in ("కాదు", "இல்லை", "না", "ના", "ਨਹੀਂ", "ഇല്ല", "नाही", "कोनी"):
            self.assertFalse(consent.interpret(w), w)

    def test_every_template_has_every_language(self):
        from app.i18n import LANGS, T
        for key, table in T.items():
            self.assertEqual(set(table), set(LANGS), key)


class Localization(unittest.TestCase):
    def test_item_and_template_localized(self):
        kn = t("issue", "kn", name="Ravi", g="1.000", k=22, item="haar", oid="A1", due="2026-12-20")
        self.assertIn("ಹಾರ", kn)
        self.assertIn("Haar", t("issue", "en", name="Ravi", g="1.000", k=22, item="haar", oid="A1", due="2026-12-20"))


class AppState(unittest.TestCase):
    def setUp(self):
        fd, self.db = tempfile.mkstemp(suffix=".db")
        os.close(fd)
        os.remove(self.db)

    def tearDown(self):
        for s in ("", "-wal", "-shm"):
            if os.path.exists(self.db + s):
                os.remove(self.db + s)

    def test_seed_once_and_persist(self):
        ks = open_ledger(TODAY, self.db)
        n = len(ks.ledger.entries())
        self.assertGreater(n, 100)
        r = ks.handle_message("jeweller", "J01", "Ravi ge 10.000 gram 22 carat ring 20 December", TODAY)
        ks.handle_reply("karigar", r["pending_id"], "ಸರಿ", TODAY)
        ks.ledger.close()
        again = open_ledger(TODAY, self.db)        # reopening must not seed a second time
        self.assertEqual(len(again.ledger.entries()), n + 1)
        self.assertTrue(again.ledger.verify()["ok"])
        self.assertTrue(any(m["kind"] == "confirm" for m in again.ledger.messages("K01")))
        again.ledger.close()

    def test_karigar_gets_confirmation_in_kannada(self):
        ks = open_ledger(TODAY, ":memory:")
        r = ks.handle_message("jeweller", "J01", "Ravi ge 12.500 gram 22 carat chain 22 December", TODAY)
        req = [x for x in r["replies"] if x["to"] == "K01"][0]
        self.assertIn("ಖಚಿತಪಡಿಸಿ", req["text_local"])

    def test_copilot_intents(self):
        ks = open_ledger(TODAY, ":memory:")
        self.assertEqual(copilot.answer("summary", ks)["intent"], "summary")
        self.assertEqual(copilot.answer("gold with Ravi", ks)["intent"], "karigar")
        self.assertEqual(copilot.answer("any wastage flags?", ks)["intent"], "wastage")
        self.assertEqual(copilot.answer("which orders are late?", ks)["intent"], "deadlines")

    def test_tamper_endpoint_leaves_real_ledger_intact(self):
        os.environ["KARIGARSETU_DB"] = ":memory:"
        from app import config, main
        config.DB_PATH = ":memory:"
        main.STATE.clear()
        r = main.tamper_test()
        self.assertFalse(r["tampered"]["ok"])
        self.assertTrue(main.verify()["ok"])


class VercelMode(unittest.TestCase):
    def test_entrypoint_and_polling(self):
        import api.index as entry
        from fastapi.testclient import TestClient
        from app import config, main
        config.DB_PATH = ":memory:"
        main.STATE.clear()
        self.assertIs(entry.app, main.app)
        c = TestClient(main.app)
        self.assertIn(c.get("/api/config").json()["realtime"], ("sse", "poll"))
        first = c.get("/api/events").json()
        self.assertEqual(first["events"], [])
        c.post("/api/daily-check")
        nxt = c.get(f"/api/events?after={first['seq']}").json()
        self.assertTrue(any(e["kind"] == "refresh" for e in nxt["events"]))
        self.assertTrue(c.get(f"/api/events?after={nxt['seq'] + 50}").json()["resync"])
        self.assertTrue(config.DB_PATH)


if __name__ == "__main__":
    unittest.main()
