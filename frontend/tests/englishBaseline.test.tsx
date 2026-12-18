import type { EvaluateJourneyResponse, JourneyInput, ScenarioPreset, TripRecord } from "@fog-mode/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AppShell } from "../src/components/AppShell";
import { ConnectionPreview } from "../src/components/ConnectionPreview";
import { DesignSpecimen } from "../src/components/DesignSpecimen";
import { JourneyCreatorModal } from "../src/components/JourneyCreatorModal";
import type { TripSessionController } from "../src/hooks/useTripSession";

const BASE_JOURNEY: JourneyInput = {
  userBufferMin: 4,
  leg1: {
    serviceId: "FM-165",
    lineName: "Kaveri Express",
    origin: "Bengaluru City",
    destination: "Mysuru Junction",
    scheduledTime: "2026-12-17T06:30:00+05:30",
    estimatedDelayMin: 3,
    platform: "2"
  },
  leg2: {
    serviceId: "FM-268",
    lineName: "Western Ghats Express",
    origin: "Mysuru Junction",
    destination: "Mangaluru Central",
    scheduledTime: "2026-12-17T06:51:00+05:30",
    estimatedDelayMin: 0,
    platform: "4"
  }
};

const BASE_SCENARIOS: readonly ScenarioPreset[] = [
  {
    id: "clear-morning",
    title: "Clear Morning",
    description: "Fresh telemetry, minor 2-minute delay, and same-platform transfer leave a comfortable margin.",
    expectedState: "SAFE",
    now: "2026-12-17T08:15:00Z",
    lastUpdateAt: "2026-12-17T08:14:00Z",
    journey: BASE_JOURNEY
  }
];

function makeEval(state: "SAFE" | "AT_RISK" | "MISSED"): EvaluateJourneyResponse {
  return {
    state,
    summary:
      state === "SAFE"
        ? "Connection safe (9 min worst-case slack remaining)."
        : state === "MISSED"
          ? "Connection likely missed (-12 min nominal slack after transfer requirement)."
          : "Connection at risk due to stale data uncertainty (worst-case slack -4 min).",
    margins: {
      platformRelation: "different",
      platformBufferMin: 8,
      userBufferMin: 4,
      transferNeededMin: 12,
      predictedArrival1: "2026-12-17T06:33:00+05:30",
      dataAgeMin: state === "AT_RISK" ? 24 : 1,
      uncertaintyMin: state === "AT_RISK" ? 10 : 2,
      slackMin: state === "SAFE" ? 11 : state === "MISSED" ? -12 : 6,
      bestCaseSlackMin: state === "SAFE" ? 13 : state === "MISSED" ? -10 : 16,
      worstCaseSlackMin: state === "SAFE" ? 9 : state === "MISSED" ? -14 : -4
    },
    reasons: [
      {
        code: "TRANSFER_REQUIREMENT",
        title: "Transfer requirement",
        detail: "12 min needed (4 min user buffer + 8 min different platform buffer)."
      },
      {
        code: "LEG1_DELAY",
        title: "Incoming train delay",
        detail: "Leg 1 carries an estimated +3 min delay."
      },
      {
        code: "DATA_UNCERTAINTY",
        title: state === "AT_RISK" ? "Stale telemetry uncertainty" : "Telemetry freshness",
        detail:
          state === "AT_RISK"
            ? "Last update is 24 min old, expanding uncertainty to ±10 min."
            : "Telemetry is 1 min old (baseline ±2 min uncertainty)."
      },
      state === "MISSED"
        ? {
            code: "MISSED_CONNECTION",
            title: "Connection window missed",
            detail: "Nominal slack is -12 min; even best-case slack (-10 min) is <= 0 min."
          }
        : {
            code: "CONNECTION_SLACK",
            title: state === "SAFE" ? "Comfortable margin" : "Tight or uncertain margin",
            detail:
              state === "SAFE"
                ? "Nominal slack is 11 min, leaving 9 min even in the worst-case bound."
                : "Nominal slack is 6 min, but worst-case slack drops to -4 min under ±10 min uncertainty."
          }
    ],
    nextFeasibleService: null,
    dataSource: {
      mode: "DEMO_SIMULATED",
      label: "Simulated Rail Telemetry (Demo Fixture)",
      lastUpdateAt: "2026-12-17T06:01:00+05:30",
      fetchedAt: "2026-12-17T06:25:00+05:30",
      dataAgeMin: state === "AT_RISK" ? 24 : 1,
      isStale: state === "AT_RISK"
    }
  };
}

function makeTrip(state: "SAFE" | "AT_RISK" | "MISSED"): TripRecord {
  return {
    tripId: "trp_base1234",
    journey: BASE_JOURNEY,
    currentDelayMin: 3,
    active: true,
    stateEpoch: 1,
    assessment: makeEval(state),
    createdAt: "2026-12-17T06:20:00+05:30",
    updatedAt: "2026-12-17T06:25:00+05:30"
  };
}

function makeController(overrides: Partial<TripSessionController> = {}): TripSessionController {
  return {
    hydrationStatus: "ready",
    backendOnline: true,
    offlineMode: false,
    activeTripId: "trp_base1234",
    activeTrip: makeTrip("AT_RISK"),
    trips: [makeTrip("AT_RISK")],
    scenarios: BASE_SCENARIOS,
    alerts: [],
    newAlertIds: new Set(),
    lastDeduplicated: false,
    recoveryNotice: false,
    staleRecoveryNotice: null,
    lastError: null,
    simBusy: false,
    simFeedback: "idle",
    simError: null,
    monitorBusy: false,
    monitorFeedback: "idle",
    monitorError: null,
    lastMonitorResult: null,
    creatingTrip: false,
    createError: null,
    activeTab: "transfer",
    selectedPresetId: "at-risk-stale",
    delayInput: "3",
    feedAgeInput: "24",
    bootstrap: vi.fn(async () => {}),
    retryLastAction: vi.fn(async () => {}),
    selectTrip: vi.fn(async () => {}),
    createTrackedTrip: vi.fn(async () => null),
    createDemoTrip: vi.fn(async () => null),
    runSimulation: vi.fn(async () => {}),
    runMonitor: vi.fn(async () => {}),
    dismissStaleNotice: vi.fn(),
    dismissError: vi.fn(),
    clearCreateError: vi.fn(),
    setActiveTab: vi.fn(),
    setSelectedPresetId: vi.fn(),
    setDelayInput: vi.fn(),
    setFeedAgeInput: vi.fn(),
    ...overrides
  };
}

function extractVisibleText(html: string): string {
  return html
    .replace(/<svg[\s\S]*?<\/svg>/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

describe("English baseline DOM text guard", () => {
  it("matches exact baseline copy for AT_RISK transfer view", () => {
    const html = renderToStaticMarkup(
      <ConnectionPreview
        heroStage="ready"
        session={makeController()}
        onOpenSpecimen={() => {}}
        onOpenMethodology={() => {}}
      />
    );
    const text = extractVisibleText(html);
    expect(text).toContain("Active trip · trp_base");
    expect(text).toContain("Updated 24 min ago");
    expect(text).toContain("Bengaluru City → Mysuru Junction → Mangaluru Central");
    expect(text).toContain("Time needed to change trains 12 min 4 for you + 8 to reach another platform");
    expect(text).toContain("Time to spare +6 min Leaves 06:51 IST");
    expect(text).toContain("If delays grow -4 min Could change by ±10 min");
    expect(text).toContain("Try a delay →");
    expect(text).toContain("Change route");
    expect(text).toContain("How this is calculated ↓");
    expect(text).toContain("Out of date · 24m ago");
    expect(text).toContain("-4 min if delays grow");
    expect(text).toContain("Why you might miss this connection.");
    expect(text).toContain("Why & details");
    expect(text).toContain("Demo & alerts");
    expect(text).toContain("Component Specimen");
    expect(text).toContain("No backup train found");
    expect(text).toContain("Demo data, not live railway information.");
  });

  it("matches exact baseline copy for MISSED + alerts + deduplication view", () => {
    const html = renderToStaticMarkup(
      <ConnectionPreview
        heroStage="ready"
        session={makeController({
          activeTab: "alerts",
          activeTrip: makeTrip("MISSED"),
          lastDeduplicated: true,
          alerts: [
            {
              alertId: "alt_1",
              tripId: "trp_base1234",
              idempotencyKey: "trip:trp_base1234:epoch:0:AT_RISK->MISSED",
              previousState: "AT_RISK",
              currentState: "MISSED",
              transitionType: "ESCALATION_TO_MISSED",
              summary: "[DEMO_SIMULATED] AT_RISK -> MISSED: Connection likely missed.",
              notificationStatus: "RECORDED_LOCAL",
              notificationDetail: "Alert event recorded locally (email delivery not enabled in local mode).",
              dataSourceMode: "DEMO_SIMULATED",
              createdAt: "2026-12-17T06:25:00+05:30"
            }
          ]
        })}
        onOpenSpecimen={() => {}}
        onOpenMethodology={() => {}}
      />
    );
    const text = extractVisibleText(html);
    expect(text).toContain("Try a delay and see how the alert changes");
    expect(text).toContain("Winter fog & old data (3m late · 24m old)");
    expect(text).toContain("Delay on first train (min)");
    expect(text).toContain("How old the train data is (min)");
    expect(text).toContain("Run demo");
    expect(text).toContain("Check all trips now");
    expect(text).toContain("Change route");
    expect(text).toContain("Repeat alert skipped");
    expect(text).toContain("Alert history (1)");
    expect(text).toContain("Connection missed");
  });

  it("matches exact baseline copy for offline, empty, modal, shell, and specimen views", () => {
    const offlineText = extractVisibleText(
      renderToStaticMarkup(
        <ConnectionPreview
          heroStage="ready"
          session={makeController({
            backendOnline: false,
            offlineMode: true,
            activeTrip: null,
            activeTripId: null,
            trips: [],
            lastError: {
              statusCode: 503,
              code: "BACKEND_UNREACHABLE",
              message: "Local backend API (/api) is currently unreachable.",
              actionLabel: "Reconnect Backend"
            }
          })}
          onOpenSpecimen={() => {}}
          onOpenMethodology={() => {}}
        />
      )
    );
    expect(offlineText).toContain("Offline · Read-only");
    expect(offlineText).toContain("Cannot reach service · Read-only");
    expect(offlineText).toContain("Reconnect");

    const emptyText = extractVisibleText(
      renderToStaticMarkup(
        <ConnectionPreview
          heroStage="ready"
          session={makeController({
            activeTrip: null,
            activeTripId: null,
            trips: []
          })}
          onOpenSpecimen={() => {}}
          onOpenMethodology={() => {}}
        />
      )
    );
    expect(emptyText).toContain("No active trips yet");
    expect(emptyText).toContain("Start demo trip");

    const modalText = extractVisibleText(
      renderToStaticMarkup(
        <JourneyCreatorModal
          open={true}
          hasActiveTrip={true}
          activeJourney={BASE_JOURNEY}
          scenarios={BASE_SCENARIOS}
          creating={false}
          serverError={null}
          onClose={() => {}}
          onSubmitPayload={async () => true}
        />
      )
    );
    expect(modalText).toContain("Change or create your trip");
    expect(modalText).toContain("Sample trips · Demo data");
    expect(modalText).toContain("First train");
    expect(modalText).toContain("Connecting train");
    expect(modalText).toContain("Buffer & alert settings");
    expect(modalText).toContain("Save trip");
    expect(modalText).toContain("Cancel");

    const shellText = extractVisibleText(
      renderToStaticMarkup(
        <AppShell
          navItems={[
            { id: "preview", label: "Overview" },
            { id: "specimen", label: "Specimen" },
            { id: "methodology", label: "Methodology" }
          ]}
          activeNavId="preview"
          onSelectNav={() => {}}
          dataMode="DEMO_SIMULATED"
        >
          <div>Body</div>
        </AppShell>
      )
    );
    expect(shellText).toContain("Skip to main content");
    expect(shellText).toContain("Fog Mode");
    expect(shellText).toContain("Built for Winter Hacks");
    expect(shellText).toContain("Design Specimen");
    expect(shellText).toContain("Demo data, not live railway information.");

    const specimenText = extractVisibleText(renderToStaticMarkup(<DesignSpecimen showBackdrop={false} />));
    expect(specimenText).toContain("Editorial Winter Tokens & Primitives");
    expect(specimenText).toContain("Winter Dispatch Palette");
    expect(specimenText).toContain("Loading, Empty, and Error Components");
  });
});
