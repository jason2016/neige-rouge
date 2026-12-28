# -*- coding: utf-8 -*-
"""Comprendre une commande TAPEE a partir de la base de connaissances (connaissances.json), sans modele.

Principe : on ne repond ici que si TOUTE la phrase est comprise sans ambiguite. Le moindre mot inconnu,
la moindre hesitation (un chiffre qui peut etre une quantite ou une portion, un mot qui peut etre un choix
de menu ou un plat a part) -> on rend la main au modele. Une reponse rapide et fausse serait pire qu'une
reponse lente : le client valide son panier, mais il ne relit pas tout.

analyser(phrase) -> {"lignes": [...], "inconnus": [...], "sur": bool, "ambigu": bool}
  sur     : la phrase entiere a ete comprise -> utilisable telle quelle
  ambigu  : il y avait une hesitation -> ne PAS utiliser « lignes », meme en secours
"""
import json, os, re, unicodedata

ICI = os.path.dirname(os.path.abspath(__file__))
NEGATIONS = {"non", "pas", "sans", "plutot", "finalement", "annule", "annuler", "enleve", "enlever", "retire", "retirer", "不", "别", "没"}
_CJK = re.compile(r"([\u4e00-\u9fff])")


def mots(texte):
    """Minuscules, sans accents, ponctuation -> espace, un mot par sinogramme, pluriel en -s retire."""
    t = texte.lower().replace("œ", "oe").replace("×", " x ")
    t = "".join(c for c in unicodedata.normalize("NFD", t) if unicodedata.category(c) != "Mn")
    t = _CJK.sub(r" \1 ", t)
    t = re.sub(r"[^a-z0-9\u4e00-\u9fff]+", " ", t)
    return [m[:-1] if len(m) > 3 and m.endswith("s") and m.isalpha() else m for m in t.split()]


class Base:
    def __init__(self, carte, conn):
        self.carte = carte
        self.plats = {p["id"]: p for p in carte["plats"]}
        self.menus = carte["menus"]
        self.portions = {k: v for k, v in conn["portions"].items() if not k.startswith("_")}
        self.quantites = {tuple(mots(k))[0]: v for k, v in conn["quantites"].items()}
        self.vides = sorted({tuple(mots(m)) for m in conn["mots_sans_effet"]} - {()}, key=len, reverse=True)
        self.separateurs = {tuple(mots(m))[0] for m in conn["separateurs"]}
        # Noms de plats : (mots, id, options posees par le nom, portion dite dans le nom)
        noms = {}
        def nom(texte, i, options=None, portion=False):
            cle = tuple(mots(texte))
            if cle:
                noms.setdefault(cle, (i, options or {}, portion))
        for i, liste in conn["plats"].items():
            if i not in self.plats:
                raise ValueError("connaissances.json : plat inconnu de la carte : %s" % i)
            p = self.plats[i]
            for texte in [p["fr"]] + liste + ([re.split(r"[·（(]", p["zh"])[0]] if i not in self.menus else []):
                texte = re.sub(r"\b\d+\s*cl\b", " ", texte, flags=re.I)
                n = self.portions.get(i)
                sans = re.sub(r"^\s*\d+\s*个?\s*", "", texte) if n else texte      # « 2 Nems… » -> « Nems… »
                nom(sans, i)
                if n:
                    for chiffre in [str(n)] + [k for k, v in conn["quantites"].items() if v == n]:
                        nom("%s %s" % (chiffre, sans), i, portion=True)
                        nom("%s 个 %s" % (chiffre, sans), i, portion=True)
        for e in conn["plats_avec_option"]:
            n = self.portions.get(e["id"])
            for texte in e["mots"]:
                nom(texte, e["id"], e["options"])
                if n:
                    for chiffre in [str(n)] + [k for k, v in conn["quantites"].items() if v == n]:
                        nom("%s %s" % (chiffre, texte), e["id"], e["options"], portion=True)
        self.noms = noms
        self.long_nom = max(len(k) for k in noms)
        # Options par plat : {id: {mots: (cle, valeur)}}
        self.options = {}
        for i, p in self.plats.items():
            d = {}
            if i in self.menus:
                for etape in self.menus[i]["etapes"]:
                    for c in etape["choix"]:
                        textes = [c["fr"], c["zh"], re.sub(r"^\d+\s*", "", c["fr"])] + conn["choix_de_menu"].get(c["fr"], [])
                        for texte in textes:
                            cle = tuple(mots(texte))
                            if cle:
                                d.setdefault(cle, (etape["key"], c["fr"]))
            else:
                for o in p.get("options", []):
                    valeurs = {c["v"] for c in o["choix"]}
                    for v, textes in conn["options"].get(o["key"], {}).items():
                        if v in valeurs:
                            for texte in textes:
                                d.setdefault(tuple(mots(texte)), (o["key"], v))
            self.options[i] = d

    def _plus_long(self, table, m, i, borne):
        for n in range(min(borne, len(m) - i), 0, -1):
            v = table.get(tuple(m[i:i + n]))
            if v is not None:
                return n, v
        return 0, None

    def analyser(self, phrase):
        m = mots(phrase)
        lignes, inconnus, ambigu = [], [], False
        qte, sep, i = None, True, 0            # sep : un separateur (ou le debut) precede le mot courant
        ouverte = None                         # derniere ligne posee : elle peut encore recevoir des options

        def etapes_libres(l):
            if l is None or l["id"] not in self.menus:
                return False
            return any(e["key"] not in l["options"] for e in self.menus[l["id"]]["etapes"])

        while i < len(m):
            # « 33 cl » n'est pas une quantite
            if m[i].isdigit() and i + 1 < len(m) and m[i + 1] == "cl":
                i += 2; continue
            if re.fullmatch(r"\d+cl", m[i]):
                i += 1; continue
            n_o, opt = (self._plus_long(self.options[ouverte["id"]], m, i, 6) if ouverte else (0, None))
            n_p, plat = self._plus_long(self.noms, m, i, self.long_nom)
            if n_o and n_o >= n_p:
                cle, valeur = opt
                if n_o == n_p and (qte is not None or (sep and i > 0)):
                    ambigu = True              # « menu A et une salade d'algues » : choix du menu, ou plat a part ?
                if cle in ouverte["options"] and ouverte["options"][cle] != valeur:
                    ambigu = True              # deux valeurs pour la meme option
                if qte not in (None, 1) and n_o != n_p:
                    ambigu = True              # un chiffre devant une option
                ouverte["options"][cle] = valeur
                i += n_o; qte = None; sep = False
                continue
            if n_p:
                ident, options, portion = plat
                if etapes_libres(ouverte) and qte is None and not sep:
                    ambigu = True              # « menu F nems riz » : un plat colle a un menu incomplet
                if ident in self.portions and not portion and qte is not None and qte > 1:
                    ambigu = True              # « 3 nems » : 3 portions, ou 3 pieces ?
                ouverte = {"id": ident, "qte": qte or 1, "options": dict(options)}
                lignes.append(ouverte)
                i += n_p; qte = None; sep = False
                # quantite apres le nom : « coca x2 », « coca x 2 »
                if i < len(m) and re.fullmatch(r"x\d+", m[i]):
                    ouverte["qte"] = int(m[i][1:]); i += 1
                elif i + 1 < len(m) and m[i] == "x" and m[i + 1].isdigit():
                    ouverte["qte"] = int(m[i + 1]); i += 2
                continue
            if m[i].isdigit() or m[i] in self.quantites:
                if qte is not None:
                    ambigu = True
                qte = int(m[i]) if m[i].isdigit() else self.quantites[m[i]]
                i += 1
                continue
            if m[i] in self.separateurs:
                sep = True; i += 1
                continue
            # quantite apres les options : « banh mi boeuf sans coriandre x2 »
            if ouverte and ouverte["qte"] == 1 and qte is None and re.fullmatch(r"x\d+", m[i]):
                ouverte["qte"] = int(m[i][1:]); i += 1
                continue
            if m[i] in NEGATIONS:
                ambigu = True                  # « non, finalement pas de coca » : une correction se lit, elle ne se devine pas
            for v in self.vides:
                if tuple(m[i:i + len(v)]) == v:
                    i += len(v); break
            else:
                inconnus.append(m[i]); i += 1; sep = False
        if qte is not None and qte != 1:
            ambigu = True                      # un chiffre reste sans plat
        # memes plats, memes options -> une seule ligne
        fusion = []
        for l in lignes:
            if not 1 <= l["qte"] <= 20:
                ambigu = True
            for f in fusion:
                if f["id"] == l["id"] and f["options"] == l["options"]:
                    f["qte"] += l["qte"]; break
            else:
                fusion.append(l)
        return {"lignes": fusion, "inconnus": inconnus, "ambigu": ambigu,
                "sur": bool(fusion) and not inconnus and not ambigu}


def charger(carte, dossier=ICI):
    return Base(carte, json.load(open(os.path.join(dossier, "connaissances.json"), encoding="utf-8")))
