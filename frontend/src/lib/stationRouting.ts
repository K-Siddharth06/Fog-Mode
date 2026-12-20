import stationsData from "../data/stations.json";

export interface StationRecord {
  readonly name: string;
  readonly code: string;
  readonly city: string;
  readonly state: string;
  readonly lat: number;
  readonly lng: number;
  readonly popular: boolean;
}

export interface TransferCandidate {
  readonly station: StationRecord;
  readonly leg1Km: number;
  readonly leg2Km: number;
  readonly directKm: number;
  readonly detourKm: number;
  readonly detourRatio: number;
  readonly isSensible: boolean;
}

export const ALL_STATIONS: readonly StationRecord[] =
  stationsData as readonly StationRecord[];

const STATION_BY_CODE = new Map<string, StationRecord>(
  ALL_STATIONS.map((station) => [station.code.toUpperCase(), station])
);

const STATION_ALIASES: Readonly<Record<string, string>> = {
  "bengaluru city": "SBC",
  bengaluru: "SBC",
  "yesvantpur junction": "YPR",
  mysuru: "MYS",
  hassan: "HAS",
  "hubballi junction": "UBL",
  "coimbatore junction": "CBE",
  "ernakulam junction": "ERS",
};

export function findStation(queryOrCode: string): StationRecord | null {
  const normalized = queryOrCode.trim().toLowerCase();
  if (!normalized) return null;

  const direct = STATION_BY_CODE.get(normalized.toUpperCase());
  if (direct) return direct;

  const aliasCode = STATION_ALIASES[normalized];
  if (aliasCode) {
    const aliased = STATION_BY_CODE.get(aliasCode);
    if (aliased) return aliased;
  }

  return (
    ALL_STATIONS.find(
      (station) =>
        station.name.toLowerCase() === normalized ||
        station.city.toLowerCase() === normalized
    ) ?? null
  );
}

export function searchStations(query: string): StationRecord[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [...ALL_STATIONS];

  return ALL_STATIONS.filter(
    (station) =>
      station.code.toLowerCase().includes(normalized) ||
      station.name.toLowerCase().includes(normalized) ||
      station.city.toLowerCase().includes(normalized) ||
      station.state.toLowerCase().includes(normalized)
  );
}

export function haversineKm(
  a: Pick<StationRecord, "lat" | "lng">,
  b: Pick<StationRecord, "lat" | "lng">
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinHalfLat = Math.sin(dLat / 2);
  const sinHalfLng = Math.sin(dLng / 2);
  const h =
    sinHalfLat * sinHalfLat +
    Math.cos(lat1) * Math.cos(lat2) * sinHalfLng * sinHalfLng;

  return 2 * earthRadiusKm * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
}

export function suggestTransfers(
  originInput: string,
  destinationInput: string,
  limit = 6,
  maxDetourRatio = 1.6
): TransferCandidate[] {
  const origin = findStation(originInput);
  const destination = findStation(destinationInput);
  if (!origin || !destination) return [];

  const directKm = Math.max(haversineKm(origin, destination), 1);

  return ALL_STATIONS.filter(
    (station) =>
      station.code !== origin.code && station.code !== destination.code
  )
    .map((station) => {
      const leg1Km = haversineKm(origin, station);
      const leg2Km = haversineKm(station, destination);
      const totalKm = leg1Km + leg2Km;
      const detourKm = totalKm - directKm;
      const detourRatio = totalKm / directKm;

      return {
        station,
        leg1Km,
        leg2Km,
        directKm,
        detourKm,
        detourRatio,
        isSensible: detourRatio <= maxDetourRatio,
      };
    })
    .sort((a, b) => {
      const aPenalty = a.isSensible ? 0 : 10_000;
      const bPenalty = b.isSensible ? 0 : 10_000;
      const aBonus = a.station.popular ? 15 : 0;
      const bBonus = b.station.popular ? 15 : 0;
      return a.detourKm + aPenalty - aBonus - (b.detourKm + bPenalty - bBonus);
    })
    .slice(0, Math.max(0, limit));
}