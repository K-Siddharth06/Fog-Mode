import { useState, type CSSProperties } from "react";
import { STATIC_PREVIEW_SAMPLE } from "../data/staticPreview";
import type { TripSessionController } from "../hooks/useTripSession";
import { formatIstDateTime, formatIstTime, localizeStationName, useI18n } from "../i18n";
import {
  localizeAlertSummary,
  localizeApiErrorMessage,
  localizeDataSourceLabel,
  localizeEvaluationSummary,
  localizeNextServiceReason,
  localizeRiskReason
} from "../i18n/backendText";
import { getApiConfiguration } from "../lib/fogModeApi";
import { useAnimatedNumber } from "../lib/motion";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Panel } from "./Card";
import { Dropdown } from "./Dropdown";
import { EmptyState, ErrorState, LoadingState } from "./FeedbackStates";
import { Input } from "./FormControls";
import { JourneyCreatorModal } from "./JourneyCreatorModal";
import { PixelChaiCup, PixelSnowCap } from "./PixelArtAccents";
import { RevealOnScroll } from "./RevealOnScroll";
import { StatusIndicator } from "./StatusIndicator";
import { WinterLandscape } from "./WinterLandscape";

export interface ConnectionPreviewProps {
  readonly heroStage?: "waiting" | "ready";
  readonly session: TripSessionController;
  readonly renderBackdrop?: boolean;
  readonly onOpenSpecimen: () => void;
  readonly onOpenMethodology: () => void;
}

interface SimulationPresetSeed {
  readonly id: "safe-clear" | "at-risk-stale" | "missed-heavy" | "recover-safe";
  readonly delayMin: number;
  readonly feedAgeMin: number;
}

const SIMULATION_PRESET_SEEDS: readonly SimulationPresetSeed[] = [
  { id: "safe-clear", delayMin: 0, feedAgeMin: 1 },
  { id: "at-risk-stale", delayMin: 3, feedAgeMin: 24 },
  { id: "missed-heavy", delayMin: 18, feedAgeMin: 6 },
  { id: "recover-safe", delayMin: 1, feedAgeMin: 1 }
];

export function ConnectionPreview({
  heroStage = "ready",
  session,
  onOpenSpecimen,
  onOpenMethodology
}: ConnectionPreviewProps): React.JSX.Element {
  const { locale, t } = useI18n();
  const apiConfig = getApiConfiguration();
  const simulationPresets = SIMULATION_PRESET_SEEDS.map((preset) => ({
    id: preset.id,
    label: t(`simulator.presets.${preset.id}` as const),
    tag: t(`simulator.presetTags.${preset.id}` as const),
    delayMin: preset.delayMin,
    feedAgeMin: preset.feedAgeMin
  }));
  const activeJourney = session.activeTrip?.journey ?? STATIC_PREVIEW_SAMPLE.journey;
  const activeEval = session.activeTrip?.assessment ?? STATIC_PREVIEW_SAMPLE.evaluation;
  const activeDelayMin =
    session.activeTrip?.currentDelayMin ?? STATIC_PREVIEW_SAMPLE.journey.leg1.estimatedDelayMin;

  const {
    activeTab,
    activeTrip,
    activeTripId,
    alerts,
    backendOnline,
    creatingTrip,
    delayInput,
    feedAgeInput,
    hydrationStatus,
    lastDeduplicated,
    lastError,
    lastMonitorResult,
    monitorBusy,
    monitorError,
    monitorFeedback,
    newAlertIds,
    offlineMode,
    recoveryNotice,
    scenarios,
    selectedPresetId,
    simBusy,
    simError,
    simFeedback,
    staleRecoveryNotice,
    trips
  } = session;

  // Modal visibility state (form state & validation live inside JourneyCreatorModal)
  const [customModalOpen, setCustomModalOpen] = useState<boolean>(false);

  const { margins, nextFeasibleService, dataSource } = activeEval;

  // Smooth animated numerical readouts on backend state changes
  const animTransferNeeded = useAnimatedNumber(margins.transferNeededMin);
  const animSlack = useAnimatedNumber(margins.slackMin);
  const animWorstCase = useAnimatedNumber(margins.worstCaseSlackMin);
  const animDelay = useAnimatedNumber(activeDelayMin);
  const animDataAge = useAnimatedNumber(margins.dataAgeMin);
  const animUncertainty = useAnimatedNumber(margins.uncertaintyMin);

  const handleSelectPreset = (id: string) => {
    session.setSelectedPresetId(id);
    const found = SIMULATION_PRESET_SEEDS.find((p) => p.id === id);
    if (!found) {
      return;
    }
    session.setDelayInput(String(found.delayMin));
    session.setFeedAgeInput(String(found.feedAgeMin));
    void session.runSimulation(found.delayMin, found.feedAgeMin);
  };

  const modeLabel =
    dataSource.mode === "LIVE" ? t("dataMode.LIVE") : t("risk.state.NEUTRAL");
  const fallbackModeLabel =
    (nextFeasibleService?.service.dataMode as string | undefined) === "LIVE"
      ? t("dataMode.LIVE")
      : t("risk.state.NEUTRAL");
  const localizedDataLabel = localizeDataSourceLabel(dataSource, locale);
  const localizedSummary = localizeEvaluationSummary(activeEval, locale);
  const localizedOrigin = localizeStationName(activeJourney.leg1.origin, locale);
  const localizedHub = localizeStationName(activeJourney.leg1.destination, locale);
  const localizedLeg2Origin = localizeStationName(activeJourney.leg2.origin, locale);
  const localizedDest = localizeStationName(activeJourney.leg2.destination, locale);
  const localizedRelation = t(`risk.platformRelation.${margins.platformRelation}` as const);
  const localizedNextReason = nextFeasibleService
    ? localizeNextServiceReason(nextFeasibleService, margins.uncertaintyMin, locale)
    : "";
  const localizedTakeBackupHint = nextFeasibleService
    ? t("fallback.takeBackupHint", {
        connectingTrain: `${activeJourney.leg2.lineName} (${activeJourney.leg2.serviceId})`,
        backupTrain: `${nextFeasibleService.service.lineName} (${nextFeasibleService.service.serviceId})`,
        time: formatIstTime(nextFeasibleService.service.scheduledDeparture, locale)
      })
    : "";

  const handleOpenCustomModal = () => {
    session.clearCreateError();
    setCustomModalOpen(true);
  };

  return (
    <div className="fm-hero-animate" data-stage={heroStage}>
      <div className="fm-container fm-sky-band__inner">
        <div className="fm-hero-grid">
          {/* LEFT COLUMN: Seasonal label, route headline, summary bar, CTA */}
          <div className="fm-hero-lead">
            <div
              className="fm-pill-row fm-stagger-hero"
              style={{ "--fm-stagger": 0 } as CSSProperties}
            >
              <span className="fm-sky-pill" title={dataSource.mode} data-mode={dataSource.mode}>
                {modeLabel}
              </span>
              <span className="fm-sky-pill fm-sky-pill--chai">
                {activeTrip
                  ? activeTrip.active
                    ? t("hero.activeSession", { shortId: activeTrip.tripId.slice(0, 8) })
                    : t("hero.archivedJourney", { shortId: activeTrip.tripId.slice(0, 8) })
                  : t("hero.seasonNote")}
              </span>
              {offlineMode ? (
                <span className="fm-sky-pill fm-sky-pill--chai">
                  {t("hero.offlinePill")}
                </span>
              ) : null}
              <span className="fm-sky-pill tabular-nums">
                {t("hero.agePill", { age: animDataAge })}
              </span>
            </div>

            <div
              className="fm-headline-block fm-stagger-hero"
              style={{ "--fm-stagger": 1 } as CSSProperties}
            >
              <h1 id="hero-route-heading" className="fm-hero-display">
                {localizedOrigin} →
                <br />
                {localizedHub} →
                <br />
                {localizedDest}
              </h1>
            </div>

              <p
                className="fm-hero-eyebrow fm-stagger-hero"
                style={{ "--fm-stagger": 2 } as CSSProperties}
              >
                {offlineMode
                  ? activeTrip
                    ? t("hero.eyebrowOfflineWithTrip", { label: localizedDataLabel })
                    : t("hero.eyebrowOfflineNoTrip")
                  : activeTrip
                    ? activeTrip.active
                      ? t("hero.eyebrowActive", { label: localizedDataLabel })
                      : t("hero.eyebrowArchived", { label: localizedDataLabel })
                    : t("hero.eyebrowStatic", { label: localizedDataLabel })}
              </p>

            <p
              className="fm-hero-summary fm-stagger-hero"
              style={{ "--fm-stagger": 3 } as CSSProperties}
            >
              {t("hero.summarySentence", {
                arrival: formatIstTime(margins.predictedArrival1, locale),
                departure: formatIstTime(activeJourney.leg2.scheduledTime, locale),
                needed: animTransferNeeded,
                spare: animSlack,
                age: animDataAge
              })}
            </p>

            <div
              className="fm-snow-card-wrap fm-stagger-hero"
              style={{ "--fm-stagger": 4 } as CSSProperties}
            >
              <PixelSnowCap className="fm-card-snowcap fm-card-snowcap--right" />
              <div className="fm-facts-card">
                <div className="fm-facts-bar">
                  <div className="fm-fact-cell">
                    <span className="fm-fact-cell__label">{t("hero.transferNeeded")}</span>
                    <span className="fm-fact-cell__value tabular-nums">
                      {t("hero.minutesValue", { value: animTransferNeeded })}
                    </span>
                    <span className="fm-fact-cell__sub tabular-nums">
                      {t("hero.transferSub", {
                        userBuffer: margins.userBufferMin,
                        platformBuffer: margins.platformBufferMin,
                        relation: localizedRelation
                      })}
                    </span>
                  </div>
                  <div className="fm-fact-cell">
                    <span className="fm-fact-cell__label">{t("hero.nominalSlack")}</span>
                    <span className="fm-fact-cell__value tabular-nums">
                      {t("hero.minutesValue", { value: animSlack >= 0 ? `+${animSlack}` : animSlack })}
                    </span>
                    <span className="fm-fact-cell__sub tabular-nums">
                      {t("hero.depAt", { time: formatIstTime(activeJourney.leg2.scheduledTime, locale) })}
                    </span>
                  </div>
                  <div className="fm-fact-cell">
                    <span className="fm-fact-cell__label">{t("hero.worstCaseSlack")}</span>
                    <span className="fm-fact-cell__value tabular-nums">
                      {t("hero.minutesValue", { value: animWorstCase >= 0 ? `+${animWorstCase}` : animWorstCase })}
                    </span>
                    <span className="fm-fact-cell__sub tabular-nums">
                      {t("hero.uncertaintyBand", { uncertainty: animUncertainty })}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div
              className="fm-hero-actions fm-stagger-hero"
              style={{ "--fm-stagger": 5 } as CSSProperties}
            >
              <a
                className="fm-btn fm-btn--primary"
                href="#transfer-details"
                onClick={(event) => {
                  event.preventDefault();
                  session.setActiveTab("alerts");
                  document.getElementById("transfer-details")?.scrollIntoView({
                    behavior: "smooth"
                  });
                }}
              >
                {t("hero.ctaSimulate")}
              </a>
              <button
                type="button"
                className="fm-text-action"
                onClick={handleOpenCustomModal}
              >
                {t("hero.ctaCustomize")}
              </button>
              <button
                type="button"
                className="fm-text-action"
                onClick={onOpenMethodology}
              >
                {t("hero.ctaMethodology")}
              </button>
            </div>
          </div>

          {/* RIGHT COLUMN: Snow-capped Verdict & Next Feasible Service panels */}
          <div className="fm-hero-cards">
            <div
              className="fm-snow-card-wrap fm-stagger-hero"
              style={{ "--fm-stagger": 3 } as CSSProperties}
            >
              <PixelSnowCap className="fm-card-snowcap" />
              <PixelChaiCup className="fm-chai-mascot" />
              <div
                className="fm-snow-card fm-snow-card--verdict"
                aria-labelledby="verdict-heading"
                data-risk-state={activeEval.state}
              >
                <div className="fm-inline-cluster">
                  <Badge key={activeEval.state} tone={activeEval.state} />
                  <StatusIndicator
                    tone={dataSource.isStale ? "stale" : "simulated"}
                    label={dataSource.isStale ? t("hero.staleTelemetry") : t("hero.freshTelemetry")}
                    detail={t("hero.ageOld", { age: animDataAge })}
                  />
                  {recoveryNotice ? (
                    <Badge tone="SAFE" label={t("risk.recoveredBadge")} />
                  ) : null}
                </div>

                <p className="fm-verdict-figure tabular-nums" id="verdict-heading">
                  {t("hero.worstCaseFigure", { value: animWorstCase >= 0 ? `+${animWorstCase}` : animWorstCase })}
                </p>
                <p className="fm-verdict-copy">{localizedSummary}</p>

                <div className="fm-verdict-meta tabular-nums">
                  <span>{t("hero.bestCaseMeta", { best: margins.bestCaseSlackMin })}</span>
                  <span>·</span>
                  <span>{t("hero.uncertaintyMeta", { uncertainty: animUncertainty })}</span>
                  <span>·</span>
                  <span title={dataSource.mode}>{modeLabel}</span>
                </div>
              </div>
            </div>

            {nextFeasibleService ? (
              <div
                className="fm-snow-card-wrap fm-stagger-hero"
                style={{ "--fm-stagger": 5 } as CSSProperties}
              >
                <PixelSnowCap className="fm-card-snowcap" />
                <div className="fm-snow-card">
                  <div className="fm-inline-cluster" style={{ justifyContent: "space-between" }}>
                    <p className="fm-section-kicker" title={nextFeasibleService.service.dataMode}>
                      {t("fallback.kicker", { mode: fallbackModeLabel })}
                    </p>
                    {nextFeasibleService.isTentativeDueToStaleData ? (
                      <Badge tone="AT_RISK" label={t("fallback.tentativeBadge")} />
                    ) : null}
                  </div>
                  <p className="fm-next-figure tabular-nums">
                    {t("fallback.figure", {
                      serviceId: nextFeasibleService.service.serviceId,
                      slack: nextFeasibleService.slackMin
                    })}
                  </p>
                  <div className="fm-sub-pills">
                    <div className="fm-sub-pill">
                      <span className="fm-sub-pill__label">
                        {nextFeasibleService.service.lineName}
                      </span>
                      <span className="fm-sub-pill__value tabular-nums">
                        {formatIstTime(nextFeasibleService.service.scheduledDeparture, locale)} →{" "}
                        {formatIstTime(nextFeasibleService.service.scheduledArrival, locale)}
                      </span>
                    </div>
                    <div className="fm-sub-pill">
                      <span className="fm-sub-pill__label">{t("fallback.destinationTransfer")}</span>
                      <span className="fm-sub-pill__value">
                        {t("fallback.destinationDetail", {
                          destination: localizeStationName(nextFeasibleService.service.destination, locale),
                          platform: nextFeasibleService.service.platform ?? t("fallback.tbd"),
                          transfer: nextFeasibleService.transferNeededMin
                        })}
                      </span>
                    </div>
                  </div>
                  <p className="fm-verdict-copy" style={{ marginTop: "0.5rem" }}>
                    {localizedTakeBackupHint} {localizedNextReason}
                  </p>
                  {nextFeasibleService.isTentativeDueToStaleData ? (
                    <p className="fm-fallback-warning">
                      {t("fallback.warningHero")}
                    </p>
                  ) : null}
                </div>
              </div>
            ) : (
              <div
                className="fm-snow-card-wrap fm-stagger-hero"
                style={{ "--fm-stagger": 5 } as CSSProperties}
              >
                <PixelSnowCap className="fm-card-snowcap" />
                <div className="fm-snow-card">
                  <p className="fm-section-kicker" title={dataSource.mode}>
                    {t("fallback.kicker", { mode: modeLabel })}
                  </p>
                  <p className="fm-next-figure">{t("fallback.noneTitle")}</p>
                  <p className="fm-verdict-copy">
                    {t("fallback.noneBody", {
                      origin: localizedLeg2Origin,
                      destination: localizedDest
                    })}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <WinterLandscape />

      {/* ================================================================
          LOWER EDITORIAL SECTIONS (Pure white canvas + interactive dispatch)
         ================================================================ */}
      <section
        id="transfer-details"
        className="fm-editorial-band"
        aria-label={t("tabs.sectionAria")}
      >
        <div className="fm-subnav-bar">
          <div className="fm-container fm-subnav-inner">
            <button
              type="button"
              className="fm-subnav-tab"
              aria-pressed={activeTab === "transfer"}
              onClick={() => session.setActiveTab("transfer")}
            >
              {t("tabs.transfer")}
            </button>
            <button
              type="button"
              className="fm-subnav-tab"
              aria-pressed={activeTab === "alerts"}
              onClick={() => session.setActiveTab("alerts")}
            >
              {t("tabs.alerts")}
            </button>
            <button
              type="button"
              className="fm-subnav-tab"
              onClick={onOpenSpecimen}
            >
              {t("tabs.specimen")}
            </button>
          </div>
        </div>

        <div className="fm-container fm-editorial-content">
          {hydrationStatus === "loading" ? (
            <div style={{ marginBottom: "1rem" }}>
              <LoadingState
                label={
                  apiConfig.isRemote
                    ? t("feedback.loadingRemote")
                    : t("feedback.loadingLocal")
                }
              />
            </div>
          ) : staleRecoveryNotice ? (
            <div style={{ marginBottom: "1rem" }}>
              <ErrorState
                title={t("feedback.stale404Title")}
                message={localizeApiErrorMessage("TRIP_NOT_FOUND", staleRecoveryNotice.message, locale)}
                retryLabel={creatingTrip ? t("feedback.stale404RetryBusy") : t("feedback.stale404Retry")}
                retrying={creatingTrip}
                onRetry={() => void session.createDemoTrip()}
              />
            </div>
          ) : lastError && lastError.statusCode === 503 ? (
            <div style={{ marginBottom: "1rem" }}>
              <ErrorState
                title={t("feedback.offlineTitle")}
                message={
                  activeTrip
                    ? t("feedback.offlineWithTrip", {
                        message: localizeApiErrorMessage(lastError.code, lastError.message, locale),
                        shortId: activeTrip.tripId.slice(0, 8)
                      })
                    : apiConfig.isRemote
                      ? t("feedback.offlineNoTripAws", {
                          message: localizeApiErrorMessage(lastError.code, lastError.message, locale)
                        })
                      : t("feedback.offlineNoTripLocal", {
                          message: localizeApiErrorMessage(lastError.code, lastError.message, locale)
                        })
                }
                retryLabel={t("feedback.reconnect")}
                retrying={false}
                onRetry={() => void session.retryLastAction()}
              />
            </div>
          ) : lastError && lastError.statusCode === 504 ? (
            <div style={{ marginBottom: "1rem" }}>
              <ErrorState
                title={t("feedback.timeoutTitle")}
                message={localizeApiErrorMessage(lastError.code, lastError.message, locale)}
                retryLabel={lastError.actionLabel}
                retrying={simBusy || monitorBusy}
                onRetry={() => void session.retryLastAction()}
              />
            </div>
          ) : lastError ? (
            <div style={{ marginBottom: "1rem" }}>
              <ErrorState
                title={t("feedback.genericErrorTitle", {
                  status: lastError.statusCode,
                  code: lastError.code
                })}
                message={
                  activeTrip
                    ? t("feedback.genericErrorWithTrip", {
                        message: localizeApiErrorMessage(lastError.code, lastError.message, locale),
                        shortId: activeTrip.tripId.slice(0, 8)
                      })
                    : localizeApiErrorMessage(lastError.code, lastError.message, locale)
                }
                retryLabel={lastError.actionLabel}
                retrying={simBusy || monitorBusy || creatingTrip}
                onRetry={() => void session.retryLastAction()}
              />
            </div>
          ) : !activeTrip && backendOnline ? (
            <div style={{ marginBottom: "1rem" }}>
              {trips.length === 0 ? (
                <EmptyState
                  title={t("feedback.emptyTitle")}
                  description={
                    apiConfig.isRemote
                      ? t("feedback.emptyAws")
                      : t("feedback.emptyLocal")
                  }
                  actionLabel={creatingTrip ? t("feedback.emptyActionBusy") : t("feedback.emptyAction")}
                  onAction={() => void session.createDemoTrip()}
                />
              ) : (
                <EmptyState
                  title={t("feedback.availableTripsTitle", { count: trips.length })}
                  description={t("feedback.availableTripsBody")}
                  actionLabel={t("feedback.restoreTrip", { shortId: trips[0]!.tripId.slice(0, 8) })}
                  onAction={() => void session.selectTrip(trips[0]!.tripId)}
                />
              )}
            </div>
          ) : null}

          {activeTrip && !activeTrip.active ? (
            <div style={{ marginBottom: "1rem" }} role="status">
              <Panel tone="icy">
                <div className="fm-inline-cluster" style={{ justifyContent: "space-between" }}>
                  <div className="fm-inline-cluster">
                    <Badge tone="NEUTRAL" label={t("feedback.archivedBadge")} />
                    <strong>{t("feedback.archivedTitle")}</strong>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={creatingTrip}
                    onClick={() => void session.createDemoTrip()}
                  >
                    {t("feedback.archivedAction")}
                  </Button>
                </div>
                <p className="fm-editorial-copy" style={{ marginTop: "0.5rem" }}>
                  {t("feedback.archivedBody", { shortId: activeTrip.tripId.slice(0, 8) })}
                </p>
              </Panel>
            </div>
          ) : null}

          {activeTab === "transfer" ? (
            <RevealOnScroll key="tab-transfer" className="fm-tab-panel">
              <div className="fm-dispatch-frame" data-state={activeEval.state}>
                <div className="fm-dispatch-frame__bar">
                  <span>
                    {t("transfer.bar", {
                      state: t(`risk.state.${activeEval.state}` as const),
                      hub: locale === "en" ? activeJourney.leg1.destination.toUpperCase() : localizedHub
                    })}
                  </span>
                  <span className="tabular-nums" title={dataSource.mode}>
                    {t("transfer.barMeta", { mode: modeLabel, age: animDataAge })}
                  </span>
                </div>

                <div className="fm-dispatch-frame__grid">
                  <div className="fm-dispatch-frame__lead">
                    <h2 className="fm-editorial-title">
                      {activeEval.state === "SAFE"
                        ? t("transfer.headingSafe")
                        : activeEval.state === "MISSED"
                          ? t("transfer.headingMissed")
                          : t("transfer.headingAtRisk")}
                    </h2>
                    <p className="fm-editorial-copy">
                      {t("transfer.body", {
                        leg1Line: activeJourney.leg1.lineName,
                        leg1Id: activeJourney.leg1.serviceId,
                        origin: localizedOrigin,
                        hub: localizedHub,
                        predictedArrival: formatIstTime(margins.predictedArrival1, locale),
                        delay: animDelay,
                        needed: animTransferNeeded,
                        leg2Line: activeJourney.leg2.lineName,
                        leg2Id: activeJourney.leg2.serviceId,
                        destination: localizedDest,
                        slack: animSlack,
                        worstCase: animWorstCase,
                        uncertainty: animUncertainty
                      })}
                    </p>

                    <div className="fm-leg-summary-strip">
                      <RevealOnScroll staggerIndex={0} className="fm-leg-row">
                        <span className="fm-leg-row__tag">{t("transfer.leg1Tag", { id: activeJourney.leg1.serviceId })}</span>
                        <span className="fm-leg-row__route">
                          {localizedOrigin} → {localizedHub}
                        </span>
                        <span className="fm-leg-row__meta tabular-nums">
                          {t("transfer.leg1Meta", {
                            line: activeJourney.leg1.lineName,
                            sched: formatIstTime(activeJourney.leg1.scheduledTime, locale),
                            pred: formatIstTime(margins.predictedArrival1, locale),
                            platform: activeJourney.leg1.platform ?? t("fallback.tbd")
                          })}
                        </span>
                      </RevealOnScroll>
                      <RevealOnScroll staggerIndex={1} className="fm-leg-row">
                        <span className="fm-leg-row__tag">
                          {t("transfer.hubTag", { hub: localizedHub })}
                        </span>
                        <span className="fm-leg-row__meta tabular-nums">
                          {t("transfer.hubMeta", { minutes: animTransferNeeded, relation: localizedRelation })}
                        </span>
                      </RevealOnScroll>
                      <RevealOnScroll staggerIndex={2} className="fm-leg-row">
                        <span className="fm-leg-row__tag">{t("transfer.leg2Tag", { id: activeJourney.leg2.serviceId })}</span>
                        <span className="fm-leg-row__route">
                          {localizedLeg2Origin} → {localizedDest}
                        </span>
                        <span className="fm-leg-row__meta tabular-nums">
                          {t("transfer.leg2Meta", {
                            line: activeJourney.leg2.lineName,
                            dep: formatIstTime(activeJourney.leg2.scheduledTime, locale),
                            platform: activeJourney.leg2.platform ?? t("fallback.tbd")
                          })}
                        </span>
                      </RevealOnScroll>
                    </div>

                    <div className="fm-inline-cluster">
                      <Button variant="primary" size="sm" onClick={() => session.setActiveTab("alerts")}>
                        {t("transfer.ctaSimulator")}
                      </Button>
                      <Button variant="secondary" size="sm" onClick={onOpenSpecimen}>
                        {t("transfer.ctaSpecimen")}
                      </Button>
                    </div>
                  </div>

                  <ol className="fm-numbered-list">
                    {activeEval.reasons.map((reason, index) => {
                      const localizedReason = localizeRiskReason(reason, activeEval, activeDelayMin, locale);
                      return (
                        <li
                          key={reason.code}
                          className="fm-numbered-item fm-tab-panel"
                          style={{ animationDelay: `${index * 65}ms` }}
                        >
                          <span className="fm-numbered-item__num tabular-nums">
                            0{index + 1}
                          </span>
                          <div>
                            <p className="fm-numbered-item__title">{localizedReason.title}</p>
                            <p className="fm-numbered-item__detail">{localizedReason.detail}</p>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </div>
            </RevealOnScroll>
          ) : (
            <div key="tab-alerts" className="fm-tab-panel">
              <div className="fm-dispatch-frame" data-state={activeEval.state}>
                <div className="fm-dispatch-frame__bar">
                  <span>
                    {activeTripId
                      ? t("simulator.barTrip", { shortId: activeTripId.slice(0, 8) })
                      : t("simulator.barNoTrip")}
                  </span>
                  <span>
                    {offlineMode
                      ? t("simulator.statusOffline")
                      : backendOnline
                        ? apiConfig.isRemote
                          ? t("simulator.statusAwsConnected")
                          : t("simulator.statusLocalConnected")
                        : apiConfig.isRemote
                          ? t("simulator.statusAwsDisconnected")
                          : t("simulator.statusLocalDisconnected")}{" "}
                    · <span title={dataSource.mode}>{modeLabel}</span>
                  </span>
                </div>

                <div className="fm-dispatch-frame__grid">
                  <div className="fm-dispatch-frame__lead">
                    <div className="fm-inline-cluster" style={{ justifyContent: "space-between" }}>
                      <h2 className="fm-editorial-title">
                        {t("simulator.heading")}
                      </h2>
                      <Dropdown
                        label={t("simulator.presetLabel")}
                        selectedId={selectedPresetId}
                        options={simulationPresets}
                        onSelect={handleSelectPreset}
                      />
                    </div>
                    <p className="fm-editorial-copy">
                      {t("simulator.description", { endpoint: "POST /trips/:tripId/simulate" })}
                    </p>

                    <div className="fm-sim-grid">
                      <Input
                        label={t("simulator.delayLabel")}
                        type="number"
                        min={0}
                        value={delayInput}
                        onChange={(e) => session.setDelayInput(e.target.value)}
                      />
                      <Input
                        label={t("simulator.ageLabel")}
                        type="number"
                        min={0}
                        value={feedAgeInput}
                        onChange={(e) => session.setFeedAgeInput(e.target.value)}
                      />
                    </div>

                    {simError ? (
                      <ErrorState
                        title={t("simulator.errorTitle")}
                        message={simError}
                        retryLabel={t("simulator.errorRetry")}
                        retrying={simBusy}
                        onRetry={() => void session.runSimulation()}
                      />
                    ) : null}

                    {monitorError ? (
                      <ErrorState
                        title={t("simulator.monitorErrorTitle")}
                        message={monitorError}
                        retryLabel={t("simulator.monitorErrorRetry")}
                        retrying={monitorBusy}
                        onRetry={() => void session.runMonitor()}
                      />
                    ) : null}

                    <div className="fm-inline-cluster">
                      <Button
                        variant="primary"
                        loading={simBusy}
                        feedback={simFeedback}
                        onClick={() => void session.runSimulation()}
                      >
                        {simBusy ? t("simulator.runBusy") : t("simulator.runIdle")}
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={monitorBusy}
                        feedback={monitorFeedback}
                        onClick={() => void session.runMonitor()}
                      >
                        {monitorBusy ? t("simulator.monitorBusy") : t("simulator.monitorIdle")}
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={handleOpenCustomModal}
                      >
                        {t("simulator.customize")}
                      </Button>
                      {lastDeduplicated ? (
                        <Badge tone="NEUTRAL" label={t("simulator.duplicateBadge")} />
                      ) : null}
                    </div>

                    {lastMonitorResult ? (
                      <p className="fm-field__hint tabular-nums">
                        {t("simulator.monitorSummary", {
                          evaluated: lastMonitorResult.evaluatedCount,
                          transitions: lastMonitorResult.transitionsDetected,
                          alerts: lastMonitorResult.alertsRecorded,
                          duplicates: lastMonitorResult.duplicatesSuppressed
                        })}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <p className="fm-section-kicker" style={{ marginBottom: "0.75rem" }}>
                      {t("alerts.logTitle", { count: alerts.length })}
                    </p>
                    {alerts.length === 0 ? (
                      <ol className="fm-numbered-list">
                        <li className="fm-numbered-item">
                          <span className="fm-numbered-item__num">01</span>
                          <div>
                            <p className="fm-numbered-item__title">{t("alerts.emptyTitle")}</p>
                            <p className="fm-numbered-item__detail">
                              {t("alerts.emptyBody")}
                            </p>
                          </div>
                        </li>
                      </ol>
                    ) : (
                      <ul className="fm-alert-list" aria-live="polite">
                        {alerts.map((alert) => {
                          const isFresh = newAlertIds.has(alert.alertId);
                          return (
                            <li
                              key={alert.alertId}
                              className={`fm-alert-card ${isFresh ? "fm-alert-item--new" : ""}`}
                              data-transition={alert.transitionType}
                            >
                              <div className="fm-inline-cluster" style={{ justifyContent: "space-between" }}>
                                <strong>{t(`alerts.transition.${alert.transitionType}` as const)}</strong>
                                <div className="fm-inline-cluster">
                                  <span className="fm-field__hint tabular-nums">
                                    {formatIstDateTime(alert.createdAt, locale)}
                                  </span>
                                  <Badge tone={alert.currentState} />
                                </div>
                              </div>
                              <p className="fm-editorial-copy" style={{ marginTop: "0.35rem" }}>
                                {localizeAlertSummary(alert, locale)}
                              </p>
                              <p className="fm-field__hint tabular-nums" style={{ marginTop: "0.25rem" }}>
                                {t(`risk.state.${alert.previousState}` as const)} → {t(`risk.state.${alert.currentState}` as const)} ·{" "}
                                {t(`alerts.notificationStatus.${alert.notificationStatus}` as const)}: {alert.notificationDetail}
                              </p>
                              <p className="fm-field__hint tabular-nums" style={{ marginTop: "0.15rem" }}>
                                {t("alerts.keyLabel", { key: alert.idempotencyKey })}
                              </p>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      <RevealOnScroll className="fm-soft-band">
        <div className="fm-container fm-soft-grid">
          <div>
            <p className="fm-section-kicker">{t("transparency.kicker")}</p>
            <h2 className="fm-editorial-title">
              {t("transparency.heading")}
            </h2>
            <p className="fm-editorial-copy">
              {t("transparency.body", { mode: modeLabel })}
            </p>
          </div>
          {nextFeasibleService ? (
            <div className="fm-fallback-summary">
              <div className="fm-inline-cluster" style={{ justifyContent: "space-between" }}>
                <p className="fm-section-kicker" title={nextFeasibleService.service.dataMode}>
                  {t("fallback.recommendedKicker", { mode: fallbackModeLabel })}
                </p>
                {nextFeasibleService.isTentativeDueToStaleData ? (
                  <Badge tone="AT_RISK" label={t("fallback.tentativeBadge")} />
                ) : null}
              </div>
              <p className="fm-leg-route">
                {nextFeasibleService.service.serviceId} · {nextFeasibleService.service.lineName}
              </p>
              <p className="fm-editorial-copy" style={{ marginTop: "0.375rem" }}>
                {localizeStationName(nextFeasibleService.service.origin, locale)} →{" "}
                {localizeStationName(nextFeasibleService.service.destination, locale)} ·{" "}
                <span className="tabular-nums">
                  {formatIstTime(nextFeasibleService.service.scheduledDeparture, locale)} →{" "}
                  {formatIstTime(nextFeasibleService.service.scheduledArrival, locale)}
                </span>{" "}
                {t("fallback.bandPlatform", { platform: nextFeasibleService.service.platform ?? t("fallback.tbd") })} ·{" "}
                <strong className="tabular-nums">{t("fallback.bandSlack", { slack: nextFeasibleService.slackMin })}</strong>
              </p>
              <p className="fm-field__hint" style={{ marginTop: "0.35rem" }}>
                {localizedTakeBackupHint} {localizedNextReason}
              </p>
              {nextFeasibleService.isTentativeDueToStaleData ? (
                <p className="fm-fallback-warning">
                  {t("fallback.warningBand")}
                </p>
              ) : null}
            </div>
          ) : (
            <div className="fm-fallback-summary">
              <p className="fm-section-kicker" title={dataSource.mode}>
                {t("fallback.recommendedKicker", { mode: modeLabel })}
              </p>
              <p className="fm-leg-route">{t("fallback.noneBandTitle")}</p>
              <p className="fm-editorial-copy" style={{ marginTop: "0.375rem" }}>
                {t("fallback.noneBandBody", {
                  origin: localizedLeg2Origin,
                  destination: localizedDest
                })}
              </p>
            </div>
          )}
        </div>
      </RevealOnScroll>

      <JourneyCreatorModal
        open={customModalOpen}
        hasActiveTrip={activeTrip !== null}
        activeJourney={activeJourney}
        {...(activeTrip?.alertEmail !== undefined
          ? { activeAlertEmail: activeTrip.alertEmail }
          : {})}
        scenarios={scenarios}
        creating={creatingTrip}
        serverError={session.createError}
        onClose={() => setCustomModalOpen(false)}
        onSubmitPayload={async (payload) => {
          const created = await session.createTrackedTrip(payload);
          return created !== null;
        }}
      />
    </div>
  );
}
