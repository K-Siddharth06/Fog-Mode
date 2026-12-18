import { useCallback, useEffect, useRef, useState } from "react";
import type { DataMode } from "@fog-mode/shared";
import {
  AppShell,
  Badge,
  Card,
  Panel,
  RevealOnScroll,
  SectionHeading,
  SnowfallBackdrop,
  WinterLandscape,
  WinterLoader,
  type NavItem,
  type WinterLoaderResult
} from "./components";
import { ConnectionPreview } from "./components/ConnectionPreview";
import { DesignSpecimen } from "./components/DesignSpecimen";
import { createTripSessionStore, useTripSession } from "./hooks/useTripSession";
import { useI18n } from "./i18n";
import { runViewTransition } from "./lib/motion";

const ACTIVE_DATA_MODE: DataMode = "DEMO_SIMULATED";

const NAV_ORDER: Readonly<Record<string, number>> = {
  preview: 0,
  specimen: 1,
  methodology: 2
};

function readInitialNavId(): string {
  if (typeof window === "undefined") {
    return "preview";
  }
  const hash = window.location.hash.replace(/^#/, "");
  if (hash === "specimen" || hash === "methodology" || hash === "overview") {
    return hash === "overview" ? "preview" : hash;
  }
  return "preview";
}

export function App(): React.JSX.Element {
  const [activeNavId, setActiveNavId] = useState<string>(() => readInitialNavId());
  const activeNavRef = useRef<string>(activeNavId);
  const [navDirection, setNavDirection] = useState<"forward" | "back">("forward");
  const [heroStage, setHeroStage] = useState<"waiting" | "ready">(() =>
    typeof window === "undefined" ? "ready" : "waiting"
  );
  const [sessionStore] = useState(() => createTripSessionStore());
  const tripSession = useTripSession(sessionStore);
  const { t } = useI18n();
  const navItems: readonly NavItem[] = [
    { id: "preview", label: t("nav.overview") },
    { id: "specimen", label: t("nav.specimen") },
    { id: "methodology", label: t("nav.methodology") }
  ];

  useEffect(() => {
    void sessionStore.bootstrap();
  }, [sessionStore]);

  const navigateTo = useCallback(
    (nextId: string, pushHistory = true) => {
      const prevId = activeNavRef.current;
      if (nextId === prevId) {
        return;
      }
      activeNavRef.current = nextId;
      const prevOrder = NAV_ORDER[prevId] ?? 0;
      const nextOrder = NAV_ORDER[nextId] ?? 0;
      setNavDirection(nextOrder < prevOrder ? "back" : "forward");

      if (pushHistory && typeof window !== "undefined") {
        const hashValue = nextId === "preview" ? "#overview" : `#${nextId}`;
        window.history.pushState({ navId: nextId }, "", hashValue);
      }

      runViewTransition(() => {
        setActiveNavId(nextId);
      });
    },
    []
  );

  // Sync browser back & forward history events seamlessly with directional transition
  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const onPopState = () => {
      const targetId = readInitialNavId();
      const prevId = activeNavRef.current;
      activeNavRef.current = targetId;
      const prevOrder = NAV_ORDER[prevId] ?? 0;
      const nextOrder = NAV_ORDER[targetId] ?? 0;
      setNavDirection(nextOrder < prevOrder ? "back" : "forward");
      setActiveNavId(targetId);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const handleLoaderComplete = useCallback(
    (result: WinterLoaderResult) => {
      setHeroStage("ready");
      if (result.backendOnline && sessionStore.getSnapshot().offlineMode) {
        void sessionStore.bootstrap();
      }
    },
    [sessionStore]
  );

  return (
    <>
      <WinterLoader onComplete={handleLoaderComplete} />

      <AppShell
        navItems={navItems}
        activeNavId={activeNavId}
        onSelectNav={(id) => navigateTo(id, true)}
        dataMode={ACTIVE_DATA_MODE}
      >
        {/* Persistent upper sky frame: single continuous SnowfallBackdrop never resets across routes */}
        <div
          className="fm-persistent-sky-host"
          data-view={activeNavId === "preview" ? "hero" : "compact"}
        >
          <div className="fm-persistent-snow-frame">
            <SnowfallBackdrop />
          </div>

          <div
            key={activeNavId}
            className="fm-page-stage"
            data-direction={navDirection}
          >
            {activeNavId === "preview" ? (
              <section
                className="fm-sky-band fm-sky-band--hero fm-sky-band--persistent"
                aria-labelledby="hero-route-heading"
              >
                <ConnectionPreview
                  heroStage={heroStage}
                  session={tripSession}
                  onOpenSpecimen={() => navigateTo("specimen", true)}
                  onOpenMethodology={() => navigateTo("methodology", true)}
                />
              </section>
            ) : null}

            {activeNavId === "specimen" ? (
              <DesignSpecimen showBackdrop={false} />
            ) : null}

            {activeNavId === "methodology" ? (
              <div>
                <section className="fm-sky-band fm-sky-band--compact fm-sky-band--persistent">
                  <div className="fm-container fm-sky-band__inner">
                    <div className="fm-hero-lead">
                      <div className="fm-pill-row">
                        <span className="fm-sky-pill" title={ACTIVE_DATA_MODE} data-mode={ACTIVE_DATA_MODE}>
                          {t("risk.state.NEUTRAL")}
                        </span>
                        <span className="fm-sky-pill fm-sky-pill--chai">
                          {t("methodology.pill")}
                        </span>
                      </div>
                      <div className="fm-headline-block">
                        <h1 className="fm-hero-display">
                          {t("methodology.heading")}
                        </h1>
                      </div>
                      <p className="fm-hero-summary">
                        {t("methodology.summary")}
                      </p>
                    </div>
                  </div>
                  <WinterLandscape showTrain={false} />
                </section>

                <div className="fm-editorial-band">
                  <div className="fm-container fm-lower-band">
                    <div className="fm-grid-3">
                      <RevealOnScroll staggerIndex={0}>
                        <Card tone="paper">
                          <SectionHeading
                            as="h2"
                            kicker={t("methodology.step1Kicker")}
                            title={t("methodology.step1Title")}
                            meta={<Badge tone="SAFE" label={t("methodology.step1Badge")} />}
                          />
                          <Panel tone="icy">
                            <p className="fm-state-box__body tabular-nums">
                              {t("methodology.step1Body")}
                            </p>
                          </Panel>
                        </Card>
                      </RevealOnScroll>
                      <RevealOnScroll staggerIndex={1}>
                        <Card tone="paper">
                          <SectionHeading
                            as="h2"
                            kicker={t("methodology.step2Kicker")}
                            title={t("methodology.step2Title")}
                            meta={<Badge tone="AT_RISK" label={t("methodology.step2Badge")} />}
                          />
                          <Panel tone="icy">
                            <p className="fm-state-box__body tabular-nums">
                              {t("methodology.step2Body")}
                            </p>
                          </Panel>
                        </Card>
                      </RevealOnScroll>
                      <RevealOnScroll staggerIndex={2}>
                        <Card tone="paper">
                          <SectionHeading
                            as="h2"
                            kicker={t("methodology.step3Kicker")}
                            title={t("methodology.step3Title")}
                            meta={<Badge tone="NEUTRAL" label={t("risk.state.NEUTRAL")} />}
                          />
                          <Panel tone="icy">
                            <p className="fm-state-box__body">
                              {t("methodology.step3Body")}
                            </p>
                          </Panel>
                        </Card>
                      </RevealOnScroll>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </AppShell>
    </>
  );
}
