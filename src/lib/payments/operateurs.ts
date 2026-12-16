/** Opérateurs affichés comme indisponibles pour un pays (non testés ou en panne côté opérateur). */
const INDISPONIBLES: Record<string, RegExp[]> = {
  CD: [/vodacom/i],
};

export function operateurIndisponible(countryCode: string, ...libelles: string[]): boolean {
  const regles = INDISPONIBLES[countryCode.toUpperCase()] ?? [];
  return libelles.some((l) => regles.some((r) => r.test(l)));
}
