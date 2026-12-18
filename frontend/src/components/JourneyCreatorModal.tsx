import { useEffect, useState } from "react";
import type {
  CreateTripRequest,
  JourneyInput,
  PlatformRelation,
  ScenarioPreset
} from "@fog-mode/shared";
import { useI18n } from "../i18n";
import { localizeApiErrorMessage, localizeScenario } from "../i18n/backendText";
import { getApiConfiguration } from "../lib/fogModeApi";
import {
  buildCreateTripPayload,
  createRelativeDemoJourney,
  INDIAN_CORRIDOR_SCENARIO,
  inferPlatformRelation,
  journeyToFormValues,
  scenarioToFormValues,
  validateJourneyForm,
  type JourneyFormErrors,
  type JourneyFormValues
} from "../lib/journeyForm";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { ErrorState } from "./FeedbackStates";
import { Input, Select } from "./FormControls";
import { Modal } from "./Modal";

export interface JourneyCreatorModalProps {
  readonly open: boolean;
  readonly hasActiveTrip?: boolean;
  readonly activeJourney: JourneyInput;
  readonly activeAlertEmail?: string;
  readonly scenarios: readonly ScenarioPreset[];
  readonly creating: boolean;
  readonly serverError: string | null;
  readonly onClose: () => void;
  readonly onSubmitPayload: (payload: CreateTripRequest) => Promise<boolean>;
}

export function JourneyCreatorModal({
  open,
  hasActiveTrip = false,
  activeJourney,
  activeAlertEmail = "",
  scenarios,
  creating,
  serverError,
  onClose,
  onSubmitPayload
}: JourneyCreatorModalProps): React.JSX.Element {
  const apiConfig = getApiConfiguration();
  const { locale, t } = useI18n();
  const resolveDefaultJourney = () =>
    hasActiveTrip ? activeJourney : createRelativeDemoJourney().journey;

  const [values, setValues] = useState<JourneyFormValues>(() =>
    journeyToFormValues(resolveDefaultJourney(), { alertEmail: activeAlertEmail })
  );
  const [errors, setErrors] = useState<JourneyFormErrors>({});

  useEffect(() => {
    if (open) {
      setValues(journeyToFormValues(resolveDefaultJourney(), { alertEmail: activeAlertEmail }));
      setErrors({});
    }
  }, [open, hasActiveTrip, activeJourney, activeAlertEmail]);

  const allScenarios: readonly ScenarioPreset[] = [
    INDIAN_CORRIDOR_SCENARIO,
    ...scenarios.filter((s) => s.id !== INDIAN_CORRIDOR_SCENARIO.id)
  ];

  const selectedScenario = values.selectedPresetId
    ? allScenarios.find((s) => s.id === values.selectedPresetId)
    : undefined;

  const updateField = <K extends keyof JourneyFormValues>(
    field: K,
    nextValue: JourneyFormValues[K]
  ) => {
    setValues((prev) => {
      const updated = { ...prev, [field]: nextValue };

      if (field === "leg1Destination" && prev.leg2Origin === prev.leg1Destination) {
        updated.leg2Origin = nextValue as string;
      }

      if (field === "leg1Platform" || field === "leg2Platform") {
        updated.platformRelation = inferPlatformRelation(
          updated.leg1Platform,
          updated.leg2Platform
        );
      }

      if (field === "platformRelation") {
        const relation = nextValue as PlatformRelation;
        if (relation === "same") {
          const base = updated.leg1Platform.trim() || "2";
          updated.leg1Platform = base;
          updated.leg2Platform = base;
        } else if (relation === "different") {
          const p1 = updated.leg1Platform.trim() || "2";
          const currentP2 = updated.leg2Platform.trim();
          updated.leg1Platform = p1;
          updated.leg2Platform =
            currentP2 && currentP2.toLowerCase() !== p1.toLowerCase()
              ? currentP2
              : p1 === "4"
                ? "2"
                : "4";
        } else {
          updated.leg1Platform = "";
          updated.leg2Platform = "";
        }
      }

      return updated;
    });

    setErrors((prev) => {
      if (!prev[field] && !(field === "leg1Destination" && prev.leg2Origin)) {
        return prev;
      }
      const nextErrors = { ...prev };
      delete nextErrors[field];
      if (field === "leg1Destination") {
        delete nextErrors.leg2Origin;
      }
      if (field === "leg1Platform" || field === "leg2Platform" || field === "platformRelation") {
        delete nextErrors.platformRelation;
      }
      return nextErrors;
    });
  };

  const handleSelectScenario = (scenario: ScenarioPreset) => {
    const validOrEmptyEmail = errors.alertEmail ? "" : values.alertEmail;
    setValues(scenarioToFormValues(scenario, validOrEmptyEmail));
    setErrors({});
  };

  const handleResetCustom = () => {
    setValues(journeyToFormValues(activeJourney, { alertEmail: values.alertEmail }));
    setErrors({});
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const validationErrors = validateJourneyForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    const payload = buildCreateTripPayload(values, allScenarios);
    const ok = await onSubmitPayload(payload);
    if (ok) {
      onClose();
    }
  };

  const errProp = (msg: string | undefined) => (msg ? { error: msg } : {});
  const localizedSelectedScenario = selectedScenario
    ? localizeScenario(selectedScenario, locale)
    : undefined;

  return (
    <Modal
      open={open}
      title={t("modal.title")}
      subtitle={t("modal.subtitle")}
      onClose={onClose}
    >
      <form noValidate onSubmit={(e) => void handleSubmit(e)} className="fm-stack fm-stack--compact">
        {/* Scenario presets from GET /api/scenarios */}
        <section className="fm-form-section" aria-label={t("modal.presetsAria")}>
          <div className="fm-inline-cluster" style={{ justifyContent: "space-between" }}>
            <span className="fm-section-kicker">{t("modal.presetsKicker")}</span>
            <button
              type="button"
              className="fm-text-action"
              onClick={handleResetCustom}
            >
              {t("modal.resetToActive")}
            </button>
          </div>
          {allScenarios.length > 0 ? (
            <>
              <div className="fm-preset-grid">
                {allScenarios.map((scenario) => {
                  const localized = localizeScenario(scenario, locale);
                  return (
                    <button
                      key={scenario.id}
                      type="button"
                      className="fm-preset-chip"
                      aria-pressed={values.selectedPresetId === scenario.id}
                      onClick={() => handleSelectScenario(scenario)}
                    >
                      <span>{localized.title}</span>
                      <Badge tone={scenario.expectedState} label={t(`risk.state.${scenario.expectedState}` as const)} />
                    </button>
                  );
                })}
              </div>
              {localizedSelectedScenario ? (
                <p className="fm-field__hint">
                  {t("modal.presetLoadedHint", { description: localizedSelectedScenario.description })}
                </p>
              ) : (
                <p className="fm-field__hint">
                  {t("modal.presetDefaultHint")}
                </p>
              )}
            </>
          ) : (
            <p className="fm-field__hint">
              {t("modal.presetEmptyHint", {
                endpoint: apiConfig.isRemote ? "GET /scenarios" : "/api/scenarios",
                target: apiConfig.isRemote ? t("modal.targetAws") : t("modal.targetLocal")
              })}
            </p>
          )}
        </section>

        {/* Leg 1: Incoming train */}
        <section className="fm-form-section" aria-label={t("modal.leg1Aria")}>
          <span className="fm-section-kicker">{t("modal.leg1Kicker")}</span>
          <div className="fm-sim-grid">
            <Input
              label={t("modal.leg1Origin")}
              value={values.leg1Origin}
              {...errProp(errors.leg1Origin)}
              onChange={(e) => updateField("leg1Origin", e.target.value)}
            />
            <Input
              label={t("modal.leg1Destination")}
              value={values.leg1Destination}
              {...errProp(errors.leg1Destination)}
              onChange={(e) => updateField("leg1Destination", e.target.value)}
            />
          </div>
          <div className="fm-sim-grid">
            <Input
              label={t("modal.leg1ServiceId")}
              value={values.leg1ServiceId}
              {...errProp(errors.leg1ServiceId)}
              onChange={(e) => updateField("leg1ServiceId", e.target.value)}
            />
            <Input
              label={t("modal.leg1LineName")}
              value={values.leg1LineName}
              {...errProp(errors.leg1LineName)}
              onChange={(e) => updateField("leg1LineName", e.target.value)}
            />
          </div>
          <Input
            label={t("modal.leg1ScheduledTime")}
            value={values.leg1ScheduledTime}
            hint={t("modal.leg1ScheduledHint")}
            {...errProp(errors.leg1ScheduledTime)}
            onChange={(e) => updateField("leg1ScheduledTime", e.target.value)}
          />
          <div className="fm-sim-grid">
            <Input
              label={t("modal.leg1Delay")}
              type="number"
              min={0}
              value={values.leg1EstimatedDelayMin}
              {...errProp(errors.leg1EstimatedDelayMin)}
              onChange={(e) => updateField("leg1EstimatedDelayMin", e.target.value)}
            />
            <Input
              label={t("modal.leg1Platform")}
              value={values.leg1Platform}
              placeholder={t("modal.leg1PlatformPlaceholder")}
              {...errProp(errors.leg1Platform)}
              onChange={(e) => updateField("leg1Platform", e.target.value)}
            />
          </div>
        </section>

        {/* Leg 2: Connecting train */}
        <section className="fm-form-section" aria-label={t("modal.leg2Aria")}>
          <span className="fm-section-kicker">{t("modal.leg2Kicker")}</span>
          <div className="fm-sim-grid">
            <Input
              label={t("modal.leg2Origin")}
              value={values.leg2Origin}
              {...errProp(errors.leg2Origin)}
              onChange={(e) => updateField("leg2Origin", e.target.value)}
            />
            <Input
              label={t("modal.leg2Destination")}
              value={values.leg2Destination}
              {...errProp(errors.leg2Destination)}
              onChange={(e) => updateField("leg2Destination", e.target.value)}
            />
          </div>
          <div className="fm-sim-grid">
            <Input
              label={t("modal.leg2ServiceId")}
              value={values.leg2ServiceId}
              {...errProp(errors.leg2ServiceId)}
              onChange={(e) => updateField("leg2ServiceId", e.target.value)}
            />
            <Input
              label={t("modal.leg2LineName")}
              value={values.leg2LineName}
              {...errProp(errors.leg2LineName)}
              onChange={(e) => updateField("leg2LineName", e.target.value)}
            />
          </div>
          <div className="fm-sim-grid">
            <Input
              label={t("modal.leg2ScheduledTime")}
              value={values.leg2ScheduledTime}
              {...errProp(errors.leg2ScheduledTime)}
              onChange={(e) => updateField("leg2ScheduledTime", e.target.value)}
            />
            <Input
              label={t("modal.leg2Platform")}
              value={values.leg2Platform}
              placeholder={t("modal.leg2PlatformPlaceholder")}
              {...errProp(errors.leg2Platform)}
              onChange={(e) => updateField("leg2Platform", e.target.value)}
            />
          </div>
        </section>

        {/* Journey settings */}
        <section className="fm-form-section" aria-label={t("modal.settingsAria")}>
          <span className="fm-section-kicker">{t("modal.settingsKicker")}</span>
          <div className="fm-sim-grid">
            <Input
              label={t("modal.userBuffer")}
              type="number"
              min={0}
              value={values.userBufferMin}
              {...errProp(errors.userBufferMin)}
              onChange={(e) => updateField("userBufferMin", e.target.value)}
            />
            <Select
              label={t("modal.platformRelation")}
              value={values.platformRelation}
              {...errProp(errors.platformRelation)}
              onChange={(e) =>
                updateField("platformRelation", e.target.value as PlatformRelation)
              }
              options={[
                { value: "same", label: t("modal.platformSameOption") },
                { value: "different", label: t("modal.platformDifferentOption") },
                { value: "unknown", label: t("modal.platformUnknownOption") }
              ]}
            />
          </div>
          <Input
            label={t("modal.alertEmail")}
            type="email"
            placeholder={t("modal.alertEmailPlaceholder")}
            value={values.alertEmail}
            hint={t("modal.alertEmailHint")}
            {...errProp(errors.alertEmail)}
            onChange={(e) => updateField("alertEmail", e.target.value)}
          />
        </section>

        {serverError ? (
          <ErrorState
            title={t("modal.createFailedTitle")}
            message={localizeApiErrorMessage("INTERNAL_ERROR", serverError, locale)}
          />
        ) : null}

        <div className="fm-inline-cluster" style={{ justifyContent: "flex-end" }}>
          <Button variant="secondary" size="sm" onClick={onClose}>
            {t("modal.cancel")}
          </Button>
          <Button type="submit" variant="primary" size="sm" loading={creating}>
            {creating ? t("modal.creating") : t("modal.createSubmit")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
