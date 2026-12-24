# -*- coding: utf-8 -*-
"""Essais du service contre une fausse passerelle (200, 401, 429, 503, reponse abimee). Aucun appel reel.
Usage : python -m unittest assistant/test_serveur.py   (depuis la racine du depot)"""
import json, os, sys, tempfile, threading, unittest, urllib.error, urllib.request
from http.server import BaseHTTPRequestHandler, HTTPServer

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import serveur

ORIGINE = "https://exemple.test"
JETON = "jeton-de-test-jamais-reel"


class Fausse(BaseHTTPRequestHandler):
    code, contenu, vus = 200, "{}", []
    def log_message(self, *a): pass
    def do_POST(self):
        n = int(self.headers["Content-Length"]); corps = json.loads(self.rfile.read(n))
        Fausse.vus.append((self.headers.get("Authorization"), corps))
        b = json.dumps({"choices": [{"finish_reason": "stop", "message": {"content": Fausse.contenu}}]}).encode() \
            if Fausse.code == 200 else b'{"error":"x"}'
        self.send_response(Fausse.code); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)


class Essais(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.fausse = HTTPServer(("127.0.0.1", 0), Fausse)
        threading.Thread(target=cls.fausse.serve_forever, daemon=True).start()
        cls.dossier = tempfile.mkdtemp(prefix="cs_tmp_nr_assistant_")
        os.environ.update(AI_BASE_URL="http://127.0.0.1:%d" % cls.fausse.server_address[1], AI_MODEL="m",
                          AI_API_TOKEN=JETON, ASSISTANT_PORT="0", ASSISTANT_ORIGINES=ORIGINE, ASSISTANT_MAX_JOUR="1000")
        serveur.INTERVALLE = 0
        cls.srv, cls.etat = serveur.creer(cls.dossier)
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()
        cls.url = "http://127.0.0.1:%d" % cls.srv.server_address[1]

    def setUp(self):
        Fausse.code, Fausse.contenu = 200, '{"lignes":[],"incompris":[]}'
        Fausse.vus.clear(); self.etat.par_ip.clear()

    def poster(self, phrase="un coca", origine=ORIGINE, brut=None):
        b = brut if brut is not None else json.dumps({"phrase": phrase}).encode()
        req = urllib.request.Request(self.url + "/commande", b, {"Content-Type": "application/json", **({"Origin": origine} if origine else {})})
        try:
            with urllib.request.urlopen(req, timeout=20) as r:
                return r.status, json.load(r), r.read
        except urllib.error.HTTPError as e:
            return e.code, json.loads(e.read() or b"{}"), None

    def test_reponse_valide(self):
        Fausse.contenu = json.dumps({"lignes": [{"id": "coca", "qte": 2, "options": {}}, {"id": "soupe", "qte": 1, "options": {"piquant": "non_piquant"}},
                                               {"id": "B", "qte": 1, "options": {"base": "Riz cantonais"}}], "incompris": []})
        code, c, _ = self.poster()
        self.assertEqual((code, c["etat"]), (200, "ok"))
        self.assertEqual(c["lignes"], [{"id": "coca", "qte": 2, "options": {}}, {"id": "soupe", "qte": 1, "options": {"piquant": "non_piquant"}},
                                       {"id": "B", "qte": 1, "options": {"base": "Riz cantonais"}}])

    def test_ce_qui_n_est_pas_sur_la_carte_est_retire(self):
        Fausse.contenu = json.dumps({"lignes": [{"id": "pizza", "qte": 1}, {"id": "coca", "qte": 99}, {"id": "coca", "qte": "2"}, {"id": "coca", "qte": True},
                                               {"id": "soupe", "qte": 1, "options": {"piquant": "tres", "prix": "0"}}, "texte", {"id": "eau", "qte": 1, "options": "x"}],
                                     "incompris": ["pizza"]})
        _, c, _ = self.poster()
        self.assertEqual(c["lignes"], [{"id": "soupe", "qte": 1, "options": {}}, {"id": "eau", "qte": 1, "options": {}}])
        self.assertEqual(c["incompris"], ["pizza"])

    def test_la_reponse_ne_porte_jamais_de_prix(self):
        Fausse.contenu = json.dumps({"lignes": [{"id": "coca", "qte": 1, "prix": 0.01, "options": {}}], "total": 0})
        _, c, _ = self.poster()
        self.assertEqual(set(c), {"etat", "lignes", "incompris"}); self.assertEqual(set(c["lignes"][0]), {"id", "qte", "options"})

    def test_occupe_quota_indisponible_ne_ressemblent_pas_a_rien_compris(self):
        for code, attendu in ((503, "occupe"), (429, "quota"), (401, "indisponible"), (502, "indisponible")):
            Fausse.code = code
            http, c, _ = self.poster()
            self.assertEqual((http, c), (200, {"etat": attendu}), code)
            self.assertNotIn("lignes", c)

    def test_reponse_abimee(self):
        for contenu in ("pas du json", "[1,2]", '"texte"'):
            Fausse.contenu = contenu
            _, c, _ = self.poster()
            self.assertIn(c["etat"], ("indisponible", "ok"))
            if c["etat"] == "ok": self.assertEqual(c["lignes"], [])
        Fausse.contenu = "pas du json"
        self.assertEqual(self.poster()[1], {"etat": "indisponible"})

    def test_origine(self):
        self.assertEqual(self.poster(origine="https://ailleurs.test")[0], 403)
        self.assertEqual(self.poster(origine=None)[0], 403)
        self.assertEqual(Fausse.vus, [])            # rien n'est parti vers la passerelle

    def test_entrees_refusees_sans_appel(self):
        self.assertEqual(self.poster(phrase="x" * 401)[0], 400)
        self.assertEqual(self.poster(phrase="   ")[0], 400)
        self.assertEqual(self.poster(brut=b"{")[0], 400)
        self.assertEqual(self.poster(brut=b'{"phrase":"' + b"a" * 5000 + b'"}')[0], 413)
        self.assertEqual(Fausse.vus, [])

    def test_limite_par_adresse(self):
        codes = [self.poster()[0] for _ in range(serveur.PAR_MINUTE + 2)]
        self.assertEqual(codes, [200] * serveur.PAR_MINUTE + [429, 429])
        self.assertEqual(len(Fausse.vus), serveur.PAR_MINUTE)

    def test_plafond_du_jour(self):
        avant = self.etat.compteur()
        self.poster()
        self.assertEqual(self.etat.compteur(), avant + 1)
        srv2, etat2 = None, None
        os.environ["ASSISTANT_MAX_JOUR"] = "0"
        try:
            c, issue = serveur.traiter(self.etat, {"plats": [], "menus": {}}, "s", "un coca", 0)
            self.assertEqual((c, issue), ({"etat": "quota"}, "quota_local"))
        finally:
            os.environ["ASSISTANT_MAX_JOUR"] = "1000"

    def test_le_jeton_part_vers_la_passerelle_et_nulle_part_ailleurs(self):
        code, c, _ = self.poster()
        self.assertEqual(Fausse.vus[0][0], "Bearer " + JETON)
        self.assertNotIn(JETON, json.dumps(c))
        self.assertEqual(Fausse.vus[0][1]["messages"][1], {"role": "user", "content": "un coca"})

    def test_sante_sans_jeton(self):
        with urllib.request.urlopen(self.url + "/sante", timeout=5) as r:
            t = r.read().decode()
        self.assertEqual(json.loads(t)["plats"], 50); self.assertNotIn(JETON, t)


if __name__ == "__main__":
    unittest.main()
