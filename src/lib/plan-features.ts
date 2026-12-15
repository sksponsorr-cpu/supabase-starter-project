/** Avantages affichés par formule (identifiant product_prices). */
export type Avantage = { titre: string; sous?: string; bientot?: boolean };

export const AVANTAGES: Record<string, Avantage[]> = {
  base: [
    { titre: "110 crédits par mois" },
    { titre: "Veo 3.1 : 8 crédits par vidéo, quelle que soit la durée (4, 6 ou 8 s), en 720p" },
    { titre: "Grok Imagine : 19 crédits pour une vidéo de 30 s en 720p" },
    { titre: "Grok Imagine : 11 crédits pour une vidéo de 30 s en 480p" },
    { titre: "22 vidéos" },
    { titre: "Modèles : Grok Imagine, Seedance 2.0, Seedance 2.5, Veo 3.1, Google Omni" },
    { titre: "Clonage vidéo", bientot: true },
    { titre: "Avatar AI" },
    { titre: "ChatGPT", bientot: true },
    { titre: "Claude AI", bientot: true },
    { titre: "Mode vendeur : Image", sous: "Cloner une publicité, perruque portée, habiller un mannequin, produit en main" },
    { titre: "Mode vendeur : Vidéo", sous: "Publicité UGC dynamique, pub voix off, clonage vidéo, rejouer une pub, changer le produit", bientot: true },
  ],
  plus: [
    { titre: "400 crédits payés + 50 crédits offerts chaque mois" },
    { titre: "Veo 3.1 : 8 crédits par vidéo, quelle que soit la durée (4, 6 ou 8 s), en 720p" },
    { titre: "Grok Imagine : 19 crédits pour une vidéo de 30 s en 720p" },
    { titre: "Grok Imagine : 11 crédits pour une vidéo de 30 s en 480p" },
    { titre: "Environ 90 vidéos" },
    { titre: "Modèles : Grok Imagine, Seedance 2.0, Seedance 2.5, Veo 3.1, Google Omni" },
    { titre: "Vidéo 1080p, générations prioritaires" },
    { titre: "Clonage vidéo", bientot: true },
    { titre: "Avatar AI" },
    { titre: "ChatGPT GPT 6 Astra", bientot: true },
    { titre: "Claude AI", bientot: true },
    { titre: "Paiement par Mobile Money ou carte bancaire" },
    { titre: "Mode vendeur : Image", sous: "Cloner une publicité, perruque portée, habiller un mannequin, produit en main" },
    { titre: "Mode vendeur : Vidéo", sous: "Publicité UGC dynamique, pub voix off, clonage vidéo, rejouer une pub, changer le produit", bientot: true },
  ],
};
