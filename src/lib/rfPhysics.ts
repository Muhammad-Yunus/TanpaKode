import type { RfClutterType, RfSite } from '../types/tanpakode.ts';

export type PropagationModel = 'COST231_HATA' | 'FSPL';

export type SignalQualityTier =
  | 'Excellent'
  | 'Good'
  | 'Fair'
  | 'Poor'
  | 'No Service';

export interface RfPointEvaluation {
  bestSite: RfSite | null;
  rsrpDbm: number;
  pathLossDb: number;
  distanceKm: number;
  azimuthDeltaDeg: number;
  effectiveEirpDbm: number;
  tier: SignalQualityTier;
  colorHex: string;
}

export interface FresnelLinkAnalysis {
  distanceKm: number;
  bearingABDeg: number;
  fsplDb: number;
  eirpADbm: number;
  rxLevelAtBDbm: number;
  firstFresnelRadiusM: number;
  linkMarginDb: number;
  frequencyGhz: number;
}

const EARTH_RADIUS_KM = 6371.0;

export function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function toDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.max(0.02, EARTH_RADIUS_KM * c);
}

export function bearingDegrees(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const y = Math.sin(toRad(lon2 - lon1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.cos(toRad(lon2 - lon1));
  const brng = toDeg(Math.atan2(y, x));
  return (brng + 360) % 360;
}

export function angularDeltaDeg(a: number, b: number): number {
  let diff = ((b - a + 540) % 360) - 180;
  return Math.abs(diff);
}

/**
 * 3GPP TR 36.814 Horizontal Antenna Pattern Attenuation:
 * A(theta) = -min(12 * (theta / theta_3dB)^2, A_m), where A_m = 25 dB
 * For omnidirectional (beamwidth >= 350), attenuation = 0 dB.
 */
export function sectorAntennaGainDb(
  site: Pick<RfSite, 'antennaGainDbi' | 'azimuthDeg' | 'beamwidthDeg'>,
  bearingToPointDeg: number
): { gainDbi: number; azimuthDeltaDeg: number } {
  const delta = angularDeltaDeg(site.azimuthDeg, bearingToPointDeg);
  if (site.beamwidthDeg >= 350) {
    return { gainDbi: site.antennaGainDbi, azimuthDeltaDeg: delta };
  }
  const beamwidth = Math.max(15, site.beamwidthDeg);
  const attenuation = Math.min(12 * Math.pow(delta / beamwidth, 2), 25);
  return {
    gainDbi: site.antennaGainDbi - attenuation,
    azimuthDeltaDeg: delta,
  };
}

/**
 * Free-Space Path Loss (FSPL):
 * L_fspl = 32.44 + 20 * log10(f_MHz) + 20 * log10(d_km)
 */
export function calculateFsplDb(freqMhz: number, distanceKm: number): number {
  const d = Math.max(0.02, distanceKm);
  const f = Math.max(100, freqMhz);
  return 32.44 + 20 * Math.log10(f) + 20 * Math.log10(d);
}

/**
 * COST-231 Hata Propagation Model (extended Okumura-Hata for 150 MHz - 3500 MHz)
 */
export function calculateCost231HataDb(
  freqMhz: number,
  distanceKm: number,
  hbM: number,
  hmM: number = 1.5,
  clutter: RfClutterType = 'Urban'
): number {
  const d = Math.max(0.05, distanceKm);
  const f = Math.max(150, freqMhz);
  const hb = Math.max(10, Math.min(200, hbM));
  const hm = Math.max(1, Math.min(10, hmM));

  // Mobile antenna height correction factor for medium/small city
  const logF = Math.log10(f);
  const aHm = (1.1 * logF - 0.7) * hm - (1.56 * logF - 0.8);

  const cM = clutter === 'Urban' ? 3.0 : 0.0;

  let pathLoss =
    46.3 +
    33.9 * logF -
    13.82 * Math.log10(hb) -
    aHm +
    (44.9 - 6.55 * Math.log10(hb)) * Math.log10(d) +
    cM;

  if (clutter === 'Suburban') {
    const subCorr = 2 * Math.pow(Math.log10(f / 28), 2) + 5.4;
    pathLoss -= subCorr;
  } else if (clutter === 'Rural') {
    const ruralCorr = 4.78 * Math.pow(logF, 2) - 18.33 * logF + 40.94;
    pathLoss -= ruralCorr;
  }

  return Math.max(calculateFsplDb(f, d), pathLoss);
}

export function classifyRsrp(rsrpDbm: number): {
  tier: SignalQualityTier;
  colorHex: string;
} {
  if (rsrpDbm >= -80) {
    return { tier: 'Excellent', colorHex: '#16A34A' };
  }
  if (rsrpDbm >= -90) {
    return { tier: 'Good', colorHex: '#65A30D' };
  }
  if (rsrpDbm >= -100) {
    return { tier: 'Fair', colorHex: '#EAB308' };
  }
  if (rsrpDbm >= -110) {
    return { tier: 'Poor', colorHex: '#F97316' };
  }
  return { tier: 'No Service', colorHex: '#DC2626' };
}

export function evaluateSignalAtPoint(
  lat: number,
  lng: number,
  sites: RfSite[],
  model: PropagationModel = 'COST231_HATA'
): RfPointEvaluation {
  const activeSites = sites.filter((s) => s.status !== 'Planned');
  if (activeSites.length === 0) {
    return {
      bestSite: null,
      rsrpDbm: -130,
      pathLossDb: 0,
      distanceKm: 0,
      azimuthDeltaDeg: 0,
      effectiveEirpDbm: 0,
      tier: 'No Service',
      colorHex: '#DC2626',
    };
  }

  let bestEval: RfPointEvaluation | null = null;

  for (const site of activeSites) {
    const distanceKm = haversineDistanceKm(
      site.latitude,
      site.longitude,
      lat,
      lng
    );
    const brng = bearingDegrees(site.latitude, site.longitude, lat, lng);
    const { gainDbi, azimuthDeltaDeg: azDelta } = sectorAntennaGainDb(
      site,
      brng
    );

    const effectiveEirpDbm = site.txPowerDbm + gainDbi - site.cableLossDb;
    const pathLossDb =
      model === 'FSPL'
        ? calculateFsplDb(site.frequencyMhz, distanceKm)
        : calculateCost231HataDb(
            site.frequencyMhz,
            distanceKm,
            site.antennaHeightM,
            1.5,
            site.clutterType
          );

    // RSRP approximation from total channel EIRP (subcarrier allocation ~18 dB offset for LTE/5G pilot RS)
    const rsrpDbm = effectiveEirpDbm - pathLossDb - 12;

    if (!bestEval || rsrpDbm > bestEval.rsrpDbm) {
      const { tier, colorHex } = classifyRsrp(rsrpDbm);
      bestEval = {
        bestSite: site,
        rsrpDbm,
        pathLossDb,
        distanceKm,
        azimuthDeltaDeg: azDelta,
        effectiveEirpDbm,
        tier,
        colorHex,
      };
    }
  }

  return bestEval!;
}

/**
 * Computes Point-to-Point Fresnel Zone & Link Budget between two RF sites
 * First Fresnel Radius at midpoint: r1 = 17.32 * sqrt(d_total_km / (4 * f_GHz))
 */
export function calculateFresnelLink(
  siteA: RfSite,
  siteB: RfSite
): FresnelLinkAnalysis {
  const distanceKm = haversineDistanceKm(
    siteA.latitude,
    siteA.longitude,
    siteB.latitude,
    siteB.longitude
  );
  const bearingABDeg = bearingDegrees(
    siteA.latitude,
    siteA.longitude,
    siteB.latitude,
    siteB.longitude
  );
  const avgFreqMhz = (siteA.frequencyMhz + siteB.frequencyMhz) / 2;
  const frequencyGhz = avgFreqMhz / 1000;
  const fsplDb = calculateFsplDb(avgFreqMhz, distanceKm);
  const eirpADbm = siteA.txPowerDbm + siteA.antennaGainDbi - siteA.cableLossDb;
  const rxLevelAtBDbm = eirpADbm - fsplDb + siteB.antennaGainDbi - siteB.cableLossDb;
  const firstFresnelRadiusM =
    17.32 * Math.sqrt(distanceKm / (4 * Math.max(0.1, frequencyGhz)));
  const receiverSensitivityDbm = -95;
  const linkMarginDb = rxLevelAtBDbm - receiverSensitivityDbm;

  return {
    distanceKm,
    bearingABDeg,
    fsplDb,
    eirpADbm,
    rxLevelAtBDbm,
    firstFresnelRadiusM,
    linkMarginDb,
    frequencyGhz,
  };
}
