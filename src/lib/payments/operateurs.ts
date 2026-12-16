/** Opérateurs affichés comme indisponibles pour un pays (non testés ou en panne côté opérateur). */
const INDISPONIBLES: Record<string, RegExp[]> = {
  CD: [/vodacom/i],
};

export function operateurIndisponible(countryCode: string, ...libelles: string[]): boolean {
  const regles = INDISPONIBLES[countryCode.toUpperCase()] ?? [];
  return libelles.some((l) => regles.some((r) => r.test(l)));
}

/**
 * Frais de l'opérateur ajoutés au montant payé par le client (en %).
 * Taux constaté sur les demandes de paiement (confirmation de 30 086 CDF pour 28 790 CDF affichés).
 * À confirmer auprès de FlashPay : modifier cette valeur si le taux change.
 */
export const FRAIS_OPERATEUR_PERCENT = 4.5;

/** Ajoute les frais de l'opérateur au montant affiché. */
export function montantAvecFraisOperateur(montant: number): { frais: number; total: number } {
  const frais = Math.round((montant * FRAIS_OPERATEUR_PERCENT) / 100);
  return { frais, total: montant + frais };
}
