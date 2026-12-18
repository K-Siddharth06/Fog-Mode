import type { TimetableService } from "@fog-mode/shared";

export const DEMO_TIMETABLE_LABEL =
  "DEMO_SIMULATED — Fictional Winter Rail Timetable Fixture";

/**
 * Reference `leg2.scheduledTime` anchors for demo journeys whose connecting
 * service ID does not appear verbatim in `DEMO_TIMETABLE` (e.g. Indian corridor
 * demo FM-165 -> FM-268 generated relative to wall-clock time).
 */
export const DEMO_LEG2_TIMETABLE_ANCHORS: Readonly<Record<string, string>> = {
  "FM-268": "2026-12-17T06:51:00+05:30"
};

/**
 * Pure helper that shifts all timetable departure/arrival timestamps by a
 * fixed millisecond offset without mutating the source array.
 */
export function shiftTimetableByOffset(
  timetable: readonly TimetableService[],
  offsetMs: number
): readonly TimetableService[] {
  if (offsetMs === 0) {
    return timetable;
  }
  return timetable.map((service) => ({
    ...service,
    scheduledDeparture: new Date(Date.parse(service.scheduledDeparture) + offsetMs).toISOString(),
    scheduledArrival: new Date(Date.parse(service.scheduledArrival) + offsetMs).toISOString()
  }));
}

/**
 * Pure helper that shifts all timetable departure/arrival timestamps by a
 * constant offset (`targetNowIso - referenceNowIso`) so demo fixtures can be
 * aligned to the current clock without mutating `DEMO_TIMETABLE`.
 */
export function rebaseTimetableToNow(
  timetable: readonly TimetableService[],
  referenceNowIso: string,
  targetNowIso: string
): readonly TimetableService[] {
  const refMs = Date.parse(referenceNowIso);
  const targetMs = Date.parse(targetNowIso);
  if (!Number.isFinite(refMs) || !Number.isFinite(targetMs)) {
    throw new Error("rebaseTimetableToNow requires valid ISO timestamps.");
  }
  return shiftTimetableByOffset(timetable, targetMs - refMs);
}

/**
 * Fictional timetable fixture for Milestone 2/3 deterministic connection lookup.
 * Every service is explicitly tagged `dataMode: "DEMO_SIMULATED"`.
 */
export const DEMO_TIMETABLE: readonly TimetableService[] = [
  {
    serviceId: "FM-204",
    lineName: "Northpine Regional",
    origin: "Frostwick Junction",
    destination: "Northpine Terminal",
    scheduledDeparture: "2026-12-17T08:50:00Z",
    scheduledArrival: "2026-12-17T09:35:00Z",
    platform: "2",
    dataMode: "DEMO_SIMULATED"
  },
  {
    serviceId: "FM-206",
    lineName: "Northpine Regional",
    origin: "Frostwick Junction",
    destination: "Northpine Terminal",
    scheduledDeparture: "2026-12-17T09:18:00Z",
    scheduledArrival: "2026-12-17T10:03:00Z",
    platform: "2",
    dataMode: "DEMO_SIMULATED"
  },
  {
    serviceId: "FM-208",
    lineName: "Northpine Regional",
    origin: "Frostwick Junction",
    destination: "Northpine Terminal",
    scheduledDeparture: "2026-12-17T09:29:00Z",
    scheduledArrival: "2026-12-17T10:14:00Z",
    platform: "4",
    dataMode: "DEMO_SIMULATED"
  },
  {
    serviceId: "FM-210",
    lineName: "Northpine Regional",
    origin: "Frostwick Junction",
    destination: "Northpine Terminal",
    scheduledDeparture: "2026-12-17T09:50:00Z",
    scheduledArrival: "2026-12-17T10:35:00Z",
    platform: "4",
    dataMode: "DEMO_SIMULATED"
  },
  {
    serviceId: "FM-212",
    lineName: "Northpine Regional",
    origin: "Frostwick Junction",
    destination: "Northpine Terminal",
    scheduledDeparture: "2026-12-17T10:30:00Z",
    scheduledArrival: "2026-12-17T11:15:00Z",
    platform: "5",
    dataMode: "DEMO_SIMULATED"
  },
  {
    serviceId: "FM-214",
    lineName: "Northpine Regional",
    origin: "Frostwick Junction",
    destination: "Northpine Terminal",
    scheduledDeparture: "2026-12-17T10:55:00Z",
    scheduledArrival: "2026-12-17T11:40:00Z",
    platform: "3",
    dataMode: "DEMO_SIMULATED"
  },
  {
    serviceId: "FM-216",
    lineName: "Northpine Regional",
    origin: "Frostwick Junction",
    destination: "Northpine Terminal",
    scheduledDeparture: "2026-12-17T11:46:00Z",
    scheduledArrival: "2026-12-17T12:31:00Z",
    platform: "4",
    dataMode: "DEMO_SIMULATED"
  },
  {
    serviceId: "FM-218",
    lineName: "Northpine Regional",
    origin: "Frostwick Junction",
    destination: "Northpine Terminal",
    scheduledDeparture: "2026-12-17T12:15:00Z",
    scheduledArrival: "2026-12-17T13:00:00Z",
    platform: "2",
    dataMode: "DEMO_SIMULATED"
  },
  {
    serviceId: "FM-299",
    lineName: "Snowcap Last Shuttle",
    origin: "Frostwick Junction",
    destination: "Snowcap Ridge",
    scheduledDeparture: "2026-12-17T23:20:00Z",
    scheduledArrival: "2026-12-17T23:55:00Z",
    platform: "2",
    dataMode: "DEMO_SIMULATED"
  },
  {
    serviceId: "FM-272",
    lineName: "Western Ghats Express (Next Service)",
    origin: "Mysuru Junction",
    destination: "Mangaluru Central",
    scheduledDeparture: "2026-12-17T07:20:00+05:30",
    scheduledArrival: "2026-12-17T13:45:00+05:30",
    platform: "2",
    dataMode: "DEMO_SIMULATED"
  },
  {
    serviceId: "FM-274",
    lineName: "Karavali Winter Special",
    origin: "Mysuru Junction",
    destination: "Mangaluru Central",
    scheduledDeparture: "2026-12-17T08:35:00+05:30",
    scheduledArrival: "2026-12-17T14:55:00+05:30",
    platform: "3",
    dataMode: "DEMO_SIMULATED"
  },
  {
    serviceId: "FM-276",
    lineName: "Malabar Coastal Express",
    origin: "Mysuru Junction",
    destination: "Mangaluru Central",
    scheduledDeparture: "2026-12-17T10:15:00+05:30",
    scheduledArrival: "2026-12-17T16:40:00+05:30",
    platform: "2",
    dataMode: "DEMO_SIMULATED"
  }
];
