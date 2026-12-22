// Rozmery jadrového výbuchu podľa publikovaných škálovacích vzorcov a schematické
// zobrazenie zón na glóbuse.
//
// Zdroje:
//  - vzdušný výbuch v optimálnej výške: OTA 1979 (Table 3) škálované odmocninou
//    z nálože (1 kt koeficienty = 1 Mt hodnota / 10); výška výbuchu ≈ 240 m × Y^(1/3)
//  - povrchový výbuch: Kinney-Graham (polovičná nálož, odraz od zeme); blízky tlak
//    je vyšší (viac než vzdušný), ale ďaleký dosah 5/1 psi je menší
//  - ohnivá guľa: Glasstone & Dolan §2.127, R ≈ 0,0677 × Y^0,4 km (vzdušný)
//  - tepelné žiarenie (3. st. popáleniny): vyhladený mocninový fit na tabuľkové
//    hodnoty (Glasstone & Dolan §7.96, jasný deň)

export const EARTH_RADIUS_KM = 6371;

/**
 * Reálne polomery zón sú na glóbuse sub-pixel (4 km ≈ 0,0006 jednotky),
 * preto sa zóny kreslia schematicky zväčšené — v karte sa ukazujú skutočné km.
 */
export const BLAST_EXAGGERATION = 80;

export const YIELDS_KT = [15, 100, 1000] as const;
export const DEFAULT_YIELD_KT = 100;
export const DEFAULT_BURST: BurstType = "air";
export const MAX_BLASTS = 6;

/** Vzdušný výbuch v optimálnej výške vs. kontaktný (povrchový) výbuch. */
export type BurstType = "air" | "surface";

/**
 * Ťap vs. dvojtap na glóbuse: jednoduchý ťap sa odpáli až po TAP_SETTLE_MS,
 * aby ho druhé ťapnutie do TAP_WINDOW_MS stihlo zrušiť. Rovnaké okno (300 ms,
 * rovnako ako Android double-tap timeout) = žiadne prekrytie, kde by vznikla
 * 1× aj 2× bomba.
 */
export const TAP_WINDOW_MS = 300;
export const TAP_SETTLE_MS = 300;
export const TAP_MAX_DIST_PX = 28;

/** Je ťap na (x, y) v čase `now` dvojklik/dvojtap po predchádzajúcom ťape `last`? */
export function isDoubleTap(
  last: { t: number; x: number; y: number } | null,
  now: number,
  x: number,
  y: number,
): boolean {
  if (!last) return false;
  return now - last.t < TAP_WINDOW_MS && Math.hypot(x - last.x, y - last.y) < TAP_MAX_DIST_PX;
}

export const BURST_LABELS: Record<BurstType, string> = {
  air: "Vzdušný",
  surface: "Povrchový",
};

type BurstModel = {
  /** koeficienty pre Y^(1/3), polomer v km z 1 kt */
  psi20: number;
  psi5: number;
  psi1: number;
  /** ohnivá guľa: koef × Y^exp */
  fire: number;
  fireExp: number;
  /** 3. st. popáleniny: koef × Y^exp */
  thermal: number;
  thermalExp: number;
  /** optimálna výška výbuchu: koef × Y^(1/3) km (0 = kontakt) */
  height: number;
};

const BURST_MODEL: Record<BurstType, BurstModel> = {
  air: { psi20: 0.129, psi5: 0.69, psi1: 1.85, fire: 0.0677, fireExp: 0.4, thermal: 0.883, thermalExp: 0.32, height: 0.24 },
  surface: { psi20: 0.239, psi5: 0.446, psi1: 1.338, fire: 0.088, fireExp: 0.4, thermal: 0.637, thermalExp: 0.34, height: 0 },
};

export type BlastZones = {
  /** polomer ohnivej gule (km) */
  fireballKm: number;
  /** rázová vlna 20 psi — úplná deštrukcia budov */
  psi20Km: number;
  /** 5 psi — väčšina obytných budov ťažko poškodená */
  psi5Km: number;
  /** 1 psi — rozbité okná */
  psi1Km: number;
  /** 3. st. popáleniny — tepelné žiarenie (jasný deň) */
  thermalKm: number;
};

/**
 * Polomery zón z nálože v kilotonách a typu výbuchu.
 * Tlakové zóny škálujú ~ Y^(1/3); ohnivá guľa ~ Y^0,4; popáleniny ~ Y^0,32–0,34.
 */
export function blastZones(yieldKt: number, burst: BurstType = DEFAULT_BURST): BlastZones {
  const m = BURST_MODEL[burst];
  const c = Math.cbrt(yieldKt);
  return {
    fireballKm: m.fire * Math.pow(yieldKt, m.fireExp),
    psi20Km: m.psi20 * c,
    psi5Km: m.psi5 * c,
    psi1Km: m.psi1 * c,
    thermalKm: m.thermal * Math.pow(yieldKt, m.thermalExp),
  };
}

/** Optimálna výška výbuchu v km (0 pre povrchový výbuch). */
export function blastHeightKm(yieldKt: number, burst: BurstType = DEFAULT_BURST): number {
  return BURST_MODEL[burst].height * Math.cbrt(yieldKt);
}

/** Poznámka v karte výbuchu (model + schematické zobrazenie). */
export function blastNote(burst: BurstType = DEFAULT_BURST): string {
  const what =
    burst === "air"
      ? "vzdušný výbuch v optimálnej výške (OTA 1979)"
      : "povrchový výbuch (Kinney-Graham)";
  return `Polomery sú orientačné — ${what}; na glóbuse schematicky ×${BLAST_EXAGGERATION}.`;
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

/** "592 m" / "1,1 km" — výška výbuchu. */
export function formatHeight(km: number): string {
  if (km <= 0) return "0 m";
  if (km < 1) {
    return `${new Intl.NumberFormat("sk-SK", { maximumFractionDigits: 0 }).format(km * 1000)} m`;
  }
  return formatKm(km);
}
