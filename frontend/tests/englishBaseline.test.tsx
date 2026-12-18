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
    expect(text).toContain("ACTIVE SESSION · trp_base");
    expect(text).toContain("AGE 24 MIN");
    expect(text).toContain("Bengaluru City → Mysuru Junction → Mangaluru Central");
    expect(text).toContain("Transfer Needed 12 min 4m + 8m (different)");
    expect(text).toContain("Nominal Slack +6 min Dep 06:51 IST");
    expect(text).toContain("Worst-Case Slack -4 min ±10 min band");
    expect(text).toContain("Simulate Delay & Risk →");
    expect(text).toContain("Customize Route");
    expect(text).toContain("How uncertainty works ↓");
    expect(text).toContain("STALE TELEMETRY · 24m old");
    expect(text).toContain("-4 min worst-case");
    expect(text).toContain("Why this connection is at risk.");
    expect(text).toContain("Transfer & Explainability");
    expect(text).toContain("Alert Deduplication & Simulator");
    expect(text).toContain("Component Specimen");
    expect(text).toContain("No feasible backup service");
    expect(text).toContain("Simulated Data Transparency");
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
    expect(text).toContain("Simulate delay & verify idempotent alerts");
    expect(text).toContain("Winter Fog & Stale Feed (3m · 24m old)");
    expect(text).toContain("Leg 1 Delay (minutes)");
    expect(text).toContain("Telemetry Age (minutes)");
    expect(text).toContain("Run Backend Simulation");
    expect(text).toContain("Run Monitor Sweep");
    expect(text).toContain("Customize Journey");
    expect(text).toContain("DUPLICATE ALERT SUPPRESSED");
    expect(text).toContain("State-Transition Alert Log (1)");
    expect(text).toContain("ESCALATION_TO_MISSED");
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
    expect(offlineText).toContain("OFFLINE · READ-ONLY (503)");
    expect(offlineText).toContain("Backend unreachable · Read-only mode (503)");
    expect(offlineText).toContain("Reconnect Backend");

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
    expect(emptyText).toContain("No active tracked trips on backend");
    expect(emptyText).toContain("Start Demo Tracked Trip");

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
    expect(modalText).toContain("Create or Customize Two-Train Journey");
    expect(modalText).toContain("Scenario Presets · DEMO_SIMULATED");
    expect(modalText).toContain("Leg 1 · Incoming Train");
    expect(modalText).toContain("Leg 2 · Connecting Train");
    expect(modalText).toContain("Transfer & Alert Settings");
    expect(modalText).toContain("Create Tracked Trip");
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
    expect(shellText).toContain("DATA MODE: DEMO_SIMULATED · Illustrative demo fixtures only");

    const specimenText = extractVisibleText(renderToStaticMarkup(<DesignSpecimen showBackdrop={false} />));
    expect(specimenText).toContain("Editorial Winter Tokens & Primitives");
    expect(specimenText).toContain("Winter Dispatch Palette");
    expect(specimenText).toContain("Loading, Empty, and Error Components");
  });
});
