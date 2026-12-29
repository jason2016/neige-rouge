// Troisieme langue (anglais) du parcours client. Le francais et le chinois restent ecrits a l'endroit ou ils servent ;
// l'anglais est cherche ici, par le texte francais. Un texte absent de EN s'affiche en francais : rien ne casse.
// La cuisine, le comptoir et les tickets restent en francais / chinois : seul l'ecran du client change.
export const LANGUES = [["fr", "FR"], ["zh", "中文"], ["en", "EN"]];

export const EN = {
  // commande
  "Commander": "Order", "Commande": "Order", "Votre commande": "Your order", "Retour": "Back", "Langue": "Language",
  "Ajouter": "Add", "+ Ajouter": "+ Add", "✓ Ajouter": "✓ Add", "Ajouter un": "Add one", "Retirer un": "Remove one",
  "Un de plus": "One more", "Un de moins": "One less", "Épuisé": "Sold out", "Total": "Total", "Vider": "Clear",
  "Tout effacer ?": "Clear everything?", "Ajouter des plats": "Add dishes", "Confirmer la commande": "Confirm order",
  "Envoi...": "Sending...", "Erreur de connexion": "Connection error", "Sur place ou à emporter ?": "Eat in or take away?",
  "Veuillez choisir : Sur place ou À emporter": "Please choose: eat in or take away",
  "Touchez un plat pour l’ajouter": "Tap a dish to add it", "au choix": "your choice", "avec choix": "with options",
  "Personnaliser": "Customise", "Personnaliser →": "Customise →", "Faites vos choix": "Make your choices",
  "Fermer": "Close", "Veuillez compléter votre choix": "Please complete your choice", "modifier ↩": "change ↩",
  "✓ Ajouter au panier": "✓ Add to cart", "Sur place": "Eat in", "À emporter": "Take away",
  "🍽 Sur place": "🍽 Eat in", "📦 À emporter": "📦 Take away",
  // options
  "Non piquant": "Not spicy", "Peu piquant": "Mild", "Piquant": "Spicy", "Très piquant": "Very spicy",
  "Niveau de piquant": "Spice level", "Glaçons": "Ice", "Avec glaçons": "With ice", "Sans glaçons": "No ice",
  "Œuf": "Egg", "Avec œuf (+1€)": "With egg (+€1)", "Sans œuf": "No egg", "Choix": "Choice", "Poulet": "Chicken",
  "Légumes": "Vegetable", "Parfum": "Flavour", "Mangue": "Mango", "Thé Vert": "Green tea", "Noix de Coco": "Coconut",
  "Vanille": "Vanilla", "Chocolat": "Chocolate", "Coriandre": "Coriander", "Avec coriandre": "With coriander",
  "Sans coriandre": "No coriander", "Mayonnaise": "Mayonnaise", "Avec mayonnaise": "With mayonnaise",
  "Sans mayonnaise": "No mayonnaise", "Bubble Tea (optionnel)": "Bubble Tea (optional)", "Non": "No",
  "Parfum du Bubble Tea": "Bubble Tea flavour", "Coco (thé au lait)": "Coconut (milk tea)",
  "Mangue (thé au lait)": "Mango (milk tea)", "Fraise (thé au lait)": "Strawberry (milk tea)", "Taro (thé au lait)": "Taro (milk tea)",
  "Citron (thé aux fruits)": "Lemon (fruit tea)", "Mangue (thé aux fruits)": "Mango (fruit tea)",
  "Fraise (thé aux fruits)": "Strawberry (fruit tea)", "Fruit de la passion (thé aux fruits)": "Passion fruit (fruit tea)",
  "Litchi (thé aux fruits)": "Lychee (fruit tea)", "Glaçons (Bubble Tea)": "Ice (Bubble Tea)",
  "formule 11,00€": "combo €11.00", "formule 11,40€": "combo €11.40",
  "Accompagnement": "Side", "Base": "Base", "Plat principal": "Main dish",
  "2 Nems légumes": "2 vegetable spring rolls", "2 Nems poulet": "2 chicken spring rolls", "Salade d'algues": "Seaweed salad",
  "Omelette nature": "Plain omelette", "Omelette piquant": "Spicy omelette", "Nouilles": "Noodles", "Riz": "Rice",
  "Riz cantonais": "Fried rice", "Poulet croustillant": "Crispy chicken", "Porc caramel": "Caramel pork",
  "Porc laqué": "Char siu pork", "2 Papillotes de crevettes": "2 shrimp rolls",
  // menus
  "2 Nems légumes + Salade d'algues ou omelette nature/piquant + Nouilles ou riz": "2 vegetable spring rolls + seaweed salad or omelette (plain/spicy) + noodles or rice",
  "2 Nems poulet ou salade d'algues + poulet croustillant ou porc caramel ou porc laqué + Nouilles ou riz": "2 chicken spring rolls or seaweed salad + crispy chicken, caramel pork or char siu pork + noodles or rice",
  "Poulet croustillant + Porc caramel ou porc laqué ou 2 papillotes de crevettes + Nouilles ou riz": "Crispy chicken + caramel pork, char siu pork or 2 shrimp rolls + noodles or rice",
  "Poulet croustillant ou porc caramel ou porc laqué + Nouilles ou riz": "Crispy chicken, caramel pork or char siu pork + noodles or rice",
  "3 Nems Poulet ou 3 Nems Légumes ou 3 raviolis ou 2 papillotes de crevettes + Nouilles ou riz": "3 chicken spring rolls, 3 vegetable spring rolls, 3 dumplings or 2 shrimp rolls + noodles or rice",
  // paiement
  "Choisissez votre paiement": "Choose how to pay", "Recommandé": "Recommended",
  "Le paiement n'a pas pu être enregistré. Rafraîchissez la page puis réessayez.": "The payment could not be recorded. Refresh the page and try again.",
  "URL de paiement introuvable": "Payment link not available", "Payer au comptoir": "Pay at the counter",
  "SumUp affichera automatiquement le montant": "The card terminal will show the amount",
  "Paiement en ligne": "Pay online", "Apple Pay / Google Pay / Carte bancaire": "Apple Pay / Google Pay / Card",
  "Payer à la livraison": "Pay on pickup", "Espèces ou carte au comptoir lors du retrait": "Cash or card at the counter on pickup",
  "Veuillez payer au comptoir": "Please pay at the counter", "Votre numéro": "Your number",
  "Votre commande sera préparée après paiement": "Your order will be prepared after payment",
  "Changer de méthode": "Change method", "En attente de confirmation...": "Waiting for confirmation...",
  "Paiement réussi !": "Payment successful!", "Redirection en cours...": "Redirecting...",
  "SumUp TPE a affiché le montant": "The card terminal is showing the amount", "Échec du paiement": "Payment failed",
  "Commande confirmée !": "Order confirmed!", "Paiement confirmé": "Payment confirmed", "Paiement confirmé !": "Payment confirmed!",
  "Présentez ce numéro au comptoir pour payer": "Show this number at the counter to pay",
  "Retour à l'accueil": "Back to home", "À payer lors du retrait": "To pay on pickup",
  "Nous préparons votre commande": "We are preparing your order", "Nouvelle commande": "New order",
  "Paiement non confirmé": "Payment not confirmed", "Retour à la commande": "Back to the order",
  "Votre paiement n'a pas pu être vérifié. Veuillez réessayer ou contacter le personnel.": "Your payment could not be verified. Please try again or ask the staff.",
  "Vérification du paiement...": "Checking payment...",
  // assistant
  "Assistant": "Assistant", "Assistant : taper la commande": "Assistant: type your order",
};

// Sous-titre anglais d'un plat hors menus (la ou le chinois affiche descZh). Cle : le nom affiche.
export const EN_PLATS = {
  "Loc Lac": "Vietnamese shaking beef with rice", "Curry Cheese Poulet Croustillant": "Crispy chicken with cheese curry",
  "Soupe de Raviolis": "Dumpling soup", "Poulet Citronnelle": "Lemongrass chicken",
  "Banh Mi Poulet": "Chicken Vietnamese sandwich · with Bubble Tea: combo €11.00",
  "Banh Mi Boeuf": "Beef Vietnamese sandwich · with Bubble Tea: combo €11.00",
  "Banh Mi Végétarien": "Vegetarian Vietnamese sandwich · with Bubble Tea: combo €11.00",
  "Banh Mi Poulet Croustillant": "Crispy chicken Vietnamese sandwich · with Bubble Tea: combo €11.40",
  "Banh Mi Porc Caramel": "Caramel pork Vietnamese sandwich · with Bubble Tea: combo €11.40",
  "Banh Mi Porc Laqué": "Char siu pork Vietnamese sandwich · with Bubble Tea: combo €11.40",
  "Bò Bún Boeuf": "Rice noodle salad with beef", "Bò Bún Poulet": "Rice noodle salad with chicken",
  "Bò Bún Végétarien": "Vegetarian rice noodle salad", "4 Papillotes de Crevettes": "4 shrimp rolls",
  "4 Tempura Crevette": "4 shrimp tempura", "2 Nems Poulet ou Légumes": "2 spring rolls, chicken or vegetable",
  "2 Raviolis Poulet": "2 chicken dumplings", "Salade d'algues": "Seaweed salad", "Poulet croustillant": "Crispy chicken",
  "Portion de nouilles": "Side of noodles", "Portion de riz cantonais": "Side of fried rice", "Portion de riz blanc": "Side of steamed rice",
  "Boule de Coco": "Coconut ball", "Fondant au Chocolat": "Chocolate fondant", "1 Mochi Glacé": "1 ice-cream mochi",
  "Jus de Mangue 25cl": "Mango juice", "Jus de Coco 25cl": "Coconut juice", "Jus de Litchi 25cl": "Lychee juice",
  "Bière 33cl": "Beer", "Eau Minérale 50cl": "Mineral water",
  "Thé au lait Coco": "Coconut milk tea", "Thé au lait Mangue": "Mango milk tea", "Thé au lait Fraise": "Strawberry milk tea",
  "Thé au lait Taro": "Taro milk tea", "Thé Citron": "Lemon fruit tea", "Thé Mangue": "Mango fruit tea",
  "Thé Fraise": "Strawberry fruit tea", "Thé Fruit de la Passion": "Passion fruit tea", "Thé Litchi": "Lychee fruit tea",
};

/** Texte dans la langue demandee. L'anglais vient de EN ; s'il manque, on montre le francais. */
export const tx = (lang, fr, zh) => (lang === "zh" ? zh : lang === "en" ? (EN[fr] ?? fr) : fr);
