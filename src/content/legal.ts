/**
 * Policy pages (drafts for the owner to review). Each page: title, intro, sections.
 * Keep English and French in step. Contact details come from Settings (Contact page).
 */
export type LegalPage = { title: string; intro: string; sections: { heading: string; paragraphs: string[] }[] };
export type LegalSlug = "privacy" | "terms" | "returns";

export const LEGAL_UPDATED = "2026-11-30";

export const LEGAL: Record<"en" | "fr", Record<LegalSlug, LegalPage>> = {
  en: {
    privacy: {
      title: "Privacy policy",
      intro:
        "Nouvo Look sells pre-loved women's clothing online in Mauritius. This page explains what personal information we collect, why, and the choices you have. We follow the Mauritius Data Protection Act 2017.",
      sections: [
        {
          heading: "What we collect",
          paragraphs: [
            "When you place an order: your name, phone number, email address, delivery address and, if you choose to add it, a pin on the map showing your location. We also keep the details of the order (items, prices, payment method and dates).",
            "When you use the order chat: the messages you and we write.",
            "If you create an account: your name, email address, optional phone number and your password. Passwords are stored in a scrambled form that nobody, including us, can read.",
            "Technical information: our server keeps short technical logs (such as IP address and browser type) to keep the website secure and working.",
          ],
        },
        {
          heading: "Why we use it",
          paragraphs: [
            "To process and deliver your order, to contact you about it (by email, in the order chat, or by phone or WhatsApp), to keep the sales records we need for our accounts, and to protect the website against misuse.",
            "We use your information because it's needed to fulfil your order, because the law requires us to keep certain records, and for our legitimate interest in keeping the shop secure.",
          ],
        },
        {
          heading: "What we don't do",
          paragraphs: [
            "We don't sell or rent your information. We don't use advertising or tracking cookies and we don't send marketing emails. The emails you receive are about your order, your account or your messages.",
          ],
        },
        {
          heading: "Who we share it with",
          paragraphs: [
            "Only what is needed: with the person delivering your order, with the companies that host the website and send our emails on our behalf, and with authorities when the law requires it.",
          ],
        },
        {
          heading: "Cookies",
          paragraphs: [
            "We only use cookies that the shop needs to work: to keep you logged in, to remember your cart and to remember your language. You can block cookies in your browser, but your cart and login will then not work.",
          ],
        },
        {
          heading: "How long we keep it",
          paragraphs: [
            "Order and sales records are kept as long as needed for our accounts and legal obligations. Account details are kept until you ask us to delete your account. Password reset links expire after one hour.",
          ],
        },
        {
          heading: "Security",
          paragraphs: [
            "The website uses an encrypted connection, passwords are never stored in readable form, and only the shop owner can access orders and messages.",
          ],
        },
        {
          heading: "Your rights",
          paragraphs: [
            "You can ask to see the information we hold about you, to correct it, or to delete it (unless we must keep it, for example for our accounts). You can also object to how we use it. Contact us using the details on our Contact page.",
            "If you're not satisfied with our answer, you can complain to the Data Protection Office of Mauritius.",
          ],
        },
        {
          heading: "Changes",
          paragraphs: ["We may update this policy. The date at the top shows the latest version."],
        },
      ],
    },
    terms: {
      title: "Terms of sale",
      intro: "These terms apply to every order placed on Nouvo Look. By placing an order, you accept them.",
      sections: [
        {
          heading: "Our items",
          paragraphs: [
            "We sell pre-loved (second-hand) clothing and accessories. Every item is one of a kind, so there is only one of each.",
            "Each item is described as honestly as possible, with photos, sizes, measurements and its condition: New with tags, Like new, Good or Fair. Some signs of wear are normal for second-hand items and are described in the listing.",
          ],
        },
        {
          heading: "Prices",
          paragraphs: [
            "Prices are in Mauritian rupees (Rs). A flat delivery fee is added to each order and is shown before you confirm. The price you see when you confirm is the price you pay.",
          ],
        },
        {
          heading: "Orders",
          paragraphs: [
            "When you confirm your order, the items are reserved for you and are no longer available to other customers. You receive a confirmation email with a private link to your order page, where you can follow its status and chat with us.",
          ],
        },
        {
          heading: "Payment",
          paragraphs: [
            "Pay by QR: scan our QR code with your banking app and pay the exact amount shown. We confirm your payment by hand.",
            "Pay on delivery: pay in cash when your order is delivered.",
          ],
        },
        {
          heading: "Delivery",
          paragraphs: [
            "We deliver in Mauritius. We'll arrange the delivery date and time with you in the order chat. Please make sure someone is available at the agreed time.",
          ],
        },
        {
          heading: "Cancellation",
          paragraphs: [
            "If you want to cancel before delivery, tell us in the order chat as soon as possible.",
            "We may cancel an order, for example if a QR payment isn't received within a reasonable time, if we can't reach you to arrange delivery, or if an item turns out to be unavailable. We'll let you know by email, and any amount already paid for a cancelled order is refunded.",
          ],
        },
        {
          heading: "All sales are final",
          paragraphs: ["We don't accept returns or exchanges. Please read our Returns policy before ordering."],
        },
        {
          heading: "Your account",
          paragraphs: ["If you create an account, keep your password private. You're responsible for orders placed with your account."],
        },
        {
          heading: "Applicable law",
          paragraphs: ["These terms are governed by the laws of the Republic of Mauritius."],
        },
      ],
    },
    returns: {
      title: "Returns policy",
      intro: "All sales are final: we don't accept returns or exchanges, and we don't refund delivered orders.",
      sections: [
        {
          heading: "Why",
          paragraphs: [
            "Every piece is a unique second-hand item that we select, photograph and measure by hand, so we can't take items back.",
          ],
        },
        {
          heading: "Before you order",
          paragraphs: [
            "Please look at all the photos and check the size, the measurements (taken flat, in centimetres), the fit notes and the condition. Compare the measurements with a similar piece you own.",
            "Not sure? Contact us before ordering, using the details on our Contact page. We're happy to help.",
          ],
        },
        {
          heading: "When your order arrives",
          paragraphs: [
            "Please check your items. If you received a different item from the one you ordered, tell us in the order chat on the same day and we'll sort it out.",
          ],
        },
        {
          heading: "Cancelled orders",
          paragraphs: ["If we cancel an order, any amount you already paid for it is refunded."],
        },
      ],
    },
  },
  fr: {
    privacy: {
      title: "Politique de confidentialité",
      intro:
        "Nouvo Look vend des vêtements femme de seconde main en ligne à Maurice. Cette page explique quelles informations personnelles nous recueillons, pourquoi, et quels sont vos choix. Nous respectons la loi mauricienne sur la protection des données (Data Protection Act 2017).",
      sections: [
        {
          heading: "Ce que nous recueillons",
          paragraphs: [
            "Lorsque vous passez une commande : votre nom, votre numéro de téléphone, votre adresse e-mail, votre adresse de livraison et, si vous choisissez de l'ajouter, un repère sur la carte indiquant votre position. Nous conservons aussi les détails de la commande (articles, prix, mode de paiement et dates).",
            "Lorsque vous utilisez la discussion de commande : les messages que vous et nous écrivons.",
            "Si vous créez un compte : votre nom, votre adresse e-mail, votre numéro de téléphone (facultatif) et votre mot de passe. Les mots de passe sont enregistrés sous une forme brouillée que personne, nous compris, ne peut lire.",
            "Informations techniques : notre serveur conserve de courts journaux techniques (adresse IP, type de navigateur) pour assurer la sécurité et le bon fonctionnement du site.",
          ],
        },
        {
          heading: "Pourquoi nous les utilisons",
          paragraphs: [
            "Pour traiter et livrer votre commande, vous contacter à son sujet (par e-mail, dans la discussion de commande, par téléphone ou WhatsApp), tenir les registres de ventes nécessaires à notre comptabilité et protéger le site contre les abus.",
            "Nous utilisons vos informations parce qu'elles sont nécessaires à l'exécution de votre commande, parce que la loi nous oblige à conserver certains registres, et pour notre intérêt légitime à assurer la sécurité de la boutique.",
          ],
        },
        {
          heading: "Ce que nous ne faisons pas",
          paragraphs: [
            "Nous ne vendons ni ne louons vos informations. Nous n'utilisons pas de cookies publicitaires ou de suivi et nous n'envoyons pas d'e-mails publicitaires. Les e-mails que vous recevez concernent votre commande, votre compte ou vos messages.",
          ],
        },
        {
          heading: "Avec qui nous les partageons",
          paragraphs: [
            "Uniquement ce qui est nécessaire : avec la personne qui livre votre commande, avec les entreprises qui hébergent le site et envoient nos e-mails pour notre compte, et avec les autorités lorsque la loi l'exige.",
          ],
        },
        {
          heading: "Cookies",
          paragraphs: [
            "Nous utilisons uniquement les cookies nécessaires au fonctionnement de la boutique : pour garder votre session ouverte, mémoriser votre panier et votre langue. Vous pouvez bloquer les cookies dans votre navigateur, mais votre panier et votre connexion ne fonctionneront plus.",
          ],
        },
        {
          heading: "Durée de conservation",
          paragraphs: [
            "Les registres de commandes et de ventes sont conservés aussi longtemps que nécessaire pour notre comptabilité et nos obligations légales. Les informations de compte sont conservées jusqu'à ce que vous demandiez la suppression de votre compte. Les liens de réinitialisation de mot de passe expirent au bout d'une heure.",
          ],
        },
        {
          heading: "Sécurité",
          paragraphs: [
            "Le site utilise une connexion chiffrée, les mots de passe ne sont jamais enregistrés sous forme lisible, et seule la propriétaire de la boutique a accès aux commandes et aux messages.",
          ],
        },
        {
          heading: "Vos droits",
          paragraphs: [
            "Vous pouvez demander à consulter les informations que nous détenons sur vous, à les corriger ou à les supprimer (sauf si nous devons les conserver, par exemple pour notre comptabilité). Vous pouvez aussi vous opposer à leur utilisation. Contactez-nous grâce aux coordonnées de notre page Contact.",
            "Si notre réponse ne vous satisfait pas, vous pouvez déposer une plainte auprès du Data Protection Office de Maurice.",
          ],
        },
        {
          heading: "Modifications",
          paragraphs: ["Nous pouvons mettre à jour cette politique. La date en haut de la page indique la dernière version."],
        },
      ],
    },
    terms: {
      title: "Conditions de vente",
      intro: "Ces conditions s'appliquent à toute commande passée sur Nouvo Look. En passant commande, vous les acceptez.",
      sections: [
        {
          heading: "Nos articles",
          paragraphs: [
            "Nous vendons des vêtements et accessoires de seconde main. Chaque article est unique : il n'en existe qu'un seul exemplaire.",
            "Chaque article est décrit le plus honnêtement possible, avec des photos, les tailles, les mesures et son état : Neuf avec étiquette, Comme neuf, Bon état ou État correct. Quelques signes d'usure sont normaux pour des articles de seconde main et sont indiqués dans la description.",
          ],
        },
        {
          heading: "Prix",
          paragraphs: [
            "Les prix sont en roupies mauriciennes (Rs). Des frais de livraison fixes s'ajoutent à chaque commande et sont affichés avant la confirmation. Le prix affiché au moment de confirmer est celui que vous payez.",
          ],
        },
        {
          heading: "Commandes",
          paragraphs: [
            "Lorsque vous confirmez votre commande, les articles vous sont réservés et ne sont plus disponibles pour les autres clientes. Vous recevez un e-mail de confirmation avec un lien privé vers la page de votre commande, où vous pouvez suivre son état et discuter avec nous.",
          ],
        },
        {
          heading: "Paiement",
          paragraphs: [
            "Payer par QR : scannez notre code QR avec votre application bancaire et payez exactement le montant indiqué. Nous confirmons votre paiement manuellement.",
            "Payer à la livraison : payez en espèces à la réception de votre commande.",
          ],
        },
        {
          heading: "Livraison",
          paragraphs: [
            "Nous livrons à Maurice. Nous convenons avec vous de la date et de l'heure de livraison dans la discussion de commande. Merci de vous assurer que quelqu'un est disponible à l'heure convenue.",
          ],
        },
        {
          heading: "Annulation",
          paragraphs: [
            "Si vous souhaitez annuler avant la livraison, prévenez-nous au plus vite dans la discussion de commande.",
            "Nous pouvons annuler une commande, par exemple si un paiement par QR n'est pas reçu dans un délai raisonnable, si nous ne parvenons pas à vous joindre pour organiser la livraison, ou si un article s'avère indisponible. Nous vous prévenons par e-mail et tout montant déjà payé pour une commande annulée est remboursé.",
          ],
        },
        {
          heading: "Toutes les ventes sont définitives",
          paragraphs: ["Nous n'acceptons ni retours ni échanges. Merci de lire notre politique de retour avant de commander."],
        },
        {
          heading: "Votre compte",
          paragraphs: ["Si vous créez un compte, gardez votre mot de passe confidentiel. Vous êtes responsable des commandes passées avec votre compte."],
        },
        {
          heading: "Droit applicable",
          paragraphs: ["Ces conditions sont régies par les lois de la République de Maurice."],
        },
      ],
    },
    returns: {
      title: "Politique de retour",
      intro: "Toutes les ventes sont définitives : nous n'acceptons ni retours ni échanges, et les commandes livrées ne sont pas remboursées.",
      sections: [
        {
          heading: "Pourquoi",
          paragraphs: [
            "Chaque pièce est un article de seconde main unique, que nous sélectionnons, photographions et mesurons à la main : nous ne pouvons donc pas reprendre les articles.",
          ],
        },
        {
          heading: "Avant de commander",
          paragraphs: [
            "Regardez bien toutes les photos et vérifiez la taille, les mesures (prises à plat, en centimètres), les indications de coupe et l'état. Comparez les mesures avec une pièce similaire que vous possédez.",
            "Un doute ? Contactez-nous avant de commander grâce aux coordonnées de notre page Contact. Nous serons ravies de vous aider.",
          ],
        },
        {
          heading: "À la réception de votre commande",
          paragraphs: [
            "Vérifiez vos articles. Si vous avez reçu un article différent de celui commandé, prévenez-nous dans la discussion de commande le jour même et nous trouverons une solution.",
          ],
        },
        {
          heading: "Commandes annulées",
          paragraphs: ["Si nous annulons une commande, tout montant déjà payé pour celle-ci est remboursé."],
        },
      ],
    },
  },
};
