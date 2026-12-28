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

    def poster(self, phrase="le plat du jour", origine=ORIGINE, brut=None):   # phrase que la base ne comprend pas : va au modele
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
        self.assertEqual(Fausse.vus[0][1]["messages"][1], {"role": "user", "content": "le plat du jour"})

    # --- /dicte : son -> texte. Le moteur est remplace par un faux ; aucun vrai modele ici.
    def dicter(self, son=b"RIFFfaux", origine=ORIGINE, requete=""):
        req = urllib.request.Request(self.url + "/dicte" + requete, son, {"Content-Type": "audio/mp4", **({"Origin": origine} if origine else {})})
        try:
            with urllib.request.urlopen(req, timeout=20) as r:
                return r.status, json.load(r)
        except urllib.error.HTTPError as e:
            return e.code, json.loads(e.read() or b"{}")
        except (ConnectionError, urllib.error.URLError):
            return 0, {}        # refuse avant la fin de l'envoi (corps trop gros) : la connexion est coupee

    class FauxModele:
        def __init__(self, textes=("deux bo bun", "et un coca"), erreur=None): self.textes, self.erreur, self.vus = textes, erreur, []
        def transcribe(self, f, **k):
            if self.erreur: raise self.erreur
            self.vus.append((f.read(), k))
            return [type("S", (), {"text": " " + t})() for t in self.textes], None

    def test_dicte_sans_moteur_dit_indisponible_et_non_texte_vide(self):
        self.srv.dictee.modele = None
        self.assertEqual(self.dicter(), (200, {"etat": "indisponible"}))

    def test_dicte_rend_le_texte_et_passe_langue_et_amorce(self):
        m = self.srv.dictee.modele = self.FauxModele()
        self.assertEqual(self.dicter(son=b"abc"), (200, {"etat": "ok", "texte": "deux bo bun et un coca"}))
        self.assertEqual(self.dicter(requete="?lang=zh")[0], 200)
        self.assertEqual(m.vus[0][0], b"abc")
        self.assertEqual([k["language"] for _, k in m.vus], ["fr", "zh"])
        self.assertIn("Bò Bún", m.vus[0][1]["initial_prompt"]); self.assertIn("Banh Mi", m.vus[0][1]["initial_prompt"])
        self.assertLessEqual(len(m.vus[0][1]["initial_prompt"]), 520)
        self.assertIn("Bò Bún Boeuf", m.vus[0][1]["initial_prompt"])          # noms entiers, les plus difficiles a la fin
        self.assertEqual(Fausse.vus, [])            # la dictee n'appelle pas la passerelle

    def test_dicte_son_illisible_dit_indisponible(self):
        self.srv.dictee.modele = self.FauxModele(erreur=ValueError("son illisible"))
        self.assertEqual(self.dicter(), (200, {"etat": "indisponible"}))

    def test_dicte_occupee_ne_ressemble_pas_a_rien_entendu(self):
        self.srv.dictee.modele = self.FauxModele(); ancien = serveur.DICTE_ATTENTE; serveur.DICTE_ATTENTE = 0.2
        self.srv.dictee.verrou.acquire()
        try:
            self.assertEqual(self.dicter(), (200, {"etat": "occupe"}))
        finally:
            self.srv.dictee.verrou.release(); serveur.DICTE_ATTENTE = ancien

    def test_dicte_refus(self):
        m = self.srv.dictee.modele = self.FauxModele()
        self.assertEqual(self.dicter(origine="https://ailleurs.test")[0], 403)
        self.assertEqual(self.dicter(origine=None)[0], 403)
        self.assertIn(self.dicter(son=b"x" * (serveur.DICTE_MAX + 1))[0], (413, 0))
        self.assertEqual(self.dicter(son=b"")[0], 413)
        self.assertEqual(m.vus, [])                 # rien n'a ete transcrit

    # --- base de connaissances (rapprocher.py) : commande tapee comprise sans modele ---
    def _base(self):
        import rapprocher
        return rapprocher.charger(json.load(open(os.path.join(serveur.ICI, "carte.json"), encoding="utf-8")))

    def _l(self, phrase):
        r = self._base().analyser(phrase)
        return r["sur"], [(x["id"], x["qte"], x["options"]) for x in r["lignes"]]

    def test_base_phrases_comprises(self):
        cas = {
            "2 bo bun boeuf 1 coca": [("bobun-b", 2, {}), ("coca", 1, {})],
            "Deux bò bún bœuf et un coca.": [("bobun-b", 2, {}), ("coca", 1, {})],
            "Bonjour, je voudrais un loc lac et une eau minérale s'il vous plaît": [("loclac", 1, {}), ("eau", 1, {})],
            "3 menus B avec riz cantonais": [("B", 3, {"base": "Riz cantonais"})],
            "menu B nems poulet porc caramel riz cantonais": [("B", 1, {"side": "2 Nems poulet", "main": "Porc caramel", "base": "Riz cantonais"})],
            "soupe de raviolis pas piquante": [("soupe", 1, {"piquant": "non_piquant"})],
            "banh mi boeuf sans coriandre sans mayo piquant x2": [("bm-boeuf", 2, {"coriandre": "sans", "mayo": "sans", "spice": "piquant"})],
            "coca x2, biere, 2 perrier": [("coca", 2, {}), ("biere", 1, {}), ("perrier", 2, {})],
            "coca 33 cl et un coca": [("coca", 2, {})],
            "两个牛肉法棍和一杯芒果奶茶": [("bm-boeuf", 2, {}), ("mt-mangue", 1, {})],
            "B套餐 叉烧 炒饭": [("B", 1, {"main": "Porc laqué", "base": "Riz cantonais"})],
            "抄手汤不辣": [("soupe", 1, {"piquant": "non_piquant"})],
        }
        for phrase, attendu in cas.items():
            self.assertEqual(self._l(phrase), (True, attendu), phrase)

    def test_base_une_portion_n_est_pas_une_quantite(self):
        self.assertEqual(self._l("2 nems au poulet"), (True, [("nems", 1, {"type": "poulet"})]))
        self.assertEqual(self._l("4个虾卷"), (True, [("pap", 1, {})]))
        self.assertFalse(self._l("3 nems")[0])                    # 3 portions ou 3 pieces : au modele

    def test_base_ne_tranche_pas_ce_qui_est_douteux(self):
        for phrase in ["menu A et une salade d'algues", "menu F nems riz", "un bo bun beuf", "2 pizzas", "un the au lait",
                       "non finalement pas de coca", "un coca non deux", "bonjour", ""]:
            self.assertFalse(self._l(phrase)[0], phrase)
        self.assertTrue(self._base().analyser("non finalement pas de coca")["ambigu"])

    def test_base_ce_qu_elle_rend_passe_la_validation_de_la_carte(self):
        b = self._base()
        carte = b.carte
        for i, noms in json.load(open(os.path.join(serveur.ICI, "connaissances.json"), encoding="utf-8"))["plats"].items():
            for nom in noms:
                r = b.analyser(nom)
                self.assertTrue(r["sur"], nom)
                self.assertEqual(r["lignes"][0]["id"], i, nom)
                self.assertEqual(serveur.valider({"lignes": r["lignes"]}, carte)[2], 0, nom)

    def test_phrase_comprise_par_la_base_ne_touche_ni_modele_ni_quota(self):
        avant, compte = len(Fausse.vus), self.etat.compteur()
        code, d, _ = self.poster("2 bo bun boeuf 1 coca")
        self.assertEqual((code, d["etat"]), (200, "ok"))
        self.assertEqual([(l["id"], l["qte"]) for l in d["lignes"]], [("bobun-b", 2), ("coca", 1)])
        self.assertEqual(len(Fausse.vus), avant)
        self.assertEqual(self.etat.compteur(), compte)

    def test_modele_en_panne_la_base_sert_de_secours_sauf_si_elle_hesite(self):
        Fausse.code = 503
        code, d, _ = self.poster("un coca et une pizza")
        self.assertEqual((d["etat"], [l["id"] for l in d.get("lignes", [])], d.get("incompris")), ("ok", ["coca"], ["pizza"]))
        code, d, _ = self.poster("non finalement pas de coca")
        self.assertEqual(d["etat"], "occupe")

    def test_sante_sans_jeton(self):
        with urllib.request.urlopen(self.url + "/sante", timeout=5) as r:
            t = r.read().decode()
        self.assertEqual(json.loads(t)["plats"], 50); self.assertNotIn(JETON, t)


if __name__ == "__main__":
    unittest.main()
