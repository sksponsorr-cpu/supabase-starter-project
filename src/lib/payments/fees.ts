/**
 * Frais de paiement : ils sont supportés par le marchand, jamais par le client.
 *
 * Le montant affiché au client = le montant réellement prélevé, sans aucun frais ajouté.
 * FlashPay déduit ses frais côté marchand. Ne remettez pas de pourcentage ici :
 * cela ajouterait des frais au prix payé par le client.
 */

/** Pourcentage de frais ajouté au client (0 = aucun). */
export const FEE_PERCENT = 0; // Frais à la charge du marchand : rien n'est ajouté au prix du client.

/** Frais fixes ajoutés, exprimés en devise locale (0 = aucun). */
export const FEE_FIXED_LOCAL = 0;

export type FeeBreakdown = {
  /** Montant converti sans frais. */
  base: number;
  /** Part de frais ajoutée. */
  fee: number;
  /** Total à payer par le client (base + fee). */
  total: number;
};

/**
 * Ajoute les frais au montant converti.
 * @param amount montant converti en devise locale
 * @param zeroDecimal devise sans centimes (XAF, XOF…) → arrondi à l'entier
 */
export function addPaymentFees(amount: number, zeroDecimal: boolean): FeeBreakdown {
  // Devises sans centimes (CDF, XAF, XOF, GNF…) : arrondi supérieur strict.
  // Airtel Money RDC rejette automatiquement tout montant à virgule.
  const round = (v: number) => (zeroDecimal ? Math.ceil(v) : Math.round(v * 100) / 100);
  const base = round(amount);
  const rawFee = base * FEE_PERCENT + FEE_FIXED_LOCAL;
  const fee = round(rawFee);
  return { base, fee, total: round(base + fee) };
}
