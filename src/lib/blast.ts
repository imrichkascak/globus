// Orientačné rozmery jadrového výbuchu (vzdušný výbuch) a schematické
// zobrazenie zón na glóbuse.

export const EARTH_RADIUS_KM = 6371;

/**
 * Reálne polomery zón sú na glóbuse sub-pixel (4 km ≈ 0,0006 jednotky),
 * preto sa zóny kreslia schematicky zväčšené — v karte sa ukazujú skutočné km.
 */
export const BLAST_EXAGGERATION = 80;

export const YIELDS_KT = [15, 100, 1000] as const;
export const DEFAULT_YIELD_KT = 100;
export const MAX_BLASTS = 6;
/** Poznámka v karte výbuchu (reálne km vs. schematické zobrazenie). */
export const DEFAULT_BLAST_NOTE = `Polomery sú orientačné (vzdušný výbuch), na glóbuse schematicky ×${BLAST_EXAGGERATION}.`;

export type BlastZones = {
  /** polomer ohnivej gule (km) */
  fireballKm: number;
  /** rázová vlna 20 psi — úplná deštrukcia budov */
  psi20Km: number;
  /** 5 psi — väčšina obytných budov ťažko poškodená */
  psi5Km: number;
  /** 1 psi — rozbité okná */
  psi1Km: number;
};

/**
 * Polomery zón z nálože v kilotonách.
 * Tlakové zóny škálujú ~ Y^(1/3); ohnivá guľa rastie o čosi rýchlejšie (~ Y^0,46).
 */
export function blastZones(yieldKt: number): BlastZones {
  const c = Math.cbrt(yieldKt);
  return {
    fireballKm: 0.05 * Math.pow(yieldKt, 0.463),
    psi20Km: 0.22 * c,
    psi5Km: 0.7 * c,
    psi1Km: 2.2 * c,
  };
}

/** Uhlový polomer (radiány) pre kreslenie na guli — so schematickým zväčšením. */
export function angularRadius(km: number, exaggeration = BLAST_EXAGGERATION): number {
  return (km * exaggeration) / EARTH_RADIUS_KM;
}

/** "15 kt" / "1 Mt" */
export function formatYield(kt: number): string {
  if (kt >= 1000) {
    const mt = kt / 1000;
    return `${Number.isInteger(mt) ? mt : mt.toFixed(1)} Mt`;
  }
  return `${kt} kt`;
}

/** "0,42 km" — slovenské formátovanie, rozumný počet číslic podľa veľkosti. */
export function formatKm(km: number): string {
  const digits = km >= 10 ? 0 : km >= 1 ? 1 : 2;
  return `${new Intl.NumberFormat("sk-SK", { maximumFractionDigits: digits }).format(km)} km`;
}
