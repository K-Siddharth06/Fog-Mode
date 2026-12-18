# Fog Mode — Native-Speaker Review Queue & Manual QA Checklist

All 8 target locales (`hi`, `kn`, `ta`, `te`, `ml`, `mr`, `bn`, `gu`) pass exact key parity (**353/353 keys**), placeholder parity, and render smoke tests against `en.json`. Because automated checks cannot verify idiomatic phrasing or railway register, please have native speakers review the items below.

---

## 1. Keys Flagged for Native-Speaker Review

| Language | Key(s) | Current Choice | Reason / Nuance to Confirm |
| :--- | :--- | :--- | :--- |
| `hi` | `risk.state.AT_RISK`, `simulator.presetTags.at-risk-stale` | `जोखिम में` | Avoids physical-danger feel of `खतरे में`; confirm vs `छूटने की आशंका`. Body copy clarifies `छूट सकती है`. |
| `kn` | `risk.state.AT_RISK`, `risk.summary.AT_RISK_*` | `ಅಪಾಯದಲ್ಲಿದೆ` | Concise for badge pills; confirm vs `ತಪ್ಪುವ ಸಾಧ್ಯತೆ` / `ಸಂದಿಗ್ಧ` to ensure train-connection nuance (not physical danger). |
| `ml` | `risk.state.AT_RISK`, `methodology.pill` | `അപകടസാധ്യത` | Confirm whether `നഷ്ടപ്പെടാൻ സാധ്യത` feels more natural for a train connection than `അപകടസാധ്യത`. |
| `ta` | `risk.reasons.TRANSFER_REQUIREMENT.detail`, `modal.platform*` | `பிளாட்ஃபார்ம்` | Everyday IRCTC loanword chosen over formal announcement term `நடைமேடை`; confirm preference. |
| `bn` | `hero.summarySentence`, `risk.reasons.LEG1_DELAY.*` | Mix of `দেরি` / `বিলম্ব` | Confirm consistent tone (`দেরি` conversational vs `বিলম্ব` formal railway announcements) and `ডেটা` vs `তথ্য`. |
| `mr` | `scenarios.indian-corridor-demo.*` | `म्हैसूर`, `बेंगळुरू`, `मंगळुरू` | Confirm preferred local-script spellings (`म्हैसूर` vs `मैसूरु`). |
| `gu` | `scenarios.indian-corridor-demo.*` | `બેંગલુરુ`, `મૈસુરુ`, `મેંગલુરુ` | Confirm preferred local-script spellings and natural register for `અપડેટ` / `એલર્ટ`. |
| All 8 | `fallback.warningHero`, `fallback.warningBand` | Translated full sentences | Confirm clarity and urgency without sounding alarmist or guaranteeing stale backup trains. |
| All 8 | `alerts.notificationStatus.*` | Mapped labels; `alert.notificationDetail` stays English | Raw backend `notificationDetail` contains dynamic English email/`MessageId` strings; future additive structured fields would enable full localization. |
| All 8 | `stations.ts` fictional stations | Transliterated (`Harbor Central`, `Frostwick Junction`, `Northpine Terminal`, `Snowcap Ridge`) | Confirm phonetic transliterations read naturally in each script. |

---

## 2. Intentional Scope Boundaries / Deviations

1. **Zero new dependencies (custom typed i18n module):** Used a `useSyncExternalStore`-based module in `frontend/src/i18n/` instead of `i18next` + `react-i18next` per approval, avoiding lockfile churn.
2. **Self-hosted / system Noto Sans fallbacks (no external CDN link):** `frontend/index.html` currently loads zero external font CDNs; Phase 5 added `:lang()` fallback stacks (`"Noto Sans Devanagari"`, `"Nirmala UI"`, etc.) without introducing external network dependencies.
3. **SNS / email alert bodies remain English:** Out of scope per instructions; noted for future work.
4. **Bengali danda (`।`, U+0964):** Retained as standard Bengali full-stop punctuation (expected by script-purity check).
5. **Optional stretch languages (`pa`, `or`):** Deferred until after native review of the 8 required languages.
6. **Phase 2 & Wave 1 pauses:** User requested `"continue with all phases"` after glossary review, so Phases 1–6 were completed end-to-end with separate commits per phase and per language on branch `feat/i18n`.

---

## 3. Manual QA Checklist (Every Screen × Every Locale)

Run `npm run dev` and `npm run dev:frontend`, open `http://localhost:5173/`, and verify at both **desktop (1280px)** and **mobile (360px)** widths:

- [ ] **Language Switcher (`AppShell`):** Opens via click/keyboard, shows native script names (`English`, `हिन्दी`, `ಕನ್ನಡ`, `தமிழ்`, `తెలుగు`, `മലയാളം`, `मराठी`, `বাংলা`, `ગુજરાતી`), closes on `Escape` / outside click, persists after page reload, and updates `<html lang>` + `<title>`.
- [ ] **English Baseline (`en`):** Pixel-identical typography, spacing, colors, snowfall, train panorama, pixel chai cup, custom cursor, and loader.
- [ ] **Overview — Hero & Verdict (`AT_RISK` / `SAFE` / `MISSED`):**
  - Check `DEMO_SIMULATED` tag remains visible alongside localized explanation in every language.
  - Verify `AT_RISK` clearly reads as *might miss, not certain* and `MISSED` as *already not possible*.
  - Verify times stay in Latin digits (`06:51 IST`) and train IDs (`FM-165`, `FM-268`, `FM-214`, `FM-272`) stay untranslated.
- [ ] **Transfer & Explainability Tab:** Verify all 4 risk reason items render cleanly with no clipped ascenders/descenders or overflowing cards at 360px.
- [ ] **Alert Deduplication & Simulator Tab:** Run preset sweep `SAFE → AT_RISK → MISSED → SAFE`, repeat same preset to verify localized duplicate-suppressed badge, run **Run Monitor Sweep**, verify pluralized summary text.
- [ ] **Journey Creator Modal:** Open modal, verify all scenario preset chips, labels, placeholders, platform dropdown options, and validation errors appear in the active language without clipping.
- [ ] **Methodology & Design Specimen Tabs:** Verify headings, cards, swatches, sample forms, and resilience states (`Loading`, `Empty`, `Error`).
- [ ] **Offline / Empty / Archived States:** Stop backend temporarily and confirm offline `503` banner and fallback view stay readable in each language.
- [ ] **Script-Specific Check (360px):** Pay extra attention to **Malayalam (`ml`)**, **Tamil (`ta`)**, **Telugu (`te`)**, and **Kannada (`kn`)** buttons, badges, subnav tabs, and modal chips for wrapping/overflow.
