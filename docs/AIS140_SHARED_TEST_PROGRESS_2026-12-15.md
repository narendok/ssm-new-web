# AIS140 Shared TEST progress — 15 Dec 2026

## Verified state

- Shared TEST project: `HLPL-AIS140-A3-TEST-01` (`c2d1d6ae-5452-4b46-8907-7ec6993c60c0`), Hardware + firmware track.
- Requirements baseline: Rev 01; the 18 department review responses recorded in the active requirement sheet are approved. This is a TEST baseline, not a customer-approved specification.
- Lifecycle: `CM_01` and `G0_01` are recorded complete. G0_01 has seven saved tasks marked complete and an independently approved HR stage review. The linked charter evidence `HLPL-HR-TEST-G001-01` is explicitly synthetic Shared TEST evidence.
- Localhost Project Analysis live capture shows the same project, 2/80 applicable stages complete, 3/3 linked deliverables complete, and the full lifecycle Gantt. Screenshot: `artifacts/ais140-project-workflow-live-2026-12-15.png`.
- Vault draft preview was opened, reloaded, then opened again. The locked 12 V value sourced from `INT-0047` persisted. The HSI draft remains `Draft · Release not recorded`, with 48 missing fields / 6% completion. This is the only generated AIS140 draft family found linked to this project in Shared TEST; the SOR source is also present. Screenshots: `artifacts/ais140-vault-hsi-full-preview-live-2026-12-15.png` and `artifacts/ais140-vault-hsi-reload-live-2026-12-15.png`.
- Before the cache change, startup requested `getSharedTestWorkspace` twice (6,627,645 bytes each) within 20 seconds. I added a Shared TEST-only 60-second query freshness window; saves still refresh through invalidation. After the change, the same 55-second capture made one 6,627,645-byte workspace request and one 3,999,869-byte coordination request during startup, then zero `/_serverFn` requests and zero response bytes in the following 30 seconds. Focused polling checks pass. Browser direct auth response was 1,900 bytes. A fresh authenticated `get_shared_test_workspace` RPC returned 7,446,149 JSON bytes (about 1,054,546 bytes when gzip-compressed locally). Supabase dashboard usage remains the authoritative source for plan egress totals.

## Gate blocker and code fix

Advancing from G0_01 to G0_02 was attempted through the authorized Shared TEST lifecycle RPC and rejected with `REQUIRED_EXIT_EVIDENCE_MISSING: Stage evidence · G0_01`. The evidence record is approved and linked to the project, but the current database trigger checks `fields.lifecycleStage` while the portal's stage-evidence form stores `fields.recordStage`. The additive migration `20261215150000_accept_record_stage_for_exit_evidence.sql` updates that lookup without weakening approval, project-link, or synthetic-evidence controls.

The migration has been authored locally but could not be applied to the remote Shared TEST database from this session: no authenticated Supabase CLI/SQL editor connection is available. Do not advance the project or describe G0_02 as started until that migration is applied and the gate is re-run successfully.

## Drafts and release limits

The current Shared TEST workspace snapshot contains one linked generated AIS140 document draft: `AIS140 Amendment 3 · Hardware–Software Interface · TEST Rev 01` (unissued), plus the synthetic SOR source. The other draft families and approved release evidence have not been live-verified for this project. No draft is a real certification record, and no release or customer sign-off is claimed.

## Captures

- `artifacts/ais140-analysis-current-live-2026-12-15.png`
- `artifacts/ais140-project-workflow-live-2026-12-15.png`
- `artifacts/ais140-vault-list-live-2026-12-15.png`
- `artifacts/ais140-vault-hsi-full-preview-live-2026-12-15.png`
- `artifacts/ais140-vault-hsi-reload-live-2026-12-15.png`
- `artifacts/ais140-egress-idle-live.png`
