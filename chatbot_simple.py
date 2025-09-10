# chatbot_simple.py
# Chatbot rule-based ultra complet pour e-commerce (Flask + FAQ + intents + regex)
# Aucune IA, aucune base produits. Réponses prédéfinies. JSON: {response, intent, suggestions}

from flask import Flask, request, jsonify
import re
import random
import unicodedata

app = Flask(__name__)

# ------------------------------------------------------------
# Utilitaires de texte
# ------------------------------------------------------------
def strip_accents(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")

def normalize(text: str) -> str:
    if not text:
        return ""
    t = text.strip().lower()
    t = strip_accents(t)
    # garder lettres/chiffres/espace
    t = re.sub(r"[^a-z0-9 %€$.,:/@\-+_]", " ", t)
    t = re.sub(r"\s+", " ", t)
    return t

# ------------------------------------------------------------
# Réponses prédéfinies par intention (tu peux en ajouter)
# Chaque valeur est une liste -> réponse choisie aléatoirement
# ------------------------------------------------------------

RESPONSES = {
    # Small talk / Politesse
    "greeting": [
        "Bonjour 👋! Comment puis-je vous aider aujourd'hui ?",
        "Salut 😊! Je suis là pour répondre à vos questions.",
        "Bienvenue chez SportPro ! Que puis-je faire pour vous ?"
    ],
    "goodbye": [
        "Au revoir 👋 et merci de votre visite !",
        "À bientôt et bonne journée 🌞!",
        "Merci, n'hésitez pas à revenir si vous avez d'autres questions 🙌."
    ],
    "thanks": [
        "Avec plaisir 😊!",
        "Je suis là pour vous aider 🙌.",
        "Merci à vous 🙏."
    ],
    "bot_help": [
        "Je peux répondre à vos questions sur la livraison, les retours, le paiement, le suivi de commande, les comptes, les promos, la disponibilité, les tailles, les garanties, les factures, etc.",
        "Essayez par exemple : *Quels sont vos délais de livraison ?*, *Comment retourner un produit ?*, *J’ai un souci de paiement.*"
    ],

    # Compte / Auth
    "account_create": [
        "Pour créer un compte, allez dans *Mon Compte* puis *Créer un compte*. Renseignez votre email et un mot de passe sécurisé 🔒.",
        "Créez votre compte via *S'inscrire* : email + mot de passe, puis validez l'email de confirmation."
    ],
    "account_login": [
        "Pour vous connecter, utilisez votre email et votre mot de passe sur la page *Connexion*.",
        "Si vous avez oublié votre mot de passe, utilisez *Mot de passe oublié* pour le réinitialiser."
    ],
    "account_delete": [
        "Pour supprimer votre compte, contactez le support via *contact@sportpro.com*. Nous traiterons la demande sous 7 jours.",
        "La suppression de compte est possible sur demande écrite ; nous anonymiserons vos données conformément au RGPD."
    ],
    "password_reset": [
        "Réinitialisez votre mot de passe via *Mot de passe oublié* puis suivez le lien envoyé par email.",
        "Entrez votre email sur la page de réinitialisation, vous recevrez un lien sécurisé."
    ],

    # Commandes
    "order_status": [
        "Pour suivre votre commande, allez dans *Mon Compte > Mes commandes* ; vous y trouverez le statut et le lien de suivi.",
        "Entrez votre numéro de commande dans *Suivre ma commande*. Un lien de tracking sera affiché."
    ],
    "order_cancel": [
        "Vous pouvez annuler une commande tant qu'elle n'est pas expédiée. Contactez le support rapidement avec le numéro de commande.",
        "Si la commande est déjà expédiée, refusez le colis ou faites un retour dès réception."
    ],
    "order_modify": [
        "La modification (adresse, produits) est possible avant expédition. Contactez-nous dès que possible.",
        "Après expédition, nous ne pouvons plus modifier ; vous pourrez effectuer un retour."
    ],
    "invoice": [
        "Vos factures sont disponibles dans *Mon Compte > Factures*. Vous pouvez les télécharger en PDF.",
        "Demandez une facture nominative au support si nécessaire (TVA incluse)."
    ],

    # Livraison / Expédition
    "shipping_info": [
        "La livraison prend généralement 3 à 5 jours ouvrés 🚚.",
        "Nous expédions sous 24-48h ; un email de suivi vous est envoyé à l’expédition."
    ],
    "shipping_cost": [
        "La livraison est gratuite à partir de 500 DH 💸. En dessous, des frais de 29 DH s’appliquent.",
        "Frais de port : offerts dès 500 DH d'achat ; sinon 29 DH."
    ],
    "shipping_areas": [
        "Nous livrons dans tout le Maroc. Pour l’international, contactez le support pour un devis.",
        "Zones desservies : national (Maroc). International sur demande."
    ],
    "shipping_options": [
        "Options : Standard (3-5 jours), Express (1-2 jours). Les délais varient selon l’adresse.",
        "Vous pouvez choisir Standard ou Express lors du paiement."
    ],
    "customs_tax": [
        "Pour les envois internationaux, d’éventuels frais de douane peuvent s’appliquer selon le pays.",
        "Les taxes et droits éventuels sont à la charge du destinataire hors Maroc."
    ],

    # Retours / Échanges / Remboursements
    "return_policy": [
        "Vous pouvez retourner un produit sous 14 jours après réception 🛍️ (neuf, non utilisé, avec emballage).",
        "Les retours sont acceptés sous 14 jours ; contactez le support pour obtenir l’étiquette."
    ],
    "exchange_policy": [
        "L’échange est possible sous 14 jours selon disponibilité des tailles.",
        "Demandez un échange via *Mon Compte > Retours* ou contactez le support."
    ],
    "refund_policy": [
        "Le remboursement intervient 5 à 7 jours ouvrés après réception et validation du retour.",
        "Remboursement via le moyen de paiement initial dès validation qualité du retour."
    ],

    # Paiement / Sécurité
    "payment_methods": [
        "Nous acceptons : carte bancaire, PayPal et paiement à la livraison 💳.",
        "Moyens de paiement : CB, PayPal, et cash à la livraison."
    ],
    "payment_failed": [
        "Si le paiement échoue, vérifiez vos plafonds/3D Secure, réessayez ou choisissez un autre moyen de paiement.",
        "En cas d’échec, contactez votre banque et réessayez plus tard."
    ],
    "security": [
        "Le paiement est 100% sécurisé (HTTPS, chiffrement, 3D Secure) 🔒.",
        "Nous ne stockons pas vos coordonnées de carte bancaire."
    ],
    "currency": [
        "La devise affichée est le DH. Les conversions externes dépendent de votre banque.",
        "Paiement en DH. Les frais de change éventuels sont gérés par votre émetteur."
    ],
    "tax_vat": [
        "Nos prix incluent la TVA lorsque applicable.",
        "La TVA est incluse sauf indication contraire."
    ],

    # Produits (sans base produits)
    "stock": [
        "La plupart des articles sont en stock ; certaines tailles peuvent être limitées.",
        "Si un article est en rupture, il sera réapprovisionné prochainement."
    ],
    "size_guide": [
        "Consultez le *Guide des tailles* sur la page produit. En cas d’hésitation entre deux tailles, prenez la plus grande.",
        "Tailles disponibles du 36 au 46 selon le modèle."
    ],
    "care": [
        "Conseils d’entretien : brosse douce, eau tiède, éviter machine et séchage à haute température.",
        "Nettoyez avec un chiffon humide, séchez à l’air libre, évitez solvants agressifs."
    ],
    "warranty": [
        "Garantie fabricant 12 mois contre les défauts de fabrication.",
        "En cas de défaut, contactez le support avec photos et numéro de commande."
    ],
    "price_match": [
        "Si vous trouvez moins cher ailleurs, contactez-nous avec la preuve : nous essaierons de nous aligner.",
        "Politique d’alignement sur justificatif, selon conditions."
    ],
    "promo": [
        "Promotions en cours visibles sur la page *Promos*. Vous pouvez aussi vous abonner à la newsletter.",
        "Utilisez votre code promo dans le panier (case *Code promo*)."
    ],
    "gift_card": [
        "Les cartes cadeaux sont disponibles en plusieurs montants. Utilisez le code lors du paiement.",
        "Carte cadeau : valable 12 mois, cumulable avec certaines promos."
    ],
    "loyalty": [
        "Programme fidélité : cumulez des points à chaque achat et échangez-les contre des remises.",
        "Rejoignez le programme fidélité dans *Mon Compte*."
    ],

    # Suivi / Notifications
    "tracking": [
        "Un lien de suivi est envoyé par email à l’expédition. Sinon, consultez *Mon Compte > Mes commandes*.",
        "Entrez votre numéro de commande dans *Suivre ma commande* pour le tracking."
    ],
    "newsletter": [
        "Inscrivez-vous à la newsletter pour des offres exclusives et nouveautés.",
        "Vous pouvez vous désinscrire à tout moment via le lien en bas des emails."
    ],
    "notifications": [
        "Activez les notifications pour recevoir les alertes de stock et de promos.",
        "Vous pouvez gérer vos préférences de notification dans *Mon Compte*."
    ],

    # Support / Contact / Technique
    "contact": [
        "Contactez-nous : contact@sportpro.com 📧 ou +212 600 00 00 00 (9h-18h, 7j/7).",
        "Support via email, téléphone ou ce chatbot 💬."
    ],
    "tech_issue": [
        "Essayez d’actualiser la page (Ctrl/Cmd+R), vider le cache, ou changer de navigateur.",
        "Si le problème persiste, contactez le support avec une capture d’écran."
    ],
    "privacy": [
        "Nous respectons le RGPD. Consultez la page *Confidentialité* pour les détails.",
        "Vos données sont traitées conformément à notre Politique de confidentialité."
    ],
    "terms": [
        "Nos *Conditions générales de vente* sont disponibles en bas du site.",
        "CGV/CGU consultables sur la page dédiée."
    ],
    "accessibility": [
        "Nous visons l’accessibilité (AA). Si vous rencontrez un souci d’accès, écrivez-nous.",
        "Contactez le support pour toute demande d’accessibilité."
    ],
    "escalate_human": [
        "Je vous mets en relation avec un conseiller humain 👤. Veuillez patienter un instant.",
        "Un agent va prendre le relais. Merci de votre patience 🙏."
    ],
}

# ------------------------------------------------------------
# Correspondances (intents -> motifs regex/mots-clés)
# Chaque motif est cherché dans le message normalisé
# ------------------------------------------------------------
INTENT_PATTERNS = {
    # Politesse / Small talk
    "greeting": [
        r"\b(bonjour|salut|coucou|bonsoir|hello|hi)\b"
    ],
    "goodbye": [
        r"\b(au revoir|a bientot|bye|bonne journee|ciao)\b"
    ],
    "thanks": [
        r"\b(merci|thanks|thx)\b"
    ],
    "bot_help": [
        r"\b(aide|comment ca marche|que peux tu faire|help)\b"
    ],

    # Compte
    "account_create": [
        r"\b(creer|ouvrir|nouveau)\b.*\b(compte|profil)\b",
        r"\b(inscription|m'inscrire|s'inscrire)\b"
    ],
    "account_login": [
        r"\b(connexion|se connecter|login|sign in)\b"
    ],
    "account_delete": [
        r"\b(supprimer|effacer|fermer)\b.*\b(compte|profil)\b"
    ],
    "password_reset": [
        r"\b(mot de passe|password)\b.*\b(oublie|reset|reinitialiser|reinitialisation)\b"
    ],

    # Commandes
    "order_status": [
        r"\b(suivi|suivre|statut|ou en est)\b.*\b(commande|colis)\b",
        r"\b(tracking|track)\b"
    ],
    "order_cancel": [
        r"\b(annuler|annulation)\b.*\b(commande)\b"
    ],
    "order_modify": [
        r"\b(modifier|changement|changer)\b.*\b(commande|adresse)\b"
    ],
    "invoice": [
        r"\b(facture|invoice|pdf)\b"
    ],

    # Livraison
    "shipping_info": [
        r"\b(livraison|delai|delais|expedition|expediez|livrez)\b"
    ],
    "shipping_cost": [
        r"\b(frais|cout|prix)\b.*\b(livraison|port)\b"
    ],
    "shipping_areas": [
        r"\b(zones|pays|ou livrez|international)\b.*\b(livraison|livrez)\b"
    ],
    "shipping_options": [
        r"\b(option|standard|express|rapide)\b.*\b(livraison)\b"
    ],
    "customs_tax": [
        r"\b(douane|customs|taxe|tva)\b.*\b(international|etranger)\b"
    ],

    # Retours / échanges / remboursements
    "return_policy": [
        r"\b(retour|retours|renvoyer|retourner|retraction)\b"
    ],
    "exchange_policy": [
        r"\b(echange|echanger)\b"
    ],
    "refund_policy": [
        r"\b(remboursement|rembourser|se faire rembourser)\b"
    ],

    # Paiement / sécurité
    "payment_methods": [
        r"\b(paiement|payer|moyens|methode)\b.*\b(cb|carte|paypal|cash|livraison)\b",
        r"\b(moyens de paiement|mode de paiement)\b"
    ],
    "payment_failed": [
        r"\b(paiement|payer)\b.*\b(echec|echoue|refuse|impossible)\b"
    ],
    "security": [
        r"\b(securite|secure|3d secure|https|chiffre)\b"
    ],
    "currency": [
        r"\b(devise|monnaie|currency|dh|euro|usd)\b"
    ],
    "tax_vat": [
        r"\b(tva|taxe|fiscal)\b"
    ],

    # Produits (général)
    "stock": [
        r"\b(stock|disponibilite|disponible|rupture)\b"
    ],
    "size_guide": [
        r"\b(taille|pointure|guide des tailles|grand|petit)\b"
    ],
    "care": [
        r"\b(entretien|nettoyer|laver|soin)\b"
    ],
    "warranty": [
        r"\b(garantie|defaut|fabrication)\b"
    ],
    "price_match": [
        r"\b(aligne|moins cher|prix bas|price match)\b"
    ],
    "promo": [
        r"\b(promo|promotion|code promo|reduction|soldes|remise)\b"
    ],
    "gift_card": [
        r"\b(carte cadeau|gift card)\b"
    ],
    "loyalty": [
        r"\b(fidelite|points|recompense|loyalty)\b"
    ],

    # Suivi
    "tracking": [
        r"\b(suivre|tracking|ou est|statut)\b.*\b(colis|commande)\b"
    ],
    "newsletter": [
        r"\b(newsletter|abonner|desabonner)\b"
    ],
    "notifications": [
        r"\b(notification|alerte|push)\b"
    ],

    # Support / politique / conformité
    "contact": [
        r"\b(contact|support|service client|aide)\b"
    ],
    "tech_issue": [
        r"\b(bug|probleme|erreur|ne marche pas|bloque)\b"
    ],
    "privacy": [
        r"\b(confidentialite|donnees|rgpd|privacy)\b"
    ],
    "terms": [
        r"\b(cgv|cgu|conditions|termes)\b"
    ],
    "accessibility": [
        r"\b(accessibilite|a11y|handicap)\b"
    ],
    "escalate_human": [
        r"\b(humain|conseiller|agent|parler a quelqu|service)\b"
    ],
}

# Suggestions contextuelles simples (optionnelles)
SUGGESTIONS = {
    "greeting": ["Quels sont vos délais de livraison ?", "Comment retourner un produit ?", "Quels moyens de paiement ?"],
    "shipping_info": ["Frais de livraison", "Suivi de commande", "Zones de livraison"],
    "return_policy": ["Échange", "Remboursement", "Contact support"],
    "payment_methods": ["Paiement échoué", "Sécurité", "Facture"],
    "promo": ["Programme fidélité", "Newsletter", "Carte cadeau"],
    "order_status": ["Suivre ma commande", "Modifier l'adresse", "Annuler ma commande"],
    "stock": ["Guide des tailles", "Garantie", "Contact support"],
}

# ------------------------------------------------------------
# Moteur d'intentions
# ------------------------------------------------------------
def detect_intent(message_norm: str) -> str:
    for intent, patterns in INTENT_PATTERNS.items():
        for pat in patterns:
            if re.search(pat, message_norm):
                return intent
    # règles simples additionnelles
    if message_norm in ("", None):
        return "bot_help"
    return "unknown"

def build_response(intent: str) -> str:
    if intent in RESPONSES:
        return random.choice(RESPONSES[intent])
    # fallback générique multilingue light
    fallbacks = [
        "Je ne suis pas sûr de comprendre 😅. Pouvez-vous reformuler ?",
        "Je peux aider pour livraison, retours, paiement, suivi, compte, promos, tailles, stock, factures…",
        "Souhaitez-vous parler à un conseiller humain ?"
    ]
    return random.choice(fallbacks)

def suggested_next(intent: str):
    return SUGGESTIONS.get(intent, [])[:3]

# ------------------------------------------------------------
# Routes Flask
# ------------------------------------------------------------
@app.route("/")
def health():
    return "✅ Chatbot rule-based e-commerce en ligne. POST /ask"

@app.route("/ask", methods=["POST"])
def ask():
    """
    Attendu: JSON { "message": "texte utilisateur" }
    Retour: { "response": str, "intent": str, "suggestions": [str, ...] }
    """
    data = request.get_json(silent=True) or {}
    user_message = data.get("message", "")
    msg_norm = normalize(user_message)
    intent = detect_intent(msg_norm)
    response = build_response(intent)
    return jsonify({
        "response": response,
        "intent": intent,
        "suggestions": suggested_next(intent)
    })

# ------------------------------------------------------------
# Main
# ------------------------------------------------------------
if __name__ == "__main__":
    # debug=True pour dev ; désactive en prod
    app.run(host="127.0.0.1", port=5000, debug=True)