# AIS140 Shared TEST progress — 15 Dec 2026

## Verified state

- Shared TEST project: `HLPL-AIS140-A3-TEST-01` (`c2d1d6ae-5452-4b46-8907-7ec6993c60c0`), Hardware + firmware track.
- Requirements baseline: sheet `778467a3-571c-4893-960b-a58aaeb30d77`, Rev 01 / Version 129, status `Approved` (the portal's locked-baseline state). Four selected rows have final values and 18/18 recorded department feasibility responses. The audit event records approval by TEST Executive Admin at `2026-12-14T21:36:46.988698Z`. This is an internal TEST baseline, not a customer-approved specification.
- Lifecycle: `CM_01` and `G0_01` are recorded complete. There are five saved G0_01 tasks, all `Complete`, and an independently approved HR stage review. The linked charter evidence is explicitly synthetic Shared TEST evidence. The project remains at `G0_01`; `G0_02` has not started.
- Localhost Project Analysis live capture shows the selected project, current stage `G0_01`, 3% recorded progress, and the phase/stage overview with the full Gantt below. Screenshot: `artifacts/ais140-analysis-selected-live-2026-12-15.png`. The live view's TG-0 card says 2/7 stages complete; do not read that as 2/80.
- Vault draft preview was opened, reloaded, then opened again. The locked 12 V value sourced from `INT-0047` persisted. The HSI draft remains `Draft · Release not recorded`, with 48 missing fields / 6% completion. This is the only generated AIS140 draft family found linked to this project in Shared TEST; the SOR source is also present. Screenshots: `artifacts/ais140-vault-hsi-full-preview-live-2026-12-15.png` and `artifacts/ais140-vault-hsi-reload-live-2026-12-15.png`.
- Before the cache change, startup requested `getSharedTestWorkspace` twice (6,627,645 bytes each) within 20 seconds. I added a Shared TEST-only 60-second query freshness window; saves still refresh through invalidation. A fresh 55-second capture made one workspace request and one coordination request during startup, then zero `/_serverFn` requests in the following 30 seconds. A second authenticated localhost root-page capture observed seven one-time server-function responses totaling 11,439,819 encoded bytes during startup, followed by zero calls / zero bytes during 31 seconds of idle. Per-route counts and sizes are in `artifacts/ais140-egress-live-measure-2026-12-15.json`; screenshot: `artifacts/ais140-egress-measure-current.png`. This measures browser-to-localhost server-function responses, not Supabase's billed egress counter. The 20.851 GB already shown in the supplied Supabase screenshot is historical organization usage and is not undone by stopping polling; the dashboard remains authoritative for billed usage.

## Gate blocker and code fix

Advancing from G0_01 to G0_02 was attempted through the authorized Shared TEST lifecycle RPC and rejected with `REQUIRED_EXIT_EVIDENCE_MISSING: Stage evidence · G0_01`. The evidence record is approved and linked to the project, but the current database trigger checks `fields.lifecycleStage` while the portal's stage-evidence form stores `fields.recordStage`. The additive migration `20261215150000_accept_record_stage_for_exit_evidence.sql` updates that lookup without weakening approval, project-link, or synthetic-evidence controls.

The migration has been authored locally but could not be applied to the remote Shared TEST database from this session: the local ignored config has a TEST service-role key but no database password or authenticated Supabase CLI token, and no SQL editor tool is connected here. Do not advance the project or describe G0_02 as started until that migration is applied and the gate is re-run successfully.

## Drafts and release limits

The current Shared TEST workspace snapshot contains one linked generated AIS140 document draft: `AIS140 Amendment 3 · Hardware–Software Interface · TEST Rev 01` (unissued), plus the synthetic SOR source. The other draft families and approved release evidence have not been live-verified for this project. No draft is a real certification record, and no release or customer sign-off is claimed.

## Captures

- `artifacts/ais140-analysis-current-live-2026-12-15.png`
- `artifacts/ais140-project-workflow-live-2026-12-15.png`
- `artifacts/ais140-vault-list-live-2026-12-15.png`
- `artifacts/ais140-vault-hsi-full-preview-live-2026-12-15.png`
- `artifacts/ais140-vault-hsi-reload-live-2026-12-15.png`
- `artifacts/ais140-egress-idle-live.png`
- `artifacts/ais140-analysis-selected-live-2026-12-15.png`
- `artifacts/ais140-vault-hsi-preview-live-2026-12-15.png`
- `artifacts/ais140-egress-measure-current.png`
- `artifacts/ais140-egress-live-measure-2026-12-15.json`
