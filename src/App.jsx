import { tx, EN_PLATS, LANGUES } from "./i18n.js";
import { useState, useEffect, useRef } from "react";
import InstallPrompt from "./components/InstallPrompt";
import { bloquerMiseAJour, operation } from "./components/miseAJour";
import { SuiviPage, ComptoirPage, EcranPrets, ReglagePosteComptoir } from "./components/Suivi";
import { AssistantFlottant } from "./components/Assistant";
import { ASSISTANT_ACTIF } from "./components/assistantConfig";
import { estPosteComptoir, activerPosteComptoir, demandeModeComptoir } from "./components/posteComptoir";
import { sessionValide, connecterPersonnel, deconnecterPersonnel, fetchPersonnel, EVT_SESSION_EXPIREE, messageErreurConnexion } from "./components/sessionPersonnel";

const SPICE_CHOICES = [
  { value: "no_spicy", fr: "Non piquant", zh: "不辣" },
  { value: "mild", fr: "Peu piquant", zh: "微辣" },
  { value: "medium", fr: "Piquant", zh: "正常辣" },
  { value: "extra", fr: "Très piquant", zh: "加辣" },
];
const ICE_CHOICES = [
  { value: "ice", fr: "Avec glaçons", zh: "加冰" },
  { value: "no_ice", fr: "Sans glaçons", zh: "不加冰" },
];

const SPICE_OPT   = { key: "spice", fr: "Piquant", zh: "辣度", required: true, choices: SPICE_CHOICES };
const ICE_OPT     = { key: "ice", fr: "Glaçons", zh: "冰度", required: true, choices: ICE_CHOICES };
const PIQUANT_OPT = { key: "piquant", fr: "Niveau de piquant", zh: "辣度", required: true, choices: [
  { value: "piquant",     fr: "Piquant",     zh: "辣"  },
  { value: "non_piquant", fr: "Non piquant", zh: "不辣" },
] };
const EGG_OPT = { key: "egg", fr: "Œuf", zh: "加蛋选项", required: true, choices: [
  { value: "avec_egg", fr: "Avec œuf (+1€)", zh: "加蛋 (+1€)", price: 1.00 },
  { value: "sans_egg", fr: "Sans œuf",       zh: "不加蛋",      price: 0    },
] };
const NEM_TYPE_OPT = { key: "type", fr: "Choix", zh: "选择", required: true, choices: [
  { value: "poulet",  fr: "Poulet",  zh: "鸡肉", price: 0 },
  { value: "legumes", fr: "Légumes", zh: "蔬菜", price: 0 },
] };
const MOCHI_FLAVOR_OPT = { key: "flavor", fr: "Parfum", zh: "口味", required: true, choices: [
  { value: "mangue",   fr: "Mangue",       zh: "芒果",  price: 0 },
  { value: "the_vert", fr: "Thé Vert",     zh: "抹茶",  price: 0 },
  { value: "coco",     fr: "Noix de Coco", zh: "椰子",  price: 0 },
  { value: "vanille",  fr: "Vanille",      zh: "香草",  price: 0 },
  { value: "chocolat", fr: "Chocolat",     zh: "巧克力", price: 0 },
] };
const BANH_MI_SPICE_OPT     = { key: "spice",     fr: "Piquant",     zh: "辣度", required: true, choices: [
  { value: "piquant",     fr: "Piquant",     zh: "辣",  price: 0 },
  { value: "non_piquant", fr: "Non piquant", zh: "不辣", price: 0 },
] };
const BANH_MI_CORIANDRE_OPT = { key: "coriandre", fr: "Coriandre",   zh: "香菜",  required: true, choices: [
  { value: "avec", fr: "Avec coriandre", zh: "加香菜",  price: 0 },
  { value: "sans", fr: "Sans coriandre", zh: "不加香菜", price: 0 },
] };
const BANH_MI_MAYO_OPT      = { key: "mayo",      fr: "Mayonnaise",  zh: "蛋黄酱", required: true, choices: [
  { value: "avec", fr: "Avec mayonnaise", zh: "加蛋黄酱",  price: 0 },
  { value: "sans", fr: "Sans mayonnaise", zh: "不加蛋黄酱", price: 0 },
] };
const BM_OPTS = [BANH_MI_SPICE_OPT, BANH_MI_CORIANDRE_OPT, BANH_MI_MAYO_OPT];
// Optional Bubble Tea add-on — 3 layers: (1) want it? (2) flavor (3) ice.
// Price is on layer 1 "Oui" ONLY; flavor + ice are price 0, so the generic
// Σ v.price path adds it exactly once. Layers 2/3 render only when layer 1 = Oui
// (showIf), and ItemOptionsModal prunes their selections when layer 1 flips back to Non.
// The kitchen screen detects the add-on with /\boui\b|yes/ on the fr label: keep "Oui".
// Bubble tea add-on = +4.70 on every Banh mi (restaurant, 2026-10-08): the formula
// is 11,00€ on the 6.30 ones and 11,40€ on the 6.70 ones. Only the label differs.
const btAddonOpt = (price, label) => ({
  key: "bubble_tea_addon",
  fr: "Bubble Tea (optionnel)",
  zh: "珍珠奶茶 (可选)",
  required: true,
  choices: [
    { value: "no",  fr: "Non", zh: "不加", price: 0 },
    { value: "yes", fr: `Oui (${label.fr})`, zh: `加 (${label.zh})`, price },
  ],
});
const BT_ADDON_PRICE = 4.70;
const BT_WANTED = (sel) => sel.bubble_tea_addon?.value === "yes";
const BT_FLAVOR_OPT = {
  key: "bubble_tea_flavor",
  fr: "Parfum du Bubble Tea",
  zh: "珍珠奶茶口味",
  required: true,
  showIf: BT_WANTED,
  choices: [
    { value: "bt_coco",         fr: "Coco (thé au lait)",                 zh: "椰子奶茶",   price: 0 },
    { value: "bt_mangue_lait",  fr: "Mangue (thé au lait)",               zh: "芒果奶茶",   price: 0 },
    { value: "bt_fraise_lait",  fr: "Fraise (thé au lait)",               zh: "草莓奶茶",   price: 0 },
    { value: "bt_taro",         fr: "Taro (thé au lait)",                 zh: "芋头奶茶",   price: 0 },
    { value: "bt_citron",       fr: "Citron (thé aux fruits)",            zh: "柠檬果茶",   price: 0 },
    { value: "bt_mangue_fruit", fr: "Mangue (thé aux fruits)",            zh: "芒果果茶",   price: 0 },
    { value: "bt_fraise_fruit", fr: "Fraise (thé aux fruits)",            zh: "草莓果茶",   price: 0 },
    { value: "bt_passion",      fr: "Fruit de la passion (thé aux fruits)", zh: "百香果果茶", price: 0 },
    { value: "bt_litchi",       fr: "Litchi (thé aux fruits)",            zh: "荔枝果茶",   price: 0 },
  ],
};
const BT_ICE_OPT = {
  key: "bubble_tea_ice",
  fr: "Glaçons (Bubble Tea)",
  zh: "珍珠奶茶冰度",
  required: true,
  showIf: BT_WANTED,
  choices: [
    { value: "avec", fr: "Avec glaçons", zh: "加冰",   price: 0 },
    { value: "sans", fr: "Sans glaçons", zh: "不加冰", price: 0 },
  ],
};
const BT_OPTS_630 = [btAddonOpt(BT_ADDON_PRICE, { fr: "formule 11,00€", zh: "套餐 11€" }),    BT_FLAVOR_OPT, BT_ICE_OPT];
const BT_OPTS_670 = [btAddonOpt(BT_ADDON_PRICE, { fr: "formule 11,40€", zh: "套餐 11,40€" }), BT_FLAVOR_OPT, BT_ICE_OPT];

const MENU = {
  menus: [
    { id: "A", name: "Menu A", desc: "2 Nems légumes + Salade d'algues ou omelette nature/piquant + Nouilles ou riz", descZh: "2个蔬菜春卷 + 海藻沙拉或煎蛋 + 面或饭", price: 7.80 },
    { id: "B", name: "Menu B", desc: "2 Nems poulet ou salade d'algues + poulet croustillant ou porc caramel ou porc laqué + Nouilles ou riz", descZh: "2个鸡肉春卷或海藻沙拉 + 脆皮鸡/焦糖猪肉/叉烧 + 面或饭", price: 10.50 },
    { id: "C", name: "Menu C", desc: "Poulet croustillant + Porc caramel ou porc laqué ou 2 papillotes de crevettes + Nouilles ou riz", descZh: "脆皮鸡 + 焦糖猪肉/叉烧/2个虾卷 + 面或饭", price: 11.50 },
    { id: "D", name: "Menu D", desc: "Poulet croustillant ou porc caramel ou porc laqué + Nouilles ou riz", descZh: "脆皮鸡或焦糖猪肉或叉烧 + 面或饭", price: 8.00 },
    { id: "F", name: "Menu F", desc: "3 Nems Poulet ou 3 Nems Légumes ou 3 raviolis ou 2 papillotes de crevettes + Nouilles ou riz", descZh: "3个鸡肉春卷 或 3个蔬菜春卷 或3个饺子或2个虾卷 + 面或饭", price: 6.30 },
  ],
  plats: [
    { id: "loclac", name: "Loc Lac", descZh: "越式铁板牛肉饭", price: 12.00, emoji: "🔥", options: [EGG_OPT] },
    { id: "curry", name: "Curry Cheese Poulet Croustillant", descZh: "咖喱芝士脆皮鸡", price: 12.00, emoji: "🍛" },
    { id: "soupe", name: "Soupe de Raviolis", descZh: "抄手汤", price: 11.00, emoji: "🥟", options: [PIQUANT_OPT] },
    { id: "citron", name: "Poulet Citronnelle", descZh: "香茅鸡", price: 10.00, emoji: "🍋" },
  ],
  banhMi: [
    { id: "bm-poulet",              name: "Banh Mi Poulet",              desc: "+ Bubble Tea : formule 11,00€", descZh: "鸡肉越南法棍 · 加珍珠奶茶套餐 11€",   price: 6.30, options: [...BM_OPTS, ...BT_OPTS_630] },
    { id: "bm-boeuf",               name: "Banh Mi Boeuf",               desc: "+ Bubble Tea : formule 11,00€", descZh: "牛肉越南法棍 · 加珍珠奶茶套餐 11€",   price: 6.30, options: [...BM_OPTS, ...BT_OPTS_630] },
    { id: "bm-veg",                 name: "Banh Mi Végétarien",          desc: "+ Bubble Tea : formule 11,00€", descZh: "素越南法棍 · 加珍珠奶茶套餐 11€",     price: 6.30, options: [...BM_OPTS, ...BT_OPTS_630] },
    { id: "bm-poulet-croustillant", name: "Banh Mi Poulet Croustillant", desc: "+ Bubble Tea : formule 11,40€", descZh: "脆皮鸡越南法棍 · 加珍珠奶茶套餐 11,40€", price: 6.70, options: [...BM_OPTS, ...BT_OPTS_670] },
    { id: "bm-porc-caramel",        name: "Banh Mi Porc Caramel",        desc: "+ Bubble Tea : formule 11,40€", descZh: "焦糖猪肉越南法棍 · 加珍珠奶茶套餐 11,40€", price: 6.70, options: [...BM_OPTS, ...BT_OPTS_670] },
    { id: "bm-porc-laque",          name: "Banh Mi Porc Laqué",          desc: "+ Bubble Tea : formule 11,00€", descZh: "蜜汁烧猪越南法棍 · 加珍珠奶茶套餐 11€", price: 6.30, options: [...BM_OPTS, ...BT_OPTS_630] },
  ],
  boBun: [
    { id: "bobun-b", name: "Bò Bún Boeuf", descZh: "牛肉米粉沙拉", price: 11.00, emoji: "🥩" },
    { id: "bobun-p", name: "Bò Bún Poulet", descZh: "鸡肉米粉沙拉", price: 11.00, emoji: "🍗" },
    { id: "bobun-v", name: "Bò Bún Végétarien", descZh: "素米粉沙拉", price: 11.00, emoji: "🥬" },
  ],
  carte: [
    { id: "pap", name: "4 Papillotes de Crevettes", descZh: "4个虾卷", price: 6.50 },
    { id: "temp", name: "4 Tempura Crevette", descZh: "4个炸虾天妇罗", price: 6.50 },
    { id: "nems", name: "2 Nems Poulet ou Légumes", descZh: "2个春卷（鸡肉或蔬菜）", price: 2.50, options: [NEM_TYPE_OPT] },
    { id: "rav", name: "2 Raviolis Poulet", descZh: "2个鸡肉饺子", price: 2.50 },
    { id: "salade-algues", name: "Salade d'algues", descZh: "海藻沙拉", price: 3.50 },
    { id: "port-poulet",    name: "Poulet croustillant",            descZh: "脆皮鸡",         price: 6.50 },
    { id: "port-nouilles",  name: "Portion de nouilles",            descZh: "面条（小份）",   price: 3.00 },
    { id: "port-riz-cant",  name: "Portion de riz cantonais",       descZh: "炒饭（小份）",   price: 3.00 },
    { id: "port-riz-blanc", name: "Portion de riz blanc",           descZh: "白米饭（小份）", price: 3.00 },
  ],
  desserts: [
    { id: "coco", name: "Boule de Coco", descZh: "椰子球", price: 1.50 },
    { id: "fond", name: "Fondant au Chocolat", descZh: "巧克力熔岩蛋糕", price: 3.00 },
    { id: "mochi", name: "1 Mochi Glacé", descZh: "冰麻薯", price: 2.00, options: [MOCHI_FLAVOR_OPT] },
  ],
  boissons: [
    { id: "coca", name: "Coca Cola 33cl", descZh: "可口可乐 33cl", price: 1.70 },
    { id: "coca-zero", name: "Coca Zéro 33cl", descZh: "可口可乐零度 33cl", price: 1.70 },
    { id: "orangina", name: "Orangina 33cl", descZh: "橙味汽水 33cl", price: 1.70 },
    { id: "oasis", name: "Oasis 33cl", descZh: "绿洲果汁 33cl", price: 1.70 },
    { id: "perrier", name: "Perrier 33cl", descZh: "巴黎水 33cl", price: 1.70 },
    { id: "icetea", name: "Ice Tea 33cl", descZh: "冰红茶 33cl", price: 1.70 },
    { id: "mangue", name: "Jus de Mangue 25cl", descZh: "芒果汁 25cl", price: 2.00 },
    { id: "coco-jus", name: "Jus de Coco 25cl", descZh: "椰子汁 25cl", price: 2.00 },
    { id: "litchi", name: "Jus de Litchi 25cl", descZh: "荔枝汁 25cl", price: 2.00 },
    { id: "biere", name: "Bière 33cl", descZh: "啤酒 33cl", price: 3.00, vat_rate: 0.20 },
    { id: "eau", name: "Eau Minérale 50cl", descZh: "矿泉水 50cl", price: 1.70 },
  ],
  milkTea: [
    { id: "mt-coco", name: "Thé au lait Coco", descZh: "椰子奶茶", price: 5.00, options: [ICE_OPT] },
    { id: "mt-mangue", name: "Thé au lait Mangue", descZh: "芒果奶茶", price: 5.00, options: [ICE_OPT] },
    { id: "mt-fraise", name: "Thé au lait Fraise", descZh: "草莓奶茶", price: 5.00, options: [ICE_OPT] },
    { id: "mt-taro", name: "Thé au lait Taro", descZh: "芋头奶茶", price: 5.00, options: [ICE_OPT] },
  ],
  fruitTea: [
    { id: "ft-citron", name: "Thé Citron", descZh: "柠檬茶", price: 5.00, options: [ICE_OPT] },
    { id: "ft-mangue", name: "Thé Mangue", descZh: "芒果茶", price: 5.00, options: [ICE_OPT] },
    { id: "ft-fraise", name: "Thé Fraise", descZh: "草莓茶", price: 5.00, options: [ICE_OPT] },
    { id: "ft-passion", name: "Thé Fruit de la Passion", descZh: "百香果茶", price: 5.00, options: [ICE_OPT] },
    { id: "ft-litchi", name: "Thé Litchi", descZh: "荔枝茶", price: 5.00, options: [ICE_OPT] },
  ],
};

// Step config for each bento menu — each step is single-select
// opts: array of [fr, zh] pairs
const MENU_OPTIONS = {
  A: {
    fixed: [["2 Nems légumes", "2个蔬菜春卷"]],
    steps: [
      { key: "side", fr: "Accompagnement", zh: "配菜", opts: [
        ["Salade d'algues", "海藻沙拉"],
        ["Omelette nature", "原味煎蛋"],
        ["Omelette piquant", "辣味煎蛋"],
      ]},
      { key: "base", fr: "Base", zh: "主食", opts: [
        ["Nouilles", "面条"],
        ["Riz", "米饭"],
        ["Riz cantonais", "炒饭"],
      ]},
    ],
  },
  B: {
    steps: [
      { key: "side", fr: "Accompagnement", zh: "配菜", opts: [
        ["2 Nems poulet", "2个鸡肉春卷"],
        ["Salade d'algues", "海藻沙拉"],
      ]},
      { key: "main", fr: "Plat principal", zh: "主菜", opts: [
        ["Poulet croustillant", "脆皮鸡"],
        ["Porc caramel", "焦糖猪肉"],
        ["Porc laqué", "叉烧"],
      ]},
      { key: "base", fr: "Base", zh: "主食", opts: [
        ["Nouilles", "面条"],
        ["Riz", "米饭"],
        ["Riz cantonais", "炒饭"],
      ]},
    ],
  },
  C: {
    fixed: [["Poulet croustillant", "脆皮鸡"]],
    steps: [
      { key: "side", fr: "Accompagnement", zh: "配菜", opts: [
        ["Porc caramel", "焦糖猪肉"],
        ["Porc laqué", "叉烧"],
        ["2 Papillotes de crevettes", "2个虾饺"],
      ]},
      { key: "base", fr: "Base", zh: "主食", opts: [
        ["Nouilles", "面条"],
        ["Riz", "米饭"],
        ["Riz cantonais", "炒饭"],
      ]},
    ],
  },
  D: {
    steps: [
      { key: "main", fr: "Plat principal", zh: "主菜", opts: [
        ["Poulet croustillant", "脆皮鸡"],
        ["Porc caramel", "焦糖猪肉"],
        ["Porc laqué", "叉烧"],
      ]},
      { key: "base", fr: "Base", zh: "主食", opts: [
        ["Nouilles", "面条"],
        ["Riz", "米饭"],
        ["Riz cantonais", "炒饭"],
      ]},
    ],
  },
  F: {
    steps: [
      { key: "main", fr: "Plat principal", zh: "主菜", opts: [
        ["3 Nems Poulet",            "3个鸡肉春卷"],
        ["3 Nems Légumes",           "3个蔬菜春卷"],
        ["3 Raviolis",               "3个饺子"],
        ["2 Papillotes de crevettes","2个虾饺"],
      ]},
      { key: "base", fr: "Base", zh: "主食", opts: [
        ["Nouilles", "面条"],
        ["Riz", "米饭"],
        ["Riz cantonais", "炒饭"],
      ]},
    ],
  },
};

// Sur place / à emporter, three states. Anything that is not exactly "dine_in" or
// "takeaway" shows "?" — the kitchen must never get a guess presented as a fact.
// Toute la carte a plat, pour les suggestions de l'assistant (nom, chinois, prix).
const PLATS_ASSISTANT = Object.entries(MENU).flatMap(([rayon, liste]) => liste.map(p => ({ id: p.id, name: p.name, zh: p.descZh, price: p.price, menu: rayon === "menus" })));

const orderTypeInfo = (t) =>
  t === "dine_in"  ? { known: true,  icon: "🍽", fr: "Sur place",  zh: "堂食", up: "SUR PLACE",  color: "#2563eb" } :
  t === "takeaway" ? { known: true,  icon: "📦", fr: "À emporter", zh: "打包", up: "À EMPORTER", color: "#ea580c" } :
                     { known: false, icon: "❓", fr: "?",          zh: "?",    up: "?",          color: "#6b7280" };
const orderTypeLine = (t) => {
  const o = orderTypeInfo(t);
  return o.known ? `${o.icon} ${o.fr} · ${o.zh}` : "❓ ?";
};

// Format options object for display: { side: {fr,zh}, base: {fr,zh} } → "Salade d'algues, Riz"
const optStr = (options, lang) => {
  if (!options) return null;
  return Object.values(options).map(v => (tx(lang, v.fr, v.zh))).join(", ");
};

const t = {
  fr: {
    title: "Neige Rouge",
    subtitle: "Cuisine Vietnamienne Authentique",
    tagline: "红雪 · Depuis 2015",
    nav: { menu: "Carte", order: "Commander", contact: "Contact" },
    sections: { menus: "Menu Bento", plats: "Plats", banhMi: "Banh Mi", boBun: "Bò Bún", carte: "À la Carte", desserts: "Desserts", boissons: "Boissons", milkTea: "Bubble Tea · Thé au lait", fruitTea: "Bubble Tea · Thé aux fruits" },
    order: {
      title: "Votre commande",
      empty: "Votre panier est vide",
      name: "Nom",
      email: "Email",
      phone: "Téléphone",
      date: "Date de retrait",
      time: "Heure",
      notes: "Remarques",
      submit: "Passer commande",
      total: "Total",
      success: "Commande envoyée !",
      successMsg: "Vous recevrez une confirmation par email.",
      back: "Nouvelle commande",
      pickup: "À emporter / Sur place",
      surPlace: "Sur place",
      emporter: "À emporter",
    },
    info: {
      hours: "Lun-Sam · 11h30–15h00",
      phone: "01 72 60 46 89",
      address: "Paris",
    },
    switchLang: "中文",
    add: "Ajouter",
    added: "✓",
  },
  zh: {
    title: "红雪",
    subtitle: "正宗越南料理",
    tagline: "Neige Rouge · 始于2015",
    nav: { menu: "菜单", order: "下单", contact: "联系" },
    sections: { menus: "便当套餐", plats: "主菜", banhMi: "越南法棍", boBun: "米粉沙拉", carte: "单点", desserts: "甜点", boissons: "饮品", milkTea: "珍珠奶茶", fruitTea: "珍珠果茶" },
    order: {
      title: "您的订单",
      empty: "购物车为空",
      name: "姓名",
      email: "邮箱",
      phone: "电话",
      date: "取餐日期",
      time: "时间",
      notes: "备注",
      submit: "提交订单",
      total: "合计",
      success: "下单成功！",
      successMsg: "您将收到确认邮件。",
      back: "再次下单",
      pickup: "堂食 / 打包",
      surPlace: "堂食",
      emporter: "打包",
    },
    info: {
      hours: "周一至周六 · 11:30–15:00",
      phone: "01 72 60 46 89",
      address: "巴黎",
    },
    switchLang: "Français",
    add: "添加",
    added: "✓",
  },
};
t.en = {
  ...t.fr,
  subtitle: "Authentic Vietnamese Cuisine",
  nav: { menu: "Menu", order: "Order", contact: "Contact" },
  sections: { menus: "Bento Menus", plats: "Mains", banhMi: "Banh Mi", boBun: "Bò Bún", carte: "Sides", desserts: "Desserts", boissons: "Drinks", milkTea: "Bubble Tea · Milk tea", fruitTea: "Bubble Tea · Fruit tea" },
  order: {
    title: "Your order", empty: "Your cart is empty", name: "Name", email: "Email", phone: "Phone", date: "Pickup date", time: "Time",
    notes: "Notes", submit: "Place order", total: "Total", success: "Order sent!", successMsg: "You will receive a confirmation by email.",
    back: "New order", pickup: "Eat in / Take away", surPlace: "Eat in", emporter: "Take away",
  },
  add: "Add",
};

const API = import.meta.env.VITE_API_BASE || "https://mcp.clawshow.ai";
const NS = import.meta.env.VITE_NAMESPACE || "neige-rouge";

// KA2 : n'ajoute l'en-tete d'auth gestionnaire qu'aux appels du panneau admin.
// Les vues cuisine / client n'utilisent jamais adminFetch (aucun impact).
const adminFetch = (url, opts = {}) => {
  const key = localStorage.getItem("nr_admin_key") || "";
  return fetch(url, { ...opts, headers: { ...(opts.headers || {}), "X-Neige-Admin-Key": key } });
};
const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === "true";

// Feature flags — keyed by namespace so any restaurant can reuse this app
const FEATURES_CONFIG = {
  "neige-rouge": {
    bookings: false,       // hidden until operations stabilized
    cardTerminal: true,    // Stancer Terminal Phase 1
    stockManagement: true,
    dailyReport: true,
    workStation: true,     // dual-screen work-station view
  },
  "dragons-elysees": {
    bookings: true,
    cardTerminal: false,
    stockManagement: false,
    dailyReport: false,
    workStation: false,
  },
};
// Espace de recette (jason2016.github.io/neige-rouge/recette/) : memes reglages que Neige Rouge,
// pour tester exactement le meme comportement avec des commandes fictives.
FEATURES_CONFIG["neige-rouge-recette"] = FEATURES_CONFIG["neige-rouge"];
const F = FEATURES_CONFIG[NS] ?? {};

const LOGO_URL = "https://focusingpro.s3.amazonaws.com/FutuShow/system/images/sYtqj14lsLGv.png";

const RESTAURANT_INFO = {
  name: "NEIGE ROUGE 红雪",
  subtitle: "Cuisine Vietnamienne Authentique",
  address: "7 rue des Ursulines, 75005 Paris",
  phone: "01 72 60 48 89",
  siret: "82207280700016",
  tva_dine_in: 0.10,
  tva_takeaway: 0.055,
};

const adminT = {
  fr: {
    loadFailed: "Connexion au serveur impossible. Cette liste n'est pas à jour.", retry: "Réessayer",
    login: "Accès gestion", password: "Mot de passe", enter: "Entrer", wrong: "Mot de passe incorrect",
    title: "Gestion des commandes", date: "Date", today: "Aujourd'hui", tomorrow: "Demain",
    thisWeek: "Semaine", thisMonth: "Mois", from: "Du", to: "Au",
    total: "Total", bookings: "commandes", surPlace: "Sur place", emporter: "À emporter",
    items: "Détail produits", arrived: "Arrivé", noShow: "Absent", cancel: "Annuler",
    confirmed: "Confirmé", arrived_status: "Arrivé", completed: "Terminé", cancelled: "Annulé", no_show: "Absent",
    noBookings: "Aucune commande pour cette date", refresh: "Actualiser", logout: "Déconnexion",
    switchLang: "中文",
  },
  zh: {
    loadFailed: "无法连接服务器，列表可能不是最新的。", retry: "重试",
    login: "管理登录", password: "密码", enter: "进入", wrong: "密码错误",
    title: "订单管理", date: "日期", today: "今天", tomorrow: "明天",
    thisWeek: "本周", thisMonth: "本月", from: "从", to: "至",
    total: "合计", bookings: "订单", surPlace: "堂食", emporter: "打包",
    items: "菜品明细", arrived: "已到", noShow: "未到", cancel: "取消",
    confirmed: "已确认", arrived_status: "已到店", completed: "已完成", cancelled: "已取消", no_show: "未到",
    noBookings: "该日期无订单", refresh: "刷新", logout: "退出",
    switchLang: "Français",
  },
};

const statusColors = { confirmed: "#16a34a", arrived: "#1d4ed8", completed: "#6b7280", cancelled: "#9ca3af", no_show: "#dc2626" };

function getDatesInRange(from, to) {
  const dates = []; const d = new Date(from);
  while (d <= new Date(to)) { dates.push(d.toISOString().split("T")[0]); d.setDate(d.getDate() + 1); }
  return dates;
}

// ---------------------------------------------------------------------------
// Ticket & Facture print helpers
// ---------------------------------------------------------------------------

function printWindow(htmlContent) {
  const w = window.open("", "_blank", "width=420,height=600");
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Impression</title>
<style>
  body { font-family: 'Courier New', monospace; font-size: 13px; margin: 0; padding: 16px; background: white; color: #000; }
  @media print { body { padding: 0; } .no-print { display: none; } }
  .btn { display: block; width: 100%; padding: 10px; margin-top: 12px; background: #8B0000; color: white; border: none; border-radius: 6px; font-size: 14px; cursor: pointer; }
  pre { white-space: pre-wrap; word-break: break-word; margin: 0; }
</style></head><body>${htmlContent}<button class="btn no-print" onclick="window.print()">🖨 Imprimer</button></body></html>`);
  w.document.close();
}

function openTicket(order) {
  const dt = new Date(order.created_at);
  const dateStr = `${dt.getDate().toString().padStart(2,"0")}/${(dt.getMonth()+1).toString().padStart(2,"0")}/${dt.getFullYear()}`;
  const timeStr = `${dt.getHours().toString().padStart(2,"0")}:${dt.getMinutes().toString().padStart(2,"0")}`;
  const typeStr = orderTypeInfo(order.order_type).fr;
  const pmLabels = { online: "Carte bancaire (en ligne)", card_counter: "Carte bancaire (sur place)", cash: "Espèces", card_terminal: "Terminal Stancer" };
  const payStr = order.payment_status === "paid" ? (pmLabels[order.payment_method] || "Carte (Stancer)") : "Non payé";

  let lines = "";
  for (const item of (order.items || [])) {
    const subtotal = ((item.price || 0) * (item.qty || 1)).toFixed(2);
    const namePart = `${item.name} ×${item.qty}`;
    lines += `  ${namePart.padEnd(20)}${subtotal.padStart(8)}€\n`;
    if (item.options) {
      for (const v of Object.values(item.options)) {
        const vStr = typeof v === "string" ? v : v?.fr;
        if (vStr) lines += `    ${vStr}\n`;
      }
    }
  }

  const total = (order.total_amount || 0).toFixed(2);
  const content = `<pre>================================
       ${RESTAURANT_INFO.name}
  ${RESTAURANT_INFO.subtitle}
  ${RESTAURANT_INFO.address}
  Tél: ${RESTAURANT_INFO.phone}
  SIRET: ${RESTAURANT_INFO.siret}
================================
  Date: ${dateStr}  ${timeStr}
  Commande: ${order.order_number}
  Type: ${typeStr}
--------------------------------
${lines}--------------------------------
  ${"TOTAL".padEnd(20)}${total.padStart(8)}€
  Paiement: ${payStr}
================================
     Merci de votre visite !
================================</pre>`;
  printWindow(content);
}

function openFacture(order) {
  const dt = new Date(order.created_at);
  const dateStr = `${dt.getDate().toString().padStart(2,"0")}/${(dt.getMonth()+1).toString().padStart(2,"0")}/${dt.getFullYear()}`;
  const mmdd = `${(dt.getMonth()+1).toString().padStart(2,"0")}${dt.getDate().toString().padStart(2,"0")}`;
  const invoiceNum = `F${dt.getFullYear()}-${mmdd}-${order.order_number}`;
  const tvaRate = order.order_type === "takeaway" ? RESTAURANT_INFO.tva_takeaway : RESTAURANT_INFO.tva_dine_in;
  const tvaLabel = order.order_type === "takeaway" ? "5,5%" : "10%";
  const ttc = order.total_amount || 0;
  const ht = ttc / (1 + tvaRate);
  const tva = ttc - ht;
  const pmLabelsF = { online: "Carte bancaire (en ligne)", card_counter: "Carte bancaire (sur place)", cash: "Espèces", card_terminal: "Terminal Stancer" };
  const payStr = order.payment_status === "paid" ? (pmLabelsF[order.payment_method] || "Carte bancaire") : "Non payé";

  let lines = "";
  for (const item of (order.items || [])) {
    const subtotal = ((item.price || 0) * (item.qty || 1)).toFixed(2);
    const namePart = item.name.substring(0, 22);
    lines += `${namePart.padEnd(22)} ${String(item.qty).padStart(3)}  ${subtotal.padStart(8)}€\n`;
    if (item.options) {
      for (const v of Object.values(item.options)) {
        const vStr = typeof v === "string" ? v : v?.fr;
        if (vStr) lines += `  ${vStr}\n`;
      }
    }
  }

  const content = `<pre>         FACTURE SIMPLIFIÉE
         N° ${invoiceNum}

${RESTAURANT_INFO.name}
${RESTAURANT_INFO.address}
SIRET: ${RESTAURANT_INFO.siret}
Tél: ${RESTAURANT_INFO.phone}

Date: ${dateStr}

${"Désignation".padEnd(22)} Qté      Prix
---------------------------------
${lines}---------------------------------
${"Total HT".padEnd(26)} ${ht.toFixed(2).padStart(8)}€
${"TVA " + tvaLabel.padEnd(22)} ${tva.toFixed(2).padStart(8)}€
${"Total TTC".padEnd(26)} ${ttc.toFixed(2).padStart(8)}€

Mode de paiement: ${payStr}

Merci pour votre confiance.</pre>`;
  printWindow(content);
}

// ---------------------------------------------------------------------------
// Admin — Commandes Tab
// ---------------------------------------------------------------------------

function InvoiceFormModal({ order, onClose }) {
  const [company, setCompany] = useState("");
  const [address, setAddress] = useState("");
  const [vatNum, setVatNum] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async () => {
    if (!company.trim() || !address.trim()) { setError("Nom de société et adresse requis"); return; }
    setLoading(true);
    setError("");
    try {
      const res = await adminFetch(`${API}/api/neige-rouge/orders/${order.id}/invoice`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ namespace: NS, client_company: company.trim(), client_address: address.trim(), client_vat_number: vatNum.trim() }),
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `facture-${order.order_number}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
        onClose();
      } else {
        const d = await res.json();
        setError(d.error || "Erreur génération facture");
      }
    } catch { setError("Erreur réseau"); }
    setLoading(false);
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 9000, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div style={{ background: "white", borderRadius: 16, padding: 24, width: "100%", maxWidth: 400, boxShadow: "0 20px 60px rgba(0,0,0,0.3)" }}>
        <h3 style={{ margin: "0 0 4px", fontSize: 18, color: "#8B0000" }}>📄 Facture — {order.order_number}</h3>
        <p style={{ margin: "0 0 16px", fontSize: 13, color: "#888" }}>Informations de facturation entreprise</p>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <input placeholder="Nom de la société *" value={company} onChange={e => setCompany(e.target.value)}
            style={{ padding: "10px 12px", borderRadius: 8, border: "1px solid #ddd", fontSize: 14, outline: "none" }} />
          <input placeholder="Adresse de facturation *" value={address} onChange={e => setAddress(e.target.value)}
            style={{ padding: "10px 12px", borderRadius: 8, border: "1px solid #ddd", fontSize: 14, outline: "none" }} />
          <input placeholder="N° TVA intracommunautaire (optionnel)" value={vatNum} onChange={e => setVatNum(e.target.value)}
            style={{ padding: "10px 12px", borderRadius: 8, border: "1px solid #ddd", fontSize: 14, outline: "none" }} />
        </div>
        {error && <div style={{ color: "#dc2626", fontSize: 13, marginTop: 8 }}>{error}</div>}
        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
          <button onClick={handleSubmit} disabled={loading} style={{ flex: 2, padding: "11px 0", borderRadius: 10, border: "none", background: loading ? "#ddd" : "#8B0000", color: "white", fontWeight: 700, fontSize: 14, cursor: loading ? "default" : "pointer" }}>
            {loading ? "Génération..." : "📥 Télécharger la facture"}
          </button>
          <button onClick={onClose} style={{ flex: 1, padding: "11px 0", borderRadius: 10, border: "1px solid #ddd", background: "white", color: "#666", fontWeight: 600, fontSize: 14, cursor: "pointer" }}>
            Annuler
          </button>
        </div>
      </div>
    </div>
  );
}

function CommandesTab() {
  const today = new Date().toISOString().split("T")[0];
  const [date, setDate] = useState(today);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [confirmAmounts, setConfirmAmounts] = useState({}); // {order_id: amount_str}
  const [confirming, setConfirming] = useState({}); // {order_id: bool}
  const [invoiceOrder, setInvoiceOrder] = useState(null);
  const [checkingOut, setCheckingOut] = useState({}); // {order_id: bool}

  const handleConfirmPayment = async (order) => {
    const amount = parseFloat(confirmAmounts[order.id] ?? order.total_amount);
    setConfirming(p => ({ ...p, [order.id]: true }));
    try {
      const res = await adminFetch(`${API}/api/order/${order.id}/confirm-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ namespace: NS, payment_method: order.payment_method || "card_counter", amount_received: amount }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setOrders(prev => prev.map(o => o.id === order.id ? { ...o, payment_status: "paid" } : o));
      } else {
        alert(`Paiement non confirmé (${data.error || "HTTP " + res.status}). Rafraîchissez la page puis réessayez.`);
      }
    } catch { alert("Erreur de connexion — paiement non confirmé. Rafraîchissez la page puis réessayez."); }
    setConfirming(p => ({ ...p, [order.id]: false }));
  };

  const handleCheckout = async (order) => {
    setCheckingOut(p => ({ ...p, [order.id]: true }));
    try {
      const res = await adminFetch(`${API}/api/neige-rouge/orders/${order.id}/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ namespace: NS }),
      });
      const data = await res.json();
      if (data.success) {
        if (data.payment_url) {
          window.open(data.payment_url, "_blank");
        } else {
          // deposit covered everything
          setOrders(prev => prev.map(o => o.id === order.id ? { ...o, payment_status: "paid" } : o));
          fetchOrders(date);
        }
      } else {
        alert(data.error || "Erreur checkout");
      }
    } catch { alert("Erreur connexion"); }
    setCheckingOut(p => ({ ...p, [order.id]: false }));
  };

    // Un 503 renvoie un corps JSON : sans ce controle res.json() reussit,
    // data.orders vaut undefined, et la liste se vide en silence.
    const [loadErr, setLoadErr] = useState(false);
  const fetchOrders = async (d) => {
    setLoading(true);
    try {
      const res = await adminFetch(`${API}/api/order/history?namespace=${NS}&date=${d}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      // v2.5.0: show all orders — dine_in and reservation (created by arrive_booking)
        setLoadErr(false);
      setOrders(data.orders || []);
      } catch { setOrders([]); setLoadErr(true); }
    setLoading(false);
  };

  useEffect(() => { fetchOrders(date); }, [date]);

  const paid = orders.filter(o => o.payment_status === "paid");
  const totalAmt = paid.reduce((s, o) => s + (o.total_amount || 0), 0);
  const pending = orders.filter(o => o.status === "pending" || o.status === "preparing").length;
  const done = orders.filter(o => o.status === "ready" || o.status === "picked").length;

  const statusStyle = { pending: { bg: "#fef9c3", color: "#854d0e", label: "En attente" }, preparing: { bg: "#dbeafe", color: "#1e40af", label: "En préparation" }, ready: { bg: "#dcfce7", color: "#166534", label: "Prêt" }, picked: { bg: "#f3f4f6", color: "#6b7280", label: "Récupéré" } };
  const payStyle = { paid: { bg: "#dcfce7", color: "#166534", label: "Payé" }, unpaid: { bg: "#fee2e2", color: "#991b1b", label: "Impayé" }, pending_counter: { bg: "#fff7ed", color: "#c2410c", label: "💳 待刷卡" }, pending_cash: { bg: "#f0fdf4", color: "#15803d", label: "💶 待现金" }, pending_terminal: { bg: "#eef2ff", color: "#4338ca", label: "📲 Terminal" } };

  const fmt = (isoStr) => { const d = new Date(isoStr); return `${d.getHours().toString().padStart(2,"0")}:${d.getMinutes().toString().padStart(2,"0")}`; };

  return (
    <div>
      {/* Date picker */}
      <div style={{ display: "flex", gap: 8, marginBottom: 16, alignItems: "center" }}>
        <input type="date" value={date} onChange={e => setDate(e.target.value)}
          style={{ flex: 1, padding: 10, borderRadius: 10, border: "1px solid #ddd", fontSize: 14, outline: "none" }} />
        <button onClick={() => setDate(today)} style={{ padding: "10px 14px", borderRadius: 10, border: "1px solid #ddd", background: date === today ? "rgba(139,0,0,0.06)" : "white", color: date === today ? "#8B0000" : "#666", fontWeight: 600, fontSize: 13, cursor: "pointer" }}>Aujourd'hui</button>
        <button onClick={() => fetchOrders(date)} style={{ padding: "10px 12px", borderRadius: 10, border: "1px solid #ddd", background: "white", cursor: "pointer", fontSize: 14 }}>🔄</button>
      </div>

      {/* Summary cards */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 8, marginBottom: 16 }}>
        {[
          // Pendant une panne, ces quatre chiffres valent tous 0 : une salle
          // vide et un serveur injoignable donnent le meme ecran. « — » dit
          // ce que 0 ne dit pas — que la valeur est inconnue.
          { label: "Commandes", value: loadErr ? "—" : orders.length, color: "#8B0000" },
          { label: "Total payé", value: loadErr ? "—" : `${totalAmt.toFixed(0)}€`, color: "#16a34a" },
          { label: "En attente", value: loadErr ? "—" : pending, color: "#d97706" },
          { label: "Terminées", value: loadErr ? "—" : done, color: "#6b7280" },
        ].map((c, i) => (
          <div key={i} style={{ background: "white", borderRadius: 12, padding: "12px 8px", textAlign: "center", border: "1px solid #eee" }}>
            <div style={{ fontSize: 20, fontWeight: 700, color: c.color, fontFamily: "'JetBrains Mono', monospace" }}>{c.value}</div>
            <div style={{ fontSize: 11, color: "#999", marginTop: 2 }}>{c.label}</div>
          </div>
        ))}
      </div>

      {/* Order list */}
      {loading ? (
        <div style={{ textAlign: "center", padding: 40, color: "#999" }}>⏳</div>
        ) : loadErr ? (
          <div style={{ textAlign: "center", padding: 16, margin: "0 0 12px", color: "#b91c1c",
            background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 10, fontSize: 13 }}>
            ⚠️ Connexion au serveur impossible. Cette liste n'est pas à jour.{" "}
            <button onClick={() => fetchOrders(date)} style={{ marginLeft: 6, padding: "4px 12px",
              borderRadius: 8, border: "1px solid #b91c1c", background: "white", color: "#b91c1c",
              fontWeight: 600, fontSize: 12, cursor: "pointer" }}>Réessayer</button>
          </div>
      ) : orders.length === 0 ? (
        <div style={{ textAlign: "center", padding: 40, color: "#ccc" }}>Aucune commande ce jour</div>
      ) : orders.map(order => {
        const ss = statusStyle[order.status] || { bg: "#f3f4f6", color: "#6b7280", label: order.status };
        const ps = payStyle[order.payment_status] || payStyle.unpaid;
        const isReservation = order.order_source === "reservation";
        const deposit = parseFloat(order.deposit_applied || 0);
        const amountDue = isReservation && deposit > 0 ? Math.max(0, (order.total_amount || 0) - deposit) : null;
        return (
          <div key={order.id} style={{ background: "white", borderRadius: 14, padding: 14, marginBottom: 10, border: isReservation ? "2px solid #1d4ed8" : "1px solid #eee" }}>
            {/* Reservation badge */}
            {isReservation && (
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <span style={{ background: "#dbeafe", color: "#1d4ed8", borderRadius: 8, padding: "3px 10px", fontSize: 12, fontWeight: 700 }}>
                  🔵 Réservation R-{order.booking_code || "?"} · {order.booking_guests || "?"} pers. · {order.booking_time || ""}
                </span>
              </div>
            )}
            {/* Header row */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 20, fontWeight: 700, color: "#8B0000" }}>{order.order_number}</span>
                <span style={{ fontSize: 12, color: "#999" }}>{fmt(order.created_at)}</span>
                <span style={{ fontSize: 11, color: "#999" }}>{order.order_type === "dine_in" ? "Sur place" : "À emporter"}</span>
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <span style={{ background: ps.bg, color: ps.color, borderRadius: 6, padding: "2px 8px", fontSize: 11, fontWeight: 700 }}>
                  {ps.label || order.payment_status}
                </span>
                <span style={{ background: ss.bg, color: ss.color, borderRadius: 6, padding: "2px 8px", fontSize: 11, fontWeight: 600 }}>
                  {ss.label}
                </span>
              </div>
            </div>
            {/* Items */}
            <div style={{ marginBottom: 8 }}>
              {(order.items || []).map((item, i) => (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "2px 0" }}>
                  <div>
                    <span style={{ fontWeight: 600 }}>{item.name}</span>
                    <span style={{ color: "#999", marginLeft: 4 }}>×{item.qty}</span>
                    {item.options && Object.keys(item.options).length > 0 && (
                      <span style={{ color: "#d97706", fontSize: 12, marginLeft: 4, fontWeight: 600 }}>
                        ⭐ {Object.values(item.options).map(v => typeof v === "string" ? v : v?.fr).filter(Boolean).join(" · ")}
                      </span>
                    )}
                  </div>
                  <span style={{ fontFamily: "'JetBrains Mono', monospace", color: "#8B0000", fontWeight: 600 }}>
                    {((item.price || 0) * (item.qty || 1)).toFixed(2)}€
                  </span>
                </div>
              ))}
              <div style={{ borderTop: "1px solid #f0f0f0", marginTop: 4, paddingTop: 6 }}>
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <span style={{ fontFamily: "'JetBrains Mono', monospace", fontWeight: 700, fontSize: 16, color: "#8B0000" }}>
                    {(order.total_amount || 0).toFixed(2)}€
                  </span>
                </div>
                {isReservation && deposit > 0 && (
                  <>
                    <div style={{ display: "flex", justifyContent: "flex-end", fontSize: 12, color: "#1d4ed8", marginTop: 2 }}>
                      <span>Acompte déduit: −{deposit.toFixed(2)}€</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "flex-end", fontSize: 14, fontWeight: 700, color: "#16a34a", marginTop: 2 }}>
                      <span>Reste à payer: {amountDue?.toFixed(2)}€</span>
                    </div>
                  </>
                )}
              </div>
            </div>
            {/* Reservation checkout button */}
            {isReservation && order.payment_status !== "paid" && (
              <div style={{ marginBottom: 8 }}>
                <button onClick={() => handleCheckout(order)} disabled={checkingOut[order.id]}
                  style={{ width: "100%", padding: "12px 0", borderRadius: 10, border: "none", background: checkingOut[order.id] ? "#ddd" : "#16a34a", color: "white", fontSize: 14, fontWeight: 700, cursor: checkingOut[order.id] ? "default" : "pointer" }}>
                  {checkingOut[order.id] ? "..." : amountDue !== null && amountDue > 0
                    ? `💳 Encaisser ${amountDue.toFixed(2)} € (acompte ${deposit.toFixed(2)} € déduit)`
                    : "✅ Clôturer (acompte couvre tout)"
                  }
                </button>
              </div>
            )}
            {/* Confirm counter payment (dine-in only) */}
            {!isReservation && (order.payment_status === "pending_counter" || order.payment_status === "pending_cash" || order.payment_status === "pending_terminal") && (
              <div style={{ background: order.payment_status === "pending_terminal" ? "#eef2ff" : "#fff7ed", borderRadius: 10, padding: "10px 12px", marginBottom: 8, border: order.payment_status === "pending_terminal" ? "1px solid #a5b4fc" : "1px solid #fed7aa" }}>
                <div style={{ fontSize: 12, color: order.payment_status === "pending_terminal" ? "#4338ca" : "#c2410c", fontWeight: 700, marginBottom: 8 }}>
                  {order.payment_status === "pending_counter" ? "💳 Encaisser par carte" : order.payment_status === "pending_terminal" ? "📲 Confirmer Terminal Stancer" : "💶 Encaisser en espèces"}
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <span style={{ fontSize: 13, color: "#666" }}>Montant reçu :</span>
                  <input type="number" step="0.01" min="0"
                    value={confirmAmounts[order.id] ?? order.total_amount.toFixed(2)}
                    onChange={e => setConfirmAmounts(p => ({ ...p, [order.id]: e.target.value }))}
                    style={{ width: 80, padding: "6px 8px", borderRadius: 8, border: "1px solid #ddd", fontSize: 14, fontWeight: 700, color: "#8B0000", outline: "none" }}
                  />
                  <span style={{ fontSize: 13 }}>€</span>
                  <button onClick={() => handleConfirmPayment(order)} disabled={confirming[order.id]}
                    style={{ flex: 1, padding: "8px 0", borderRadius: 8, border: "none", background: confirming[order.id] ? "#ddd" : "#16a34a", color: "white", fontSize: 13, fontWeight: 700, cursor: confirming[order.id] ? "default" : "pointer" }}>
                    {confirming[order.id] ? "..." : "✅ Confirmer"}
                  </button>
                </div>
              </div>
            )}
            {/* Action buttons */}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button onClick={() => openTicket(order)} style={{ flex: 1, minWidth: 80, padding: "8px 0", borderRadius: 8, border: "1px solid #ddd", background: "white", color: "#444", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
                🧾 Ticket
              </button>
              <a
                href={`${API}/api/neige-rouge/orders/${order.id}/receipt?namespace=${NS}`}
                target="_blank" rel="noopener noreferrer"
                style={{ flex: 1, minWidth: 80, padding: "8px 0", borderRadius: 8, border: "1px solid #8B0000", background: "rgba(139,0,0,0.05)", color: "#8B0000", fontSize: 13, fontWeight: 600, textDecoration: "none", textAlign: "center", display: "inline-flex", alignItems: "center", justifyContent: "center" }}
              >
                📄 Reçu PDF
              </a>
              <button onClick={() => setInvoiceOrder(order)} style={{ flex: 1, minWidth: 80, padding: "8px 0", borderRadius: 8, border: "1px solid #1e40af", background: "rgba(30,64,175,0.05)", color: "#1e40af", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
                🏢 Facture
              </button>
            </div>
          </div>
        );
      })}
      {invoiceOrder && <InvoiceFormModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />}
    </div>
  );
}

function StockTab() {
  const today = new Date().toISOString().split("T")[0];
  const [date, setDate] = useState(today);
  const [stock, setStock] = useState({});
  const [limits, setLimits] = useState({});
  const [saving, setSaving] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [msg, setMsg] = useState("");
  const [inventoryEnabled, setInventoryEnabled] = useState(false);

  useEffect(() => {
    fetch(`${API}/api/settings?namespace=${NS}`)
      .then(r => r.json())
      .then(d => setInventoryEnabled(d.settings?.inventory_enabled === "true" || d.settings?.inventory_enabled === true))
      .catch(() => {});
  }, []);

  const toggleInventory = async () => {
    const newValue = !inventoryEnabled;
    setInventoryEnabled(newValue);
    try {
      await adminFetch(`${API}/api/settings/set`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ namespace: NS, key: "inventory_enabled", value: newValue ? "true" : "false" }),
      });
    } catch {
      setInventoryEnabled(!newValue);
      alert("操作失败 / Erreur réseau");
    }
  };

  const allSections = [
    { title: "Menu Bento", items: MENU.menus },
    { title: "Plats", items: MENU.plats },
    { title: "Banh Mi", items: MENU.banhMi },
    { title: "Bò Bún", items: MENU.boBun },
    { title: "À la Carte", items: MENU.carte },
    { title: "Desserts", items: MENU.desserts },
    { title: "Boissons", items: MENU.boissons },
    { title: "Thé au lait", items: MENU.milkTea },
    { title: "Thé aux fruits", items: MENU.fruitTea },
  ];

  const fetchStock = async (d) => {
    try {
      const res = await fetch(`${API}/api/inventory?namespace=${NS}&date=${d}`);
      const data = await res.json();
      const s = data.stock || {};
      setStock(s);
      const newLimits = {};
      Object.entries(s).forEach(([id, v]) => { newLimits[id] = String(v.limit); });
      setLimits(newLimits);
    } catch {}
  };

  useEffect(() => { fetchStock(date); }, [date]);

  const handleSave = async () => {
    setSaving(true);
    const items = allSections.flatMap(s => s.items)
      .filter(item => limits[item.id] !== undefined && limits[item.id] !== "")
      .map(item => ({ id: item.id, limit: parseInt(limits[item.id] || 0, 10) }))
      .filter(item => !isNaN(item.limit));
    try {
      await adminFetch(`${API}/api/inventory/set`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ namespace: NS, date, items }),
      });
      setMsg("✅ Enregistré · 已保存");
      fetchStock(date);
    } catch { setMsg("❌ Erreur"); }
    setSaving(false);
    setTimeout(() => setMsg(""), 2500);
  };

  const handleRestoreYesterday = async () => {
    setRestoring(true);
    try {
      const res = await adminFetch(`${API}/api/inventory/restore-yesterday`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ namespace: NS, date }),
      });
      const data = await res.json();
      setMsg(data.success ? "✅ Restauré depuis hier · 已恢复昨日" : `⚠️ ${data.error}`);
      if (data.success) fetchStock(date);
    } catch { setMsg("❌ Erreur"); }
    setRestoring(false);
    setTimeout(() => setMsg(""), 3000);
  };

  return (
    <div>
      <div style={{ background: "#fffbeb", border: "1px solid #fcd34d", borderRadius: 12, padding: "12px 16px", marginBottom: 16, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 14, color: "#92400e" }}>Gestion du stock · 库存管理</div>
          <div style={{ fontSize: 12, color: "#a16207", marginTop: 2 }}>{inventoryEnabled ? "Actif · 已启用 — les limites sont appliquées" : "Désactivé · 已停用 — aucune limite n'est appliquée"}</div>
        </div>
        <label style={{ display: "flex", alignItems: "center", cursor: "pointer", gap: 8 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: inventoryEnabled ? "#166534" : "#6b7280" }}>{inventoryEnabled ? "ON" : "OFF"}</span>
          <div onClick={toggleInventory} style={{ position: "relative", width: 44, height: 24, borderRadius: 12, background: inventoryEnabled ? "#16a34a" : "#d1d5db", transition: "background 0.2s", cursor: "pointer", flexShrink: 0 }}>
            <div style={{ position: "absolute", top: 2, left: inventoryEnabled ? 22 : 2, width: 20, height: 20, borderRadius: "50%", background: "white", boxShadow: "0 1px 3px rgba(0,0,0,0.3)", transition: "left 0.2s" }} />
          </div>
        </label>
      </div>
      <div style={{ opacity: inventoryEnabled ? 1 : 0.45, pointerEvents: inventoryEnabled ? "auto" : "none", transition: "opacity 0.2s" }}>
      <div style={{ display: "flex", gap: 8, marginBottom: 12, alignItems: "center" }}>
        <input type="date" value={date} onChange={e => setDate(e.target.value)}
          style={{ flex: 1, padding: 10, borderRadius: 10, border: "1px solid #ddd", fontSize: 14, outline: "none" }} />
        <button onClick={() => setDate(today)} style={{ padding: "10px 12px", borderRadius: 10, border: "1px solid #ddd", background: date === today ? "rgba(139,0,0,0.06)" : "white", color: date === today ? "#8B0000" : "#666", fontWeight: 600, fontSize: 13, cursor: "pointer" }}>
          Aujourd'hui
        </button>
      </div>
      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        <button onClick={handleRestoreYesterday} disabled={restoring} style={{ flex: 1, padding: 12, borderRadius: 10, border: "1px solid #ddd", background: restoring ? "#ddd" : "white", color: "#444", fontSize: 13, fontWeight: 600, cursor: restoring ? "default" : "pointer" }}>
          {restoring ? "..." : "♻️ Restaurer d'hier · 恢复昨日"}
        </button>
        <button onClick={handleSave} disabled={saving} style={{ flex: 1, padding: 12, borderRadius: 10, border: "none", background: saving ? "#ddd" : "#8B0000", color: "white", fontSize: 13, fontWeight: 700, cursor: saving ? "default" : "pointer" }}>
          {saving ? "..." : "💾 Enregistrer · 保存"}
        </button>
      </div>
      {msg && <div style={{ textAlign: "center", padding: "8px 12px", background: "#f0fdf4", color: "#166534", borderRadius: 8, marginBottom: 12, fontSize: 14, fontWeight: 600 }}>{msg}</div>}
      <div style={{ fontSize: 12, color: "#999", marginBottom: 12 }}>Limite vide ou 0 = illimité · 空或0表示不限量</div>
      {allSections.map(sec => (
        <div key={sec.title} style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: 2, color: "#8B0000", marginBottom: 8, paddingBottom: 6, borderBottom: "2px solid #8B0000" }}>{sec.title}</div>
          {sec.items.map(item => {
            const s = stock[item.id];
            return (
              <div key={item.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 0", borderBottom: "1px solid #f5f5f5" }}>
                <div style={{ flex: 1, fontSize: 13 }}>
                  <span style={{ fontWeight: 600 }}>{item.name}</span>
                  {s?.sold_out && <span style={{ marginLeft: 6, background: "#fee2e2", color: "#dc2626", borderRadius: 4, padding: "1px 6px", fontSize: 10, fontWeight: 700 }}>ÉPUISÉ</span>}
                </div>
                {s && <div style={{ fontSize: 12, color: "#888", minWidth: 60, textAlign: "right" }}>vendu: {s.sold_count}/{s.limit}</div>}
                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <span style={{ fontSize: 11, color: "#999" }}>Limite</span>
                  <input type="number" min="0" step="1"
                    value={limits[item.id] ?? ""}
                    onChange={e => setLimits(p => ({ ...p, [item.id]: e.target.value }))}
                    style={{ width: 56, padding: "4px 6px", borderRadius: 6, border: "1px solid #ddd", fontSize: 14, fontWeight: 700, textAlign: "center", outline: "none" }}
                    placeholder="0"
                  />
                </div>
              </div>
            );
          })}
        </div>
      ))}
      </div>
    </div>
  );
}

function PendingPaymentsTab() {
  const today = new Date().toISOString().split("T")[0];
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState({});

    // Ecran le plus sensible : une liste vide y veut dire « personne ne doit
    // rien ». Une panne ne doit surtout pas ressembler a cela.
    const [loadErr, setLoadErr] = useState(false);
  const fetchPending = async () => {
    setLoading(true);
    try {
      const res = await adminFetch(`${API}/api/order/history?namespace=${NS}&date=${today}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const all = data.orders || [];
        setLoadErr(false);
      setOrders(all.filter(o => o.payment_status === "pending_counter"));
      } catch { setOrders([]); setLoadErr(true); }
    setLoading(false);
  };

  useEffect(() => {
    fetchPending();
    const id = setInterval(fetchPending, 10000);
    return () => clearInterval(id);
  }, []);

  const markPaid = async (order) => {
    if (!window.confirm(`确认已收到客人前台刷卡？\nCommande #${order.order_number} — ${(order.total_amount || 0).toFixed(2)} €`)) return;
    setConfirming(p => ({ ...p, [order.id]: true }));
    try {
      const res = await adminFetch(`${API}/api/order/${order.id}/confirm-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ namespace: NS, payment_method: "card_counter", amount_received: order.total_amount || 0 }),
      });
      const data = await res.json();
      if (data.success) {
        setOrders(prev => prev.filter(o => o.id !== order.id));
      } else {
        alert(data.error || "Erreur");
      }
    } catch { alert("Erreur connexion"); }
    setConfirming(p => ({ ...p, [order.id]: false }));
  };

  const fmtTime = (iso) => {
    const d = new Date(iso);
    return `${d.getHours().toString().padStart(2,"0")}:${d.getMinutes().toString().padStart(2,"0")}`;
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>💳 待前台刷卡</h2>
          <p style={{ margin: "4px 0 0", color: "#666", fontSize: 13 }}>
            {loadErr ? "—" : orders.length} commande{!loadErr && orders.length !== 1 ? "s" : ""} · auto-refresh 10s
          </p>
        </div>
        <button onClick={fetchPending} style={{ padding: "8px 12px", borderRadius: 10, border: "1px solid #ddd", background: "white", cursor: "pointer", fontSize: 14 }}>🔄</button>
      </div>

      {loading && orders.length === 0 && (
        <p style={{ textAlign: "center", color: "#999", padding: "40px 0" }}>Chargement...</p>
      )}

        {loadErr && (
          <div style={{ textAlign: "center", padding: 16, margin: "0 0 12px", color: "#b91c1c",
            background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 10, fontSize: 13 }}>
            ⚠️ Connexion au serveur impossible. Cette liste n'est pas à jour.{" "}
            <button onClick={fetchPending} style={{ marginLeft: 6, padding: "4px 12px",
              borderRadius: 8, border: "1px solid #b91c1c", background: "white", color: "#b91c1c",
              fontWeight: 600, fontSize: 12, cursor: "pointer" }}>Réessayer</button>
          </div>
        )}

        {!loading && !loadErr && orders.length === 0 && (
        <div style={{ textAlign: "center", color: "#999", padding: "60px 20px" }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>✅</div>
          <p style={{ margin: 0, fontSize: 15 }}>Aucun paiement en attente</p>
          <p style={{ margin: "4px 0 0", fontSize: 13 }}>暂无待前台刷卡订单</p>
        </div>
      )}

      <div style={{ display: "grid", gap: 12 }}>
        {orders.map(order => (
          <div key={order.id} style={{
            display: "flex", alignItems: "center", justifyContent: "space-between",
            padding: "14px 16px",
            background: "#fef3c7", border: "1.5px solid #d4a017", borderRadius: 12,
          }}>
            <div>
              <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 28, fontWeight: 700, color: "#8B0000" }}>
                #{order.order_number}
              </div>
              <div style={{ fontSize: 13, color: "#78350f", marginTop: 2 }}>
                {order.order_type === "dine_in" ? "🪑 Sur place" : "🥡 À emporter"}
                {order.created_at ? ` · ${fmtTime(order.created_at)}` : ""}
              </div>
              <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 26, fontWeight: 700, color: "#92400e", marginTop: 6 }}>
                {(order.total_amount || 0).toFixed(2)} €
              </div>
            </div>
            <button
              onClick={() => markPaid(order)}
              disabled={confirming[order.id]}
              style={{
                padding: "14px 20px", fontSize: 15, fontWeight: 700,
                background: confirming[order.id] ? "#86efac" : "#22c55e",
                color: "white", border: "none", borderRadius: 10, cursor: "pointer",
                minWidth: 90, transition: "background 0.15s",
              }}
            >
              {confirming[order.id] ? "..." : "✓ 已收款"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function RapportTab() {
  const today = new Date().toISOString().split("T")[0];
  const [date, setDate] = useState(today);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);

    const [loadErr, setLoadErr] = useState(false);
  const fetchOrders = async (d) => {
    setLoading(true);
    try {
      const res = await adminFetch(`${API}/api/order/history?namespace=${NS}&date=${d}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
        setLoadErr(false);
      setOrders(data.orders || []);
      } catch { setOrders([]); setLoadErr(true); }
    setLoading(false);
  };

  useEffect(() => { fetchOrders(date); }, [date]);

  const paid = orders.filter(o => o.payment_status === "paid");
  const total = paid.reduce((s, o) => s + (o.total_amount || 0), 0);
  const byMethod = {};
  paid.forEach(o => {
    const m = o.payment_method || "unknown";
    if (!byMethod[m]) byMethod[m] = { count: 0, amount: 0 };
    byMethod[m].count++;
    byMethod[m].amount += o.total_amount || 0;
  });
  const methodLabels = { online: "💳 En ligne (Stancer)", card_counter: "💳 Carte comptoir", cash: "💶 Espèces", card_terminal: "📲 Terminal Stancer", unknown: "Autre" };

  return (
    <div>
      <div style={{ display: "flex", gap: 8, marginBottom: 16, alignItems: "center" }}>
        <input type="date" value={date} onChange={e => setDate(e.target.value)}
          style={{ flex: 1, padding: 10, borderRadius: 10, border: "1px solid #ddd", fontSize: 14, outline: "none" }} />
        <button onClick={() => setDate(today)} style={{ padding: "10px 12px", borderRadius: 10, border: "1px solid #ddd", background: date === today ? "rgba(139,0,0,0.06)" : "white", color: date === today ? "#8B0000" : "#666", fontWeight: 600, fontSize: 13, cursor: "pointer" }}>
          Aujourd'hui
        </button>
        <button onClick={() => fetchOrders(date)} style={{ padding: "10px 12px", borderRadius: 10, border: "1px solid #ddd", background: "white", cursor: "pointer", fontSize: 14 }}>🔄</button>
      </div>
      {loading ? (
        <div style={{ textAlign: "center", padding: 40, color: "#999" }}>⏳</div>
        ) : loadErr ? (
          <div style={{ textAlign: "center", padding: 16, margin: "0 0 12px", color: "#b91c1c",
            background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 10, fontSize: 13 }}>
            ⚠️ Connexion au serveur impossible. Cette liste n'est pas à jour.{" "}
            <button onClick={() => fetchOrders(date)} style={{ marginLeft: 6, padding: "4px 12px",
              borderRadius: 8, border: "1px solid #b91c1c", background: "white", color: "#b91c1c",
              fontWeight: 600, fontSize: 12, cursor: "pointer" }}>Réessayer</button>
          </div>
      ) : (
        <>
          <div style={{ background: "white", borderRadius: 14, padding: 20, marginBottom: 12, border: "1px solid #eee", textAlign: "center" }}>
            <div style={{ fontSize: 11, color: "#999", textTransform: "uppercase", letterSpacing: 3, marginBottom: 6 }}>Total encaissé · 今日营收</div>
            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 44, fontWeight: 700, color: "#16a34a" }}>{total.toFixed(2)}€</div>
            <div style={{ fontSize: 12, color: "#999", marginTop: 4 }}>{paid.length} commandes payées · {orders.length} total</div>
          </div>
          <div style={{ background: "white", borderRadius: 14, padding: 16, border: "1px solid #eee", marginBottom: 12 }}>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 2, color: "#8B0000", marginBottom: 12 }}>Par mode de paiement · 支付方式</div>
            {Object.entries(byMethod).length === 0 ? (
              <div style={{ textAlign: "center", padding: 20, color: "#ccc", fontSize: 13 }}>Aucune commande payée</div>
            ) : Object.entries(byMethod).map(([method, v]) => (
              <div key={method} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: "1px solid #f0f0f0" }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{methodLabels[method] || method}</div>
                  <div style={{ fontSize: 12, color: "#999" }}>{v.count} commande{v.count > 1 ? "s" : ""}</div>
                </div>
                <div style={{ fontFamily: "'JetBrains Mono', monospace", fontWeight: 700, fontSize: 18, color: "#8B0000" }}>{v.amount.toFixed(2)}€</div>
              </div>
            ))}
          </div>
          {paid.length > 0 && (() => {
            const itemMap = {};
            paid.forEach(o => {
              (o.items || []).forEach(item => {
                if (!itemMap[item.name]) itemMap[item.name] = { qty: 0, amount: 0 };
                itemMap[item.name].qty += item.qty || 1;
                itemMap[item.name].amount += (item.price || 0) * (item.qty || 1);
              });
            });
            const sorted = Object.entries(itemMap).sort((a, b) => b[1].qty - a[1].qty);
            return (
              <div style={{ background: "white", borderRadius: 14, padding: 16, border: "1px solid #eee" }}>
                <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 2, color: "#8B0000", marginBottom: 12 }}>Top produits · 销售明细</div>
                {sorted.map(([name, v]) => (
                  <div key={name} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid #f5f5f5", fontSize: 13 }}>
                    <span>{name} <span style={{ color: "#999" }}>×{v.qty}</span></span>
                    <span style={{ fontFamily: "'JetBrains Mono', monospace", color: "#8B0000", fontWeight: 600 }}>{v.amount.toFixed(2)}€</span>
                  </div>
                ))}
              </div>
            );
          })()}
        </>
      )}
    </div>
  );
}

function WorkStationPanel() {
  const [authed, setAuthed] = useState(sessionValide);
  const [sessionExpiree, setSessionExpiree] = useState(false);
  useEffect(() => {
    const expire = () => { setAuthed(false); setSessionExpiree(true); };
    window.addEventListener(EVT_SESSION_EXPIREE, expire);
    const t = setInterval(() => { if (!sessionValide()) expire(); }, 30000);
    return () => { window.removeEventListener(EVT_SESSION_EXPIREE, expire); clearInterval(t); };
  }, []);
  const [pwd, setPwd] = useState("");
  const [pwdErr, setPwdErr] = useState(false);
  const [orders, setOrders] = useState([]);
  const [clock, setClock] = useState("");

  useEffect(() => {
    const tick = () => setClock(new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
    tick();
    const i = setInterval(tick, 1000);
    return () => clearInterval(i);
  }, []);

  useEffect(() => {
    if (!authed) return;
    const poll = async () => {
      try {
        const r = await fetchPersonnel(`${API}/api/order/queue?namespace=${NS}`);  // /api/orders n'a jamais existe (404)
        const d = await r.json();
        const newOrders = (d.orders || []).filter(o => {
          if (o.status === "picked" || o.status === "ready") return false;
          if (o.order_source === "reservation") {
            const items = typeof o.items === "string" ? JSON.parse(o.items || "[]") : (o.items || []);
            return items.length > 0;
          }
          return ["paid", "pending_counter", "pending_cash", "pending_terminal"].includes(o.payment_status);
        });
        setOrders(newOrders);
      } catch {}
    };
    poll();
    const interval = setInterval(poll, 3000);
    return () => clearInterval(interval);
  }, [authed]);

  const handleLogin = async () => {
    const r = await connecterPersonnel(pwd);
    if (r.ok) { setAuthed(true); setPwdErr(false); setSessionExpiree(false); } else setPwdErr(messageErreurConnexion(r.erreur));
  };

  if (!authed) {
    return (
      <div style={{ minHeight: "100vh", background: "#0f172a", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Inter', sans-serif" }}>
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;900&family=JetBrains+Mono:wght@500;700&display=swap" rel="stylesheet" />
        <div style={{ background: "#1e293b", borderRadius: 16, padding: 32, width: 320, textAlign: "center" }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>📺</div>
          <h2 style={{ color: "#f97316", fontSize: 22, marginBottom: 20 }}>Station · 备餐台</h2>
          {sessionExpiree && <div data-nr="session-expiree" style={{ color: "#fbbf24", fontSize: 14, fontWeight: 700, marginBottom: 12 }}>
            Session expirée — reconnectez-vous · 登录已过期,请重新登录
          </div>}
          <input type="password" value={pwd} onChange={e => { setPwd(e.target.value); setPwdErr(false); }}
            onKeyDown={e => e.key === "Enter" && handleLogin()}
            placeholder="Mot de passe"
            style={{ width: "100%", padding: 14, borderRadius: 10, border: pwdErr ? "2px solid #dc2626" : "1px solid #334155", background: "#0f172a", color: "white", fontSize: 16, boxSizing: "border-box", marginBottom: 12, outline: "none" }} />
          {pwdErr && <div style={{ color: "#dc2626", fontSize: 13, marginBottom: 8 }}>{pwdErr === true ? "Mot de passe incorrect" : pwdErr}</div>}
          <button onClick={handleLogin} style={{ width: "100%", padding: 14, borderRadius: 10, border: "none", background: "#f97316", color: "white", fontSize: 16, fontWeight: 700, cursor: "pointer" }}>Entrer</button>
        </div>
      </div>
    );
  }

  const pending = orders.filter(o => o.status === "pending" || o.status === "preparing");

  return (
    <div style={{ minHeight: "100vh", background: "#0f172a", fontFamily: "'Inter', sans-serif", color: "white" }}>
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;900&family=JetBrains+Mono:wght@500;700&display=swap" rel="stylesheet" />
      <div style={{ background: "#f97316", padding: "10px 24px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>📺 Station · 备餐台</h1>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 20 }}>{clock}</span>
          <button onClick={() => { deconnecterPersonnel(); setAuthed(false); }}
            style={{ background: "rgba(0,0,0,0.2)", border: "none", color: "white", padding: "6px 14px", borderRadius: 8, fontSize: 13, cursor: "pointer" }}>Déconnexion</button>
        </div>
      </div>
      <div style={{ padding: 20 }}>
        <div style={{ fontSize: 16, fontWeight: 700, textTransform: "uppercase", letterSpacing: 3, color: "#f97316", marginBottom: 16 }}>
          En préparation · 待制作 ({pending.length})
        </div>
        {pending.length === 0 && (
          <div style={{ textAlign: "center", padding: 80, color: "#334155", fontSize: 28 }}>Aucune commande · 暂无订单</div>
        )}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: 16 }}>
          {pending.map(order => {
            const items = typeof order.items === "string" ? JSON.parse(order.items) : order.items || [];
            const isReservation = order.order_source === "reservation";
            return (
              <div key={order.id} style={{ background: "#1e293b", borderRadius: 16, padding: 24, border: isReservation ? "3px solid #1d4ed8" : "3px solid #f97316" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
                  <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 64, fontWeight: 900, lineHeight: 1, color: isReservation ? "#60a5fa" : "#f97316" }}>{order.order_number}</span>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 16, color: "#94a3b8" }}>{order.order_type === "dine_in" ? "🍽 Sur place" : "📦 Emporter"}</div>
                    <div style={{ fontSize: 14, color: "#64748b", marginTop: 4 }}>
                      {order.created_at ? new Date(order.created_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : ""}
                    </div>
                  </div>
                </div>
                {isReservation && (
                  <div style={{ background: "#1e3a8a", color: "#93c5fd", borderRadius: 8, padding: "6px 12px", fontSize: 16, fontWeight: 700, marginBottom: 12, display: "inline-block" }}>
                    🔵 Réservation {order.booking_code ? `R-${order.booking_code}` : ""}
                    {order.booking_guests ? ` · ${order.booking_guests} pers.` : ""}
                  </div>
                )}
                <div>
                  {items.map((item, i) => (
                    <div key={i} style={{ padding: "12px 0", borderBottom: "1px solid #334155" }}>
                      <div style={{ fontSize: 36, fontWeight: 900, lineHeight: 1.2 }}>
                        {item.name} <span style={{ color: "#f97316" }}>×{item.qty}</span>
                      </div>
                      {item.options && Object.keys(item.options).length > 0 && (
                        <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 4 }}>
                          {Object.values(item.options)
                            .map(v => typeof v === "string" ? v : v?.fr)
                            .filter(Boolean)
                            .map((opt, oi) => (
                              <div key={oi} style={{ fontSize: 26, color: "#fbbf24", fontWeight: 700, display: "flex", alignItems: "center", gap: 8 }}>
                                <span>⭐</span><span>{opt}</span>
                              </div>
                            ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function AdminPanel() {
  // Gestion : pas de rechargement automatique (des saisies — stock, factures — peuvent etre en cours
  // sans avoir le focus). Un bandeau « Nouvelle version · Rafraîchir » s'affiche a la place.
  useEffect(() => bloquerMiseAJour("gestion"), []);
  const [lang, setLang] = useState("fr");
  const [tab, setTab] = useState("commandes");
  const [authed, setAuthed] = useState(() => localStorage.getItem("nr_admin") === "1" && !!localStorage.getItem("nr_admin_key"));
  const [pwd, setPwd] = useState("");
  const [pwdErr, setPwdErr] = useState(false);
  const today = new Date().toISOString().split("T")[0];
  const [dateFrom, setDateFrom] = useState(today);
  const [dateTo, setDateTo] = useState(today);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(""); // brief toast message

  const A = adminT[lang];

    const [loadErr, setLoadErr] = useState(false);
  const fetchRange = async (from, to) => {
    setLoading(true);
    try {
      const dates = getDatesInRange(from, to);
        const results = await Promise.all(dates.map(async d => {
          const r = await adminFetch(`${API}/api/bookings?namespace=${NS}&date=${d}`);
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.json();
        }));
        setLoadErr(false);
      setBookings(results.flatMap(r => r.bookings || []));
      } catch { setBookings([]); setLoadErr(true); }
    setLoading(false);
  };

  const setRange = (from, to) => { setDateFrom(from); setDateTo(to); };

  useEffect(() => { if (authed) fetchRange(dateFrom, dateTo); }, [authed, dateFrom, dateTo]);

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(""), 3500); };

  const updateStatus = async (id, status) => {
    await adminFetch(`${API}/api/booking/${id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ namespace: NS, status }),
    });
    fetchRange(dateFrom, dateTo);
  };

  const arriveBooking = async (b) => {
    try {
      const res = await adminFetch(`${API}/api/neige-rouge/bookings/${b.id}/arrive`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ namespace: NS }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`✅ ${data.order_number} en préparation — commande envoyée en cuisine`);
        fetchRange(dateFrom, dateTo);
      } else {
        showToast(`❌ Erreur: ${data.error}`);
      }
    } catch {
      showToast("❌ Erreur de connexion");
    }
  };

  const handleLogin = async () => {
    // Verification par le serveur (la cle d'admin n'est plus ecrite dans le bundle).
    try {
      const r = await fetch(`${API}/api/staff/verifier?namespace=${NS}`, { headers: { "X-Neige-Admin-Key": pwd } });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.admin) { localStorage.setItem("nr_admin", "1"); localStorage.setItem("nr_admin_key", pwd); setAuthed(true); setPwdErr(false); return; }
    } catch { /* reseau : refus ci-dessous */ }
    setPwdErr(true);
  };

  const tmr = new Date(Date.now() + 86400000).toISOString().split("T")[0];
  const weekStart = (() => { const d = new Date(); d.setDate(d.getDate() - d.getDay() + 1); return d.toISOString().split("T")[0]; })();
  const weekEnd = (() => { const d = new Date(weekStart); d.setDate(d.getDate() + 6); return d.toISOString().split("T")[0]; })();
  const monthStart = today.slice(0, 8) + "01";
  const monthEnd = (() => { const d = new Date(today.slice(0, 4), parseInt(today.slice(5, 7)), 0); return d.toISOString().split("T")[0]; })();
  const isActive = (f, t) => dateFrom === f && dateTo === t;
  const isMultiDay = dateFrom !== dateTo;

  const fmt = (d) => d.slice(8, 10) + "/" + d.slice(5, 7);
  const monthNames = { fr: ["","Janvier","Février","Mars","Avril","Mai","Juin","Juillet","Août","Septembre","Octobre","Novembre","Décembre"], zh: ["","1月","2月","3月","4月","5月","6月","7月","8月","9月","10月","11月","12月"] };
  const monthLabel = monthNames[lang]?.[parseInt(today.slice(5, 7))] || today.slice(5, 7);

  const pendingBookings = bookings.filter(b => b.status === "confirmed").sort((a, b) => (a.booking_date + a.booking_time).localeCompare(b.booking_date + b.booking_time));
  const arrivedBookings = bookings.filter(b => b.status === "arrived").sort((a, b) => (a.booking_date + a.booking_time).localeCompare(b.booking_date + b.booking_time));

  const surPlace = bookings.filter(b => b.type === "surPlace" && b.status !== "cancelled");
  const emporter = bookings.filter(b => b.type === "emporter" && b.status !== "cancelled");
  const totalAmt = bookings.filter(b => b.status !== "cancelled").reduce((s, b) => s + (b.total || 0), 0);

  // Items summary
  const itemsMap = {};
  bookings.filter(b => b.status !== "cancelled").forEach(b => {
    (b.items || []).forEach(i => { itemsMap[i.name] = (itemsMap[i.name] || 0) + (i.qty || 1); });
  });
  const itemsSorted = Object.entries(itemsMap).sort((a, b) => b[1] - a[1]);

  if (!authed) {
    return (
      <div style={{ minHeight: "100vh", background: "#faf8f5", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Inter', sans-serif" }}>
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
        <div style={{ background: "white", borderRadius: 16, padding: 32, width: 320, border: "1px solid #eee", textAlign: "center" }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>🔐</div>
          <h2 style={{ color: "#8B0000", fontSize: 20, marginBottom: 20 }}>{A.login}</h2>
          <input type="password" value={pwd} onChange={e => { setPwd(e.target.value); setPwdErr(false); }}
            onKeyDown={e => e.key === "Enter" && handleLogin()}
            placeholder={A.password}
            style={{ width: "100%", padding: "14px", borderRadius: 10, border: pwdErr ? "2px solid #dc2626" : "1px solid #ddd", fontSize: 16, boxSizing: "border-box", marginBottom: 12, outline: "none" }} />
          {pwdErr && <div style={{ color: "#dc2626", fontSize: 13, marginBottom: 8 }}>{A.wrong}</div>}
          <button onClick={handleLogin} style={{ width: "100%", padding: 14, borderRadius: 10, border: "none", background: "#8B0000", color: "white", fontSize: 16, fontWeight: 700, cursor: "pointer" }}>{A.enter}</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "#faf8f5", fontFamily: "'Inter', sans-serif" }}>
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@500;700&display=swap" rel="stylesheet" />

      {/* Toast */}
      {toast && (
        <div style={{ position: "fixed", top: 16, left: "50%", transform: "translateX(-50%)", zIndex: 9999, background: "#1a1a1a", color: "white", borderRadius: 12, padding: "12px 20px", fontSize: 14, fontWeight: 600, maxWidth: 380, textAlign: "center", boxShadow: "0 4px 20px rgba(0,0,0,0.3)" }}>
          {toast}
        </div>
      )}

      {/* Admin header */}
      <div style={{ background: "linear-gradient(135deg, #8B0000 0%, #5c0000 100%)", padding: "16px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1 style={{ color: "white", fontSize: 18, fontWeight: 700, margin: 0 }}>🔧 {A.title}</h1>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={() => setLang(lang !== "zh" ? "zh" : "fr")} style={{ background: "rgba(255,255,255,0.15)", border: "none", color: "white", padding: "5px 12px", borderRadius: 16, fontSize: 12, fontWeight: 600, cursor: "pointer" }}>{A.switchLang}</button>
          <ReglagePosteComptoir />
          <button onClick={() => { localStorage.removeItem("nr_admin"); localStorage.removeItem("nr_admin_key"); setAuthed(false); }} style={{ background: "rgba(255,255,255,0.15)", border: "none", color: "white", padding: "5px 12px", borderRadius: 16, fontSize: 12, fontWeight: 600, cursor: "pointer" }}>{A.logout}</button>
        </div>
      </div>

      {/* Tab bar */}
      <div style={{ display: "flex", borderBottom: "2px solid #eee", background: "white", position: "sticky", top: 0, zIndex: 10 }}>
        {[
          { key: "commandes", label: "Commandes 订单" },
          { key: "pending", label: "💳 待付款" },
          { key: "stock", label: "Stock 库存" },
          { key: "rapport", label: "Rapport 日报" },
        ].map(tb => (
          <button key={tb.key} onClick={() => setTab(tb.key)} style={{
            flex: 1, padding: "13px 8px", border: "none", background: "none", cursor: "pointer",
            fontWeight: 700, fontSize: 13, color: tab === tb.key ? "#8B0000" : "#999",
            borderBottom: tab === tb.key ? "2px solid #8B0000" : "2px solid transparent",
            marginBottom: -2, transition: "color 0.15s",
          }}>{tb.label}</button>
        ))}
      </div>

      <div style={{ maxWidth: 520, margin: "0 auto", padding: "16px" }}>

        {tab === "commandes" && <CommandesTab />}
        {tab === "pending" && <PendingPaymentsTab />}
        {tab === "stock" && <StockTab />}
        {tab === "rapport" && <RapportTab />}
        {tab === "reservations" && <>

        {/* Date selector — quick buttons */}
        <div style={{ display: "flex", gap: 6, marginBottom: 8, flexWrap: "wrap" }}>
          {[
            { label: `${A.today} (${fmt(today)})`, f: today, t: today },
            { label: `${A.tomorrow} (${fmt(tmr)})`, f: tmr, t: tmr },
            { label: `${A.thisWeek} (${fmt(weekStart)}-${fmt(weekEnd)})`, f: weekStart, t: weekEnd },
            { label: `${A.thisMonth} (${monthLabel})`, f: monthStart, t: monthEnd },
          ].map((btn, i) => (
            <button key={i} onClick={() => setRange(btn.f, btn.t)} style={{ flex: 1, padding: 10, borderRadius: 10, border: isActive(btn.f, btn.t) ? "2px solid #8B0000" : "1px solid #ddd", background: isActive(btn.f, btn.t) ? "rgba(139,0,0,0.05)" : "white", color: isActive(btn.f, btn.t) ? "#8B0000" : "#666", fontWeight: 600, fontSize: 12, cursor: "pointer", minWidth: 60 }}>{btn.label}</button>
          ))}
        </div>
        {/* Custom range */}
        <div style={{ display: "flex", gap: 6, marginBottom: 16, alignItems: "center" }}>
          <span style={{ fontSize: 12, color: "#999" }}>{A.from}</span>
          <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} style={{ flex: 1, padding: 8, borderRadius: 8, border: "1px solid #ddd", fontSize: 13, outline: "none" }} />
          <span style={{ fontSize: 12, color: "#999" }}>{A.to}</span>
          <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} style={{ flex: 1, padding: 8, borderRadius: 8, border: "1px solid #ddd", fontSize: 13, outline: "none" }} />
          <button onClick={() => fetchRange(dateFrom, dateTo)} style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #ddd", background: "white", cursor: "pointer", fontSize: 14 }}>🔄</button>
        </div>

        {/* Summary cards */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 8, marginBottom: 16 }}>
          {[
            { label: A.bookings, value: bookings.filter(b => b.status !== "cancelled").length, color: "#8B0000" },
            { label: A.surPlace, value: surPlace.length, color: "#16a34a" },
            { label: A.emporter, value: emporter.length, color: "#ea580c" },
            { label: A.total, value: `${totalAmt.toFixed(0)}€`, color: "#8B0000" },
          ].map((c, i) => (
            <div key={i} style={{ background: "white", borderRadius: 12, padding: "12px 8px", textAlign: "center", border: "1px solid #eee" }}>
              <div style={{ fontSize: 22, fontWeight: 700, color: c.color, fontFamily: "'JetBrains Mono', monospace" }}>{c.value}</div>
              <div style={{ fontSize: 11, color: "#999", marginTop: 2 }}>{c.label}</div>
            </div>
          ))}
        </div>

        {/* Items summary */}
        {itemsSorted.length > 0 && (
          <div style={{ background: "white", borderRadius: 12, padding: "12px 16px", marginBottom: 16, border: "1px solid #eee" }}>
            <div style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: 2, color: "#8B0000", marginBottom: 8 }}>{A.items}</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {itemsSorted.map(([name, qty]) => (
                <span key={name} style={{ background: "#faf8f5", border: "1px solid #eee", borderRadius: 8, padding: "4px 10px", fontSize: 13 }}>
                  {name} <strong style={{ color: "#8B0000" }}>×{qty}</strong>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Booking cards — two sections */}
        {loading ? (
          <div style={{ textAlign: "center", padding: 40, color: "#999" }}>⏳</div>
          ) : loadErr ? (
            <div style={{ textAlign: "center", padding: 16, margin: "0 0 12px", color: "#b91c1c",
              background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 10, fontSize: 13 }}>
              ⚠️ {A.loadFailed}{" "}
              <button onClick={() => fetchRange(dateFrom, dateTo)} style={{ marginLeft: 6, padding: "4px 12px",
                borderRadius: 8, border: "1px solid #b91c1c", background: "white", color: "#b91c1c",
                fontWeight: 600, fontSize: 12, cursor: "pointer" }}>{A.retry}</button>
            </div>
        ) : bookings.length === 0 ? (
          <div style={{ textAlign: "center", padding: 40, color: "#ccc" }}>{A.noBookings}</div>
        ) : (<>
          {/* Pending section */}
          {pendingBookings.length > 0 && (
            <div style={{ marginBottom: 24 }}>
              <div style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: 2, color: "#16a34a", marginBottom: 10 }}>
                ● {tx(lang, "En attente", "待接待")} ({pendingBookings.length})
              </div>
              {pendingBookings.map(b => (
                <div key={b.id} style={{ background: "white", borderRadius: 16, padding: 16, marginBottom: 10, border: "2px solid #16a34a", position: "relative" }}>
                  <div style={{ position: "absolute", top: -1, right: 16, background: "#16a34a", color: "white", borderRadius: "0 0 8px 8px", padding: "2px 10px", fontSize: 11, fontWeight: 700 }}>
                    {b.type === "surPlace" ? "🍽" : "📦"} {A[b.type] || b.type}
                  </div>
                  <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 6 }}>
                    <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 28, fontWeight: 700, color: "#8B0000" }}>#{b.booking_code || "?"}</span>
                    <span style={{ fontWeight: 700, fontSize: 16 }}>{b.customer_name}</span>
                  </div>
                  <div style={{ fontSize: 13, color: "#666", marginBottom: 6 }}>
                    📞 {b.customer_phone} · 🕐 {isMultiDay ? `${fmt(b.booking_date)} ${b.booking_time}` : b.booking_time}
                  </div>
                  <div style={{ marginBottom: 10 }}>
                    {(b.items || []).map((item, i) => (
                      <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "4px 0" }}>
                        <span style={{ fontSize: 18, fontWeight: 700, color: "#1a1a1a" }}>{item.name} <span style={{ color: "#999", fontWeight: 400, fontSize: 14 }}>×{item.qty}</span></span>
                        <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 18, fontWeight: 700, color: "#8B0000" }}>{(item.price * (item.qty || 1)).toFixed(2)}€</span>
                      </div>
                    ))}
                    <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 6, paddingTop: 8, borderTop: "2px solid #8B0000" }}>
                      <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 24, fontWeight: 700, color: "#8B0000" }}>{(b.total || 0).toFixed(2)}€</span>
                    </div>
                  </div>
                  {b.notes && <div style={{ fontSize: 12, color: "#999", marginBottom: 8, fontStyle: "italic" }}>📝 {b.notes}</div>}
                  {/* Payment status */}
                  <div style={{ marginBottom: 10 }}>
                    <span style={{ background: "#dcfce7", color: "#166534", borderRadius: 8, padding: "4px 10px", fontSize: 13, fontWeight: 700 }}>
                      🟢 Payé {(b.total || 0).toFixed(2)} €
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button onClick={() => arriveBooking(b)} style={{ width: "100%", padding: 14, borderRadius: 12, border: "none", background: "#16a34a", color: "white", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>✅ Client arrivé</button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Arrived section — display-only, order managed in Commandes tab */}
          {arrivedBookings.length > 0 && (
            <div style={{ marginBottom: 24 }}>
              <div style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: 2, color: "#1d4ed8", marginBottom: 10 }}>
                🔵 {tx(lang, "Arrivé", "已到店")} ({arrivedBookings.length})
              </div>
              {arrivedBookings.map(b => (
                <div key={b.id} style={{ background: "white", borderRadius: 14, padding: 14, marginBottom: 8, border: "2px solid #1d4ed8", opacity: 0.85 }}>
                  <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 4 }}>
                    <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 22, fontWeight: 700, color: "#1d4ed8" }}>#{b.booking_code || "?"}</span>
                    <span style={{ fontWeight: 700, fontSize: 15 }}>{b.customer_name}</span>
                    <span style={{ fontSize: 12, color: "#999" }}>{b.booking_time} · {b.guests || 1} pers.</span>
                  </div>
                  <div style={{ fontSize: 12, color: "#1d4ed8", marginBottom: 8 }}>
                    ✅ {tx(lang, "Client en salle — commande dans l'onglet Commandes", "客人已到店 — 订单在Commandes标签")}
                  </div>
                  <button onClick={() => setTab("commandes")} style={{ padding: "8px 16px", borderRadius: 8, border: "1px solid #1d4ed8", background: "rgba(29,78,216,0.06)", color: "#1d4ed8", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
                    → {tx(lang, "Voir les commandes", "查看订单")}
                  </button>
                </div>
              ))}
            </div>
          )}
        </>)}
        </>}
      </div>
    </div>
  );
}


// e = echelle du texte, b = cote des boutons +/− (page de commande sur telephone : plus grands).
function ItemRow({ item, lang, qty, onAdd, onRemove, soldOut, e = 1, b = 28 }) {
  const f = (n) => Math.round(n * e * 10) / 10;
  const rond = { width: b, height: b, borderRadius: "50%", fontSize: Math.round(b * 0.57), display: "flex", alignItems: "center", justifyContent: "center", lineHeight: 1, padding: 0, flexShrink: 0 };
  return (
    <div data-nr="plat" data-id={item.id} style={{
      display: "flex", justifyContent: "space-between", alignItems: "center",
      padding: "14px 0", borderBottom: "1px solid rgba(139,0,0,0.08)",
      opacity: soldOut ? 0.55 : 1,
    }}>
      <div style={{ flex: 1, minWidth: 0, paddingRight: 12 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
          <span style={{ fontWeight: 700, fontSize: f(15), color: "#1a1a1a" }}>
            {item.emoji ? `${item.emoji} ` : ""}{item.name}
          </span>
          <span style={{ fontFamily: "'JetBrains Mono', monospace", fontWeight: 700, color: "#8B0000", fontSize: f(14) }}>
            {item.price.toFixed(2)}€
          </span>
          {soldOut && <span style={{ background: "#fee2e2", color: "#dc2626", borderRadius: 4, padding: "1px 7px", fontSize: f(11), fontWeight: 700 }}>
            {tx(lang, "Épuisé", "售完")}
          </span>}
        </div>
        <div style={{ fontSize: f(12.5), color: e > 1 ? "#6b6b6b" : "#888", marginTop: 3, lineHeight: 1.4 }}>
          {lang === "zh" && item.descZh ? item.descZh : item.desc}
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
        {qty > 0 && !soldOut && (
          <>
            <button data-nr="plat-moins" aria-label={tx(lang, "Retirer un", "减一份")} onClick={() => onRemove(item.id)} style={{
              ...rond, border: "1.5px solid #ccc", background: "white", color: "#666", cursor: "pointer",
            }}>−</button>
            <span data-nr="plat-nb" style={{ minWidth: 24, textAlign: "center", fontWeight: 700, fontSize: f(15), color: "#8B0000" }}>{qty}</span>
          </>
        )}
        <button data-nr="plat-plus" aria-label={tx(lang, "Ajouter", "加一份")} onClick={() => !soldOut && onAdd(item.id)} disabled={soldOut} style={{
          ...rond,
          border: soldOut ? "1.5px solid #ddd" : qty > 0 ? "1.5px solid #8B0000" : "1.5px solid #ccc",
          background: soldOut ? "#f5f5f5" : qty > 0 ? "#8B0000" : "white",
          color: soldOut ? "#ccc" : qty > 0 ? "white" : "#666",
          cursor: soldOut ? "not-allowed" : "pointer",
        }}>+</button>
      </div>
    </div>
  );
}

// Bento menu row — opens MenuCustomizer on +, removes last selection on −
function BentoRow({ item, lang, count, onAdd, onRemoveLast, e = 1, b = 28 }) {
  const f = (n) => Math.round(n * e * 10) / 10;
  const rond = { width: b, height: b, borderRadius: "50%", fontSize: Math.round(b * 0.57), cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", lineHeight: 1, padding: 0, flexShrink: 0 };
  return (
    <div data-nr="plat" data-id={item.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 0", borderBottom: "1px solid rgba(139,0,0,0.08)" }}>
      <div style={{ flex: 1, minWidth: 0, paddingRight: 12, cursor: "pointer" }} onClick={onAdd}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
          <span style={{ fontWeight: 700, fontSize: f(15), color: "#1a1a1a" }}>{item.name}</span>
          <span style={{ fontFamily: "'JetBrains Mono', monospace", fontWeight: 700, color: "#8B0000", fontSize: f(14) }}>{item.price.toFixed(2)}€</span>
        </div>
        <div style={{ fontSize: f(12.5), color: e > 1 ? "#6b6b6b" : "#888", marginTop: 3, lineHeight: 1.4 }}>
          {tx(lang, item.desc, item.descZh)}
        </div>
        <div style={{ fontSize: f(12), color: "#8B0000", marginTop: 4, fontWeight: 500 }}>
          {tx(lang, "Personnaliser →", "点击选择配置 →")}
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
        {count > 0 && (
          <>
            <button data-nr="plat-moins" aria-label={tx(lang, "Retirer un", "减一份")} onClick={ev => { ev.stopPropagation(); onRemoveLast(); }} style={{ ...rond, border: "1.5px solid #ccc", background: "white", color: "#666" }}>−</button>
            <span data-nr="plat-nb" style={{ minWidth: 24, textAlign: "center", fontWeight: 700, fontSize: f(15), color: "#8B0000" }}>{count}</span>
          </>
        )}
        <button data-nr="plat-plus" aria-label={tx(lang, "Personnaliser", "选择配置")} onClick={onAdd} style={{ ...rond, border: count > 0 ? "1.5px solid #8B0000" : "1.5px solid #ccc", background: count > 0 ? "#8B0000" : "white", color: count > 0 ? "white" : "#666" }}>+</button>
      </div>
    </div>
  );
}

// Feuille des choix : en bas de l'ecran sur telephone ; centree et agrandie au comptoir grand ecran
// (echelle > 1), ou les choix se rangent cote a cote au lieu d'une colonne.
const feuilleModale = (echelle) => (echelle > 1
  ? { position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)", width: "min(780px, 94vw)", boxSizing: "border-box", background: "white", borderRadius: 20, padding: "24px 24px 28px", maxHeight: "92vh", overflowY: "auto" }
  : { position: "absolute", bottom: 0, left: 0, right: 0, background: "white", borderRadius: "20px 20px 0 0", padding: "20px 16px 40px", maxHeight: "88vh", overflowY: "auto" });
// Habillage du telephone
const DEGRADE = "linear-gradient(135deg, #b80f2a 0%, #ec3b24 100%)";
const ROUGE = "#c8102e";
const OMBRE_CARTE = "0 2px 0 rgba(90,35,15,0.10), 0 0 0 1px rgba(90,35,15,0.08)";
const OMBRE_ROUGE = "0 2px 0 rgba(140,8,28,0.55)";
const ICONES = { menus: "🍱", plats: "🍛", banhMi: "🥖", boBun: "🥗", carte: "🥟", desserts: "🍮", boissons: "🥤", milkTea: "🧋", fruitTea: "🍹" };
const listeChoix = (echelle, compact) => (echelle > 1
  ? { display: "flex", flexDirection: "row", flexWrap: "wrap", gap: 10 }
  : compact ? { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }
    : { display: "flex", flexDirection: "column", gap: 8 });
// Telephone : tous les choix sur un ecran (deux colonnes), pied fixe avec la quantite et « Ajouter ».
const feuilleCompacte = { position: "absolute", bottom: 0, left: 0, right: 0, background: "white", borderRadius: "28px 28px 0 0", padding: "16px 14px 0", maxHeight: "92dvh", boxShadow: "0 -12px 40px rgba(40,10,5,0.30)", overflowY: "auto", boxSizing: "border-box" };
const choixCompact = (choisi, taille) => ({
  padding: "10px 8px", borderRadius: 18, minHeight: 56, textAlign: "center", lineHeight: 1.2, border: "none",
  background: choisi ? DEGRADE : "#f7f1ec", color: choisi ? "white" : "#1a1410",
  boxShadow: choisi ? OMBRE_ROUGE : "inset 0 0 0 1.5px #e6dad0",
  fontSize: taille, fontWeight: 800, cursor: "pointer", fontFamily: "inherit",
});
function PiedChoix({ lang, pret, quantite, qte, setQte, prix, fs, onAjouter }) {
  const rond = { width: 48, height: 48, borderRadius: "50%", fontSize: 26, fontWeight: 700, lineHeight: 1, padding: 0, cursor: "pointer", flexShrink: 0 };
  return (
    <div data-nr="choix-pied" style={{ position: "sticky", bottom: 0, background: "white", borderTop: "1px solid #e5ded6", padding: "10px 0 16px", display: "flex", alignItems: "center", gap: 8 }}>
      {quantite && <>
        <button data-nr="choix-moins" aria-label={tx(lang, "Un de moins", "减一份")} onClick={() => setQte(q => Math.max(1, q - 1))} disabled={qte <= 1} style={{ ...rond, border: "none", background: "#f3ebe4", color: "#1a1410", opacity: qte <= 1 ? 0.4 : 1 }}>−</button>
        <span data-nr="choix-qte" style={{ minWidth: 28, textAlign: "center", fontSize: fs(20), fontWeight: 800 }}>{qte}</span>
        <button data-nr="choix-plus" aria-label={tx(lang, "Un de plus", "加一份")} onClick={() => setQte(q => Math.min(20, q + 1))} style={{ ...rond, border: "none", background: DEGRADE, color: "white", boxShadow: OMBRE_ROUGE }}>+</button>
      </>}
      <button data-nr="choix-ajouter" onClick={() => pret && onAjouter()} disabled={!pret} style={{
        flex: 1, minHeight: 54, padding: "8px 10px", borderRadius: 27, border: "none", fontFamily: "inherit",
        background: pret ? DEGRADE : "#ece6e0", color: pret ? "white" : "#6b625b", boxShadow: pret ? OMBRE_ROUGE : "none",
        fontSize: fs(pret ? 17 : 15), fontWeight: 800, cursor: pret ? "pointer" : "default",
      }}>
        {pret
          ? `${tx(lang, "✓ Ajouter", "✓ 加入")} · ${(prix * qte).toFixed(2)}€`
          : (tx(lang, "Faites vos choix", "请完成选择"))}
      </button>
    </div>
  );
}

// Bottom-sheet modal for bento menu customization
function MenuCustomizer({ item, lang, onConfirm, onClose, echelle = 1, initial, texte = 1, compact = false, quantite = false }) {
  const [qte, setQte] = useState(1);
  const fs = (n) => Math.round(n * echelle * texte);
  const config = MENU_OPTIONS[item.id];
  const steps = config.steps;
  const [step, setStep] = useState(() => { const n = steps.findIndex(e => !(initial || {})[e.key]); return n < 0 ? steps.length - 1 : n; });
  const [selections, setSelections] = useState(initial || {});
  const allDone = steps.every(s => selections[s.key]);
  const btnRef = useRef(null);

  useEffect(() => {
    if (allDone && btnRef.current) {
      btnRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [allDone]);

  const pick = (key, opt) => {
    const newSel = { ...selections, [key]: { fr: opt[0], zh: opt[1] } };
    setSelections(newSel);
    if (!compact && step < steps.length - 1) setTimeout(() => setStep(s => s + 1), 180);
  };

  const goToStep = (i) => {
    const newSel = {};
    steps.slice(0, i).forEach(s => { if (selections[s.key]) newSel[s.key] = selections[s.key]; });
    setSelections(newSel);
    setStep(i);
  };

  return (
    <div data-nr="choix" style={{ position: "fixed", inset: 0, zIndex: 300, background: "rgba(0,0,0,0.5)" }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div data-nr="choix-feuille" style={compact ? feuilleCompacte : feuilleModale(echelle)}>
        {!compact && <div style={{ width: 40, height: 4, background: "#ddd", borderRadius: 2, margin: "0 auto 16px" }} />}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: compact ? 10 : 16 }}>
          <div>
            <div style={{ fontSize: fs(22), fontWeight: 700 }}>{item.name}</div>
            <div style={compact ? { color: ROUGE, fontWeight: 800, marginTop: 2, fontSize: fs(19), letterSpacing: -0.3 } : { fontFamily: "'JetBrains Mono', monospace", color: "#8B0000", fontWeight: 700, marginTop: 2, fontSize: fs(16) }}>{item.price.toFixed(2)}€</div>
          </div>
          <button data-nr="choix-fermer" aria-label={tx(lang, "Fermer", "关闭")} onClick={onClose} style={{ background: "#f0f0f0", border: "none", borderRadius: "50%", width: compact ? 44 : fs(36), height: compact ? 44 : fs(36), fontSize: compact ? 24 : fs(20), color: "#1a1410", cursor: "pointer", flexShrink: 0 }}>×</button>
        </div>

        {config.fixed && config.fixed.map((f, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, background: "#f9f9f9", borderRadius: 10, padding: compact ? "6px 12px" : "10px 14px", marginBottom: compact ? 8 : 12, fontSize: fs(14), color: "#555" }}>
            <span style={{ color: "#8B0000", fontWeight: 700 }}>✓</span>
            <span>{tx(lang, f[0], f[1])}</span>
          </div>
        ))}

        {!compact && <div style={{ display: "flex", gap: 6, marginBottom: 20 }}>
          {steps.map((s, i) => (
            <div key={i} style={{ flex: 1, height: 5, borderRadius: 3, cursor: i < step ? "pointer" : "default", background: selections[s.key] ? "#8B0000" : i === step ? "rgba(139,0,0,0.35)" : "#e5e5e5", transition: "background 0.2s" }}
              onClick={() => i < step && goToStep(i)} />
          ))}
        </div>}

        {steps.map((s, si) => {
          if (!compact && si > step) return null;
          const isCurrent = compact || si === step;
          const sel = selections[s.key];
          return (
            <div key={si} data-nr="choix-groupe" style={{ marginBottom: compact ? 12 : 20 }}>
              <div style={{ fontSize: echelle > 1 || compact ? fs(14) : 12, fontWeight: 700, color: echelle > 1 || compact ? "#5b524b" : "#999", textTransform: "uppercase", letterSpacing: echelle > 1 || compact ? 1 : 2, marginBottom: compact ? 6 : 10 }}>
                {si + 1} / {steps.length} · {tx(lang, s.fr, s.zh)}
              </div>
              {!isCurrent && sel ? (
                <button onClick={() => goToStep(si)} style={{ padding: "12px 16px", borderRadius: 12, border: "2px solid #8B0000", background: "rgba(139,0,0,0.06)", color: "#8B0000", fontSize: fs(15), fontWeight: 600, cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
                  <span>✓ {tx(lang, sel.fr, sel.zh)}</span>
                  <span style={{ fontSize: 12, opacity: 0.7 }}>{tx(lang, "modifier ↩", "修改 ↩")}</span>
                </button>
              ) : (
                <div style={listeChoix(echelle, compact)}>
                  {s.opts.map(opt => compact ? (
                    <button key={opt[0]} data-nr="choix-option" aria-pressed={sel?.fr === opt[0]} onClick={() => pick(s.key, opt)} style={choixCompact(sel?.fr === opt[0], fs(16))}>
                      {tx(lang, opt[0], opt[1])}
                    </button>
                  ) : (
                    <button key={opt[0]} onClick={() => pick(s.key, opt)} style={{ padding: "16px 18px", borderRadius: 12, border: "1.5px solid #e5e5e5", background: "white", color: "#333", fontSize: fs(16), fontWeight: echelle > 1 ? 700 : 500, cursor: "pointer", textAlign: "left", ...(echelle > 1 ? { flex: "1 1 220px", minHeight: 64 } : {}) }}>
                      {tx(lang, opt[0], opt[1])}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {compact ? (
          <PiedChoix lang={lang} pret={allDone} quantite={quantite} qte={qte} setQte={setQte} prix={item.price} fs={fs} onAjouter={() => onConfirm(selections, quantite ? qte : 1)} />
        ) : (
        <div style={{ position: "relative" }}>
          <button ref={btnRef} onClick={() => allDone && onConfirm(selections)} disabled={!allDone} style={{
            width: "100%", padding: 18, borderRadius: 12, border: "none",
            background: allDone ? "#8B0000" : "#e5e5e5",
            color: allDone ? "white" : "#999",
            fontSize: fs(18), fontWeight: 700, cursor: allDone ? "pointer" : "default",
            transition: "background 0.3s, color 0.3s",
            animation: allDone ? "nr-breathe 1.5s ease-in-out infinite" : "none",
          }}>
            {allDone
              ? (tx(lang, "✓ Ajouter au panier", "✓ 加入购物车"))
              : (tx(lang, "Veuillez compléter votre choix", "请完成选择"))}
          </button>
          {allDone && (
            /* pointer-events:none → never blocks clicks; right-side → never covers text */
            <span aria-hidden="true" style={{
              position: "absolute", right: 0, top: 0, bottom: 0, width: 56,
              display: "flex", alignItems: "center", justifyContent: "center",
              pointerEvents: "none", userSelect: "none",
            }}>
              <span style={{ fontSize: 22, lineHeight: 1, display: "block",
                animation: "nr-tap 3s ease-in-out infinite" }}>👇</span>
            </span>
          )}
        </div>
        )}
      </div>
    </div>
  );
}

function ItemOptionsModal({ item, lang, onConfirm, onClose, echelle = 1, initial, texte = 1, compact = false, quantite = false }) {
  const [qte, setQte] = useState(1);
  const fs = (n) => Math.round(n * echelle * texte);
  const [selections, setSelections] = useState(initial || {});
  // Conditional groups: a group with showIf renders only when its predicate holds
  // against the current selections (e.g. Bubble Tea flavor/ice appear only after "Oui").
  const visibleOptions = item.options.filter(opt => !opt.showIf || opt.showIf(selections));
  const allSelected = visibleOptions.every(opt => !opt.required || selections[opt.key]);
  const pick = (key, choice) => setSelections(prev => {
    const next = { ...prev, [key]: { fr: choice.fr, zh: choice.zh, value: choice.value, price: choice.price || 0 } };
    // Prune selections for groups that are now hidden, so stale values never leak
    // into price / cart / payload / kitchen (e.g. switching Bubble Tea Oui→Non).
    for (const opt of item.options) {
      if (opt.showIf && !opt.showIf(next) && next[opt.key]) delete next[opt.key];
    }
    return next;
  });
  const priceAdj = Object.values(selections).reduce((s, v) => s + (v.price || 0), 0);
  const btnRef = useRef(null);

  useEffect(() => {
    if (allSelected && btnRef.current) {
      btnRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [allSelected]);

  return (
    <div data-nr="choix" style={{ position: "fixed", inset: 0, zIndex: 300, background: "rgba(0,0,0,0.5)" }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div data-nr="choix-feuille" style={compact ? feuilleCompacte : feuilleModale(echelle)}>
        {!compact && <div style={{ width: 40, height: 4, background: "#ddd", borderRadius: 2, margin: "0 auto 16px" }} />}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: compact ? 10 : 20 }}>
          <div>
            <div style={{ fontSize: fs(22), fontWeight: 700 }}>{item.name}</div>
            <div style={compact ? { color: ROUGE, fontWeight: 800, marginTop: 2, fontSize: fs(19), letterSpacing: -0.3 } : { fontFamily: "'JetBrains Mono', monospace", color: "#8B0000", fontWeight: 700, marginTop: 2, fontSize: fs(16) }}>{(item.price + priceAdj).toFixed(2)}€</div>
          </div>
          <button data-nr="choix-fermer" aria-label={tx(lang, "Fermer", "关闭")} onClick={onClose} style={{ background: "#f0f0f0", border: "none", borderRadius: "50%", width: compact ? 44 : fs(36), height: compact ? 44 : fs(36), fontSize: compact ? 24 : fs(20), color: "#1a1410", cursor: "pointer", flexShrink: 0 }}>×</button>
        </div>
        {visibleOptions.map(opt => (
          <div key={opt.key} data-nr="choix-groupe" style={{ marginBottom: compact ? 12 : 20 }}>
            <div style={{ fontSize: echelle > 1 || compact ? fs(14) : 12, fontWeight: 700, color: echelle > 1 || compact ? "#5b524b" : "#999", textTransform: "uppercase", letterSpacing: echelle > 1 || compact ? 1 : 2, marginBottom: compact ? 6 : 10 }}>
              {tx(lang, opt.fr, opt.zh)}
              {opt.required && <span style={{ color: "#8B0000", marginLeft: 4 }}>*</span>}
            </div>
            <div style={listeChoix(echelle, compact)}>
              {opt.choices.map(choice => {
                const selected = selections[opt.key]?.value === choice.value;
                if (compact) return (
                  <button key={choice.value} data-nr="choix-option" aria-pressed={selected} onClick={() => pick(opt.key, choice)} style={choixCompact(selected, fs(16))}>
                    {tx(lang, choice.fr, choice.zh)}
                  </button>
                );
                return (
                  <button key={choice.value} onClick={() => pick(opt.key, choice)} style={{
                    padding: "14px 16px", borderRadius: 12, textAlign: "left",
                    border: selected ? "2px solid #8B0000" : "1.5px solid #e5e5e5",
                    background: selected ? "rgba(139,0,0,0.06)" : "white",
                    color: selected ? "#8B0000" : "#333",
                    fontSize: fs(15), fontWeight: selected || echelle > 1 ? 700 : 500, cursor: "pointer",
                    ...(echelle > 1 ? { flex: "1 1 220px", minHeight: 64 } : {}),
                  }}>
                    {tx(lang, choice.fr, choice.zh)}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        {compact ? (
          <PiedChoix lang={lang} pret={allSelected} quantite={quantite} qte={qte} setQte={setQte} prix={item.price + priceAdj} fs={fs} onAjouter={() => onConfirm(selections, quantite ? qte : 1)} />
        ) : (
        <div style={{ position: "relative" }}>
          <button ref={btnRef} onClick={() => allSelected && onConfirm(selections)} disabled={!allSelected} style={{
            width: "100%", padding: 18, borderRadius: 12, border: "none",
            background: allSelected ? "#8B0000" : "#e5e5e5",
            color: allSelected ? "white" : "#999",
            fontSize: fs(18), fontWeight: 700, cursor: allSelected ? "pointer" : "default",
            transition: "background 0.3s, color 0.3s",
            animation: allSelected ? "nr-breathe 1.5s ease-in-out infinite" : "none",
          }}>
            {allSelected
              ? (tx(lang, "✓ Ajouter au panier", "✓ 加入购物车"))
              : (tx(lang, "Veuillez compléter votre choix", "请完成选择"))}
          </button>
          {allSelected && (
            /* pointer-events:none → never blocks clicks; right-side → never covers text */
            <span aria-hidden="true" style={{
              position: "absolute", right: 0, top: 0, bottom: 0, width: 56,
              display: "flex", alignItems: "center", justifyContent: "center",
              pointerEvents: "none", userSelect: "none",
            }}>
              <span style={{ fontSize: 22, lineHeight: 1, display: "block",
                animation: "nr-tap 3s ease-in-out infinite" }}>👇</span>
            </span>
          )}
        </div>
        )}
      </div>
    </div>
  );
}

function Section({ title, children, cle, e = 1, marge = 0 }) {
  return (
    <div data-rayon={cle} style={{ marginBottom: 28, scrollMarginTop: marge }}>
      <div style={{
        fontSize: Math.round(13 * e), fontWeight: 700, textTransform: "uppercase", letterSpacing: e > 1 ? 2 : 3,
        color: "#8B0000", marginBottom: 12, paddingBottom: 8,
        borderBottom: "2px solid #8B0000",
      }}>{title}</div>
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Landing Page
// ---------------------------------------------------------------------------

function LandingPage() {
  const [lang, setLang] = useState("fr");
  const T = t[lang];
  return (
    <div style={{ minHeight: "100vh", background: "#faf8f5", fontFamily: "'Inter', -apple-system, sans-serif", display: "flex", flexDirection: "column" }}>
      <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@500;700&family=Noto+Serif+SC:wght@700;900&display=swap" rel="stylesheet" />
      <div style={{
        background: "linear-gradient(135deg, #8B0000 0%, #5c0000 100%)",
        padding: "60px 20px 48px", textAlign: "center", position: "relative",
      }}>
        <button onClick={() => setLang(lang !== "zh" ? "zh" : "fr")} style={{
          position: "absolute", top: 16, right: 16,
          background: "rgba(255,255,255,0.15)", border: "none", color: "rgba(255,255,255,0.9)",
          padding: "5px 12px", borderRadius: 16, fontSize: 12, fontWeight: 600, cursor: "pointer",
        }}>{T.switchLang}</button>
        <img src={LOGO_URL} alt="Neige Rouge 红雪" style={{ maxWidth: 200, display: "block", margin: "0 auto 20px" }} />
        <div style={{ fontSize: 11, letterSpacing: 4, textTransform: "uppercase", color: "rgba(255,255,255,0.5)", marginBottom: 12 }}>{T.tagline}</div>
        <h1 style={{
          fontFamily: tx(lang, "'Playfair Display', serif", "'Noto Serif SC', serif"),
          fontSize: lang === "zh" ? 48 : 52, fontWeight: 900, color: "white", margin: 0, lineHeight: 1.1,
        }}>{T.title}</h1>
        <p style={{ color: "rgba(255,255,255,0.7)", fontSize: 16, marginTop: 10, fontWeight: 400 }}>{T.subtitle}</p>
        <div style={{ marginTop: 16, fontSize: 13, color: "rgba(255,255,255,0.5)" }}>
          {T.info.hours} · ☎ {T.info.phone}
        </div>
      </div>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", padding: "40px 20px", gap: 20, maxWidth: 400, margin: "0 auto", width: "100%" }}>
        <a href="#order" style={{
          display: "block", width: "100%", padding: "28px 20px", borderRadius: 16,
          background: "linear-gradient(135deg, #8B0000 0%, #5c0000 100%)",
          color: "white", textAlign: "center", textDecoration: "none",
          fontSize: 20, fontWeight: 700, boxSizing: "border-box",
        }}>
          {tx(lang, "Commander", "点单")}
          <div style={{ fontSize: 13, fontWeight: 400, opacity: 0.8, marginTop: 6 }}>
            {tx(lang, "Sur place ou à emporter", "堂食或打包")}
          </div>
        </a>
      </div>
      <div style={{ textAlign: "center", padding: "20px", fontSize: 11, color: "#ccc" }}>
        7 rue des Ursulines, 75005 Paris
        <span style={{ margin: "0 6px" }}>·</span>
        <a href="#admin" style={{ color: "#ddd", textDecoration: "none" }}>Gestion</a>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Order Page (dine-in, simplified — no name/phone/email)
// ---------------------------------------------------------------------------

// ---- Comptoir grand ecran (tablette en paysage, mode comptoir) — 2026-12-24 ----
// Demande du restaurant : avec beaucoup d'articles, « Sur place / A emporter » et « Confirmer »
// sortaient de l'ecran, et les textes etaient trop petits. Ici la commande reste affichee a droite ;
// seule sa liste defile, le total et le bouton ne quittent jamais l'ecran.
const LARGEUR_GRAND = 900;
const TAILLES = [1, 1.18, 1.36];
const CLE_TAILLE = "nr_taille_comptoir";
const lireTaille = () => {
  try { const n = Number(localStorage.getItem(CLE_TAILLE)); return n === 2 || n === 3 ? n : 1; } catch { return 1; }
};
const POLICE_GRAND = "'Atkinson Hyperlegible', 'Noto Sans SC', 'Inter', -apple-system, sans-serif";
const HAUT_RECETTE = import.meta.env.VITE_RECETTE === "1" ? 30 : 0;   // bandeau TEST fixe en haut
// Deux lignes identiques (meme article, memes choix) s'affichent sur une seule ligne « × n ».
const cleLigne = (id, options) => (options
  ? `${id}|${JSON.stringify(Object.entries(options).map(([k, v]) => [k, v.fr]))}` : id);

function OrderPage() {
  const [lang, setLang] = useState("fr");
  // Mode comptoir : appareil du personnel. #order?comptoir=1 demande une connexion (même mot de passe
  // que la cuisine) ; une fois connecté, l'appareil le garde (localStorage) pour #order tout court,
  // jusqu'à « Poste comptoir : OFF » dans Gestion. Sans connexion : client ordinaire.
  const [modeComptoir, setModeComptoir] = useState(estPosteComptoir);
  const [connexionComptoir, setConnexionComptoir] = useState(() => demandeModeComptoir() && !estPosteComptoir());
  const [mdpComptoir, setMdpComptoir] = useState("");
  const [mdpComptoirErreur, setMdpComptoirErreur] = useState(false);
  const [comptoirExpire, setComptoirExpire] = useState(() => estPosteComptoir() && !sessionValide());
  const validerComptoir = async () => {
    const r = await connecterPersonnel(mdpComptoir);   // verifie par le serveur
    if (r.ok && activerPosteComptoir()) {
      setModeComptoir(true); setConnexionComptoir(false); setMdpComptoirErreur(false); setComptoirExpire(false); setMdpComptoir("");
    } else setMdpComptoirErreur(messageErreurConnexion(r.erreur, lang));
  };
  const [cart, setCart] = useState({});               // non-bento, no-option items: { [id]: qty }
  const [menuSelections, setMenuSelections] = useState([]); // bento: [{uid, menuId, options}]
  const [optionSelections, setOptionSelections] = useState([]); // items with options: [{uid, itemId, selections}]
  const [customizerItem, setCustomizerItem] = useState(null);
  const [optionsItem, setOptionsItem] = useState(null);
  const [stock, setStock] = useState({});             // {item_id: {limit, sold_count, sold_out}}

  useEffect(() => {
    const today = new Date().toISOString().split("T")[0];
    fetch(`${API}/api/inventory?namespace=${NS}&date=${today}`)
      .then(r => r.json()).then(d => setStock(d.stock || {})).catch(() => {});
  }, []);
  const [showConfirm, setShowConfirm] = useState(false);
  // No default on purpose: a preselected "Sur place" reaches the kitchen as a confident
  // but unchosen answer (and drives the VAT rate on the receipt). null = not chosen yet.
  const [orderType, setOrderType] = useState(null);
  const [orderTypeMissing, setOrderTypeMissing] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [orderNumber, setOrderNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const [large, setLarge] = useState(() => window.innerWidth >= LARGEUR_GRAND);
  useEffect(() => {
    const f = () => setLarge(window.innerWidth >= LARGEUR_GRAND);
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);
  const grand = modeComptoir && large;
  const [taille, setTailleEtat] = useState(lireTaille);
  const setTaille = (n) => { setTailleEtat(n); try { localStorage.setItem(CLE_TAILLE, String(n)); } catch { /* stockage indisponible */ } };
  const k = TAILLES[(grand ? taille : 1) - 1];
  const px = (n) => Math.round(n * k);
  const pxM = (n) => Math.round(n * k);
  const [onglet, setOnglet] = useState("menus");
  const [derniere, setDerniere] = useState(null);       // cle de la ligne qui vient de changer
  const [viderDemande, setViderDemande] = useState(false);
  const refDerniere = useRef(null);
  useEffect(() => {
    if (grand && refDerniere.current) refDerniere.current.scrollIntoView({ block: "nearest" });
  }, [derniere, grand]);

  const T = t[lang];
  const flatItems = [...MENU.plats, ...MENU.banhMi, ...MENU.boBun, ...MENU.carte, ...MENU.desserts, ...MENU.boissons, ...MENU.milkTea, ...MENU.fruitTea];

  // Telephone : en-tete fixe (hauteur mesuree, jamais supposee) et UN rayon a la fois, comme au comptoir.
  // Une seule longue liste obligeait a choisir entre un texte lisible et une page courte.
  const refTete = useRef(null);
  const refOnglets = useRef(null);
  const [hautTete, setHautTete] = useState(0);
  const [fenteAssistant, setFenteAssistant] = useState(null);   // emplacement de la saisie de l'assistant, sous les onglets
  useEffect(() => {
    if (grand) return undefined;
    const mesurer = () => { if (refTete.current) setHautTete(refTete.current.getBoundingClientRect().height); };
    mesurer();
    window.addEventListener("resize", mesurer);
    // l'en-tete grandit quand la saisie de l'assistant s'y ouvre (suggestions, reponse) : la carte doit suivre
    const obs = typeof ResizeObserver !== "undefined" && refTete.current ? new ResizeObserver(mesurer) : null;
    if (obs) obs.observe(refTete.current);
    return () => { window.removeEventListener("resize", mesurer); if (obs) obs.disconnect(); };
  }, [grand, taille, lang, modeComptoir]);
  useEffect(() => {      // l'onglet choisi reste visible dans la rangee
    const r = refOnglets.current, o = r && r.querySelector(`[data-onglet="${onglet}"]`);
    if (o) r.scrollLeft = o.offsetLeft - (r.clientWidth - o.offsetWidth) / 2;
  }, [onglet, grand]);
  const choisirRayon = (cle) => { setOnglet(cle); window.scrollTo(0, 0); };

  // Non-bento, no-option cart handlers
  const add = (id) => { setCart(p => ({ ...p, [id]: (p[id] || 0) + 1 })); setDerniere(id); };
  const remove = (id) => setCart(p => ({ ...p, [id]: Math.max(0, (p[id] || 0) - 1) }));

  // Option-item handlers (uid-based, like bento)
  const optionCount = (itemId) => optionSelections.filter(s => s.itemId === itemId).length;
  const removeLastOptionItem = (itemId) => setOptionSelections(prev => {
    const idx = prev.map(s => s.itemId).lastIndexOf(itemId);
    if (idx < 0) return prev;
    return [...prev.slice(0, idx), ...prev.slice(idx + 1)];
  });
  // Assistant : lignes a completer (une option obligatoire n'a pas ete dite). La fenetre de choix
  // habituelle s'ouvre, deja remplie avec ce qui a ete dit ; une ligne a la fois.
  const [fileAssistant, setFileAssistant] = useState([]);
  const tete = !optionsItem && !customizerItem ? fileAssistant[0] : null;
  const optionsCourant = optionsItem || (tete?.genre === "option" ? tete.item : null);
  const customizerCourant = customizerItem || (tete?.genre === "menu" ? tete.item : null);
  const finTete = () => { if (tete) setFileAssistant(f => f.slice(1)); };

  // Meme ordre de cles que la carte, quel que soit l'ordre des choix : deux lignes identiques se regroupent.
  const dansLOrdre = (cles, sel) => Object.fromEntries(cles.filter(c => sel[c]).map(c => [c, sel[c]]));

  const confirmItemOptions = (choisi, combien) => {
    const it = optionsCourant, selections = dansLOrdre(it.options.map(x => x.key), choisi), n = tete ? tete.qte : Math.min(20, Math.max(1, combien || 1)), t0 = Date.now();
    setOptionSelections(prev => [...prev, ...Array.from({ length: n }, (_, x) => ({
      uid: `${it.id}-${t0}-${x}`,
      itemId: it.id,
      selections,
    }))]);
    setDerniere(cleLigne(it.id, selections));
    setOptionsItem(null); finTete();
  };

  // Bento cart handlers
  const bentoCount = (menuId) => menuSelections.filter(s => s.menuId === menuId).length;
  const openCustomizer = (item) => setCustomizerItem(item);
  const removeBento = (menuId) => {
    setMenuSelections(prev => {
      const idx = prev.map(s => s.menuId).lastIndexOf(menuId);
      if (idx < 0) return prev;
      return [...prev.slice(0, idx), ...prev.slice(idx + 1)];
    });
  };
  const confirmBento = (choisi, combien) => {
    const it = customizerCourant, selections = dansLOrdre(MENU_OPTIONS[it.id].steps.map(x => x.key), choisi), n = tete ? tete.qte : Math.min(20, Math.max(1, combien || 1)), t0 = Date.now();
    setMenuSelections(prev => [...prev, ...Array.from({ length: n }, (_, x) => ({
      uid: `${it.id}-${t0}-${x}`,
      menuId: it.id,
      options: selections,
    }))]);
    setDerniere(cleLigne(it.id, selections));
    setCustomizerItem(null); finTete();
  };

  // Recoit les lignes de l'assistant (deja verifiees cote serveur) et les reverifie contre la carte
  // de CETTE page : un id inconnu, une option inconnue ou un plat epuise n'entre jamais dans le panier.
  // Les prix ne viennent jamais de l'assistant : ils sont ceux de la carte, comme pour un appui.
  const appliquerAssistant = (recues) => {
    const f = { ajoutes: 0, aCompleter: 0, epuises: [] };
    const plus = {}, nvOpt = [], nvMenu = [], file = [], t0 = Date.now();
    recues.slice(0, 30).forEach((l, rang) => {
      if (!l || typeof l !== "object") return;
      const qte = Number.isInteger(l.qte) ? Math.min(20, Math.max(1, l.qte)) : 1;
      const dit = l.options && typeof l.options === "object" ? l.options : {};
      const menu = MENU.menus.find(m => m.id === l.id);
      const item = menu || flatItems.find(x => x.id === l.id);
      if (!item) return;
      if (stock[item.id]?.sold_out) { f.epuises.push(item.name); return; }
      if (menu) {
        const etapes = MENU_OPTIONS[menu.id].steps, sel = {};
        for (const e of etapes) { const c = e.opts.find(c => c[0] === dit[e.key]); if (c) sel[e.key] = { fr: c[0], zh: c[1] }; }
        if (etapes.every(e => sel[e.key])) {
          for (let x = 0; x < qte; x++) nvMenu.push({ uid: `${menu.id}-${t0}-a${rang}-${x}`, menuId: menu.id, options: sel });
          f.ajoutes += qte;
        } else { file.push({ genre: "menu", item: menu, initial: sel, qte, n: `${t0}-${rang}` }); f.aCompleter += 1; }
      } else if (item.options) {
        const sel = {};
        for (const opt of item.options) { const c = opt.choices.find(c => c.value === dit[opt.key]); if (c) sel[opt.key] = { fr: c.fr, zh: c.zh, value: c.value, price: c.price || 0 }; }
        for (const opt of item.options) if (opt.showIf && !opt.showIf(sel)) delete sel[opt.key];
        if (item.options.filter(opt => !opt.showIf || opt.showIf(sel)).every(opt => !opt.required || sel[opt.key])) {
          for (let x = 0; x < qte; x++) nvOpt.push({ uid: `${item.id}-${t0}-a${rang}-${x}`, itemId: item.id, selections: sel });
          f.ajoutes += qte;
        } else { file.push({ genre: "option", item, initial: sel, qte, n: `${t0}-${rang}` }); f.aCompleter += 1; }
      } else { plus[item.id] = (plus[item.id] || 0) + qte; f.ajoutes += qte; }
    });
    if (Object.keys(plus).length) setCart(p => { const q = { ...p }; for (const [id, n] of Object.entries(plus)) q[id] = (q[id] || 0) + n; return q; });
    if (nvOpt.length) setOptionSelections(p => [...p, ...nvOpt]);
    if (nvMenu.length) setMenuSelections(p => [...p, ...nvMenu]);
    if (file.length) setFileAssistant(p => [...p, ...file]);
    return f;
  };

  // Combined cart
  const nonBentoCartItems = Object.entries(cart).filter(([, q]) => q > 0)
    .map(([id, qty]) => ({ ...flatItems.find(i => i.id === id), qty, options: null }))
    .filter(i => i.name);
  const bentoCartItems = menuSelections.map(sel => ({
    ...MENU.menus.find(m => m.id === sel.menuId),
    qty: 1, options: sel.options, uid: sel.uid,
  }));
  const optionCartItems = optionSelections.map(sel => {
    const base = flatItems.find(i => i.id === sel.itemId);
    const priceAdj = Object.values(sel.selections).reduce((s, v) => s + (v.price || 0), 0);
    return { ...base, qty: 1, options: sel.selections, uid: sel.uid, price: (base?.price || 0) + priceAdj };
  });
  const allCartItems = [...bentoCartItems, ...nonBentoCartItems, ...optionCartItems];
  const total = allCartItems.reduce((s, i) => s + i.price * i.qty, 0);
  const cartCount = allCartItems.reduce((s, i) => s + i.qty, 0);

  // Grand ecran : lignes regroupees pour l'affichage (le panier et l'envoi restent inchanges).
  const lignes = [];
  for (const it of allCartItems) {
    const cle = cleLigne(it.id, it.options);
    const g = it.uid ? lignes.find(x => x.cle === cle) : null;
    if (g) { g.qty += 1; g.uids.push(it.uid); } else lignes.push({ ...it, cle, uids: it.uid ? [it.uid] : null });
  }
  const plusLigne = (l) => {
    setDerniere(l.cle);
    if (!l.uids) { setCart(p => ({ ...p, [l.id]: (p[l.id] || 0) + 1 })); return; }
    const src = l.uids[0], nuid = `${l.id}-${Date.now()}`;
    setMenuSelections(p => { const x = p.find(e => e.uid === src); return x ? [...p, { ...x, uid: nuid }] : p; });
    setOptionSelections(p => { const x = p.find(e => e.uid === src); return x ? [...p, { ...x, uid: nuid }] : p; });
  };
  const moinsLigne = (l) => {
    if (!l.uids) { remove(l.id); return; }
    const u = l.uids[l.uids.length - 1];
    setMenuSelections(p => p.filter(e => e.uid !== u));
    setOptionSelections(p => p.filter(e => e.uid !== u));
  };
  useEffect(() => { if (cartCount === 0 && showConfirm) setShowConfirm(false); }, [cartCount, showConfirm]);
  const vider = () => {
    setCart({}); setMenuSelections([]); setOptionSelections([]);
    setOrderType(null); setOrderTypeMissing(false); setSubmitError(""); setViderDemande(false);
  };
  const RAYONS = [["menus", MENU.menus], ["plats", MENU.plats], ["banhMi", MENU.banhMi], ["boBun", MENU.boBun],
    ["carte", MENU.carte], ["desserts", MENU.desserts], ["boissons", MENU.boissons], ["milkTea", MENU.milkTea], ["fruitTea", MENU.fruitTea]];
  const platsOnglet = (RAYONS.find(r => r[0] === onglet) || RAYONS[0])[1];
  const nbTuile = (item) => (onglet === "menus" ? bentoCount(item.id) : item.options ? optionCount(item.id) : (cart[item.id] || 0));
  const toucherTuile = (item) => {
    if (onglet === "menus") openCustomizer(item);
    else if (item.options) setOptionsItem(item);
    else add(item.id);
  };
  const segStyle = (actif) => ({
    border: "none", background: actif ? "white" : "transparent", color: actif ? "#8B0000" : "white",
    padding: "6px 14px", fontSize: 16, fontWeight: 800, minHeight: 42, cursor: "pointer",
  });

  // Mise a jour automatique : jamais tant qu'il y a un panier ou une commande en cours d'envoi.
  // Le rechargement a lieu apres la commande (la page de suivi n'a plus de panier a perdre).
  const panierActif = allCartItems.length > 0 || submitting;
  useEffect(() => (panierActif ? bloquerMiseAJour("panier") : undefined), [panierActif]);

  // Commande creee mais pas transmise a la cuisine (checkout en echec) : un nouvel essai reprend
  // CETTE commande au lieu d'en creer une deuxieme. Valable tant que le panier n'a pas change.
  const commandeEnAttente = useRef(null);
  const clePanier = JSON.stringify([orderType, allCartItems.map(i => [i.id, i.qty, i.options || null])]);

  const handleSubmit = async () => {
    if (allCartItems.length === 0) return;
    // Poste comptoir dont la session a expire (CEO 2026-10-13) : on N'INTERROMPT PAS la commande en
    // cours — le 2026-10-13 a 11:48, en plein service, l'ecran a bloque une commande pour demander le
    // mot de passe. Elle part (le serveur la compte « client » faute de jeton, et le journalise),
    // puis le bandeau « Session expirée » invite a se reconnecter avant la suivante.
    if (estPosteComptoir() && !sessionValide()) setComptoirExpire(true);
    if (orderType !== "dine_in" && orderType !== "takeaway") {
      setOrderTypeMissing(true);
      setSubmitError(tx(lang, "Veuillez choisir : Sur place ou À emporter", "请选择：堂食 或 打包"));
      return;
    }
    setSubmitting(true);
    setSubmitError("");
    try {
      const reprise = commandeEnAttente.current && commandeEnAttente.current.cle === clePanier
        ? commandeEnAttente.current.data : null;
      // Create order — payment method chosen on next page
      const orderRes = reprise ? { json: async () => reprise } : await (estPosteComptoir() ? fetchPersonnel : fetch)(`${API}/api/order/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          namespace: NS,
          items: allCartItems.map(i => ({
            id: i.id, name: i.name, qty: i.qty, price: i.price,
            ...(i.vat_rate ? { vat_rate: i.vat_rate } : {}),
            options: i.options
              ? Object.fromEntries(Object.entries(i.options).map(([k, v]) => [k, v.fr]))
              : null,
          })),
          order_type: orderType,
          total_amount: total,
          // client = telephone du client ; staff = poste du comptoir (reglage dans Gestion)
          order_source: estPosteComptoir() ? "staff" : "client",
        }),
      });
      const orderData = await orderRes.json();
      if (!orderData.success) {
        setSubmitError(orderData.error || "Erreur création commande");
        return;
      }
      commandeEnAttente.current = { cle: clePanier, data: orderData };
      // payment_status=pending_counter : c'est ce qui rend la commande visible en cuisine.
      // 🔴 Plus jamais d'echec silencieux (2026-10-12) : un 401 ici laissait la commande « unpaid »,
      // invisible en cuisine, pendant que la page affichait « payez au comptoir ».
      const ckRes = await fetch(`${API}/api/neige-rouge/orders/${orderData.order_id}/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // namespace explicite : sans lui le serveur suppose « neige-rouge » (backlog
        // 2026-10-08-restaurant-checkout-namespace) et la commande d'un autre espace resterait non vue.
        body: JSON.stringify({ namespace: NS, payment_method: "card_counter", suivi_token: orderData.suivi_token }),
      });
      const ckData = await ckRes.json().catch(() => ({}));
      if (!ckRes.ok || !ckData.success) {
        setSubmitError(lang === "zh"
          ? `订单 ${orderData.order_number} 未能送达厨房。请再点一次「下单」;若仍失败,请刷新页面并到柜台出示此号码。`
          : lang === "en" ? `Order ${orderData.order_number} could not be sent to the kitchen. Tap "Order" again; if it fails again, refresh the page and show this number at the counter.`
          : `La commande ${orderData.order_number} n'a pas pu être transmise à la cuisine. Appuyez de nouveau sur « Commander » ; si cela échoue encore, rafraîchissez la page et montrez ce numéro au comptoir.`);
        return;
      }
      commandeEnAttente.current = null;
      // Persist order data for payment pages
      sessionStorage.setItem("nr_pending_order_id", orderData.order_id);
      sessionStorage.setItem("nr_pending_order_number", orderData.order_number);
      sessionStorage.setItem("nr_pending_amount", total.toFixed(2));
      sessionStorage.setItem("nr_pending_items", JSON.stringify(allCartItems.map(i => ({
        name: i.name, qty: i.qty, price: i.price, options: i.options,
      }))));
      sessionStorage.setItem("nr_pending_lang", lang);
      if (orderData.suivi_token) sessionStorage.setItem("nr_pending_suivi_token", orderData.suivi_token);
      if (orderData.suivi_token) {
        // Le jeton (aleatoire) est la seule cle de la page de suivi ; jamais l'id ni le numero.
        window.location.hash = estPosteComptoir()
          ? `comptoir?t=${encodeURIComponent(orderData.suivi_token)}`
          : `suivi?t=${encodeURIComponent(orderData.suivi_token)}`;
      } else {
        // Backend sans suivi (ancienne version) : l'ecran d'avant, inchange.
        window.location.hash = `pending-counter?order_id=${orderData.order_id}&amount=${total.toFixed(2)}`;
      }
    } catch {
      setSubmitError(tx(lang, "Erreur de connexion", "网络错误"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ minHeight: "100vh", boxSizing: "border-box", paddingTop: grand ? 0 : HAUT_RECETTE, background: grand ? "#faf8f5" : "#fdf3ec", fontFamily: "'Inter', -apple-system, sans-serif" }}>
      <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@500;700&family=Noto+Serif+SC:wght@700;900&family=Atkinson+Hyperlegible:wght@400;700&family=Noto+Sans+SC:wght@400;700&display=swap" rel="stylesheet" />
      {grand && (
        <div data-nr="comptoir-grand" style={{ height: "100dvh", boxSizing: "border-box", paddingTop: HAUT_RECETTE, display: "flex", flexDirection: "column", overflow: "hidden", fontFamily: POLICE_GRAND, color: "#1a1410", background: "#f6f3ef" }}>
          <div style={{ background: "#8B0000", color: "white", display: "flex", alignItems: "center", gap: 14, padding: "8px 16px", flexShrink: 0 }}>
            <a href="#" aria-label="Accueil" style={{ color: "white", textDecoration: "none", fontSize: 24, fontWeight: 700, padding: "4px 8px" }}>←</a>
            <span style={{ fontSize: 21, fontWeight: 700 }}>{tx(lang, "Commander", "点餐")}</span>
            <span data-nr="badge-comptoir" style={{ background: "#facc15", color: "#1a1a1a", fontSize: 14, fontWeight: 800, padding: "4px 10px", borderRadius: 8 }}>
              {tx(lang, "Mode comptoir", "柜台模式")}
            </span>
            {comptoirExpire && <button onClick={() => setConnexionComptoir(true)} data-nr="reconnecter" style={{ border: "none", background: "#b45309", color: "white", borderRadius: 8, padding: "8px 12px", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>
              {tx(lang, "Session expirée — se reconnecter", "登录已过期 — 重新登录")}
            </button>}
            <div style={{ marginLeft: "auto", display: "flex", gap: 10 }}>
              <div data-nr="taille" role="group" aria-label={tx(lang, "Taille du texte", "字号")} style={{ display: "flex", border: "2px solid white", borderRadius: 8, overflow: "hidden" }}>
                {[1, 2, 3].map(n => <button key={n} onClick={() => setTaille(n)} aria-pressed={taille === n} style={segStyle(taille === n)}>{["A", "A+", "A++"][n - 1]}</button>)}
              </div>
              <div role="group" aria-label="Langue" style={{ display: "flex", border: "2px solid white", borderRadius: 8, overflow: "hidden" }}>
                <button onClick={() => setLang("fr")} aria-pressed={lang === "fr"} style={segStyle(lang === "fr")}>FR</button>
                <button onClick={() => setLang("zh")} aria-pressed={lang === "zh"} style={segStyle(lang === "zh")}>中文</button>
                <button onClick={() => setLang("en")} aria-pressed={lang === "en"} style={segStyle(lang === "en")}>EN</button>
              </div>
            </div>
          </div>

          <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(360px, 38%)" }}>
            {/* Carte : un rayon a la fois, en grandes tuiles */}
            <div style={{ minHeight: 0, display: "flex", flexDirection: "column", borderRight: "2px solid #d9d0c8", position: "relative" }}>
              {ASSISTANT_ACTIF && <AssistantFlottant lang={lang} px={px} onLignes={appliquerAssistant} plats={PLATS_ASSISTANT} epuise={(id) => !!stock[id]?.sold_out} largeur={480} style={{ position: "absolute", right: 16, bottom: 16 }} />}
              <div data-nr="rayons" style={{ display: "flex", flexWrap: "wrap", gap: 8, padding: "12px 16px", flexShrink: 0 }}>
                {RAYONS.map(([cle]) => (
                  <button key={cle} onClick={() => setOnglet(cle)} aria-pressed={onglet === cle} style={{
                    border: `2px solid ${onglet === cle ? "#8B0000" : "#d9d0c8"}`, background: onglet === cle ? "#8B0000" : "white",
                    color: onglet === cle ? "white" : "#1a1410", borderRadius: 10, padding: "8px 14px",
                    fontSize: px(18), fontWeight: 700, minHeight: 54, cursor: "pointer", fontFamily: "inherit",
                  }}>{T.sections[cle]}</button>
                ))}
              </div>
              <div data-nr="tuiles" style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "4px 16px 16px", display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${px(210)}px, 1fr))`, gap: 12, alignContent: "start" }}>
                {platsOnglet.map(item => {
                  const nb = nbTuile(item);
                  const epuise = !!stock[item.id]?.sold_out;
                  const sous = onglet === "menus" ? (tx(lang, item.desc, item.descZh))
                    : lang === "en" ? (EN_PLATS[item.name] || null) : (lang === "zh" ? item.name : (item.descZh || item.desc));
                  const titre = onglet !== "menus" && lang === "zh" && item.descZh ? item.descZh : item.name;
                  return (
                    <button key={item.id} data-nr="tuile" data-id={item.id} disabled={epuise} onClick={() => toucherTuile(item)} style={{
                      position: "relative", textAlign: "left", background: "white", fontFamily: "inherit", color: "inherit",
                      border: `2px solid ${nb ? "#8B0000" : "#d9d0c8"}`, boxShadow: nb ? "inset 0 0 0 1px #8B0000" : "none",
                      borderRadius: 14, padding: "12px 14px", minHeight: px(118), display: "flex", flexDirection: "column", gap: 4,
                      opacity: epuise ? 0.5 : 1, cursor: epuise ? "not-allowed" : "pointer",
                    }}>
                      <span style={{ fontSize: px(21), fontWeight: 700, lineHeight: 1.2, paddingRight: 40 }}>{titre}</span>
                      {sous && <span style={{ fontSize: px(16), color: "#5b524b", lineHeight: 1.3 }}>{sous}</span>}
                      {epuise
                        ? <span style={{ fontSize: px(15), fontWeight: 700, color: "#b91c1c" }}>{tx(lang, "Épuisé", "售完")}</span>
                        : (item.options || onglet === "menus") && <span style={{ fontSize: px(14), fontWeight: 700, color: "#8B0000" }}>{tx(lang, "avec choix", "需选择")}</span>}
                      <span style={{ marginTop: "auto", fontSize: px(20), fontWeight: 700, color: "#8B0000" }}>{item.price.toFixed(2)}€</span>
                      {nb > 0 && <span data-nr="tuile-nb" style={{ position: "absolute", top: 8, right: 8, background: "#8B0000", color: "white", fontWeight: 700, fontSize: px(18), minWidth: 36, height: 36, borderRadius: 18, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 6px" }}>{nb}</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Commande : seule la liste defile ; total, choix et bouton restent a l'ecran */}
            <div data-nr="panneau" style={{ minHeight: 0, display: "flex", flexDirection: "column", background: "white" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 16px", borderBottom: "2px solid #d9d0c8", flexShrink: 0 }}>
                <span style={{ fontSize: px(21), fontWeight: 700 }}>
                  {tx(lang, "Commande", "订单")} · {cartCount} {lang === "zh" ? "件" : lang === "en" ? (cartCount > 1 ? "items" : "item") : (cartCount > 1 ? "articles" : "article")}
                </span>
                {cartCount > 0 && <button data-nr="vider" onClick={() => (viderDemande ? vider() : setViderDemande(true))} onBlur={() => setViderDemande(false)} style={{
                  marginLeft: "auto", border: `2px solid ${viderDemande ? "#b91c1c" : "#d9d0c8"}`, background: viderDemande ? "#b91c1c" : "white",
                  color: viderDemande ? "white" : "#1a1410", borderRadius: 8, padding: "6px 12px", fontSize: px(16), fontWeight: 700, minHeight: 44, cursor: "pointer", fontFamily: "inherit",
                }}>{viderDemande ? (tx(lang, "Tout effacer ?", "确认清空？")) : (tx(lang, "Vider", "清空"))}</button>}
              </div>
              <div data-nr="lignes" style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "0 16px" }}>
                {lignes.length === 0 && <div style={{ color: "#5b524b", fontSize: px(19), padding: "40px 0", textAlign: "center" }}>
                  {tx(lang, "Touchez un plat pour l’ajouter", "点一下菜就加入订单")}
                </div>}
                {lignes.map(l => (
                  <div key={l.cle} data-nr="ligne" ref={l.cle === derniere ? refDerniere : null} style={{
                    display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: "2px 10px", alignItems: "center",
                    padding: "10px 6px", margin: "0 -6px", borderBottom: "1px solid #d9d0c8", background: l.cle === derniere ? "#fff4c2" : "transparent",
                  }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: px(19), fontWeight: 700, lineHeight: 1.25 }}>{lang === "zh" && l.descZh && !MENU.menus.some(m => m.id === l.id) ? l.descZh : l.name}</div>
                      {l.options && <div style={{ fontSize: px(16), color: "#5b524b", lineHeight: 1.3 }}>{optStr(l.options, lang)}</div>}
                      <div style={{ fontSize: px(18), fontWeight: 700, color: "#8B0000" }}>{(l.price * l.qty).toFixed(2)}€</div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <button data-nr="moins" aria-label={tx(lang, "Retirer un", "减一份")} onClick={() => moinsLigne(l)} style={{ width: 52, height: 52, borderRadius: 10, border: "2px solid #1a1410", background: "white", color: "#1a1410", fontSize: 28, fontWeight: 700, lineHeight: 1, cursor: "pointer" }}>−</button>
                      <b style={{ fontSize: px(22), minWidth: 30, textAlign: "center" }}>{l.qty}</b>
                      <button data-nr="plus" aria-label={tx(lang, "Ajouter un", "加一份")} onClick={() => plusLigne(l)} style={{ width: 52, height: 52, borderRadius: 10, border: "2px solid #8B0000", background: "#8B0000", color: "white", fontSize: 28, fontWeight: 700, lineHeight: 1, cursor: "pointer" }}>+</button>
                    </div>
                  </div>
                ))}
              </div>
              <div data-nr="pied" style={{ borderTop: "3px solid #8B0000", padding: "10px 16px 14px", display: "flex", flexDirection: "column", gap: 10, flexShrink: 0 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                  <span style={{ fontSize: px(19), fontWeight: 700 }}>{tx(lang, "Total", "合计")}</span>
                  <span data-nr="total" style={{ fontSize: px(32), fontWeight: 700, color: "#8B0000" }}>{total.toFixed(2)}€</span>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  {[{ key: "dine_in", fr: "Sur place", zh: "堂食" }, { key: "takeaway", fr: "À emporter", zh: "打包" }].map(opt => (
                    <button key={opt.key} data-nr={"type-" + opt.key} aria-pressed={orderType === opt.key} onClick={() => { setOrderType(opt.key); setOrderTypeMissing(false); setSubmitError(""); }} style={{
                      border: orderType === opt.key ? "3px solid #8B0000" : orderTypeMissing ? "3px solid #b91c1c" : "2px solid #d9d0c8",
                      background: orderType === opt.key ? "#fbeaea" : "white", color: orderType === opt.key ? "#8B0000" : "#1a1410",
                      borderRadius: 12, fontSize: px(20), fontWeight: 700, minHeight: 60, cursor: "pointer", fontFamily: "inherit",
                    }}>{tx(lang, opt.fr, opt.zh)}</button>
                  ))}
                </div>
                {submitError && <div data-nr="erreur" style={{ color: "#b91c1c", fontWeight: 700, fontSize: px(17) }}>{submitError}</div>}
                <button data-nr="commander" onClick={handleSubmit} disabled={submitting || cartCount === 0} style={{
                  border: "none", borderRadius: 14, minHeight: 72, fontSize: px(24), fontWeight: 700, fontFamily: "inherit",
                  background: submitting || cartCount === 0 ? "#cfc6be" : "#8B0000", color: submitting || cartCount === 0 ? "#6b625b" : "white",
                  cursor: submitting || cartCount === 0 ? "default" : "pointer",
                }}>
                  {submitting ? (tx(lang, "Envoi...", "提交中...")) : `${tx(lang, "Commander", "下单")}${cartCount ? " · " + total.toFixed(2) + "€" : ""}`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Telephone : en-tete fixe (retour, taille du texte, langue) + onglets des rayons */}
      {/* « fixed » et non « sticky » : #root a overflow-x:hidden (index.css), ce qui desactive sticky. */}
      {!grand && <div ref={refTete} data-nr="m-tete" style={{ position: "fixed", top: HAUT_RECETTE, left: 0, right: 0, zIndex: 90, background: "#fff7f1", borderBottom: "1px solid #ecdcd0" }}>
        <div style={{ background: DEGRADE, padding: "8px 10px", display: "flex", alignItems: "center", gap: 6, borderRadius: "0 0 20px 20px", borderBottom: "2px solid #8f0a1e" }}>
          <a href="#" data-nr="m-retour" aria-label={tx(lang, "Retour", "返回")} style={{ color: "white", textDecoration: "none", fontSize: 22, lineHeight: 1, minWidth: 36, minHeight: 40, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>←</a>
          <h1 style={{
            fontSize: "clamp(15px, 4.4vw, 18px)", fontWeight: 800, letterSpacing: -0.3, color: "white", margin: 0, flex: 1, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
          }}>{tx(lang, "Commander", "点餐")}</h1>
          {/* Toutes les langues sont affichees ; celle en cours est en blanc. « m-langue » designe celles qu'on peut choisir. */}
          <div data-nr="m-langues" role="group" aria-label={tx(lang, "Langue", "语言")} style={{ display: "flex", background: "rgba(255,255,255,0.20)", borderRadius: 14, padding: 3, flexShrink: 0 }}>
            {LANGUES.map(([code, nom]) => <button key={code} data-nr={lang === code ? "m-langue-active" : "m-langue"} data-langue={code} onClick={() => setLang(code)} aria-pressed={lang === code} style={{
              border: "none", background: lang === code ? "white" : "transparent", color: lang === code ? ROUGE : "white",
              borderRadius: 11, padding: "0 8px", minHeight: 36, minWidth: 36, fontSize: 14, fontWeight: 800, cursor: "pointer", fontFamily: "inherit",
            }}>{nom}</button>)}
          </div>
        </div>
        {modeComptoir && (
          <div style={{ textAlign: "center", padding: "6px 10px 0" }}>
            <span data-nr="badge-comptoir" style={{ display: "inline-block", background: "#facc15", color: "#1a1a1a", fontSize: 12, fontWeight: 800, padding: "3px 10px", borderRadius: 10 }}>
              🧾 {tx(lang, "Mode comptoir", "柜台模式")}
              {comptoirExpire && <button onClick={() => setConnexionComptoir(true)} data-nr="reconnecter" style={{ marginLeft: 8, border: "none", background: "#b45309", color: "white", borderRadius: 8, padding: "2px 8px", fontSize: 11, fontWeight: 700 }}>
                {tx(lang, "session expirée — se reconnecter", "登录已过期 — 重新登录")}
              </button>}
            </span>
          </div>
        )}
        <div ref={refOnglets} data-nr="m-onglets" role="tablist" style={{ display: "flex", gap: 8, overflowX: "auto", padding: "10px 12px 14px", scrollbarWidth: "none", WebkitOverflowScrolling: "touch" }}>
          {RAYONS.map(([cle]) => (
            <button key={cle} role="tab" data-onglet={cle} aria-selected={onglet === cle} onClick={() => choisirRayon(cle)} className="nr-press" style={{
              flexShrink: 0, whiteSpace: "nowrap", minHeight: 46, padding: "0 16px 0 12px", borderRadius: 23, border: onglet === cle ? "1px solid #a80d24" : "1px solid #eadfd6", borderBottom: onglet === cle ? "3px solid #8f0a1e" : "3px solid #e0d2c6",
              display: "flex", alignItems: "center", gap: 6, fontFamily: "inherit",
              background: onglet === cle ? DEGRADE : "white", color: onglet === cle ? "white" : "#3a322c",
              fontSize: pxM(16), fontWeight: 800, cursor: "pointer",
            }}><span aria-hidden="true" style={{ fontSize: pxM(19) }}>{ICONES[cle]}</span>{T.sections[cle]}</button>
          ))}
        </div>
        {/* la saisie de l'assistant s'ouvre ici, sous les onglets (voir AssistantFlottant) */}
        <div ref={setFenteAssistant} data-nr="m-assistant-fente" />
      </div>}

      {!grand && <div data-nr="m-cale" style={{ height: hautTete }} />}

      {/* Telephone : assistant de saisie, en carre flottant au-dessus de la barre du panier — absent tant que le build n'a pas d'adresse */}
      {!grand && ASSISTANT_ACTIF && <AssistantFlottant lang={lang} px={(n) => Math.round(n * 0.84 * k)} onLignes={appliquerAssistant} plats={PLATS_ASSISTANT} epuise={(id) => !!stock[id]?.sold_out}
        fente={fenteAssistant} style={{ position: "fixed", right: 12, bottom: "calc(92px + env(safe-area-inset-bottom))" }} />}

      {/* Telephone : les plats du rayon choisi, en tuiles. Un appui ajoute (ou ouvre les choix) ;
          une tuile deja commandee porte sa quantite et ses boutons − / +. */}
      {!grand && <div data-nr="m-carte" data-rayon={onglet} style={{
        maxWidth: 520, margin: "0 auto", padding: `10px 12px ${Math.round(120 * k)}px`,
        display: "grid", gridTemplateColumns: onglet === "menus" ? "1fr" : "1fr 1fr", gap: 12, alignItems: "stretch",
      }}>
        {platsOnglet.map(item => {
          const nb = nbTuile(item);
          const epuise = !!stock[item.id]?.sold_out;
          const avecChoix = onglet === "menus" || !!item.options;
          const sous = onglet === "menus" ? (tx(lang, item.desc, item.descZh))
            : lang === "en" ? (EN_PLATS[item.name] || null) : (lang === "zh" ? item.name : (item.descZh ? null : item.desc));
          const titre = onglet !== "menus" && lang === "zh" && item.descZh ? item.descZh : item.name;
          const moins = () => (onglet === "menus" ? removeBento(item.id) : item.options ? removeLastOptionItem(item.id) : remove(item.id));
          const rond = { width: 44, height: 44, borderRadius: "50%", fontSize: 24, fontWeight: 700, lineHeight: 1, padding: 0, cursor: "pointer", flexShrink: 0 };
          const enLigne = onglet === "menus";
          const cote = Math.round(46 * Math.min(k, 1.2));
          return (
            <div key={item.id} data-nr="plat" data-id={item.id} className="nr-tuile" style={{
              background: "white", borderRadius: 22, display: "flex", flexDirection: "column", overflow: "hidden", opacity: epuise ? 0.5 : 1,
              boxShadow: nb ? `0 0 0 2.5px ${ROUGE}, 0 3px 0 2.5px rgba(140,8,28,0.35)` : OMBRE_CARTE,
            }}>
              <button data-nr="plat-plus" className="nr-press" disabled={epuise} onClick={() => toucherTuile(item)} style={{
                flex: 1, textAlign: "left", background: "transparent", border: "none", fontFamily: "inherit", color: "#1a1410",
                padding: "12px 12px 12px", display: "flex", flexDirection: enLigne ? "row" : "column", gap: enLigne ? 12 : 8, cursor: epuise ? "not-allowed" : "pointer",
              }}>
                <span style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 6, flexShrink: 0 }}>
                  <span aria-hidden="true" style={{
                    width: cote, height: cote, borderRadius: enLigne ? 15 : "50%", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center",
                    background: enLigne ? DEGRADE : "linear-gradient(145deg, #fff1e6 0%, #ffd9c7 100%)", color: "white",
                    boxShadow: enLigne ? OMBRE_ROUGE : "inset 0 -2px 0 rgba(200,80,40,0.14)",
                    fontSize: Math.round(cote * (enLigne ? 0.5 : 0.52)), fontWeight: 900, lineHeight: 1,
                  }}>{enLigne ? item.id : (item.emoji || ICONES[onglet])}</span>
                  {!enLigne && avecChoix && !epuise && <span style={{ fontSize: pxM(12.5), fontWeight: 800, color: "#b4400f", background: "#fff0e6", borderRadius: 999, padding: "4px 9px", whiteSpace: "nowrap" }}>{tx(lang, "au choix", "可选")}</span>}
                </span>
                <span style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1, minWidth: 0 }}>
                  <span data-nr="plat-nom" style={{ fontSize: pxM(19), fontWeight: 800, lineHeight: 1.2, letterSpacing: -0.2 }}>{titre}</span>
                  {sous && <span style={{ fontSize: pxM(15), color: "#5b524b", lineHeight: 1.3 }}>{sous}</span>}
                  <span style={{ marginTop: "auto", paddingTop: 6, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                    <span style={{ fontSize: pxM(20), fontWeight: 800, color: ROUGE, letterSpacing: -0.3 }}>{item.price.toFixed(2)}€</span>
                    {epuise
                      ? <span style={{ fontSize: pxM(14), fontWeight: 800, color: "#b91c1c" }}>{tx(lang, "Épuisé", "售完")}</span>
                      : nb === 0 && <span aria-hidden="true" style={{ width: 40, height: 40, borderRadius: "50%", background: DEGRADE, color: "white", boxShadow: OMBRE_ROUGE, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26, fontWeight: 700, lineHeight: 1, flexShrink: 0 }}>+</span>}
                  </span>
                </span>
              </button>
              {nb > 0 && !epuise && (
                <div data-nr="plat-compteur" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, background: "#fff0ea", borderRadius: 999, padding: 4, margin: "0 10px 10px" }}>
                  <button data-nr="plat-moins" className="nr-press" aria-label={tx(lang, "Retirer un", "减一份")} onClick={moins} style={{ ...rond, border: "none", background: "white", color: "#1a1410", boxShadow: "0 2px 6px rgba(90,40,20,0.18)" }}>−</button>
                  <span data-nr="plat-nb" className="nr-saut" key={nb} style={{ fontSize: pxM(21), fontWeight: 900, color: ROUGE }}>{nb}</span>
                  <button data-nr="plat-encore" className="nr-press" aria-label={tx(lang, "Ajouter un", "加一份")} onClick={() => toucherTuile(item)} style={{ ...rond, border: "none", background: DEGRADE, color: "white", boxShadow: OMBRE_ROUGE }}>+</button>
                </div>
              )}
            </div>
          );
        })}
      </div>}

      {/* Connexion du mode comptoir (#order?comptoir=1) */}
      {connexionComptoir && (
        <div data-nr="connexion-comptoir" style={{ position: "fixed", inset: 0, zIndex: 400, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div style={{ background: "white", borderRadius: 16, padding: 24, width: "100%", maxWidth: 340 }}>
            <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 4 }}>🧾 {tx(lang, "Mode comptoir", "柜台模式")}</div>
            <div style={{ fontSize: 13, color: "#666", marginBottom: 14 }}>
              {tx(lang, "Réservé au personnel · mot de passe de la cuisine", "仅限员工 · 输入后厨密码")}
            </div>
            <input type="password" value={mdpComptoir} autoFocus data-nr="mdp-comptoir"
              onChange={e => { setMdpComptoir(e.target.value); setMdpComptoirErreur(false); }}
              onKeyDown={e => e.key === "Enter" && validerComptoir()}
              style={{ width: "100%", boxSizing: "border-box", padding: 12, borderRadius: 10, border: `1.5px solid ${mdpComptoirErreur ? "#dc2626" : "#ddd"}`, fontSize: 16, marginBottom: 8 }} />
            {comptoirExpire && <div data-nr="session-expiree" style={{ color: "#b45309", fontSize: 13, fontWeight: 700, marginBottom: 8 }}>{tx(lang, "Session expirée — reconnectez-vous pour commander en mode comptoir", "登录已过期,请重新登录后再以柜台模式下单")}</div>}
            {mdpComptoirErreur && <div style={{ color: "#dc2626", fontSize: 13, marginBottom: 8 }}>{mdpComptoirErreur}</div>}
            <button onClick={validerComptoir} style={{ width: "100%", padding: 14, borderRadius: 10, border: "none", background: "#8B0000", color: "white", fontSize: 16, fontWeight: 700, marginBottom: 8 }}>
              {tx(lang, "Entrer", "进入")}
            </button>
            <button onClick={() => setConnexionComptoir(false)} style={{ width: "100%", padding: 12, borderRadius: 10, border: "1px solid #ddd", background: "white", color: "#555", fontSize: 14, fontWeight: 600 }}>
              {tx(lang, "Continuer comme client", "以顾客身份继续")}
            </button>
          </div>
        </div>
      )}

      {/* Customizer modal */}
      {customizerCourant && (
        <MenuCustomizer key={tete ? tete.n : "manuel"} item={customizerCourant} initial={tete?.initial} lang={lang} onConfirm={confirmBento} onClose={() => { setCustomizerItem(null); finTete(); }} echelle={grand ? 1.25 * k : 1} texte={grand ? 1 : 1.1 * k} compact={!grand} quantite={!grand && !tete} />
      )}

      {/* Item options modal */}
      {optionsCourant && (
        <ItemOptionsModal key={tete ? tete.n : "manuel"} item={optionsCourant} initial={tete?.initial} lang={lang} onConfirm={confirmItemOptions} onClose={() => { setOptionsItem(null); finTete(); }} echelle={grand ? 1.25 * k : 1} texte={grand ? 1 : 1.1 * k} compact={!grand} quantite={!grand && !tete} />
      )}

      {/* Telephone : « Votre commande » — on y relit, on y change les quantites, on y choisit et on confirme */}
      {!grand && showConfirm && cartCount > 0 && (
        <div data-nr="m-feuille-fond" style={{ position: "fixed", inset: 0, zIndex: 200, background: "rgba(0,0,0,0.4)" }}
          onClick={(e) => { if (e.target === e.currentTarget) setShowConfirm(false); }}>
          <div data-nr="m-feuille" style={{
            position: "absolute", bottom: 0, left: 0, right: 0,
            background: "#fff7f1", borderRadius: "28px 28px 0 0", boxShadow: "0 -4px 12px rgba(40,10,5,0.30)",
            padding: "16px 16px 24px", maxHeight: `calc(100dvh - ${HAUT_RECETTE + 12}px)`, boxSizing: "border-box",
            display: "flex", flexDirection: "column",
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10, flexShrink: 0 }}>
              <div data-nr="m-titre" style={{ flex: 1, minWidth: 0, fontSize: pxM(18), fontWeight: 800, color: "#1a1410", whiteSpace: "nowrap" }}>
                {tx(lang, "Votre commande", "您的订单")} <span style={{ color: "#6b6b6b", fontWeight: 600 }}>· {cartCount}</span>
              </div>
              <button data-nr="m-fermer" aria-label={tx(lang, "Ajouter des plats", "继续点菜")} onClick={() => setShowConfirm(false)} style={{ minHeight: 44, padding: "0 14px", borderRadius: 10, border: "1.5px solid #cfc7be", background: "white", color: "#3a322c", fontSize: pxM(15), fontWeight: 700, cursor: "pointer" }}>
                {tx(lang, "+ Ajouter", "+ 加菜")}
              </button>
            </div>
            <div data-nr="confirm-liste" style={{ background: "white", borderRadius: 14, padding: "4px 14px", marginBottom: 12, border: "1px solid #eee", flex: "1 1 auto", minHeight: 80, overflowY: "auto" }}>
              {lignes.map((l, i) => (
                <div key={l.cle} data-nr="m-ligne" style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 0", borderBottom: i < lignes.length - 1 ? "1px solid #f0f0f0" : "none" }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: pxM(16), fontWeight: 700, color: "#1a1410" }}>{l.name}</div>
                    {l.options && <div style={{ fontSize: pxM(13.5), color: "#5b524b", marginTop: 2, lineHeight: 1.35 }}>{optStr(l.options, lang)}</div>}
                    <div style={{ fontFamily: "'JetBrains Mono', monospace", color: "#8B0000", fontWeight: 700, fontSize: pxM(15), marginTop: 2 }}>{(l.price * l.qty).toFixed(2)}€</div>
                  </div>
                  <button data-nr="m-moins" aria-label={tx(lang, "Retirer un", "减一份")} onClick={() => moinsLigne(l)} style={{ width: 44, height: 44, borderRadius: "50%", border: "none", background: "#f3ebe4", color: "#1a1410", fontSize: 24, fontWeight: 700, lineHeight: 1, padding: 0, cursor: "pointer", flexShrink: 0 }}>−</button>
                  <span data-nr="m-qte" style={{ minWidth: 26, textAlign: "center", fontSize: pxM(18), fontWeight: 800 }}>{l.qty}</span>
                  <button data-nr="m-plus" aria-label={tx(lang, "Ajouter un", "加一份")} onClick={() => plusLigne(l)} style={{ width: 44, height: 44, borderRadius: "50%", border: "none", background: DEGRADE, boxShadow: OMBRE_ROUGE, color: "white", fontSize: 24, fontWeight: 700, lineHeight: 1, padding: 0, cursor: "pointer", flexShrink: 0 }}>+</button>
                </div>
              ))}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", padding: "8px 2px 10px", borderTop: "2px solid #8B0000", flexShrink: 0 }}>
              <span style={{ fontWeight: 700, fontSize: pxM(16) }}>Total</span>
              <span data-nr="m-total" style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: pxM(22), fontWeight: 700, color: "#8B0000" }}>{total.toFixed(2)}€</span>
            </div>
            <div style={{ fontSize: pxM(14), fontWeight: 700, color: orderTypeMissing ? "#dc2626" : "#5b524b", marginBottom: 6, flexShrink: 0 }}>
              {tx(lang, "Sur place ou à emporter ?", "堂食还是打包？")} <span style={{ color: "#8B0000" }}>*</span>
            </div>
            <div style={{ display: "flex", gap: 8, marginBottom: 12, flexShrink: 0 }}>
              {[{ key: "dine_in", fr: "🍽 Sur place", zh: "🍽 堂食" }, { key: "takeaway", fr: "📦 À emporter", zh: "📦 打包" }].map(opt => (
                <button key={opt.key} data-nr={"m-type-" + opt.key} aria-pressed={orderType === opt.key} onClick={() => { setOrderType(opt.key); setOrderTypeMissing(false); setSubmitError(""); }} style={{
                  flex: 1, padding: "16px 6px", borderRadius: 12,
                  border: orderType === opt.key ? "3px solid #8B0000" : orderTypeMissing ? "2px solid #dc2626" : "1.5px solid #ddd",
                  background: orderType === opt.key ? "rgba(139,0,0,0.08)" : "white",
                  color: orderType === opt.key ? "#8B0000" : "#555",
                  fontSize: pxM(18), fontWeight: 800, cursor: "pointer",
                }}>{tx(lang, opt.fr, opt.zh)}</button>
              ))}
            </div>
            {submitError && (
              <div data-nr="m-erreur" style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 10, padding: "10px 14px", color: "#991b1b", fontSize: pxM(14), marginBottom: 12, flexShrink: 0 }}>{submitError}</div>
            )}
            <button data-nr="m-confirmer" onClick={handleSubmit} disabled={submitting} style={{
              width: "100%", padding: 16, borderRadius: 12, border: "none", flexShrink: 0,
              background: submitting ? "#ddd" : "linear-gradient(135deg, #8B0000 0%, #5c0000 100%)",
              color: submitting ? "#999" : "white",
              fontSize: pxM(18), fontWeight: 700, cursor: submitting ? "default" : "pointer",
            }}>
              {submitting ? (tx(lang, "Envoi...", "提交中...")) : (tx(lang, "Confirmer la commande", "确认下单"))}
            </button>
          </div>
        </div>
      )}

      {/* Telephone : barre du bas, toujours la des qu'il y a un plat. Les deux moities ouvrent « Votre commande ». */}
      {!grand && cartCount > 0 && !showConfirm && (
        <div data-nr="m-barre" style={{ position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 100, padding: "0 12px calc(12px + env(safe-area-inset-bottom))", pointerEvents: "none" }}>
          <div className="nr-monte" style={{
            maxWidth: 520, margin: "0 auto", display: "flex", alignItems: "stretch", gap: 8, pointerEvents: "auto",
            background: "linear-gradient(135deg, #241613 0%, #40150f 100%)", borderRadius: 26, padding: 8,
            boxShadow: "0 4px 12px rgba(50,12,6,0.42), inset 0 1px 0 rgba(255,255,255,0.10)",
          }}>
            <button data-nr="m-voir" onClick={() => setShowConfirm(true)} style={{
              flex: 1, minWidth: 0, textAlign: "left", background: "transparent", border: "none", color: "white", fontFamily: "inherit",
              padding: "2px 6px 2px 8px", display: "flex", alignItems: "center", gap: 10, cursor: "pointer",
            }}>
              <span aria-hidden="true" style={{ width: 42, height: 42, borderRadius: "50%", background: "rgba(255,255,255,0.14)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 21, flexShrink: 0 }}>🛒</span>
              <span style={{ minWidth: 0, display: "block" }}>
                <span style={{ display: "block", fontSize: pxM(13.5), color: "rgba(255,255,255,0.82)", fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {cartCount} {lang === "zh" ? "件" : lang === "en" ? (cartCount > 1 ? "items" : "item") : (cartCount > 1 ? "articles" : "article")} ▲
                </span>
                <span data-nr="m-barre-total" style={{ display: "block", fontSize: pxM(22), fontWeight: 800, color: "white", letterSpacing: -0.3 }}>{total.toFixed(2)}€</span>
              </span>
            </button>
            <button data-nr="m-commander" className="nr-press" onClick={() => setShowConfirm(true)} style={{
              background: DEGRADE, color: "white", border: "none", flexShrink: 0, fontFamily: "inherit",
              padding: "0 20px", minHeight: 56, borderRadius: 20, fontSize: pxM(17), fontWeight: 800, cursor: "pointer", boxShadow: OMBRE_ROUGE,
            }}>
              {tx(lang, "Commander", "下单")} →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Kitchen Panel (full-screen, two columns, sound alerts)
// ---------------------------------------------------------------------------

function KitchenTicketModal({ order, onPrint, onSkip, onLater }) {
  if (!order) return null;
  const items = typeof order.items === "string" ? JSON.parse(order.items) : order.items || [];
  const now = new Date();
  const timeStr = `${now.getHours().toString().padStart(2,"0")}:${now.getMinutes().toString().padStart(2,"0")}`;
  const payLabel = order.payment_status === "paid" ? "✅ Payé"
    : order.payment_status === "pending_sumup" ? "⏳ SumUp TPE · En attente"
    : order.payment_status === "pending_counter" ? "💳 Paiement carte comptoir"
    : order.payment_status === "pending_cash" ? "💶 Paiement espèces"
    : order.payment_status === "pending_terminal" ? "📲 Terminal Stancer"
    : order.payment_status === "unpaid_order_started" ? "💵 Paiement au retrait"
    : "⏳ En attente de paiement";

  const ticketHtml = `<!DOCTYPE html><html><head><meta charset="UTF-8">
<style>
  @page { size: 80mm auto; margin: 4mm 3mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Courier New', monospace; font-size: 13px; color: #000; width: 74mm; }
  .center { text-align: center; }
  .bold { font-weight: bold; }
  .big { font-size: 28px; font-weight: bold; text-align: center; margin: 6px 0; }
  .divider { border-top: 1px dashed #000; margin: 6px 0; }
  .item { display: flex; justify-content: space-between; padding: 3px 0; }
  .item-name { flex: 1; }
  .item-qty { font-weight: bold; min-width: 28px; text-align: right; }
  .opt { font-size: 11px; color: #444; padding-left: 8px; }
  .footer { font-size: 11px; text-align: center; margin-top: 8px; }
</style></head><body>
<div class="center bold" style="font-size:15px;">NEIGE ROUGE 红雪</div>
<div class="center" style="font-size:11px;">7 rue des Ursulines, 75005 Paris</div>
<div class="divider"></div>
<div class="big">${order.order_number}</div>
<div class="center bold" style="font-size:18px; margin-bottom:4px;">${orderTypeLine(order.order_type)}</div>
<div class="center" style="font-size:11px;">${new Date(order.created_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })} — Imprimé ${timeStr}</div>
<div class="divider"></div>
${items.map(item => `
<div class="item"><span class="item-name">${item.name}</span><span class="item-qty">×${item.qty}</span></div>
${item.options ? `<div class="opt">${Object.values(item.options).map(v => typeof v === "string" ? v : v?.fr).filter(Boolean).join(" · ")}</div>` : ""}
`).join("")}
<div class="divider"></div>
<div class="center" style="font-size:12px;">${payLabel}</div>
<div class="center bold" style="font-size:14px; margin-top:4px;">${order.total_amount ? `${parseFloat(order.total_amount).toFixed(2)} €` : ""}</div>
<div class="footer">Merci de votre visite · 谢谢光临</div>
</body></html>`;

  const handlePrint = () => {
    const w = window.open("", "_blank", "width=320,height=600");
    if (!w) return;
    w.document.write(ticketHtml);
    w.document.close();
    w.focus();
    setTimeout(() => { w.print(); w.close(); }, 400);
    onPrint();
  };

  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", zIndex: 9000,
      display: "flex", alignItems: "center", justifyContent: "center", padding: 20,
    }}>
      <div style={{ background: "#1a1a1a", borderRadius: 20, width: "100%", maxWidth: 400, border: "2px solid #8B0000", overflow: "hidden" }}>
        {/* Header */}
        <div style={{ background: "#8B0000", padding: "14px 20px", textAlign: "center" }}>
          <div style={{ color: "white", fontWeight: 700, fontSize: 18 }}>🖨️ Nouvelle commande · 新订单</div>
        </div>
        {/* Ticket preview */}
        <div style={{ background: "#fff", margin: 16, borderRadius: 10, padding: "14px 16px", fontFamily: "'Courier New', monospace", fontSize: 13, color: "#000" }}>
          <div style={{ textAlign: "center", fontWeight: 700, fontSize: 15 }}>NEIGE ROUGE 红雪</div>
          <div style={{ textAlign: "center", fontSize: 11, color: "#555" }}>7 rue des Ursulines, 75005 Paris</div>
          <div style={{ borderTop: "1px dashed #999", margin: "6px 0" }} />
          <div style={{ textAlign: "center", fontSize: 36, fontWeight: 700, color: "#8B0000", margin: "6px 0" }}>{order.order_number}</div>
          <div style={{ textAlign: "center", fontSize: 18, fontWeight: 700, marginBottom: 4 }}>{orderTypeLine(order.order_type)}</div>
          <div style={{ textAlign: "center", fontSize: 11, color: "#777" }}>{order.created_at ? new Date(order.created_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : ""} — Imprimé {timeStr}</div>
          <div style={{ borderTop: "1px dashed #999", margin: "6px 0" }} />
          {items.map((item, i) => (
            <div key={i}>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "2px 0" }}>
                <span>{item.name}</span>
                <span style={{ fontWeight: 700 }}>×{item.qty}</span>
              </div>
              {item.options && (
                <div style={{ fontSize: 11, color: "#555", paddingLeft: 8 }}>
                  {Object.values(item.options).filter(Boolean).join(" · ")}
                </div>
              )}
            </div>
          ))}
          <div style={{ borderTop: "1px dashed #999", margin: "6px 0" }} />
          <div style={{ textAlign: "center", fontSize: 12 }}>{payLabel}</div>
          {order.total_amount && <div style={{ textAlign: "center", fontWeight: 700, fontSize: 15 }}>{parseFloat(order.total_amount).toFixed(2)} €</div>}
          <div style={{ textAlign: "center", fontSize: 11, color: "#777", marginTop: 6 }}>Merci de votre visite · 谢谢光临</div>
        </div>
        {/* Buttons */}
        <div style={{ display: "flex", gap: 10, padding: "0 16px 16px" }}>
          <button onClick={handlePrint} style={{
            flex: 2, padding: 14, borderRadius: 12, border: "none",
            background: "#8B0000", color: "white", fontSize: 18, fontWeight: 700, cursor: "pointer",
          }}>🖨️ Imprimer</button>
          <button onClick={onSkip} style={{
            flex: 1, padding: 14, borderRadius: 12, border: "none",
            background: "#16a34a", color: "white", fontSize: 15, fontWeight: 700, cursor: "pointer",
          }}>✓ Déjà fait</button>
          <button onClick={onLater} style={{
            flex: 1, padding: 14, borderRadius: 12, border: "1px solid #555",
            background: "transparent", color: "#aaa", fontSize: 15, fontWeight: 700, cursor: "pointer",
          }}>✕ Plus tard</button>
        </div>
      </div>
    </div>
  );
}

function KitchenPanel() {
  const [authed, setAuthed] = useState(sessionValide);
  const [sessionExpiree, setSessionExpiree] = useState(false);
  useEffect(() => {
    // Jeton refuse par le serveur, ou arrive a expiration : l'ecran revient a la connexion, avec la raison.
    const expire = () => { setAuthed(false); setSessionExpiree(true); };
    window.addEventListener(EVT_SESSION_EXPIREE, expire);
    const t = setInterval(() => { if (!sessionValide()) expire(); }, 30000);
    return () => { window.removeEventListener(EVT_SESSION_EXPIREE, expire); clearInterval(t); };
  }, []);
  const [pwd, setPwd] = useState("");
  const [pwdErr, setPwdErr] = useState(false);
  const [orders, setOrders] = useState([]);
  const [clock, setClock] = useState("");
  const [ticketOrder, setTicketOrder] = useState(null);
  const [printedMap, setPrintedMap] = useState({});
  const orderIdsRef = useRef(new Set());
  const readyIdsRef = useRef(new Set());
  const printedIdsRef = useRef(new Set());
  const isFirstPollRef = useRef(true);
  const audioCtxRef = useRef(null);
  // 🔴 Jamais d'echec silencieux (2026-10-12) : une action refusee ou une liste qui ne se met plus a
  // jour s'affiche en haut de l'ecran, avec la consigne de rafraichir.
  const [erreurAction, setErreurAction] = useState("");
  const [lectureEnEchec, setLectureEnEchec] = useState(false);
  // File tronquee (2026-10-14) : le serveur plafonne a `limite` commandes ouvertes et le DIT ; on l'affiche
  // au lieu de laisser croire que tout est la (avant : 100 commandes du jour, coupees en silence).
  const [fileTronquee, setFileTronquee] = useState(0);
  // Commandes « non parvenues » (2026-10-12) : creees, jamais passees en caisse (unpaid) — donc
  // invisibles dans la grille. Le 2026-10-12, cinq commandes sont restees ainsi sans que la cuisine
  // le sache. On les signale apres 5 min (30 min pour un paiement en ligne, qui peut etre en cours).
  const [nonParvenues, setNonParvenues] = useState([]);
  const [voirNonParvenues, setVoirNonParvenues] = useState(false);
  const CLE_IGNOREES = `nr_cuisine_ignorees:${NS}`;
  const lireIgnorees = () => { try { return JSON.parse(localStorage.getItem(CLE_IGNOREES) || "[]"); } catch { return []; } };
  const ignorer = (id) => {
    try { localStorage.setItem(CLE_IGNOREES, JSON.stringify([...lireIgnorees(), id].slice(-200))); } catch { /* stockage indisponible */ }
    setNonParvenues(p => p.filter(o => o.id !== id));
  };
  // Le son exige un geste. Apres un rechargement (automatique ou non) sans geste, le navigateur peut
  // laisser l'audio suspendu : les bips des nouvelles commandes seraient muets sans que personne le
  // sache. On le dit, et le premier toucher le retablit.
  const [sonBloque, setSonBloque] = useState(false);
  useEffect(() => {
    if (!authed) return;
    try {
      if (!audioCtxRef.current) audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtxRef.current.state !== "running") setSonBloque(true);
    } catch { /* pas d'audio sur cet appareil */ }
    const debloquer = () => {
      const c = audioCtxRef.current;
      if (!c) return;
      if (c.state === "running") { setSonBloque(false); return; }
      c.resume().then(() => setSonBloque(c.state !== "running")).catch(() => setSonBloque(true));
    };
    window.addEventListener("pointerdown", debloquer);
    return () => window.removeEventListener("pointerdown", debloquer);
  }, [authed]);
  // Pas de rechargement automatique pendant qu'un ticket est ouvert.
  useEffect(() => (ticketOrder ? bloquerMiseAJour("ticket") : undefined), [ticketOrder]);

  // Une action de cuisine : bloque la mise a jour pendant la requete, et n'applique le changement
  // a l'ecran QUE si le serveur l'a accepte. 401 : la session expire, l'ecran de connexion le dit.
  const actionCuisine = (libelle, url, opts, apresSucces) => operation(async () => {
    try {
      const r = await fetchPersonnel(url, opts);
      if (r.status === 401) return;
      if (!r.ok) {
        setErreurAction(`${libelle} : refusé (HTTP ${r.status}). Rafraîchissez la page puis réessayez · 操作失败,请刷新页面后重试`);
        return;
      }
      setErreurAction("");
      apresSucces();
    } catch {
      setErreurAction(`${libelle} : connexion perdue. Rafraîchissez la page puis réessayez · 网络中断,请刷新页面后重试`);
    }
  });

  const playSound = (freq = 880, duration = 0.3) => {
    try {
      if (!audioCtxRef.current) audioCtxRef.current = new AudioContext();
      const ctx = audioCtxRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.4, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + duration);
    } catch {}
  };

  const playNewOrderSound = () => { playSound(660, 0.15); setTimeout(() => playSound(880, 0.3), 180); };
  const playReadySound = () => { playSound(523, 0.15); setTimeout(() => playSound(659, 0.15), 180); setTimeout(() => playSound(784, 0.3), 360); };

  // Clock
  useEffect(() => {
    const tick = () => { const n = new Date(); setClock(`${n.getHours().toString().padStart(2,"0")}:${n.getMinutes().toString().padStart(2,"0")}:${n.getSeconds().toString().padStart(2,"0")}`); };
    tick();
    const i = setInterval(tick, 1000);
    return () => clearInterval(i);
  }, []);

  // Polling
  useEffect(() => {
    if (!authed) return;
    const poll = async () => {
      try {
        const res = await fetchPersonnel(`${API}/api/order/queue?namespace=${NS}`);
        if (res.status === 401) return;   // l'ecran de connexion prend le relais, avec la raison
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        setLectureEnEchec(false);
        setFileTronquee(data.tronquee ? (data.limite || data.total || 0) : 0);
        const newOrders = data.orders || [];
        {
          const maintenant = Date.now(), ignorees = new Set(lireIgnorees());
          setNonParvenues(newOrders.filter(o => {
            if (o.status !== "pending" || o.payment_status !== "unpaid" || ignorees.has(o.id)) return false;
            if (o.order_source === "reservation") return false;
            const age = maintenant - new Date(o.created_at).getTime();
            // 30 min seulement si un paiement en ligne a VRAIMENT ete ouvert (payment_id pose par
            // Stancer). payment_method ne le dit pas : il vaut « online » par defaut a la creation
            // (db.create_dine_order) — les cinq commandes bloquees du 2026-10-12 l'avaient toutes.
            const seuil = (o.payment_id ? 30 : 5) * 60 * 1000;
            return age > seuil;
          }));
        }

        // Detect new pending orders → auto-show ticket modal
        // Only trigger for orders where payment method has been chosen (not bare "pending")
        const POPUP_STATUSES = new Set(["paid", "pending_sumup", "pending_counter", "pending_cash", "pending_terminal", "unpaid_order_started"]);
        const pendingOrders = newOrders.filter(o => o.status === "pending" && POPUP_STATUSES.has(o.payment_status));
        const pendingIds = new Set(pendingOrders.map(o => o.id));
        const readyIds = new Set(newOrders.filter(o => o.status === "ready").map(o => o.id));

        if (isFirstPollRef.current) {
          // First poll after load: seed known IDs silently, don't alert for pre-existing orders
          orderIdsRef.current = pendingIds;
          readyIdsRef.current = readyIds;
          isFirstPollRef.current = false;
        } else {
          let hasNew = false;
          for (const order of pendingOrders) {
            if (!orderIdsRef.current.has(order.id)) {
              hasNew = true;
              if (!printedIdsRef.current.has(order.id)) {
                markPrinted(order.id); // auto-mark without popup
              }
            }
          }
          if (hasNew) playNewOrderSound();
          orderIdsRef.current = pendingIds;

          for (const id of readyIds) {
            if (!readyIdsRef.current.has(id)) { playReadySound(); break; }
          }
          readyIdsRef.current = readyIds;
        }

        // Auto-mark ready orders as picked after 5 min
        const now = new Date();
        for (const order of newOrders) {
          if (order.status === "ready" && order.updated_at) {
            if (now - new Date(order.updated_at) > 5 * 60 * 1000) {
              fetchPersonnel(`${API}/api/order/${order.id}/picked`, {
                method: "PATCH", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ namespace: NS }),
              }).then(r => {
                if (!r.ok && r.status !== 401) setErreurAction(`Remise automatique de la commande ${order.order_number} refusée (HTTP ${r.status}) — rafraîchissez la page`);
              }).catch(() => setErreurAction("Connexion perdue — rafraîchissez la page · 网络中断,请刷新页面"));
            }
          }
        }

        setOrders(newOrders.filter(o => {
          if (o.status === "picked") return false;
          // Include reservation orders only if they have items
          if (o.order_source === "reservation") {
            const items = typeof o.items === "string" ? JSON.parse(o.items || "[]") : (o.items || []);
            return items.length > 0;
          }
          return o.payment_status === "paid" || o.payment_status === "pending_counter" || o.payment_status === "pending_cash" || o.payment_status === "pending_terminal" || o.payment_status === "unpaid_order_started" || o.payment_status === "pending_sumup";
        }));
      } catch {
        // Le 2026-10-12, un ecran a demande la liste 706 fois en 35 min sans jamais l'obtenir, et
        // n'affichait rien de different d'une cuisine sans commande.
        setLectureEnEchec(true);
      }
    };
    poll();
    const interval = setInterval(poll, 3000);
    return () => clearInterval(interval);
  }, [authed]);

  const markReady = (id) => actionCuisine("Prêt", `${API}/api/order/${id}/complete`, {
    method: "PATCH", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ namespace: NS }),
  }, () => {
    setOrders(prev => prev.map(o => o.id === id ? { ...o, status: "ready", updated_at: new Date().toISOString() } : o));
    playReadySound();
  });

  const confirmPayment = (id, paymentMethod) => actionCuisine("Encaisser", `${API}/api/order/${id}/confirm-payment`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ namespace: NS, payment_method: paymentMethod }),
  }, () => setOrders(prev => prev.map(o => o.id === id ? { ...o, payment_status: "paid" } : o)));

  // « Mettre en caisse » : le meme appel que la page de commande aurait du reussir, avec le jeton du
  // personnel. La commande passe « pending_counter » et rejoint la grille au tour suivant.
  const mettreEnCaisse = (o) => actionCuisine("Mettre en caisse", `${API}/api/neige-rouge/orders/${o.id}/checkout`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ namespace: NS, payment_method: "card_counter" }),
  }, () => setNonParvenues(p => p.filter(x => x.id !== o.id)));

  const markPicked = (id) => actionCuisine("Remis au client", `${API}/api/order/${id}/picked`, {
    method: "PATCH", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ namespace: NS }),
  }, () => setOrders(prev => prev.filter(o => o.id !== id)));

  const markPrinted = async (id) => {
    const timeStr = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
    printedIdsRef.current.add(id);
    setPrintedMap(prev => ({ ...prev, [id]: timeStr }));
    fetchPersonnel(`${API}/api/order/${id}/mark-printed`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ namespace: NS }),
    }).then(r => {
      if (!r.ok && r.status !== 401) setErreurAction(`Ticket ${id} non enregistré (HTTP ${r.status}) — rafraîchissez la page`);
    }).catch(() => setErreurAction("Connexion perdue — rafraîchissez la page · 网络中断,请刷新页面"));
  };

  const handlePrintAndClose = () => {
    if (ticketOrder) markPrinted(ticketOrder.id);
    setTicketOrder(null);
  };

  const handleSkipAndClose = () => {
    if (ticketOrder) markPrinted(ticketOrder.id);
    setTicketOrder(null);
  };

  const openTicketForOrder = (order) => {
    setTicketOrder(order);
  };

  const handleLogin = async () => {
    const r = await connecterPersonnel(pwd);
    if (r.ok) { setAuthed(true); setPwdErr(false); setSessionExpiree(false); setPwd(""); } else setPwdErr(messageErreurConnexion(r.erreur));
  };

  if (!authed) {
    return (
      <div style={{ minHeight: "100vh", width: "100vw", background: "#1a1a1a", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Inter', sans-serif" }}>
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@500;700&display=swap" rel="stylesheet" />
        <div style={{ background: "#2a2a2a", borderRadius: 16, padding: 32, width: 320, textAlign: "center" }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>👨‍🍳</div>
          <h2 style={{ color: "#8B0000", fontSize: 22, marginBottom: 20 }}>Cuisine · 后厨</h2>
          {sessionExpiree && <div data-nr="session-expiree" style={{ color: "#fbbf24", fontSize: 14, fontWeight: 700, marginBottom: 12 }}>
            Session expirée — reconnectez-vous · 登录已过期,请重新登录
          </div>}
          <input type="password" value={pwd} onChange={e => { setPwd(e.target.value); setPwdErr(false); }}
            onKeyDown={e => e.key === "Enter" && handleLogin()}
            placeholder="Mot de passe"
            style={{ width: "100%", padding: 14, borderRadius: 10, border: pwdErr ? "2px solid #dc2626" : "1px solid #444", background: "#333", color: "white", fontSize: 16, boxSizing: "border-box", marginBottom: 12, outline: "none" }} />
          {pwdErr && <div data-nr="erreur-connexion" style={{ color: "#dc2626", fontSize: 13, marginBottom: 8 }}>{pwdErr === true ? "Mot de passe incorrect" : pwdErr}</div>}
          <button onClick={handleLogin} style={{ width: "100%", padding: 14, borderRadius: 10, border: "none", background: "#8B0000", color: "white", fontSize: 16, fontWeight: 700, cursor: "pointer" }}>Entrer</button>
        </div>
      </div>
    );
  }

  // 4-column grid: ready (red) first, then oldest first
  const allDisplayOrders = [...orders].sort((a, b) => {
    const aReady = a.status === "ready" ? 0 : 1;
    const bReady = b.status === "ready" ? 0 : 1;
    if (aReady !== bReady) return aReady - bReady;
    return new Date(a.created_at) - new Date(b.created_at);
  });

  const countUnpaid = orders.filter(o => o.payment_status === "pending_counter").length;
  const countInProgress = orders.filter(o => o.payment_status === "paid" && (o.status === "pending" || o.status === "preparing")).length;
  const countReady = orders.filter(o => o.status === "ready").length;
  // order_type split for the header: unknown values are counted apart, never folded into dine-in
  const countDineIn = orders.filter(o => o.order_type === "dine_in").length;
  const countTakeaway = orders.filter(o => o.order_type === "takeaway").length;
  const countTypeUnknown = orders.length - countDineIn - countTakeaway;
  const totalUnpaid = orders.filter(o => o.payment_status === "pending_counter").reduce((s, o) => s + (o.total_amount || 0), 0);

  return (
    <div style={{ position: "fixed", inset: 0, overflow: "hidden", background: "#1a1a1a", fontFamily: "'Inter', sans-serif", color: "white", display: "flex", flexDirection: "column" }}>
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@500;700&display=swap" rel="stylesheet" />
      <style>{`
        @keyframes flashBg { 0%, 100% { background: #ef4444; } 50% { background: #991b1b; } }
        .flash-red { animation: flashBg 0.8s infinite; }
        @keyframes newOrderPulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(212,160,23,0); } 50% { box-shadow: 0 0 0 3px rgba(212,160,23,0.8); } }
        .new-order-pulse { animation: newOrderPulse 1s ease-in-out 3; }
      `}</style>

      {/* Header */}
      <div style={{ padding: "8px 16px", borderBottom: "1px solid #333", display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 24 }}>👨‍🍳</span>
          <span style={{ fontSize: 20, fontWeight: 600 }}>Cuisine · 后厨</span>
          <span style={{ background: "#d4a017", color: "#1a1a1a", fontSize: 16, fontWeight: 700, padding: "4px 14px", borderRadius: 12 }}>
            {orders.length} EN COURS
          </span>
          <span style={{ fontSize: 16, fontWeight: 700, color: "#93c5fd" }}>🍽 {countDineIn}</span>
          <span style={{ fontSize: 16, fontWeight: 700, color: "#fdba74" }}>📦 {countTakeaway}</span>
          {countTypeUnknown > 0 && <span style={{ fontSize: 16, fontWeight: 700, color: "#d1d5db" }}>❓ {countTypeUnknown}</span>}
        </div>
        <span style={{ fontSize: 22, color: "#888", fontFamily: "'JetBrains Mono', monospace" }}>{clock}</span>
      </div>

      {sonBloque && (
        <div data-nr="son-bloque" style={{ background: "#ca8a04", color: "#1a1a1a", padding: "10px 16px", fontSize: 18, fontWeight: 800, textAlign: "center", flexShrink: 0 }}>
          🔊 Touchez l'écran pour activer le son · 点击屏幕开启提示音
        </div>
      )}
      {nonParvenues.length > 0 && (
        <div data-nr="non-parvenues" style={{ background: "#b45309", color: "white", padding: "10px 16px", flexShrink: 0 }}>
          <div onClick={() => setVoirNonParvenues(v => !v)} style={{ fontSize: 18, fontWeight: 800, textAlign: "center", cursor: "pointer" }}>
            ⚠ {nonParvenues.length} commande(s) n'ont pas atteint la cuisine · {nonParvenues.length} 张订单未进入厨房 {voirNonParvenues ? "▲" : "▼"}
          </div>
          {voirNonParvenues && nonParvenues.map(o => (
            <div key={o.id} data-nr="non-parvenue" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, marginTop: 8, fontSize: 16 }}>
              <span style={{ fontFamily: "'JetBrains Mono', monospace", fontWeight: 800 }}>{o.order_number}</span>
              <span>{new Date(o.created_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</span>
              <span>{Number(o.total_amount || 0).toFixed(2)} €</span>
              <button onClick={() => mettreEnCaisse(o)} style={{ background: "white", color: "#b45309", border: "none", borderRadius: 8, padding: "6px 12px", fontWeight: 800, cursor: "pointer" }}>Mettre en caisse · 转入收银</button>
              <button onClick={() => ignorer(o.id)} style={{ background: "transparent", color: "white", border: "1px solid white", borderRadius: 8, padding: "6px 12px", cursor: "pointer" }}>Ignorer · 忽略</button>
            </div>
          ))}
        </div>
      )}
      {fileTronquee > 0 && (
        <div data-nr="file-tronquee" style={{ background: "#c2410c", color: "white", padding: "10px 16px", fontSize: 17, fontWeight: 700, textAlign: "center", flexShrink: 0 }}>
          ⚠ Plus de {fileTronquee} commandes en cours : les plus récentes ne sont pas affichées · 超过 {fileTronquee} 张订单,最新的订单未显示
        </div>
      )}
      {lectureEnEchec && (
        <div data-nr="lecture-echec" style={{ background: "#c2410c", color: "white", padding: "10px 16px", fontSize: 17, fontWeight: 700, display: "flex", justifyContent: "center", alignItems: "center", gap: 12, flexShrink: 0 }}>
          ⚠ Liste des commandes non mise à jour · 订单列表未更新
          <button onClick={() => window.location.reload()} style={{ background: "white", color: "#c2410c", border: "none", borderRadius: 8, padding: "6px 14px", fontWeight: 800, cursor: "pointer" }}>Rafraîchir · 刷新</button>
        </div>
      )}
      {erreurAction && (
        <div data-nr="erreur-action" style={{ background: "#dc2626", color: "white", padding: "10px 16px", fontSize: 17, fontWeight: 700, display: "flex", justifyContent: "center", alignItems: "center", gap: 12, flexShrink: 0 }}>
          ⚠ {erreurAction}
          <button onClick={() => window.location.reload()} style={{ background: "white", color: "#dc2626", border: "none", borderRadius: 8, padding: "6px 14px", fontWeight: 800, cursor: "pointer" }}>Rafraîchir · 刷新</button>
          <button onClick={() => setErreurAction("")} aria-label="Fermer" style={{ background: "transparent", color: "white", border: "1px solid white", borderRadius: 8, padding: "6px 10px", cursor: "pointer" }}>✕</button>
        </div>
      )}

      {/* responsive grid: 1 col mobile, 2 cols tablet portrait, 3-4 cols tablet landscape.
          gridAutoRows max-content : une carte a overflow:hidden (pour son bandeau a bords negatifs),
          donc sa hauteur minimale automatique vaut 0 ; sans cette ligne, des que les cartes ne
          tiennent plus en hauteur, les rangees se partagent l'ecran et chaque carte est COUPEE —
          options et boutons invisibles, et faire defiler n'y change rien. 2026-10-14 : tablette
          Android en paysage, 9 commandes, une seule ligne de plat visible et aucun bouton. */}
      <div style={{ flex: 1, minHeight: 0, width: "100%", overflowY: "auto", padding: "10px", display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gridAutoRows: "max-content", gap: "10px", alignContent: "start" }}>
        {allDisplayOrders.length === 0 && (
          <div style={{ gridColumn: "1 / -1", textAlign: "center", padding: "80px 0", color: "#555", fontSize: 22 }}>
            Aucune commande · 暂无订单
          </div>
        )}
        {allDisplayOrders.map(order => {
          const items = typeof order.items === "string" ? JSON.parse(order.items || "[]") : order.items || [];
          const isReady = order.status === "ready";
          const isUnpaid = order.payment_status === "pending_counter";
          const elapsed = order.created_at ? Math.floor((Date.now() - new Date(order.created_at)) / 60000) : 0;
          const elapsedStr = elapsed < 60 ? `${elapsed}min` : `${Math.floor(elapsed / 60)}h${elapsed % 60}`;

          const borderColor = isReady ? "#fff" : isUnpaid ? "#f59e0b" : "#22c55e";
          // order_type: dine-in (blue) / takeaway (orange) / unknown (grey "?", never a guess).
          const ot = orderTypeInfo(order.order_type);
          const otColor = ot.color;
          const otLabel = ot.known ? `${ot.icon} ${ot.up} · ${ot.zh}` : "❓ ?";
          const priceColor = isReady ? "white" : isUnpaid ? "#f59e0b" : "white";
          // L'ETIQUETTE dit l'etat ; le BOUTON dit ce que le clic va faire (jamais l'etat courant).
          const statusLabel = isReady ? "🔔 PRÊT · 已做好" : isUnpaid ? "⚠ Non payé · 未付款" : "✓ Payé · en préparation · 制作中";
          const statusColor = isReady ? "white" : isUnpaid ? "#f59e0b" : "#22c55e";
          const btnBg = isReady ? "white" : isUnpaid ? "#f59e0b" : "#22c55e";
          const btnColor = isReady ? "#ef4444" : isUnpaid ? "#1a1a1a" : "white";
          const btnLabel = isReady ? "🤝 Remis au client · 已取餐" : isUnpaid ? "💳 Encaisser · 收款" : "✅ Prêt · 做好了";

          const isNew = order.created_at && (Date.now() - new Date(order.created_at).getTime()) < 30000;

          const handleAction = () => {
            if (isReady) markPicked(order.id);
            else if (isUnpaid) confirmPayment(order.id, "card_counter");
            else markReady(order.id);
          };

          return (
            <div key={order.id} className={isReady ? "flash-red" : isNew ? "new-order-pulse" : ""} style={{
              padding: "14px",
              borderRadius: "8px",
              borderLeft: `6px solid ${otColor}`,
              borderRight: (isReady || isUnpaid) ? `4px solid ${borderColor}` : undefined,
              background: isReady ? undefined : "#2d2d2d",
              color: "white",
              position: "relative",
              overflow: "hidden",
            }}>
              {/* order_type band — full width, readable across the kitchen at a glance */}
              <div style={{
                margin: "-14px -14px 12px -14px",
                padding: "10px 14px",
                background: otColor,
                color: "white",
                fontSize: "30px",  /* >= item name (26px): the first thing read on the card */
                fontWeight: 900,
                letterSpacing: "0.5px",
                textAlign: "center",
              }}>{otLabel}</div>
              {isNew && !isReady && (
                <span style={{
                  position: "absolute", top: -10, right: -10,
                  background: "#d4a017", color: "#1a1a1a",
                  padding: "3px 10px", borderRadius: 12,
                  fontSize: "13px", fontWeight: 700, zIndex: 10,
                }}>NEW</span>
              )}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: "4px", marginBottom: "8px" }}>
                <span style={{ fontSize: "30px", fontWeight: 700, color: isReady ? "white" : "#d4a017", flexShrink: 0 }}>{order.order_number}</span>
                <span style={{ fontSize: "22px", fontWeight: 600, color: priceColor, flexShrink: 0 }}>{(order.total_amount || 0).toFixed(2)} €</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "15px", marginBottom: "6px" }}>
                <span style={{ color: isReady ? "rgba(255,255,255,0.6)" : "#888" }}>{elapsedStr}</span>
                <span style={{ color: statusColor, fontWeight: 600 }}>{statusLabel}</span>
              </div>
              <div style={{ lineHeight: 1.3, marginBottom: "10px", borderTop: `1px solid ${isReady ? "rgba(255,255,255,0.3)" : "#444"}`, paddingTop: "8px" }}>
                {items.map((item, i) => {
                  // Bubble Tea (3 layers): combine addon + flavor + ice into ONE line so the
                  // chef sees the full cup at a glance. Values stored as fr labels by the API
                  // payload (match on label or raw value to stay robust). Show nothing if "Non".
                  const optVal = (k) => { const v = item.options?.[k]; return typeof v === "string" ? v : (v?.fr || v?.value || ""); };
                  const btWanted = /\boui\b|yes/i.test(optVal("bubble_tea_addon"));
                  const btFlavor = optVal("bubble_tea_flavor");
                  const btIce    = optVal("bubble_tea_ice");
                  let btLine = "";
                  if (btWanted) {
                    const iceTxt = /sans|noice/i.test(btIce) ? "sans glaçons" : "avec glaçons";
                    btLine = `Bubble Tea: ${btFlavor || "?"} · ${iceTxt}`;
                  }
                  const BT_KEYS = ["bubble_tea_addon", "bubble_tea_flavor", "bubble_tea_ice"];
                  const optLines = item.options
                    ? Object.entries(item.options)
                        .filter(([k]) => !BT_KEYS.includes(k))
                        .map(([, v]) => typeof v === "string" ? v : v?.fr)
                        .filter(Boolean)
                    : [];
                  return (
                  <div key={i} style={{ marginBottom: 8 }}>
                    <div style={{ fontSize: "26px", fontWeight: 800 }}>
                      {item.name} <span style={{ color: isReady ? "white" : "#d4a017", fontWeight: 700 }}>×{item.qty}</span>
                    </div>
                    {(optLines.length > 0 || btLine) && (
                      <div style={{ marginTop: 4, display: "flex", flexDirection: "column", gap: 2 }}>
                        {optLines.map((opt, oi) => (
                            <div key={oi} style={{ color: "#fbbf24", fontSize: "22px", fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
                              <span>⭐</span><span>{opt}</span>
                            </div>
                          ))}
                        {btLine && (
                          <div style={{ color: "#34d399", fontSize: "22px", fontWeight: 800, display: "flex", alignItems: "center", gap: 6 }}>
                            <span>🧋</span><span>{btLine}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  );
                })}
              </div>
              <button onClick={handleAction} data-nr="action-cuisine" style={{
                width: "100%", padding: "12px 0", border: "none", borderRadius: "6px",
                fontSize: "17px", fontWeight: 700, cursor: "pointer",
                background: btnBg, color: btnColor,
              }}>{btnLabel}</button>
              {isUnpaid && (
                /* Regle actuelle (inchangee, en attente du restaurant) : encaisser AVANT de pouvoir marquer
                   Pret. Le bouton est montre mais inactif, et la raison est ecrite juste dessous. */
                <>
                  <button disabled data-nr="pret-bloque" style={{
                    width: "100%", padding: "10px 0", marginTop: 6, border: "1.5px dashed #6b7280", borderRadius: "6px",
                    fontSize: "15px", fontWeight: 700, background: "transparent", color: "#6b7280", cursor: "not-allowed",
                  }}>✅ Prêt · 做好了</button>
                  <div data-nr="raison-pret" style={{ fontSize: "13px", color: "#f59e0b", marginTop: 4, textAlign: "center" }}>
                    Encaisser d'abord pour pouvoir marquer Prêt · 先收款才能标记做好
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom stats */}
      <div style={{ padding: "8px 16px 10px", borderTop: "1px solid #333", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "4px 12px", flexShrink: 0 }}>
        <div style={{ fontSize: "15px", color: "#888" }}>
          🟠 À encaisser <span style={{ color: "#f59e0b", fontWeight: 700 }}>{countUnpaid}</span>
          {" · "}🟢 En cours <span style={{ color: "#22c55e", fontWeight: 700 }}>{countInProgress}</span>
          {" · "}🔴 Prêt <span style={{ color: "#ef4444", fontWeight: 700 }}>{countReady}</span>
        </div>
        <div style={{ fontSize: "15px", color: "#888" }}>
          Total non encaissé: <span style={{ color: "#f59e0b", fontWeight: 700 }}>{totalUnpaid.toFixed(2)} €</span>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Menu Page (reservation/booking — existing functionality)
// ---------------------------------------------------------------------------

const DEPOSIT_PER_PERSON = 10;
const BOOKING_DEPOSIT_ENABLED = true;

function MenuPage() {
  const [lang, setLang] = useState("fr");
  const [cart, setCart] = useState({});                  // non-bento: { [id]: qty }
  const [menuSelections, setMenuSelections] = useState([]); // bento: [{uid, menuId, options}]
  const [customizerItem, setCustomizerItem] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", phone: "", date: "", time: "12:00", notes: "", type: "surPlace" });
  const [guests, setGuests] = useState(2);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [bookingCode, setBookingCode] = useState("");
  const [optionSelections, setOptionSelections] = useState([]);
  const [optionsItem, setOptionsItem] = useState(null);

  const T = t[lang];
  const flatItems = [...MENU.plats, ...MENU.banhMi, ...MENU.boBun, ...MENU.carte, ...MENU.desserts, ...MENU.boissons, ...MENU.milkTea, ...MENU.fruitTea];

  // Non-bento handlers
  const add = (id) => setCart(p => ({ ...p, [id]: (p[id] || 0) + 1 }));
  const remove = (id) => setCart(p => ({ ...p, [id]: Math.max(0, (p[id] || 0) - 1) }));

  // Option-item handlers
  const optionCount = (itemId) => optionSelections.filter(s => s.itemId === itemId).length;
  const removeLastOptionItem = (itemId) => setOptionSelections(prev => {
    const idx = prev.map(s => s.itemId).lastIndexOf(itemId);
    if (idx < 0) return prev;
    return [...prev.slice(0, idx), ...prev.slice(idx + 1)];
  });
  const confirmItemOptions = (selections) => {
    setOptionSelections(prev => [...prev, {
      uid: `${optionsItem.id}-${Date.now()}`,
      itemId: optionsItem.id,
      selections,
    }]);
    setOptionsItem(null);
  };

  // Bento handlers
  const bentoCount = (menuId) => menuSelections.filter(s => s.menuId === menuId).length;
  const openCustomizer = (item) => setCustomizerItem(item);
  const removeBento = (menuId) => {
    setMenuSelections(prev => {
      const idx = prev.map(s => s.menuId).lastIndexOf(menuId);
      if (idx < 0) return prev;
      return [...prev.slice(0, idx), ...prev.slice(idx + 1)];
    });
  };
  const confirmBento = (selections) => {
    setMenuSelections(prev => [...prev, {
      uid: `${customizerItem.id}-${Date.now()}`,
      menuId: customizerItem.id,
      options: selections,
    }]);
    setCustomizerItem(null);
  };

  // Combined cart
  const nonBentoCartItems = Object.entries(cart).filter(([, q]) => q > 0)
    .map(([id, qty]) => ({ ...flatItems.find(i => i.id === id), qty, options: null }))
    .filter(i => i.name);
  const bentoCartItems = menuSelections.map(sel => ({
    ...MENU.menus.find(m => m.id === sel.menuId),
    qty: 1, options: sel.options, uid: sel.uid,
  }));
  const optionCartItems = optionSelections.map(sel => {
    const base = flatItems.find(i => i.id === sel.itemId);
    const priceAdj = Object.values(sel.selections).reduce((s, v) => s + (v.price || 0), 0);
    return { ...base, qty: 1, options: sel.selections, uid: sel.uid, price: (base?.price || 0) + priceAdj };
  });
  const allCartItems = [...bentoCartItems, ...nonBentoCartItems, ...optionCartItems];
  const total = allCartItems.reduce((s, i) => s + i.price * i.qty, 0);
  const cartCount = allCartItems.reduce((s, i) => s + i.qty, 0);

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const defaultDate = tomorrow.toISOString().split("T")[0];

  useEffect(() => {
    if (!form.date) setForm(f => ({ ...f, date: defaultDate }));
  }, []);

  const handleSubmit = async () => {
    if (!form.name || !form.email || !form.phone) return;
    if (allCartItems.length === 0) {
      setSubmitError(tx(lang, "Veuillez sélectionner vos plats avant de réserver.", "请先选择菜品。"));
      return;
    }
    setSubmitting(true);
    setSubmitError("");
    try {
      const res = await fetch(`${API}/api/booking`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          namespace: NS,
          customer_name: form.name,
          customer_phone: form.phone,
          customer_email: form.email,
          booking_date: form.date,
          booking_time: form.time,
          type: form.type,
          guests,
          payment_required: true,
          payment_type: "full",
          items: allCartItems.map(i => ({
            id: i.id, name: i.name, qty: i.qty, price: i.price,
            ...(i.vat_rate ? { vat_rate: i.vat_rate } : {}),
            options: i.options
              ? Object.fromEntries(Object.entries(i.options).map(([k, v]) => [k, v.fr]))
              : null,
          })),
          total: total,
          notes: form.notes || "",
        }),
      });
      const data = await res.json();
      if (data.success && data.payment_url) {
        window.location.href = data.payment_url;
      } else if (data.error === "payment_unavailable" || (data.success && !data.payment_url)) {
        setSubmitError(tx(lang, "Paiement indisponible. Réessayez.", "支付服务暂时不可用，请重试。"));
      } else {
        setSubmitError(data.error || "Erreur lors de la commande");
      }
    } catch (err) {
      setSubmitError(tx(lang, "Erreur de connexion. Réessayez.", "网络错误，请重试。"));
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div style={{ minHeight: "100vh", background: "#faf8f5", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Inter', sans-serif" }}>
        <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@500;700&family=Noto+Serif+SC:wght@700;900&display=swap" rel="stylesheet" />
        <div style={{ textAlign: "center", padding: 40 }}>
          <div style={{ fontSize: 64, marginBottom: 16 }}>🎉</div>
          <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 28, color: "#8B0000", marginBottom: 8 }}>{T.order.success}</h2>
          {bookingCode && (
            <div style={{ margin: "16px 0", padding: "16px 24px", background: "white", borderRadius: 14, border: "2px solid #8B0000", display: "inline-block" }}>
              <div style={{ fontSize: 12, color: "#999", textTransform: "uppercase", letterSpacing: 2, marginBottom: 4 }}>
                {tx(lang, "Votre numéro", "您的号码")}
              </div>
              <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 48, fontWeight: 700, color: "#8B0000" }}>#{bookingCode}</div>
              <div style={{ fontSize: 12, color: "#888", marginTop: 4 }}>
                {tx(lang, "Présentez ce numéro à votre arrivée", "到店时出示此号码")}
              </div>
            </div>
          )}
          <p style={{ color: "#888", fontSize: 15, marginTop: 12 }}>{T.order.successMsg}</p>
          <div style={{ background: "white", borderRadius: 12, padding: 20, margin: "24px 0", textAlign: "left", border: "1px solid #eee" }}>
            <div style={{ fontSize: 14, marginBottom: 6 }}><strong>{form.name}</strong> · {form.phone}</div>
            <div style={{ fontSize: 13, color: "#888", marginBottom: 12 }}>{form.date} · {form.time} · {T.order[form.type === "surPlace" ? "surPlace" : "emporter"]}</div>
            {allCartItems.map((item, i) => (
              <div key={item.uid || i} style={{ padding: "4px 0", fontSize: 14, borderBottom: i < allCartItems.length - 1 ? "1px solid #f5f5f5" : "none" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>{item.name} ×{item.qty}</span>
                  <span style={{ color: "#8B0000", fontFamily: "'JetBrains Mono', monospace" }}>{(item.price * item.qty).toFixed(2)}€</span>
                </div>
                {item.options && <div style={{ fontSize: 12, color: "#888", marginTop: 1 }}>{optStr(item.options, lang)}</div>}
              </div>
            ))}
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 12, paddingTop: 12, borderTop: "1px solid #eee", fontWeight: 700 }}>
              <span>{T.order.total}</span>
              <span style={{ color: "#8B0000", fontFamily: "'JetBrains Mono', monospace", fontSize: 18 }}>{total.toFixed(2)}€</span>
            </div>
          </div>
          <button onClick={() => { setSubmitted(false); setCart({}); setMenuSelections([]); setForm({ name: "", email: "", phone: "", date: defaultDate, time: "12:00", notes: "", type: "surPlace" }); }}
            style={{ padding: "12px 28px", borderRadius: 10, border: "1px solid #ddd", background: "white", color: "#666", fontSize: 14, fontWeight: 600, cursor: "pointer" }}>
            {T.order.back}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "#faf8f5", fontFamily: "'Inter', -apple-system, sans-serif" }}>
      <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@500;700&family=Noto+Serif+SC:wght@700;900&display=swap" rel="stylesheet" />

      {/* Header */}
      <div style={{
        background: "linear-gradient(135deg, #8B0000 0%, #5c0000 100%)",
        padding: "32px 20px 28px", textAlign: "center", position: "relative",
      }}>
        <a href="#" style={{ position: "absolute", top: 16, left: 16, color: "rgba(255,255,255,0.8)", textDecoration: "none", fontSize: 14 }}>←</a>
        <button onClick={() => setLang(lang !== "zh" ? "zh" : "fr")} style={{
          position: "absolute", top: 16, right: 16,
          background: "rgba(255,255,255,0.15)", border: "none", color: "rgba(255,255,255,0.9)",
          padding: "5px 12px", borderRadius: 16, fontSize: 12, fontWeight: 600, cursor: "pointer",
        }}>{T.switchLang}</button>

        <div style={{ fontSize: 11, letterSpacing: 4, textTransform: "uppercase", color: "rgba(255,255,255,0.5)", marginBottom: 10 }}>{T.tagline}</div>
        <h1 style={{
          fontFamily: tx(lang, "'Playfair Display', serif", "'Noto Serif SC', serif"),
          fontSize: lang === "zh" ? 38 : 42, fontWeight: 900, color: "white", margin: 0, lineHeight: 1.1,
        }}>{T.title}</h1>
        <p style={{ color: "rgba(255,255,255,0.7)", fontSize: 14, marginTop: 8, fontWeight: 400 }}>{T.subtitle}</p>
        <div style={{ marginTop: 14, fontSize: 12, color: "rgba(255,255,255,0.5)" }}>
          {T.info.hours} · ☎ {T.info.phone}
        </div>
      </div>

      {/* Customizer modal */}
      {customizerItem && (
        <MenuCustomizer item={customizerItem} lang={lang} onConfirm={confirmBento} onClose={() => setCustomizerItem(null)} />
      )}

      {/* Item options modal */}
      {optionsItem && (
        <ItemOptionsModal item={optionsItem} lang={lang} onConfirm={confirmItemOptions} onClose={() => setOptionsItem(null)} />
      )}

      {/* Menu */}
      <div style={{ maxWidth: 520, margin: "0 auto", padding: "20px 16px 120px" }}>
        <Section title={T.sections.menus}>
          {MENU.menus.map(item => (
            <BentoRow key={item.id} item={item} lang={lang}
              count={bentoCount(item.id)}
              onAdd={() => openCustomizer(item)}
              onRemoveLast={() => removeBento(item.id)}
            />
          ))}
        </Section>
        <Section title={T.sections.plats}>
          {MENU.plats.map(item => item.options
            ? <ItemRow key={item.id} item={item} lang={lang} qty={optionCount(item.id)} onAdd={() => setOptionsItem(item)} onRemove={removeLastOptionItem} />
            : <ItemRow key={item.id} item={item} lang={lang} qty={cart[item.id] || 0} onAdd={add} onRemove={remove} />
          )}
        </Section>
        <Section title={T.sections.banhMi}>
          {MENU.banhMi.map(item => <ItemRow key={item.id} item={item} lang={lang}
            qty={optionCount(item.id)} onAdd={() => setOptionsItem(item)} onRemove={removeLastOptionItem} />)}
        </Section>
        <Section title={T.sections.boBun}>
          {MENU.boBun.map(item => <ItemRow key={item.id} item={item} lang={lang} qty={cart[item.id] || 0} onAdd={add} onRemove={remove} />)}
        </Section>
        <Section title={T.sections.carte}>
          {MENU.carte.map(item => item.options
            ? <ItemRow key={item.id} item={item} lang={lang} qty={optionCount(item.id)} onAdd={() => setOptionsItem(item)} onRemove={removeLastOptionItem} />
            : <ItemRow key={item.id} item={item} lang={lang} qty={cart[item.id] || 0} onAdd={add} onRemove={remove} />
          )}
        </Section>
        <Section title={T.sections.desserts}>
          {MENU.desserts.map(item => item.options
            ? <ItemRow key={item.id} item={item} lang={lang} qty={optionCount(item.id)} onAdd={() => setOptionsItem(item)} onRemove={removeLastOptionItem} />
            : <ItemRow key={item.id} item={item} lang={lang} qty={cart[item.id] || 0} onAdd={add} onRemove={remove} />
          )}
        </Section>
        <Section title={T.sections.boissons}>
          {MENU.boissons.map(item => <ItemRow key={item.id} item={item} lang={lang} qty={cart[item.id] || 0} onAdd={add} onRemove={remove} />)}
        </Section>
        <Section title={T.sections.milkTea}>
          {MENU.milkTea.map(item => <ItemRow key={item.id} item={item} lang={lang}
            qty={optionCount(item.id)} onAdd={() => setOptionsItem(item)} onRemove={removeLastOptionItem} />)}
        </Section>
        <Section title={T.sections.fruitTea}>
          {MENU.fruitTea.map(item => <ItemRow key={item.id} item={item} lang={lang}
            qty={optionCount(item.id)} onAdd={() => setOptionsItem(item)} onRemove={removeLastOptionItem} />)}
        </Section>
      </div>

      {/* Order form slide-up panel */}
      {showForm && cartCount > 0 && (
        <div style={{
          position: "fixed", inset: 0, zIndex: 200,
          background: "rgba(0,0,0,0.4)",
        }} onClick={(e) => { if (e.target === e.currentTarget) setShowForm(false); }}>
          <div style={{
            position: "absolute", bottom: 0, left: 0, right: 0,
            background: "#faf8f5", borderRadius: "20px 20px 0 0",
            padding: "24px 16px 32px", maxHeight: "85vh", overflowY: "auto",
          }}>
            <div style={{ width: 40, height: 4, background: "#ddd", borderRadius: 2, margin: "0 auto 16px" }} />

            <div style={{ background: "white", borderRadius: 14, padding: "4px 16px", marginBottom: 16, border: "1px solid #eee" }}>
              {allCartItems.map((item, i) => (
                <div key={item.uid || i} style={{ padding: "10px 0", borderBottom: i < allCartItems.length - 1 ? "1px solid #f0f0f0" : "none" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <div style={{ flex: 1 }}>
                      <span style={{ fontSize: 14, fontWeight: 600 }}>{item.name}</span>
                      <span style={{ color: "#999", marginLeft: 6, fontSize: 13 }}>×{item.qty}</span>
                      {item.options && <div style={{ fontSize: 12, color: "#666", marginTop: 2 }}>{optStr(item.options, lang)}</div>}
                    </div>
                    <span style={{ fontFamily: "'JetBrains Mono', monospace", color: "#8B0000", fontWeight: 600, fontSize: 14, flexShrink: 0 }}>{(item.price * item.qty).toFixed(2)}€</span>
                  </div>
                </div>
              ))}
              <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 0 8px", borderTop: "2px solid #8B0000" }}>
                <span style={{ fontWeight: 700 }}>{T.order.total}</span>
                <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 20, fontWeight: 700, color: "#8B0000" }}>{total.toFixed(2)}€</span>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ display: "flex", gap: 8 }}>
                {["surPlace", "emporter"].map(type => (
                  <button key={type} onClick={() => setForm({ ...form, type })} style={{
                    flex: 1, padding: "12px", borderRadius: 10,
                    border: form.type === type ? "2px solid #8B0000" : "1px solid #ddd",
                    background: form.type === type ? "rgba(139,0,0,0.05)" : "white",
                    color: form.type === type ? "#8B0000" : "#999",
                    fontSize: 14, fontWeight: 600, cursor: "pointer",
                  }}>{T.order[type]}</button>
                ))}
              </div>

              {[{ key: "name", type: "text" }, { key: "email", type: "email", placeholder: "votre@email.com" }, { key: "phone", type: "tel" }].map(({ key, type, placeholder }) => (
                <div key={key}>
                  <label style={{ fontSize: 12, textTransform: "uppercase", letterSpacing: 1, color: "#999", fontWeight: 600, marginBottom: 4, display: "block" }}>{T.order[key]} *</label>
                  <input type={type} value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} placeholder={placeholder || ""} style={{
                    width: "100%", padding: "12px 14px", borderRadius: 10, border: "1px solid #ddd", background: "white", fontSize: 16, outline: "none", boxSizing: "border-box",
                  }} />
                </div>
              ))}

              <div style={{ display: "flex", gap: 8 }}>
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: 12, textTransform: "uppercase", letterSpacing: 1, color: "#999", fontWeight: 600, marginBottom: 4, display: "block" }}>{T.order.date}</label>
                  <input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} style={{
                    width: "100%", padding: "12px 14px", borderRadius: 10, border: "1px solid #ddd", background: "white", fontSize: 15, outline: "none", boxSizing: "border-box",
                  }} />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: 12, textTransform: "uppercase", letterSpacing: 1, color: "#999", fontWeight: 600, marginBottom: 4, display: "block" }}>{T.order.time}</label>
                  <select value={form.time} onChange={e => setForm({ ...form, time: e.target.value })} style={{
                    width: "100%", padding: "12px 14px", borderRadius: 10, border: "1px solid #ddd", background: "white", fontSize: 15, outline: "none", boxSizing: "border-box",
                  }}>
                    {["11:30","11:45","12:00","12:15","12:30","12:45","13:00","13:15","13:30","13:45","14:00","14:15","14:30"].map(h => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label style={{ fontSize: 12, textTransform: "uppercase", letterSpacing: 1, color: "#999", fontWeight: 600, marginBottom: 4, display: "block" }}>{T.order.notes}</label>
                <textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows={2} style={{
                  width: "100%", padding: "12px 14px", borderRadius: 10, border: "1px solid #ddd", background: "white", fontSize: 15, outline: "none", resize: "none", fontFamily: "inherit", boxSizing: "border-box",
                }} />
              </div>

              {/* Guests count */}
              <div>
                <label style={{ fontSize: 12, textTransform: "uppercase", letterSpacing: 1, color: "#999", fontWeight: 600, marginBottom: 4, display: "block" }}>
                  {tx(lang, "Nombre de personnes", "用餐人数")}
                </label>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <button onClick={() => setGuests(g => Math.max(1, g - 1))} style={{ width: 40, height: 40, borderRadius: 10, border: "1px solid #ddd", background: "white", fontSize: 20, cursor: "pointer", flexShrink: 0 }}>−</button>
                  <span style={{ fontSize: 22, fontWeight: 700, color: "#8B0000", minWidth: 32, textAlign: "center" }}>{guests}</span>
                  <button onClick={() => setGuests(g => Math.min(20, g + 1))} style={{ width: 40, height: 40, borderRadius: 10, border: "1px solid #ddd", background: "white", fontSize: 20, cursor: "pointer", flexShrink: 0 }}>+</button>
                  <span style={{ fontSize: 13, color: "#999" }}>{tx(lang, "pers.", "人")}</span>
                </div>
              </div>

              {submitError && (
                <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 10, padding: "10px 14px", color: "#991b1b", fontSize: 14 }}>{submitError}</div>
              )}

              {allCartItems.length === 0 && (
                <div style={{ background: "#fff7ed", border: "1px solid #fed7aa", borderRadius: 10, padding: "10px 14px", color: "#9a3412", fontSize: 13 }}>
                  {tx(lang, "⚠️ Veuillez sélectionner vos plats avant de réserver.", "⚠️ 请先选择菜品再预订。")}
                </div>
              )}

              <button onClick={handleSubmit}
                disabled={!form.name || !form.email || !form.phone || allCartItems.length === 0 || submitting}
                style={{
                  padding: "16px", borderRadius: 12, border: "none",
                  background: (!form.name || !form.email || !form.phone || allCartItems.length === 0 || submitting) ? "#ddd" : "linear-gradient(135deg, #8B0000 0%, #5c0000 100%)",
                  color: (!form.name || !form.email || !form.phone || allCartItems.length === 0 || submitting) ? "#999" : "white",
                  fontSize: 16, fontWeight: 700,
                  cursor: (!form.name || !form.email || !form.phone || allCartItems.length === 0 || submitting) ? "default" : "pointer",
                  opacity: submitting ? 0.7 : 1, width: "100%",
                }}>
                {submitting
                  ? (tx(lang, "Envoi en cours...", "提交中..."))
                  : `💳 Payer ${total.toFixed(2)} € et réserver`
                }
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating cart bar */}
      {cartCount > 0 && !showForm && (
        <div style={{
          position: "fixed", bottom: 0, left: 0, right: 0,
          background: "rgba(250,248,245,0.95)", backdropFilter: "blur(12px)",
          borderTop: "1px solid #eee", padding: "12px 16px", zIndex: 100,
        }}>
          <div style={{ maxWidth: 520, margin: "0 auto", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <div style={{ fontSize: 12, color: "#999" }}>{cartCount} {tx(lang, "article(s)", "件")}</div>
              <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 20, fontWeight: 700, color: "#8B0000" }}>{total.toFixed(2)}€</div>
            </div>
            <button onClick={() => setShowForm(true)} style={{
              background: "#8B0000", color: "white", border: "none",
              padding: "12px 28px", borderRadius: 10, fontSize: 14, fontWeight: 700, cursor: "pointer",
            }}>
              {T.nav.order} →
            </button>
          </div>
        </div>
      )}

      <div style={{ textAlign: "center", padding: "20px", fontSize: 11, color: "#ccc" }}>
        <a href="#" style={{ color: "#ccc", textDecoration: "none" }}>← {tx(lang, "Accueil", "首页")}</a>
        <span style={{ margin: "0 6px" }}>·</span>
        <a href="#admin" style={{ color: "#ddd", textDecoration: "none" }}>Gestion</a>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Payment Success Page
// ---------------------------------------------------------------------------

function PaymentSuccessPage({ orderId }) {
  const [lang] = useState("fr");
  const [status, setStatus] = useState("verifying"); // verifying | paid | failed
  const [orderNumber, setOrderNumber] = useState("");

  useEffect(() => {
    if (!orderId) { setStatus("failed"); return; }
    const verify = async () => {
      try {
        const res = await fetch(`${API}/api/payment/verify?namespace=${NS}&order_id=${orderId}`);
        const data = await res.json();
        if (data.paid) {
          setStatus("paid");
          // Fetch order number from queue
          try {
            const qr = await fetch(`${API}/api/order/queue?namespace=${NS}`);
            const qd = await qr.json();
            const order = (qd.orders || []).find(o => String(o.id) === String(orderId));
            if (order) setOrderNumber(order.order_number);
          } catch {}
        } else {
          setStatus("failed");
        }
      } catch {
        setStatus("failed");
      }
    };
    verify();
  }, [orderId]);

  return (
    <div style={{ minHeight: "100vh", background: "#faf8f5", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Inter', sans-serif" }}>
      <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@500;700&display=swap" rel="stylesheet" />
      <div style={{ textAlign: "center", padding: 40, maxWidth: 400 }}>
        {status === "verifying" && (
          <>
            <div style={{ fontSize: 48, marginBottom: 16 }}>⏳</div>
            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 22, color: "#8B0000" }}>
              {tx(lang, "Vérification du paiement...", "正在验证支付...")}
            </h2>
          </>
        )}
        {status === "paid" && (
          <>
            <div style={{ fontSize: 64, marginBottom: 16 }}>✅</div>
            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 24, color: "#8B0000", marginBottom: 8 }}>
              {tx(lang, "Paiement confirmé !", "支付成功！")}
            </h2>
            {orderNumber && (
              <div style={{ margin: "20px 0", padding: "20px 32px", background: "white", borderRadius: 16, border: "3px solid #8B0000", display: "inline-block" }}>
                <div style={{ fontSize: 12, color: "#999", textTransform: "uppercase", letterSpacing: 2, marginBottom: 6 }}>
                  {tx(lang, "Votre numéro", "您的取餐号")}
                </div>
                <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 56, fontWeight: 700, color: "#8B0000" }}>{orderNumber}</div>
                <div style={{ fontSize: 13, color: "#888", marginTop: 6 }}>
                  {tx(lang, "Nous préparons votre commande", "我们正在准备您的餐食")}
                </div>
              </div>
            )}
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 20, alignItems: "center" }}>
              {orderId && (
                <a
                  href={`${API}/api/neige-rouge/orders/${orderId}/receipt?namespace=${NS}`}
                  target="_blank" rel="noopener noreferrer"
                  style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "12px 24px", borderRadius: 10, background: "#8B0000", color: "white", fontSize: 14, fontWeight: 600, textDecoration: "none" }}
                >
                  📄 Télécharger le reçu
                </a>
              )}
              <a href="#order" style={{ display: "inline-block", padding: "12px 28px", borderRadius: 10, border: "1px solid #ddd", background: "white", color: "#666", fontSize: 14, fontWeight: 600, textDecoration: "none" }}>
                {tx(lang, "Nouvelle commande", "再来一单")}
              </a>
            </div>
          </>
        )}
        {status === "failed" && (
          <>
            <div style={{ fontSize: 64, marginBottom: 16 }}>❌</div>
            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 22, color: "#8B0000", marginBottom: 12 }}>
              {tx(lang, "Paiement non confirmé", "支付未确认")}
            </h2>
            <p style={{ color: "#666", fontSize: 14, marginBottom: 20 }}>
              {tx(lang, "Votre paiement n'a pas pu être vérifié. Veuillez réessayer ou contacter le personnel.", "支付未能验证，请重试或联系工作人员。")}
            </p>
            <a href="#order" style={{ display: "inline-block", padding: "12px 28px", borderRadius: 10, background: "#8B0000", color: "white", fontSize: 14, fontWeight: 600, textDecoration: "none" }}>
              {tx(lang, "Retour à la commande", "返回点餐")}
            </a>
          </>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Booking Deposit Success Page
// ---------------------------------------------------------------------------

function BookingDepositSuccessPage({ bookingId, bookingCode }) {
  const [status, setStatus] = useState("verifying"); // verifying | paid | standard | failed
  const [depositAmount, setDepositAmount] = useState(0);
  const [bCode, setBCode] = useState(bookingCode || "");

  useEffect(() => {
    if (!bookingId) { setStatus("standard"); return; }
    const verify = async () => {
      try {
        const res = await fetch(`${API}/api/neige-rouge/bookings/verify?booking_id=${bookingId}&namespace=${NS}`);
        const data = await res.json();
        if (data.paid) {
          setStatus("paid");
          setDepositAmount(data.deposit_amount || 0);
          if (data.booking_code) setBCode(data.booking_code);
        } else {
          setStatus("standard");
        }
      } catch {
        setStatus("standard");
      }
    };
    verify();
  }, [bookingId]);

  return (
    <div style={{ minHeight: "100vh", background: "#faf8f5", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Inter', sans-serif" }}>
      <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@500;700&display=swap" rel="stylesheet" />
      <div style={{ textAlign: "center", padding: 40, maxWidth: 420 }}>
        {status === "verifying" && (
          <>
            <div style={{ fontSize: 48, marginBottom: 16 }}>⏳</div>
            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 22, color: "#8B0000" }}>Vérification du paiement...</h2>
          </>
        )}
        {(status === "paid" || status === "standard") && (
          <>
            <div style={{ fontSize: 64, marginBottom: 16 }}>✅</div>
            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 26, color: "#8B0000", marginBottom: 8 }}>
              Réservation confirmée !
            </h2>
            {bCode && (
              <div style={{ margin: "20px 0", padding: "16px 28px", background: "white", borderRadius: 16, border: "3px solid #8B0000", display: "inline-block" }}>
                <div style={{ fontSize: 11, color: "#999", textTransform: "uppercase", letterSpacing: 2, marginBottom: 4 }}>Code de réservation</div>
                <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 52, fontWeight: 700, color: "#8B0000" }}>#{bCode}</div>
                <div style={{ fontSize: 12, color: "#888", marginTop: 4 }}>Montrez ce code à votre arrivée</div>
              </div>
            )}
            {status === "paid" && (
              <div style={{ margin: "16px 0", padding: "14px 20px", background: "#f0fdf4", borderRadius: 12, border: "1px solid #bbf7d0", textAlign: "left" }}>
                <div style={{ fontWeight: 700, color: "#166534", fontSize: 15, marginBottom: 4 }}>
                  🟢 Paiement complet effectué
                </div>
                <div style={{ fontSize: 13, color: "#15803d" }}>✓ Rien à payer à votre arrivée.</div>
                <div style={{ fontSize: 13, color: "#15803d", marginTop: 3 }}>✓ Annulation gratuite jusqu'à 24h avant la réservation.</div>
              </div>
            )}
            <div style={{ marginTop: 20, display: "flex", flexDirection: "column", gap: 10, alignItems: "center" }}>
              {bookingId && (
                <a href={`${API}/api/neige-rouge/bookings/${bookingId}/receipt?namespace=${NS}`} target="_blank" rel="noreferrer"
                  style={{ display: "inline-block", padding: "12px 28px", borderRadius: 10, background: "white", color: "#8B0000", fontSize: 14, fontWeight: 600, textDecoration: "none", border: "2px solid #8B0000" }}>
                  📄 Télécharger le reçu
                </a>
              )}
              <a href="#" style={{ display: "inline-block", padding: "12px 28px", borderRadius: 10, background: "#8B0000", color: "white", fontSize: 14, fontWeight: 600, textDecoration: "none" }}>
                ← Retour à l'accueil
              </a>
            </div>
          </>
        )}
        {status === "failed" && (
          <>
            <div style={{ fontSize: 64, marginBottom: 16 }}>❌</div>
            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 22, color: "#8B0000" }}>Paiement non confirmé</h2>
            <a href="#menu" style={{ display: "inline-block", marginTop: 20, padding: "12px 28px", borderRadius: 10, background: "#8B0000", color: "white", fontSize: 14, fontWeight: 600, textDecoration: "none" }}>
              Retour aux réservations
            </a>
          </>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// PaymentMethodPage — SumUp Phase 1: choose payment method after order created
// ---------------------------------------------------------------------------

function PaymentMethodPage() {
  const hashParams = new URLSearchParams(window.location.hash.slice(window.location.hash.indexOf("?") + 1));
  const orderId = hashParams.get("order_id");
  const amount = parseFloat(hashParams.get("amount") || "0");
  const [lang, setLang] = useState(() => sessionStorage.getItem("nr_pending_lang") || "fr");
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSelect = async (method) => {
    setSelected(method);
    setLoading(true);
    setError("");
    try {
      const items = (() => { try { return JSON.parse(sessionStorage.getItem("nr_pending_items") || "[]"); } catch { return []; } })();
      const res = await fetch(`${API}/api/payment/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          suivi_token: sessionStorage.getItem("nr_pending_suivi_token") || "",
          namespace: NS,
          order_id: orderId,
          amount,
          currency: "EUR",
          payment_mode: method,
          items,
          return_url: `${window.location.origin}${window.location.pathname}#order-success?order_id=${orderId}&mode=sumup`,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error) {
        // Jamais la page « en attente » / « payez au retrait » si le serveur a refuse.
        setError((tx(lang, "Le paiement n'a pas pu être enregistré. Rafraîchissez la page puis réessayez.", "付款未能登记。请刷新页面后重试。"))
          + (data.error ? ` (${data.error})` : ""));
        setLoading(false);
        setSelected(null);
        return;
      }
      if (method === "in_person_solo") {
        // Backend sets payment_status="pending_sumup"; customer waits while kitchen sees ⏳ badge
        window.location.hash = `payment-waiting?order_id=${orderId}&amount=${amount}`;
      } else if (method === "at_pickup") {
        window.location.hash = `order-success?order_id=${orderId}&mode=cash`;
      } else if (method === "online") {
        const url = data.payment_url || data.hosted_checkout_url;
        if (url) {
          window.location.href = url;
        } else {
          setError(tx(lang, "URL de paiement introuvable", "支付链接不可用"));
          setLoading(false);
          setSelected(null);
        }
      }
    } catch {
      setError(tx(lang, "Erreur de connexion", "网络错误"));
      setLoading(false);
      setSelected(null);
    }
  };

  const methods = [
    {
      id: "in_person_solo",
      icon: "💳",
      fr: "Payer au comptoir",
      sub_fr: "SumUp affichera automatiquement le montant",
      zh: "到柜台支付",
      sub_zh: "SumUp 自动弹出金额",
      recommended: true,
    },
    {
      id: "online",
      icon: "📱",
      fr: "Paiement en ligne",
      sub_fr: "Apple Pay / Google Pay / Carte bancaire",
      zh: "在线支付",
      sub_zh: "Apple Pay / Google Pay / 信用卡",
      recommended: false,
    },
    {
      id: "at_pickup",
      icon: "💵",
      fr: "Payer à la livraison",
      sub_fr: "Espèces ou carte au comptoir lors du retrait",
      zh: "取餐时付款",
      sub_zh: "取餐时现金或刷卡",
      recommended: false,
    },
  ];

  return (
    <div style={{ minHeight: "100vh", background: "#faf8f5", fontFamily: "'Inter', -apple-system, sans-serif" }}>
      <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@500;700&display=swap" rel="stylesheet" />
      <div style={{ background: "linear-gradient(135deg, #8B0000 0%, #5c0000 100%)", padding: "16px 20px", textAlign: "center", position: "relative" }}>
        <button onClick={() => setLang(lang !== "zh" ? "zh" : "fr")} style={{
          position: "absolute", top: 14, right: 16,
          background: "rgba(255,255,255,0.15)", border: "none", color: "rgba(255,255,255,0.9)",
          padding: "4px 10px", borderRadius: 12, fontSize: 11, fontWeight: 600, cursor: "pointer",
        }}>{tx(lang, "中文", "Français")}</button>
        <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: 22, fontWeight: 900, color: "white", margin: 0 }}>
          {tx(lang, "Choisissez votre paiement", "请选择支付方式")}
        </h1>
      </div>

      <div style={{ textAlign: "center", padding: "24px 16px 16px" }}>
        <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 42, fontWeight: 700, color: "#8B0000" }}>
          {amount.toFixed(2)}€
        </div>
      </div>

      <div style={{ maxWidth: 480, margin: "0 auto", padding: "0 16px 40px" }}>
        {methods.map(opt => (
          <button
            key={opt.id}
            disabled={loading}
            onClick={() => handleSelect(opt.id)}
            style={{
              width: "100%", padding: "16px 14px", borderRadius: 14, textAlign: "left",
              border: selected === opt.id ? "2px solid #8B0000" : "1.5px solid #ddd",
              background: selected === opt.id ? "rgba(139,0,0,0.04)" : "white",
              cursor: loading ? "default" : "pointer",
              marginBottom: 12,
              opacity: loading && selected !== opt.id ? 0.5 : 1,
              display: "block",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ fontSize: 28 }}>{opt.icon}</span>
              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span style={{ fontWeight: 700, fontSize: 16, color: selected === opt.id ? "#8B0000" : "#333" }}>
                    {tx(lang, opt.fr, opt.zh)}
                  </span>
                  {opt.recommended && (
                    <span style={{ background: "#fbbf24", color: "#1f2937", fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 8 }}>
                      ⭐ {tx(lang, "Recommandé", "推荐")}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 13, color: "#888", marginTop: 3 }}>
                  {tx(lang, opt.sub_fr, opt.sub_zh)}
                </div>
              </div>
              {loading && selected === opt.id && (
                <div style={{ fontSize: 18, color: "#8B0000" }}>⏳</div>
              )}
            </div>
          </button>
        ))}

        {error && (
          <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 10, padding: "10px 14px", color: "#991b1b", fontSize: 14, marginTop: 4 }}>
            {error}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// PendingCounterPayment — customer-facing "please pay at the counter" screen
// ---------------------------------------------------------------------------

function PendingCounterPayment() {
  const hashParams = new URLSearchParams(window.location.hash.slice(window.location.hash.indexOf("?") + 1));
  const amount = parseFloat(hashParams.get("amount") || "0");
  const orderNumber = sessionStorage.getItem("nr_pending_order_number") || "";
  const [lang] = useState(() => sessionStorage.getItem("nr_pending_lang") || "fr");

  let items = [];
  try { items = JSON.parse(sessionStorage.getItem("nr_pending_items") || "[]"); } catch {}

  return (
    <div style={{ minHeight: "100vh", background: "#faf8f5", fontFamily: "'Inter', -apple-system, sans-serif" }}>
      <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@500;700&display=swap" rel="stylesheet" />
      <div style={{ background: "linear-gradient(135deg, #8B0000 0%, #5c0000 100%)", padding: "16px 20px", textAlign: "center" }}>
        <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, fontWeight: 900, color: "white", margin: 0 }}>
          Neige Rouge
        </h1>
      </div>

      <div style={{ maxWidth: 420, margin: "0 auto", padding: "32px 16px 60px" }}>

        {orderNumber && (
          <div style={{ textAlign: "center", marginBottom: 24, padding: "16px 32px", background: "white", borderRadius: 16, border: "3px solid #8B0000" }}>
            <div style={{ fontSize: 11, color: "#999", textTransform: "uppercase", letterSpacing: 2, marginBottom: 6 }}>
              {tx(lang, "Votre numéro", "您的取餐号")}
            </div>
            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 56, fontWeight: 700, color: "#8B0000" }}>
              {orderNumber}
            </div>
          </div>
        )}

        <div style={{
          textAlign: "center",
          padding: "28px 20px",
          background: "#fef3c7",
          border: "2px solid #d4a017",
          borderRadius: 16,
          marginBottom: 24,
        }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>💳</div>
          <p style={{ margin: "0 0 8px 0", fontWeight: 700, fontSize: 22, color: "#92400e" }}>
            {tx(lang, "Veuillez payer au comptoir", "请到前台刷卡")}
          </p>
          <p style={{ margin: 0, fontSize: 16, color: "#78350f" }}>
            {tx(lang, "请到前台刷卡", "Veuillez payer au comptoir")}
          </p>
        </div>

        <div style={{ textAlign: "center", fontFamily: "'JetBrains Mono', monospace", fontSize: 48, fontWeight: 700, color: "#8B0000", marginBottom: 24 }}>
          {amount.toFixed(2)} €
        </div>

        {items.length > 0 && (
          <div style={{ background: "white", borderRadius: 14, padding: "4px 16px", marginBottom: 24, border: "1px solid #eee" }}>
            {items.map((item, i) => (
              <div key={i} style={{ padding: "10px 0", borderBottom: i < items.length - 1 ? "1px solid #f0f0f0" : "none" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ fontSize: 14 }}>{item.name} ×{item.qty}</span>
                  <span style={{ fontFamily: "'JetBrains Mono', monospace", color: "#8B0000", fontWeight: 600, fontSize: 14 }}>
                    {(item.price * item.qty).toFixed(2)}€
                  </span>
                </div>
              </div>
            ))}
            <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 0 8px", borderTop: "2px solid #8B0000" }}>
              <span style={{ fontWeight: 700 }}>Total</span>
              <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 20, fontWeight: 700, color: "#8B0000" }}>
                {amount.toFixed(2)}€
              </span>
            </div>
          </div>
        )}

        <p style={{ textAlign: "center", color: "#999", fontSize: 13 }}>
          {tx(lang, "Votre commande sera préparée après paiement", "付款后开始制作")}
          <br />
          {lang === "zh" ? "Votre commande sera préparée après paiement" : "付款后开始制作"}
        </p>

        <a href="#order" style={{
          marginTop: 24, display: "block", textAlign: "center",
          padding: "14px 24px", fontSize: 16, fontWeight: 500,
          background: "#7a1c1c", color: "white", borderRadius: 8, textDecoration: "none",
        }}>
          🍽 {tx(lang, "Continuer · 继续点餐", "继续点餐 · Continuer")}
        </a>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// WaitingForPaymentPage — poll for SumUp in_person_solo confirmation
// ---------------------------------------------------------------------------

function WaitingForPaymentPage() {
  const hashParams = new URLSearchParams(window.location.hash.slice(window.location.hash.indexOf("?") + 1));
  const orderId = hashParams.get("order_id");
  const amount = parseFloat(hashParams.get("amount") || "0");
  const orderNumber = sessionStorage.getItem("nr_pending_order_number") || "";
  const [lang] = useState(() => sessionStorage.getItem("nr_pending_lang") || "fr");
  const [status, setStatus] = useState("waiting");
  const [mockTriggering, setMockTriggering] = useState(false);

  useEffect(() => {
    if (!orderId) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`${API}/api/order/${orderId}/status?namespace=${NS}&t=${encodeURIComponent(sessionStorage.getItem("nr_pending_suivi_token") || "")}`);
        const data = await res.json();
        // Accept either "status" or "payment_status" field from backend
        const orderStatus = data.status || data.payment_status;
        if (orderStatus === "paid") {
          setStatus("paid");
          clearInterval(interval);
          setTimeout(() => {
            window.location.hash = `order-success?order_id=${orderId}&mode=sumup`;
          }, 2000);
        } else if (orderStatus === "failed" || orderStatus === "cancelled") {
          setStatus("failed");
          clearInterval(interval);
        }
      } catch {}
    }, 3000);
    return () => clearInterval(interval);
  }, [orderId]);

  const triggerMock = async () => {
    if (!DEMO_MODE || !orderId) return;
    setMockTriggering(true);
    try {
      const res = await fetch(`${API}/api/dev/mock-payment-success/${NS}/${orderId}`, { method: "POST" });
      if (!res.ok) console.warn("[demo] mock trigger failed", res.status, await res.text().catch(() => ""));
    } catch (e) { console.warn("[demo] mock trigger error", e); } finally {
      setMockTriggering(false);
    }
  };

  return (
    <div style={{ minHeight: "100vh", background: "#faf8f5", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Inter', -apple-system, sans-serif" }}>
      <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@500;700&display=swap" rel="stylesheet" />
      <style>{`@keyframes nr-pulse { 0%,100%{opacity:1} 50%{opacity:0.3} }`}</style>
      <div style={{ textAlign: "center", padding: "32px 24px", maxWidth: 420, width: "100%" }}>

        {status === "waiting" && (
          <>
            <div style={{ fontSize: 56, marginBottom: 16 }}>💳</div>
            <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: 24, color: "#8B0000", marginBottom: 12 }}>
              {tx(lang, "Veuillez payer au comptoir", "请到柜台贴卡")}
            </h1>
            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 42, fontWeight: 700, color: "#8B0000", marginBottom: 12 }}>
              {amount.toFixed(2)}€
            </div>
            <p style={{ color: "#666", marginBottom: 4 }}>
              {tx(lang, "SumUp TPE a affiché le montant", "SumUp TPE 已弹出金额")}
            </p>
            {orderNumber && (
              <p style={{ color: "#888", fontSize: 13, marginBottom: 20 }}>
                {lang === "en" ? `Order: #${orderNumber}` : lang !== "zh" ? `Commande : #${orderNumber}` : `订单号: #${orderNumber}`}
              </p>
            )}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, color: "#aaa", fontSize: 15, marginBottom: 32 }}>
              <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#8B0000", animation: "nr-pulse 1.5s ease-in-out infinite" }} />
              {tx(lang, "En attente de confirmation...", "等待确认...")}
            </div>

            {DEMO_MODE && (
              <button
                onClick={triggerMock}
                disabled={mockTriggering}
                style={{
                  width: "100%", padding: 18, borderRadius: 14, border: "none",
                  background: mockTriggering ? "#fde68a" : "linear-gradient(135deg, #f59e0b, #d97706)",
                  color: "#1f2937", fontSize: 17, fontWeight: 700, cursor: mockTriggering ? "default" : "pointer",
                }}
              >
                {mockTriggering ? "..." : (tx(lang, "🎬 Demo: Simuler paiement réussi", "🎬 Demo: 模拟支付成功"))}
              </button>
            )}

            <button
              onClick={() => { window.location.hash = `payment-method?order_id=${orderId}&amount=${amount}`; }}
              style={{ marginTop: 12, width: "100%", padding: 14, borderRadius: 12, border: "1.5px solid #ddd", background: "white", color: "#666", fontSize: 15, fontWeight: 600, cursor: "pointer" }}
            >
              {tx(lang, "Changer de méthode", "换支付方式")}
            </button>
          </>
        )}

        {status === "paid" && (
          <>
            <div style={{ fontSize: 64, marginBottom: 16 }}>✅</div>
            <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: 26, color: "#16a34a", marginBottom: 12 }}>
              {tx(lang, "Paiement réussi !", "支付成功！")}
            </h1>
            <p style={{ color: "#666" }}>{tx(lang, "Redirection en cours...", "正在跳转...")}</p>
          </>
        )}

        {status === "failed" && (
          <>
            <div style={{ fontSize: 64, marginBottom: 16 }}>❌</div>
            <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: 22, color: "#dc2626", marginBottom: 16 }}>
              {tx(lang, "Échec du paiement", "支付失败")}
            </h1>
            <button
              onClick={() => { window.location.hash = `payment-method?order_id=${orderId}&amount=${amount}`; }}
              style={{ width: "100%", padding: 16, borderRadius: 12, border: "none", background: "#8B0000", color: "white", fontSize: 16, fontWeight: 700, cursor: "pointer" }}
            >
              {tx(lang, "Changer de méthode", "换支付方式")}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// OrderSuccessPage — final confirmation screen (SumUp / at_pickup)
// ---------------------------------------------------------------------------

function OrderSuccessPage() {
  const hashParams = new URLSearchParams(window.location.hash.slice(window.location.hash.indexOf("?") + 1));
  const mode = hashParams.get("mode") || "sumup";
  const orderNumber = sessionStorage.getItem("nr_pending_order_number") || "";
  const amount = parseFloat(sessionStorage.getItem("nr_pending_amount") || "0");
  const [lang] = useState(() => sessionStorage.getItem("nr_pending_lang") || "fr");
  const isPaid = mode === "sumup" || mode === "online";
  const isCash = mode === "cash";

  let items = [];
  try { items = JSON.parse(sessionStorage.getItem("nr_pending_items") || "[]"); } catch {}

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(180deg, #f0fdf4 0%, #faf8f5 100%)", fontFamily: "'Inter', -apple-system, sans-serif" }}>
      <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@500;700&display=swap" rel="stylesheet" />
      <div style={{ maxWidth: 420, margin: "0 auto", padding: "40px 16px 60px" }}>

        <div style={{ textAlign: "center", marginBottom: 28 }}>
          <div style={{ fontSize: 64, marginBottom: 12 }}>✅</div>
          <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: 26, color: "#8B0000", marginBottom: 12 }}>
            {tx(lang, "Commande confirmée !", "下单成功！")}
          </h1>
          {isPaid && (
            <div style={{ display: "inline-block", background: "#f0fdf4", border: "1px solid #86efac", borderRadius: 10, padding: "8px 16px", color: "#15803d", fontSize: 14, fontWeight: 600 }}>
              🟢 {tx(lang, "Paiement confirmé", "已付款")}
            </div>
          )}
          {isCash && (
            <div style={{ display: "inline-block", background: "#fefce8", border: "1px solid #fde047", borderRadius: 10, padding: "8px 16px", color: "#854d0e", fontSize: 14, fontWeight: 600 }}>
              💵 {tx(lang, "À payer lors du retrait", "取餐时付款")}
            </div>
          )}
        </div>

        {orderNumber && (
          <div style={{ textAlign: "center", marginBottom: 24, padding: "20px 32px", background: "white", borderRadius: 16, border: "3px solid #8B0000" }}>
            <div style={{ fontSize: 11, color: "#999", textTransform: "uppercase", letterSpacing: 2, marginBottom: 6 }}>
              {tx(lang, "Votre numéro", "您的取餐号")}
            </div>
            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 56, fontWeight: 700, color: "#8B0000" }}>
              {orderNumber}
            </div>
            {isCash && (
              <div style={{ marginTop: 10, fontSize: 13, color: "#854d0e", fontWeight: 600 }}>
                {tx(lang, "Présentez ce numéro au comptoir pour payer", "到柜台出示此号并付款")}
              </div>
            )}
          </div>
        )}

        {items.length > 0 && (
          <div style={{ background: "white", borderRadius: 14, padding: "4px 16px", marginBottom: 24, border: "1px solid #eee" }}>
            {items.map((item, i) => (
              <div key={i} style={{ padding: "10px 0", borderBottom: i < items.length - 1 ? "1px solid #f0f0f0" : "none" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ fontSize: 14 }}>{item.name} ×{item.qty}</span>
                  <span style={{ fontFamily: "'JetBrains Mono', monospace", color: "#8B0000", fontWeight: 600, fontSize: 14 }}>
                    {(item.price * item.qty).toFixed(2)}€
                  </span>
                </div>
              </div>
            ))}
            <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 0 8px", borderTop: "2px solid #8B0000" }}>
              <span style={{ fontWeight: 700 }}>Total</span>
              <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 20, fontWeight: 700, color: "#8B0000" }}>
                {amount.toFixed(2)}€
              </span>
            </div>
          </div>
        )}

        <a href="#" style={{
          display: "block", textAlign: "center", padding: "14px 28px", borderRadius: 12,
          background: "#8B0000", color: "white", fontSize: 15, fontWeight: 600, textDecoration: "none",
        }}>
          ← {tx(lang, "Retour à l'accueil", "返回首页")}
        </a>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------

export default function App() {
  const parseHash = () => {
    const full = window.location.hash.slice(1) || "";
    const [path, qs] = full.split("?");
    return { path, params: new URLSearchParams(qs || "") };
  };
  const [routeInfo, setRouteInfo] = useState(parseHash);
  useEffect(() => {
    const onHash = () => setRouteInfo(parseHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const { path: route, params } = routeInfo;
  const hiddenRoutes = ["order", "menu", "payment-success", "booking-success", "payment-method", "payment-waiting", "order-success", "pending-counter", "suivi", "comptoir"];
  // Kitchen and admin don't need install prompt
  if (route === "admin") return <AdminPanel />;
  if (route === "kitchen") return <KitchenPanel />;
  if (route === "ready") return <EcranPrets />;
  if (route === "workstation" && F.workStation) return <WorkStationPanel />;
  return (
    <>
      {route === "order" && <OrderPage />}
      {route === "menu" && <MenuPage />}
      {route === "payment-success" && <PaymentSuccessPage orderId={params.get("order_id")} />}
      {route === "booking-success" && <BookingDepositSuccessPage bookingId={params.get("booking_id")} bookingCode={params.get("booking_code")} />}
      {route === "payment-method" && <PaymentMethodPage />}
      {route === "payment-waiting" && <WaitingForPaymentPage />}
      {route === "order-success" && <OrderSuccessPage />}
      {route === "pending-counter" && <PendingCounterPayment />}
      {route === "suivi" && <SuiviPage />}
      {route === "comptoir" && <ComptoirPage />}
      {!hiddenRoutes.includes(route) && <LandingPage />}
      <InstallPrompt />
    </>
  );
}

export { KitchenPanel, AdminPanel };
// Ré-export : les trois points d'entrée l'importent d'ici, le bloc partagé garde le nom « App ».
export { default as BandeauRecette } from "./components/BandeauRecette";
