# AIS140 Shared TEST progress — 15 Dec 2026

## Verified state

- Shared TEST project: `HLPL-AIS140-A3-TEST-01` (`c2d1d6ae-5452-4b46-8907-7ec6993c60c0`), Hardware + firmware track.
- Requirements baseline: sheet `778467a3-571c-4893-960b-a58aaeb30d77`, Rev 01 / Version 129, status `Approved` (the portal's locked-baseline state). Four selected rows have final values and 18/18 recorded department feasibility responses. The audit event records approval by TEST Executive Admin at `2026-12-14T21:36:46.988698Z`. This is an internal TEST baseline, not a customer-approved specification.
- **Current authenticated localhost check (15 Dec 2026):** Shared TEST opens on `127.0.0.1:5199` as MAIN ADMIN and remains authenticated after reload. Project Analysis and the workflow popup show current stage `G0_02 · Hardware Technical Feasibility & Preliminary Costing`, `2/80` applicable stages complete (`3%`), and `7/12` total saved tasks complete. The five `G0_02` EHW tasks remain `Open`, assigned to Avery Vale. `G0_03` is `Ready` next but has no saved tasks. `CM_02`, `G0_06`, `G0_03` and `G0_04` are not complete. Do not advance or claim Gate 0 completion until the assigned departments record their evidence and reviews.
- Project Analysis Quick View reports `4/4` existing deliverables complete/approved and `0` linked handoffs; these are only the four already-recorded items and do not imply lifecycle completion. TG-0 has `2/7` stages recorded, while the whole applicable lifecycle remains `2/80` (`3%`).
- Vault contains HSI draft `AIS140 Amendment 3 · Hardware–Software Interface · TEST Rev 01` (document `cf5e0d07-f33d-4f96-9043-e3c6ec7194dc`). Its saved baseline link is Rev 1 / v129 and the preview carries `INT-0047 = 12 V` with source references. The draft was captured at `G0_01`; that immutable snapshot stage differs from the project's current `G0_02`. It remains unissued, release is not recorded, and 48 document inputs/evidence are still open (6% sourced). The preview explicitly states that requirements approval is not pending. No private original file is attached to this HSI draft.
- The TCU-03 source pack documents candidate parts including STM32G0B1CET6, Quectel L89 and EG915. These are reference evidence only: the project's exact PCB/TOP, firmware build, harness and approved BOM revisions, current sourcing status and project-specific selection are not yet pinned. CAN/OBD stays excluded unless the selected firmware and variant evidence closes that gap.
- Frozen-baseline wording was checked again in the live HSI create preview. It now explicitly says `requirements approved in Rev 1` and calls the 48 unfinished values `document inputs open`; the preview no longer calls requirement applicability or release review “pending.” Old intake wording is reframed only in generated draft output, while the immutable source notes in the approved requirements sheet remain unchanged. True document gaps (for example missing MCU/pinout source, voltage limits and acceptance evidence) remain visibly open and must be completed before issue/release. A synthetic recorded test failure would still retain its own QA review state.
- Before the cache change, startup requested `getSharedTestWorkspace` twice (6,627,645 bytes each) within 20 seconds. I added a Shared TEST-only 60-second query freshness window; saves still refresh through invalidation. A fresh 55-second capture made one workspace request and one coordination request during startup, then zero `/_serverFn` requests in the following 30 seconds. A second authenticated localhost root-page capture observed seven one-time server-function responses totaling 11,439,819 encoded bytes during startup, followed by zero calls / zero bytes during 31 seconds of idle. Per-route counts and sizes are in `artifacts/ais140-egress-live-measure-2026-12-15.json`; screenshot: `artifacts/ais140-egress-measure-current.png`. This measures browser-to-localhost server-function responses, not Supabase's billed egress counter. The 20.851 GB already shown in the supplied Supabase screenshot is historical organization usage and is not undone by stopping polling; the dashboard remains authoritative for billed usage.

## Gate evidence fix (resolved) and remaining feasibility gate

The initial advance from G0_01 to G0_02 was rejected because the lifecycle trigger read `fields.lifecycleStage` while the portal stored stage evidence in `fields.recordStage`. Migration `20261215150000_accept_record_stage_for_exit_evidence.sql` corrected the lookup without weakening approval, project-link, or synthetic-evidence checks. It was applied to Shared TEST and the project now reads `G0_02` after reload, so that original blocker is resolved.

The next gate is substantive, not a migration issue: five assigned EHW tasks are open, while mechanical and firmware feasibility tasks and the joint Gate 0 review are not recorded. Candidate part numbers and interface requirements exist in the reference pack, but no exact project-specific PCB/TOP/harness/firmware selection, BOM revision, current availability evidence or signed departmental disposition is pinned. Keep G0_02 current and G0_03 only ready until those records are reviewed.

### G0_02 EHW task-to-source readiness

| Saved EHW task | Source evidence available | Missing evidence before completion |
|---|---|---|
| Assess global silicon availability, allocation risks, and authorized distributor lead times | Key-Part Analysis names STM32G0B1CET6; the BOT BOM is labeled V3.3.5 / CAN-FW-TBD. | No selected project MPN/approved BOM line, distributor quote, stock date, allocation confirmation or PCN/obsolescence check. A part name in a reference document is not a current sourcing assessment. |
| Draft preliminary hardware architecture block diagram and functional partition | TCU-03 System Architecture Report Rev A; HSI `HLPL-HSI-EHW-009` Rev 0.4 identifies TCU-EG-03, BOT V3.3.5 and TOP V3.0.5; Key-Part Analysis identifies STM32G0B1CET6, Quectel L89 and EG915 as reference components. | These revisions are not pinned to this project. Amendment 3 trailer RFID needs an approved reader, electrical/mechanical interface and data contract. Statutory server interface is standards context only; no live endpoint is authorized or evidenced. Architecture may be drafted as a candidate with TBD boundaries, not frozen. |
| Estimate initial BOM costing and target margin roll-up against project envelope | BOT BOM V3.3.5 and TOP/BOT BOM variant workbook are present. | BOT workbook contains `#ERROR!`; TOP/BOT workbook contains `#REF!`; no clean, project-approved BOM or target cost/margin envelope is recorded. Do not publish a numeric project estimate from these source files as-is. |
| Evaluate long-lead active and passive components in PartsBench | Reference BOM and Key-Part Analysis list candidate components. | No exact project-selected BOM, live PartsBench availability readback, authorized supplier lead-time citation or sourcing disposition was recorded in this live check. |
| Author, review, and baseline hardware feasibility technical report | PRS Rev A, System Architecture Rev A, HSI Rev 0.4, Key-Part Analysis, BOMs and Device Bring-Up Procedure Rev 0.1 are candidates for a cited draft. | The EHW-owned report/task has not been saved or reviewed in the project. It must distinguish candidate reference facts, project decisions, exclusions and unresolved inputs and remain unissued until an authorized reviewer signs. |

The `TCU-03_AIS-140_OTA-Command-Guide_CAN-FW-TBD.xlsx` names firmware `AIS-01-09102026-1`; CAN/OBD is explicitly separate and inactive/unverified. Keep this reference firmware out of the project's selected-build field until a source revision and checksum are accepted. The controlled Amendment 3 PDF is Rev 01, SHA-256 `f9197770a201e305e76a08235bdcfb2954a2dc6c0ee120a7a123ebba2f5fb5e7`; clauses 3.1.1.27–28 support five-minute RFID read/store and configurable or backend-requested push, but do not identify the new reader or the project backend interface.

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

## Locked-baseline draft wording refinement

- `traceHardwareRequirements` wording is normalized across all generated hardware draft sections after merging the approved requirements, design, and template rows. `Release review pending` on an unissued draft field is now `Document input open`; stale intake applicability notes are labeled as resolved by the exact approved revision. Canonical requirement/source records are not rewritten.
- Vault's locked-baseline summary separates approved requirement state from remaining document inputs. The live preview shows `Requirements Rev 1 · version 129`, the saved `INT-0047` value (`12 V`), and `48 document inputs open` / `6% fields sourced`.
- Regression checks cover both normal and intentionally unresolved evidence. The raw failure text `Recorded FAIL, review pending` is retained so this wording refinement cannot hide a genuine QA decision.
- Verified on localhost Shared TEST as MAIN ADMIN; reloaded the page, reopened the HSI draft preview, and confirmed no `provisional intake`, `applicability pending`, or `Release review pending` phrase remains in generated output. The actual requirement sheet still preserves its original raw intake comment for audit traceability.

## System Architecture draft — live Shared TEST check

- Registered `AIS140 Amendment 3 · System Architecture Report · TEST Rev 01` in Vault as an unissued metadata-only draft, document `HLPL-AIS140-A3-TEST-01-SAL-DOC-A47D96FEE25D4AADB47D59AEEBC06974-01`.
- The record links to approved requirements sheet `778467a3-571c-4893-960b-a58aaeb30d77` (Rev 1 / v129) and source enquiry record `296b1fbb-f14a-4aad-82a9-e67511caef61`. Live preview contains four selected requirement rows, source references (controlled Amendment 3 PDF and synthetic TEST SOR), and five separate engineering decisions still needing evidence.
- Preview explicitly states that requirement approval is complete for Rev 1 and that requirements approval is not pending. To avoid the misleading generic `0% fields sourced` meter, ARCH now labels the five gaps as `open engineering/document inputs`; other draft families retain their own completion measure.
- The draft has no uploaded private original, document approval or release. It is not a certification or released product configuration. Local production build passed after the wording fix; in-app localhost remains signed in as MAIN ADMIN and shows this Vault record.
- Compared the generated architecture report against the supplied Rev A source outline (purpose/scope; system context and interfaces; hardware architecture; thermal/derating/reliability; supervision/fault behaviour; history/abbreviations). Template v2026-12-15.2 adds a coverage table identifying which areas are baseline-backed, partial, or still unevidenced. It preserves the boundary: TCU-03 reference components are not selected project revisions.
- Saved follow-up draft `AIS140 Amendment 3 · System Architecture Report · TEST follow-up Draft 02`, record `HLPL-AIS140-A3-TEST-01-SAL-DOC-81AABB48A20844CDB08BD488C3C8B52D-01`, linked to the prior unissued Draft 01. After a full browser reload, MAIN ADMIN still sees the same source-linked selected requirements, Rev 1 / v129 approval, the reference coverage map, and five open engineering/document inputs. Both records remain unissued; no release is recorded.

## Frozen requirements wording and localhost re-verification — 15 Dec 2026

- Localhost TEST is available on ports `5199` and `5200` (HTTP 200). The in-app `5199` session remains signed in as MAIN ADMIN across a full page reload; Shared TEST workspace and Vault content load after the initial loading state.
- Architecture draft generation now rewrites requirement source notes that say “pending review” as an explicitly open technical follow-up, and marks old provisional intake text as historical and superseded by approved Rev 1 v129. It preserves the actual evidence gaps and source links; it does not change the locked requirement sheet.
- The sign-off panel now says `Document Review & Release` and `Requirements already approved · document sign-off only`. Missing author/reviewer/release states are expressed as `Draft · not submitted`, `Awaiting document technical review`, and `Awaiting document release authorization`, so they cannot be mistaken for requirement approval.
- Created and saved `AIS140 Amendment 3 · System Architecture Report · TEST follow-up Draft 03`, document `HLPL-AIS140-A3-TEST-01-SAL-DOC-FFCA24BB7793413591355A0E0559B022-01`, with template version `2026-12-15.3`. Reloaded localhost and reopened the saved preview. It still links to frozen Rev 1 / v129 and clearly states requirements approval is not pending. The document itself remains a draft, unissued; no review or release is claimed.
- `node --test tests/system-architecture-draft.test.cjs`: 2 passed. `npm run build`: passed after the wording and sign-off changes. The build still prints existing deprecation and large-chunk warnings. DOCX visual rendering has not been verified because LibreOffice is not installed/on PATH in this environment.
- GitHub sync was not attempted: this worktree contains roughly 190 mixed modified/untracked paths from the broader active goal. Committing the milestone from this state would also include unrelated and still-unreviewed portal changes; the verified files remain local for a clean, scoped commit later.

## Vault request-size check — 15 Dec 2026

- Isolated the Vault route from the mounted Project Analysis screen when opening a draft, so viewing a saved draft does not also load the full workspace and coordination snapshots. Deferred the complete workspace/coordination snapshots, requirement-sheet history, catalogue, and engineering-source reads until document editing needs them. The saved document itself loads only when `Preview draft` is opened.
- Captured browser server-function response sizes on localhost TEST after a clean reload: Vault list `179,354` bytes and controlled-file metadata `147` bytes (179,501 bytes total). Opening the saved architecture preview then fetched only the draft snapshot (`9,789` bytes). Neither `getSharedTestWorkspace` (previously 6,633,227 bytes) nor `getCoordination` (previously 4,003,558 bytes) nor `getProjectInputs` (previously 516,261 bytes) ran in the verified reload/preview sequence. Combined measured responses fell from about 11.6 MB to 189 KB (about 98.4% lower) for these captured app-server responses.
- This is a localhost app-response measurement, not a per-query Supabase meter. The Supabase dashboard still reports `17.321 GB` uncached egress for `ssm-one-test` in the 23 Nov–23 Dec cycle and says totals refresh hourly; the organization quota warning remains active. The code change cannot erase already accumulated usage, and this measurement does not claim to have cleared the quota restriction.
- Reload preserved the MAIN ADMIN TEST session and the AIS140 architecture draft. The preview states `Frozen / Approved · Rev 1 · version 129`, says requirements approval is not pending, and lists five remaining architecture/document inputs separately from document review and release. No baseline, approval, or release data was changed.
- `npm run build` passed after the request gating change; existing deprecation and large-chunk warnings remain. GitHub sync remains deferred because this worktree still has roughly 190 mixed modified/untracked paths; a scoped push cannot be made safely from this shared tree yet.

## Localhost sign-in refresh and unissued-draft wording — 15 Dec 2026

- The stale in-app browser tab showed a connection-refused page although the Vite server on `127.0.0.1:5199` was listening and returned HTTP 200. Reloading the existing tab restored the portal; it completed TEST session validation and returned to Avery Vale, EHW Lead without requesting another password. Shared TEST project/workspace data loaded after sign-in.
- Live view is the AIS140 Amendment 3 Haulage Tracker project (`HLPL-AIS140-A3-TEST-01`) in Department Work. It shows current stage `G0_02`, 5 open EHW tasks, 0 project-linked deliverables, and no pending approvals. No task, review, approval, or lifecycle state was changed in this check.
- Vault UI now presents two distinct lines: `Document: Draft / unissued · Release: Not recorded` and `Requirements baseline: Approved / frozen · Rev N` when a locked baseline is linked. A missing baseline is labeled `Not linked to this draft`. DOCX fallbacks for missing metadata now say `not recorded`; an absent HSI variant says it is not recorded and must be verified before document release review. It no longer implies that requirements are pending after a freeze.
- The AIS140 project filter in the EHW Vault currently returns no project-scoped records for this role, so the changed Vault line could not be live-previewed in this role. The accessible all-project EHW records are separate documents/projects. Prior MAIN ADMIN live preview verification of AIS140 Rev 1 / v129 remains in the preceding entries.
- Verification this turn: focused DOCX tests (2 passed), system architecture draft tests (2 passed), and `npm run build` passed. This verifies the local code path; it is not a live AIS140 EHW Vault preview. No Shared TEST data was modified.
- Stage `G0_02` inspection confirms five saved EHW tasks assigned to Avery Vale, all `Open`: evaluate long-lead active/passive components; assess silicon availability/allocation and distributor lead times; author the hardware feasibility report; draft the preliminary hardware architecture/block diagram; and estimate BOM cost/margin. Stage Work lists 0 linked deliverables. The TEST roster offers a second EHW employee for assignment, but no reassignment was made. These are evidence gaps for Gate 0; no task was marked complete and no review was fabricated.
- A read-only attempt to open the Sales role route in a second in-app tab reused the authenticated EHW session and redirected to `?role=ehw`; it did not grant Sales scope. This confirms the next Vault preview check must use an actual authorized Sales/Admin sign-in, rather than changing the URL role parameter. The duplicate tab was closed; the original EHW AIS140 workspace remains open.
- Follow-up visual check: opened the saved `TEST · Fleet OBD · HSI with verified PCB` draft in the authenticated EHW Vault. After reload it showed `Requirements baseline: Approved / frozen · Rev 1`; its full portal preview showed `Frozen / Approved · Rev 1 · version 58`, listed the remaining document/evidence inputs separately, and explicitly said requirements approval is not pending. This is a live check of the Vault display pattern with an approved baseline, not a document from the AIS140 Amendment 3 project.
- Corrected the saved-snapshot renderer so previously registered draft previews with a frozen baseline also reframe legacy `Release review pending` source notes as document inputs. All generated draft families now apply the same frozen-baseline wording while keeping document/release status separate. If a hardware draft has no approved baseline linked, its source row now says `Requirements baseline not linked` instead of conflating that gap with release review.
- Final `npm run build` passed after these changes. The TEST session remained signed in as Avery Vale · EHW Lead after a full reload; localhost returned HTTP 200. No shared database record was altered.

## Localhost recovery and baseline state verification — 15 Dec 2026 (continued)

- After the Vite server returned HTTP 200, reopened the in-app browser at `http://127.0.0.1:5199/?role=ehw`. Existing Shared TEST session recovered as Avery Vale · EHW Lead, and AIS140/department data loaded. A page-level error occurred while opening the Add Document form; a reload returned to the signed-in workspace. No draft was saved from that attempt.
- Reopened the existing `TEST · Fleet OBD · HSI with verified PCB` document in Vault. The live detail page says `Document: Draft / unissued · Release: Not recorded` and `Requirements baseline: Approved / frozen · Rev 1`. Preview after reload shows `Frozen / Approved · Rev 1 · version 58`, identifies 22 open *document* items, and explicitly states `requirements approval is not pending`. This confirms that remaining document inputs are not being misrepresented as an unapproved requirements baseline.
- The verified HSI is the Fleet OBD sample, not the AIS140 Amendment 3 project. The AIS140 project remains at G0_02 with five open EHW tasks; no new AIS140 document, approval, release, or lifecycle completion is claimed. The newly added HW-FEAS template/export changes compile, but were not confirmed by a saved AIS140 preview in this session.
- `npm run build` passed. No Shared TEST records were changed during the verification. GitHub sync remains deferred because the worktree has unrelated mixed changes; do not push a broad commit without isolating the milestone.
- Refined `hardwareDraftParameterLabel` to convert camelCase document keys to readable labels (for example, `nominalSupplyVoltage` → `Nominal Supply Voltage`) while keeping `INT-####` catalogue labels and provenance intact. Reopened the HSI preview after a full reload; the portal table now shows readable field names and still states that the frozen requirements baseline is not pending. `npm run build` passed. This visual check remains Fleet OBD sample evidence, not AIS140 Amendment 3 completion.

## In-app browser refresh — 15 Dec 2026 (EHW session)

- Local Vite staging server on port `5199` was listening and returned HTTP 200 for the portal shell and compiled route module. The prior in-app tab intermittently showed its browser-level “This page didn't load” screen despite the healthy local response; reloading the existing `127.0.0.1` tab restored its authenticated Avery Vale · EHW Lead session without re-entering a password.
- Live Requirements & Feasibility view showed `HLPL-AIS140-A3-TEST-01`, Client Rev 01 Approved, `LOCKED · Rev 01`, 3 selected catalogue requirements, zero missing inputs, zero awaiting agreed values and zero blocked/conditional items. The four workflow cards all showed complete. The selected values visible in the sheet were GNSS `Yes`, vehicle/asset monitoring `Yes`, and nominal supply `12 V`; the baseline carries the synthetic TEST approval reference and is not real customer approval or certification.
- The same screen labels generated items as drafts from locked requirements. In code, the preview copy distinguishes the approved/frozen requirement baseline from open document inputs and says requirements approval is not pending; the document's own unissued/review status remains separate. An attempt to open Hardware Feasibility from this live EHW screen again ended in the in-app browser's generic page-load error before the preview could be read. This turn therefore does **not** add live AIS140 Hardware Feasibility preview evidence.
- After the browser-level retry, opened Project Analysis from the portal navigation and selected the same AIS140 project. Live analysis showed current `G0_02` with 5 visible tasks; Gate 0 shows 2/7 stages, later lifecycle groups are still planned/empty, Quick View lists 4/4 recorded deliverables approved and 0/0 handoffs blocked, and the Gantt repeats the 2/7 stage count. The 4/4 figure is only the existing recorded set; it is not full lifecycle or deliverable-set completion. The authenticated EHW account can see the project analysis but cannot use it as proof that all remaining department feasibility gates or release outputs are done.
- No task, review, baseline, document, lifecycle stage, or Shared TEST record was changed in this refresh. The local process remained alive and the portal shell continued to return HTTP 200 after the browser error. Existing saved AIS140 HSI/System Architecture preview evidence above remains the prior verified evidence; this session only re-verified the locked baseline view and the browser error boundary.

## Local draft-preview crash and TEST sign-in check — 15 Dec 2026 (continued)

- Fixed the local Vault draft-preview crash: `draftFieldLabel` called `hardwareDraftParameterLabel` without importing it. Added the missing import in `SharedDocumentVault.tsx`; the staging Vite server served the app and component successfully, and `npm run build` completed successfully.
- Reopened the in-app browser at `http://127.0.0.1:5199`. The TEST sign-in form loaded, but both existing private-map identities tried (Admin and Avery/EHW) were rejected by the server with “The TEST email or password was not accepted.” Clipboard contents were cleared after each attempt. No password was exposed in the portal or chat, and no credentials were reset.
- Since authentication did not succeed, the fixed draft preview could not be re-opened live this pass. Do not claim post-fix authenticated preview verification. The previously verified AIS140 baseline remains `LOCKED · Rev 01`; remaining draft/document inputs are separate document lifecycle items and do not mean requirements approval is pending.
- No Shared TEST database records were changed. Next verification needs a valid provisioned TEST password/session; then reopen a draft preview and confirm frozen requirements remain approved while document review/release status stays distinct.

## Shared TEST configuration recheck — 15 Dec 2026 (continued)

- Rechecked localhost in the in-app browser: port `5199` responds HTTP 200 and the TEST-only shell renders. It is currently left open on the signed-out TEST login screen.
- Read-only inspection of the Supabase organization project list confirmed `ssm-one-test` and `ssm-one-staging` are distinct projects with different project references and regions. The configured TEST project has only Supabase's `main` branch, labeled `PRODUCTION`; that branch label does not mean it shares a project/database with `ssm-one-staging`. `ssm-one-test` remains the isolated TEST target for this goal.
- The local publishable key successfully reaches Auth settings, but the private server key receives HTTP 401 from the Supabase Auth admin endpoint. Do not replace it with a key from the production-labeled branch until a distinct TEST target is confirmed. Existing stored test passwords were rejected at sign-in, so there is no authenticated post-fix preview evidence this turn.
- No Shared TEST or production records, credentials, or branch configuration were changed. The previously verified frozen AIS140 requirements baseline remains distinct from unissued/pending document-review states; no claim of further lifecycle progress is made.

## TEST Auth recovery recheck — 15 Dec 2026 (continued)

- Reopened the organization project list and confirmed the isolated TEST target is `ssm-one-test`; `ssm-one-staging` is a separate Supabase project. Rechecked the in-app portal at port `5199`; it returns to the signed-out TEST shell and is left open there.
- The configured publishable key still passes the read-only Auth settings request, while the private server key gets HTTP 401 from the Auth admin endpoint. The dashboard's Auth Users and Legacy API Keys pages remained on loading indicators; the empty-looking user list is not proof that the project has zero users, and the key page did not expose a usable key. No credentials were changed.
- Repeated the Auth admin request using Supabase's documented `apikey`-only format for new `sb_secret` keys; it still returned 401. A second read-only probe with that same private key returned 401 for both `/auth/v1/settings` and `/rest/v1/`, while the configured publishable key remained accepted for Auth settings. This indicates the saved private key is not active/valid for the configured TEST project, rather than a missing bearer-header workaround.
- The stored password map was rejected at login. No additional password guesses, account creation, password reset, or database mutation was performed. Restore a working isolated TEST admin key/session before continuing Auth-backed lifecycle writes; continue read-only code/document work meanwhile.
- Removed the Vault draft editor phrase “Verification stays pending,” which could be mistaken for a frozen requirements baseline still awaiting approval. It now says the notes are document inputs and do not reopen the approved requirements baseline. The DOCX/portal preview sign-off mapping already renders an unsubmitted author as “Draft · not submitted” and document review/release separately from requirements approval.
- Validation after the wording change: `npm run build` passed; localhost port `5199` still returned HTTP 200. This was a local UI wording/build check only, not an authenticated Shared TEST preview.
- Supabase CLI is not installed on PATH, and no Supabase connector tool is available in this session, so there is no alternate authenticated route to retrieve the active TEST secret key while the Dashboard key view is stuck loading.
- The Supabase Connect dialog later loaded and showed a `SUPABASE_SECRET_KEY` copy control for the isolated `ssm-one-test` project. Clicking Copy did not transfer the value into the local Windows clipboard, so `.env.staging.local` remained unchanged. Credential entry/update must be completed by the user; once the active TEST secret is entered under the existing server-key setting, I can retry the read-only checks and resume authenticated validation. The key was not printed or copied into chat.

## Localhost and TEST session recovery — 15 Dec 2026 (latest check)

- Confirmed the localhost Vite server on `127.0.0.1:5199` is listening and returns HTTP 200. Reloading the in-app browser restored the portal; the stale browser-level connection error no longer appears.
- The portal's TEST sign-in dialog reports an active Executive Admin session and the app is labeled TEST. No password was re-entered, reset, or displayed. Closed the dialog and left the in-app browser on AIS140 Project Analysis.
- Live page state shows `HLPL-AIS140-A3-TEST-01`, current stage `G0_02` (Hardware Technical Feasibility & Preliminary Costing), 2/80 applicable lifecycle stages complete (3%), 4/4 currently recorded deliverables approved, and 0/0 handoffs blocked. This is saved TEST portal data, not full lifecycle completion or certification.
- Tightened a DOCX regression assertion that incorrectly matched any occurrence of “pending” after the phrase “Requirements”; the test now specifically rejects a pending requirements baseline while permitting separate document review states. The focused locked-baseline and DOCX checks pass (2/2).
- The generated DOCX already prints `Requirements baseline: Rev 1 · version 58 · locked-sheet` and explicitly states the linked baseline is approved; the open reviewer decision and technical/release sign-offs apply to the document only. Further wording review can continue with the user after the current localhost/sign-in check.

## Frozen requirements vs document open items — live preview refinement — 15 Dec 2026

- Refined the shared document open-item formatter so a frozen baseline suppresses obsolete “requirements baseline/approval pending” text, while generic reviewer/release entries are labeled as document review items. The printable portal preview and DOCX now share this formatter; the DOCX section is titled “Open document inputs & evidence.”
- Replaced the misleading “0% fields sourced” badge on frozen-baseline drafts with a traceable count of unique locked Master IDs mapped plus the remaining document-input count. The live AIS140 PRS shows 3 mapped Master IDs and 3 open document inputs; its fourth selected requirement is a custom SOR parameter, not a Master ID.
- In-app browser at `http://127.0.0.1:5199/?vaultDocument=ac93d73d-94d5-4849-9fc9-e08d2367ab97` was reloaded and the saved AIS140 draft preview reopened. It shows `Frozen / Approved · Rev 1 · version 129`; requirement approval is explicitly not pending; document sign-off separately shows awaiting technical review and release authorization. The draft remains unissued and the open scope/use-case/verification inputs remain visible.
- Focused checks pass: locked-baseline intake and DOCX baseline wording/count test (2/2). `npm run build` passes. No TEST records or sign-off states were changed.
- This fixes wording and the count label only; it does not claim the selected parameters or document set exhaust the 699-entry catalogue. Broader AIS140 lifecycle and template coverage remain active goal work.

## Frozen baseline pending-label fix — final local verification — 15 Dec 2026

- Updated Vault saved/generated missing-item lists to use the same frozen-baseline-aware wording as the portal preview and DOCX, so stale requirement approval/baseline pending entries are suppressed consistently across views.
- Focused document-draft regression checks pass (2/2); `npm run build` passes.
- Localhost remains available at `http://127.0.0.1:5199` (HTTP 200), signed-in TEST admin session active in the in-app browser. Vault preview was shown live after reload: AIS140 requirements are Frozen/Approved; document scope/use-case/verification inputs and technical/release review are separately identified as open.
- No database content or sign-off status was changed. Full AIS140 lifecycle and complete catalogue coverage remain unfinished.

## Architecture draft locked-parameter count correction — 15 Dec 2026

- Read the live Vault list for `HLPL-AIS140-A3-TEST-01`: seven matching entries are present (controlled Amendment 3 enquiry source, SOR source, PRS draft, Unit Test Evidence draft, HSI draft, and three System Architecture Report records including follow-up copies). This is not the complete expected deliverable set from the reference pack.
- Opened the current System Architecture Report preview and found a misleading count: its locked-requirements table contains three master parameters (INT-0022, INT-0026, INT-0047), but the preview counted only two because INT-0047's controlled citation did not repeat a specific “Approved Rev N” phrase.
- Corrected the count helper to use unique, non-placeholder Master ID rows already stored in an approved-baseline snapshot, instead of parsing approval from prose. Added a regression case for an approved row with valid but differently worded provenance and duplicate IDs.
- The focused test passes (1/1), production build passes, and after reloading localhost and reopening the preview it now shows `3 locked requirement parameters mapped · 5 open document inputs`. The preview continues to state `Frozen / Approved · Rev 1 · version 129` and `requirements approval is not pending`; document review remains separately awaiting technical and release sign-off.
- The draft is still unissued. This fix corrects only the mapping count; it does not approve the architecture document or clear the five real technical/configuration gaps.

## Localhost TEST session and frozen-baseline preview wording — 15 Dec 2026

- Reopened the current in-app localhost tab and confirmed the `MAIN ADMIN` TEST session. A full reload restored the authenticated portal and the AIS140 project state; no password reset or credential exposure was needed. One duplicate tab was stale, so the healthy tab was selected by its live URL and portal state.
- In Project Analysis, `HLPL-AIS140-A3-TEST-01` is at `G0_02`, with 2/80 lifecycle stages complete. Gate 0 shows five open EHW tasks. The summary reports 7/12 tasks complete, matching seven saved completed tasks and five open EHW tasks. Later groups remain planned; this is not lifecycle completion.
- Updated the draft preview labels so a frozen baseline reads `Approved / frozen` and the remaining count is explicitly `document details/evidence to complete`. Expanded copy says requirements approval is complete and not pending; technical inputs, authoring and document review remain separate.
- Verified live in the unsaved Architecture follow-up preview (template `2026-12-15.3`): Rev 1 / v129 frozen, 3 locked catalogue IDs mapped, 15 document details/evidence to complete. The new follow-up was not saved. The existing saved draft remains unissued and has separate document review/release status.
- `npm run build` passed; `git diff --check` reported no whitespace errors (only the repository's LF-to-CRLF warning). The live preview screenshot was shown in the conversation. No TEST data, requirement baseline, approvals, or lifecycle state was changed.

## Architecture follow-up preview label and template version — 15 Dec 2026

- Updated the architecture follow-up to title itself Draft 04 and use template version `2026-12-15.4`; added a focused version assertion and refreshed stale section-heading assertions.
- The local in-app browser at `127.0.0.1:5199` was authenticated as MAIN ADMIN in TEST. Opening Create architecture follow-up showed the unsaved Draft 04 preview. It explicitly reads `Requirements baseline: Approved / frozen · Rev 1 v129` and `requirements approval is complete and not pending`; the 15 remaining entries are document details/evidence (board and firmware revisions, interfaces, released BOM, verification limits and similar), not pending requirements. The preview also separates the unissued draft from document approval/release.
- Left the form unsaved; no duplicate Vault record or TEST database change was created. The project remains at G0_02 with 2/80 stages complete (3%), five open EHW tasks, 7/12 tasks complete, 4/4 currently recorded deliverables approved and no blocked handoffs. This is an early-stage sample, not lifecycle closure.
- Focused document-draft and architecture regression checks passed before this update. `npm run build` passed after the template version/title change. No full test suite or lifecycle completion is claimed. GitHub sync remains unsafe to perform as a broad commit because the shared worktree contains many unrelated mixed changes; no commit or push was made.

## Localhost recovery and frozen-baseline preview audit — 15 Dec 2026

- Recovered localhost `127.0.0.1:5199` (HTTP 200) and confirmed the in-app TEST portal session is already authenticated as MAIN ADMIN / Executive Access. The old connection-refused tab was stale; no password reset or new credential entry was needed.
- Read the AIS140 TEST sheet and its approval audit through the authenticated TEST read RPC only. Active catalogue scope is four selected requirement rows; all four have input/final values and all assigned review responses are Feasible/Not applicable with a recorded reviewer. The 19 blank legacy template rows are outside the active selected-catalogue scope because the sheet contains INT catalogue selections; they do not block this approved revision. No TEST data was changed.
- Clarified preview counters: distinguish frozen requirement rows from Master IDs actually mapped into each draft. The current architecture preview shows 4 frozen rows, 3 Master IDs mapped, and 15 open document/evidence items.
- Live unsaved Draft 04 preview (template `2026-12-15.4`) states `Requirements baseline: Approved / frozen · Rev 1 v129` and explicitly says requirement approval is complete and not pending. Open items refer to document details/evidence only. Existing saved Draft 02 remains an older immutable/unissued snapshot; it was not overwritten or released.
- Focused architecture and draft-summary checks passed; production build completed successfully. Existing build warnings are about deprecated TanStack validators, path plugin configuration, and large chunks; no build failure.

## Frozen-baseline wording in persisted Vault snapshots — 15 Dec 2026

- Reloaded the localhost TEST portal and confirmed the retained MAIN ADMIN session. The server on `127.0.0.1:5199` responds HTTP 200; no TEST credential was entered.
- Opened saved AIS140 Amendment 3 System Architecture Report Draft 02 in Vault. Its header correctly identifies requirements Rev 1 / v129 as Approved and frozen, and the open document inputs are separately identified. However, older persisted requirement-row values still said technical reviews were “pending,” which could be confused with the baseline gate.
- Updated Vault snapshot presentation to reframe `pending <department> review` only on locked requirement rows as an open technical follow-up. Document-level review/release statuses and unrelated rows remain unchanged. New architecture generation already uses equivalent wording.
- Corrected the inventory count for the historical `Previous Versions` directory to three DOCX files; the current 10 DOCX + 6 XLSX manifest remains accurate.
- Focused shared-vault and architecture draft tests pass (13 tests). Production build is running; live reload and an in-browser check of the normalized persisted Draft 02 remain to be confirmed. No Shared TEST records or baseline status were written.
- Follow-up verification complete: after localhost reload, MAIN ADMIN remained signed in and the saved Draft 02 preview displayed `Approved / frozen · Rev 1 v129`; the selected requirement rows use “remain open for … technical review.” Document sign-off rows still correctly read “Awaiting document technical review” / “Awaiting document release authorization.” Focused tests and production build passed.

## Localhost TEST sign-in and frozen-baseline PRS preview — 15 Dec 2026

- Recovered and reloaded localhost `127.0.0.1:5199`; the in-app browser is authenticated as MAIN ADMIN in Shared TEST and the session persisted. No password was reset or exposed.
- Live AIS140 Amendment 3 Hardware PRS preview is attached to project `HLPL-AIS140-A3-TEST-01` and frozen requirements Rev 1 / v129. It shows 4 frozen requirement rows and 3 catalogue Master IDs mapped. The custom RFID row is retained separately from the catalogue-ID count.
- The preview explicitly states that requirements approval is complete and not pending. Its 8 remaining items are document-specific details/evidence (limits, selected interfaces/revisions and verification criteria), not requirement approval blockers. This is intentionally an unsaved preview; no additional TEST Vault record was created.
- Fixed the traceability table’s first-column labels so catalogue Master IDs are recognized by the mapped-count helper. Focused PRS/system-architecture/Vault tests passed (15/15); `npm run build` completed successfully. Existing toolchain deprecation/path-plugin and large-chunk notices remain non-blocking.
- This verifies only the preview status wording and Master ID count. The AIS140 example remains at `G0_02` (2/80 lifecycle stages complete); lifecycle completion and the broader deliverable/template comparison are still outstanding.

## Localhost TEST role reload and pending-label clarification — 15 Dec 2026

- Verified `http://127.0.0.1:5199/` returns HTTP 200 and opened it in the separate Chrome TEST session. Existing authenticated membership resolves to Avery Vale · EHW Lead; after a full page reload, the session remained authenticated and the AIS140 Amendment 3 project (`HLPL-AIS140-A3-TEST-01`) remained available in Department Work. No password was exposed or reset.
- The displayed role is the EHW department view, not an Admin or Sales view. It shows five open assigned tasks for the AIS140 project, so the project is still at the early feasibility stage; this sign-in check did not advance lifecycle state.
- Rechecked the current Vault wording implementation: with an approved/frozen baseline, draft previews say requirements approval is complete and not pending; locked-row technical follow-ups are framed as open technical reviews; separate author/reviewer/release steps may still be pending because they belong to the document lifecycle. This is intentional—the requirement freeze does not approve, issue, or release every document. Focused regression coverage exists in `tests/shared-vault.test.cjs` for that distinction.
- The current live screen is the EHW department project list. It does not show a Vault draft preview in this session, so this is not fresh live evidence of each document's label. Existing Admin live preview evidence above confirms the frozen-baseline wording for the AIS140 PRS and saved architecture draft.
- No shared records were changed. The AIS140 requirements baseline remains frozen at Rev 1 / v129; lifecycle remains at `G0_02` (2/80 stages, 3%).

## Continued localhost and AIS140 verification — 15 Dec 2026

- Confirmed `http://127.0.0.1:5199/` is served by Vite and the in-app browser restores the existing Shared TEST `MAIN ADMIN` session without another password prompt.
- Live Project Analysis shows `HLPL-AIS140-A3-TEST-01` at `G0_02`, 2/80 applicable stages complete (3%). Five EHW tasks are still Open and assigned to Avery Vale; no stage deliverables are linked. The next departments' Gate-0 reviews are still pending. No tasks or reviews were changed because this view has no source evidence for completion.
- Live Vault preview for the project-linked System Architecture Report distinguishes `Requirements baseline: Approved / frozen · Rev 1` from `Document: Draft / unissued · Release: Not recorded`. It explicitly says requirements approval is not pending and lists five document inputs separately. No requirement baseline or document approval was changed.
- Focused validation passed with `npx tsx --test`: `document-draft.test.cjs` (64), `shared-vault.test.cjs` (11), and `system-architecture-draft.test.cjs` (2). This includes the frozen-baseline wording regressions.
- The package test command was changed to run through `tsx --test` because the prior `node --test --import tsx` invocation did not resolve extensionless TS dependencies on Node v24. `npm run test:department` now completes 532 checks: 525 pass, 7 fail. Four fail in test-only source loaders that append `.ts` to imports already ending in `.ts` (`all-records-and-sample-cycle`, `department-workspace-ui`, `document-upload-pilot`, `smart-upload-ingestion`); three are assertion failures in HR expense deep-link routing, project document related-link rendering, and organization configuration subscription import coverage. These remain unresolved; the full suite is not green.
- `npm run build` passed. Existing TanStack `inputValidator` deprecation notices and large-chunk warnings remain.

## TEST lifecycle scope decision and post-reload confirmation — 15 Dec 2026

- The supplied AIS140 A140 reference directory is present at the requested G: drive path. Current inventory on disk matches the existing pack manifest: 10 DOCX and 6 XLSX editable sources, plus a PPTX, one image and one `.gdoc` shortcut; `Previous Versions` contains three DOCX files. The current session did not alter or copy the source files.
- In Shared TEST project `HLPL-AIS140-A3-TEST-01`, the Lifecycle Configuration panel showed regulatory certification scope was undecided. Recorded `Certification applies`, citing the linked customer SOR and controlled Amendment 3 reference. The reason explicitly says this is only a planning scope decision, the Shared TEST case is synthetic, no test/certification/authority approval is claimed, and actual evidence and technical/regulatory review remain required before release.
- After a full browser reload, the MAIN ADMIN TEST session restored and the same AIS140 project loaded. Project Analysis/Gantt now reports 2/95 applicable stages complete (2%); before saving this decision, the same lifecycle displayed 2/80 (3%). This is consistent with adding applicable regulatory stages; no stage was completed by this scope decision.
- G0_02 remains current with five open EHW tasks; other Gate-0 department reviews remain pending and no stage deliverables are linked. No task completion, feasibility result, regulatory approval, or certification was entered.
- The live Project Analysis page is left open in the in-app browser. Next work is to address Gate-0 tasks with source-backed TEST evidence and the correct department authority, then review/advance only through recorded prerequisites.

## Localhost recovery and authenticated baseline recheck — 15 Dec 2026

- Checked localhost port 5199: `http://127.0.0.1:5199/` returned HTTP 200. The prior in-app browser error page was stale; reopening the existing AIS140 requirements URL loaded the portal.
- Reloaded the live page and confirmed the existing Shared TEST session remained authenticated as `MAIN ADMIN` (Executive Administration). No password was exposed, reset, or re-entered.
- Confirmed the selected Shared TEST opportunity is `HLPL-GEN-SAL-ENQ-EAFB6371C6764C6193E20BF810EA8552-01`, linked to `HLPL-AIS140-A3-TEST-01`. The Requirements & Feasibility view shows `LOCKED · Rev 01`, 3 selected catalogue requirements, 4 ready parameters, and zero missing, awaiting-confirmation, blocked/conditional, or not-ready parameters. The on-screen checklist shows guided requirements, department feasibility, synthetic client sign-off evidence, and baseline lock complete.
- The locked-baseline screen still contains words such as “pending” inside source comments describing technical limits/reviews. Those comments are not the requirements-approval gate. The draft preview wording already distinguishes an approved/frozen requirements baseline from open document inputs and separate document review/release. This recheck did not generate, save, approve, or release a document.
- Project Analysis evidence remains `G0_02` current, 2/95 applicable stages (2%), five open EHW tasks, no linked G0_02 stage deliverables, and four currently recorded approved/completed deliverables. The lifecycle is not complete; no task, review, approval, or stage was changed during this check.
- Ran the focused draft and Vault regression set after the live recheck: 79 tests passed, 0 failed. Coverage includes approved-baseline missing values as document inputs (not pending requirement approval), frozen hardware draft wording, persisted Vault snapshots, and architecture/PRS drafts. This is focused coverage only, not a green full portal suite.
- Captured and displayed the live Requirements & Feasibility page in the in-app browser. The project remains at the saved Rev 01 baseline; this session made no TEST database changes and generated no new document.
- Opened the Product Requirements draft preview directly from the same locked opportunity. It reads `Requirements baseline: Approved / frozen · Rev 1 v129` and `requirements approval is complete and not pending`; the 3 outstanding items are `scope`, `useCases`, and `verificationMethod`, identified as document details/evidence. The preview also retains the three approved catalogue values and the custom RFID requirement with source references. Left this metadata-only preview unsaved; it does not imply document review or release approval.

## AIS140 PRS launcher uses the reference-specific draft — 15 Dec 2026

- The live Product Requirements launch initially rendered the generic three-field `TECH-PRS` shell (`scope`, `useCases`, `verificationMethod`) even though the AIS140-specific 15-section hardware PRS builder was already available. That omitted the reference-aligned AIS140 PRS structure in the guided flow.
- Routed `TECH-PRS` launches through the AIS140 PRS builder when the selected approved sheet contains the Amendment 3 trailer RFID requirement. Other `TECH-PRS` projects retain the general intake template; `EHW-PRS` continues using the AIS140 builder directly.
- Improved sentence punctuation when a saved requirement value already ends in punctuation, and added a focused regression assertion for the duplicate-period case.
- Live localhost TEST preview updated without saving a new Vault record. It now contains the 15 AIS140 hardware PRS sections, 4 frozen requirement rows (3 catalogue Master IDs plus the custom RFID row), source traceability, and 8 open document details/evidence. It states the baseline is Approved/frozen Rev 1 v129 and requirements approval is complete and not pending. These open items concern technical design inputs/review, not requirement approval.
- Focused draft/Vault suite passed 79/79; production build passed. The live preview remains unissued and unsaved. No Shared TEST data, baseline, review, or lifecycle state was modified. Build continues to report existing deprecation and large-chunk warnings.
- Extended the AIS140 PRS source section with the exact Amendment 3 source filename/revision/hash and a clearly unselected candidate reference set: TCU-EG-03, BOT V3.3.5, TOP V3.0.5, BOM V3.3.5 (CAN/FW TBD), bring-up/EOL Rev 0.1, and OTA firmware guide AIS-01-09102026-1. Live localhost preview confirms these are labelled reference candidates, while EHW must still confirm the actual project configuration. The same 79 focused tests and production build pass after this change.

## Locked-baseline status display correction — 15 Dec 2026

- Reproduced a conflicting Requirements & Feasibility summary on the approved AIS140 Rev 01 baseline: the approval checklist showed all four gates complete while legacy 34-field readiness counters and 103 reviewer rows were still presented as waiting.
- Updated the project-input view so an Approved sheet is treated as frozen: it marks the requirement and feasibility gates complete, suppresses the stale open-review list, and shows a compact approved/frozen confirmation in place of draft-only readiness counters. This is display logic only; no review rows, source comments, baseline values, or Shared TEST records were changed.
- Live reload check: the localhost tab restored `MAIN ADMIN`, selected `HLPL-AIS140-A3-TEST-01`, and showed `LOCKED · Rev 01`, 3 selected catalogue requirements, completed feasibility/sign-off/lock steps, and no pending requirement-review section.
- The original frozen requirement comments still retain their historical wording in the read-only source rows. AIS140 draft builders normalize those source notes for frozen-baseline documents; separate document inputs and document review/release may remain open and are not requirement-approval status.
- Validation after the UI correction: the focused AIS140/draft/Vault tests passed 79/79, and `npm run build` completed successfully. Existing TanStack validator deprecation and large-chunk warnings remain. No new document was generated or saved.

## AIS140 Vault follow-up after baseline freeze — 16 Dec 2026

- Recovered the active localhost portal at `http://127.0.0.1:5199/` (HTTP 200) and confirmed the existing Shared TEST Executive Admin session without exposing or resetting credentials.
- Found a saved generic `TECH-PRS` Vault draft linked to the AIS140 Rev 1 baseline. Its historical snapshot still contained three generic TBD inputs (`scope`, `useCases`, `verificationMethod`) even though the live AIS140 builder now uses the source-aligned 15-section template. Preserved that original record unchanged.
- Added an authorized Vault action to create one AIS140 baseline follow-up only when the saved baseline can be confirmed as the current approved baseline. The new draft is linked to the prior Vault document, project, selected requirements and controlled sources.
- Created TEST Vault draft `HLPL-AIS140-A3-TEST-01-SAL-DOC-0014482874DD45F1B10832C839085EB3-01`. Its preview has 15 AIS140 sections, four frozen requirement rows (three catalogue entries plus custom trailer RFID), source references, and eight remaining document evidence/technical inputs. It says requirements approval is complete and not pending; separate document technical review and release are still unrecorded. The draft is unissued; no product certification or real test evidence is claimed.
- Opened the saved draft in a fresh localhost tab after save and confirmed it persists, still links to the older record, and shows `Approved / frozen · Rev 1`. The side browser is left on the live preview.
- `npm run build` passed with the existing TanStack validator deprecation and large-chunk warnings. The repository contains extensive pre-existing dirty changes across the Vault and related files; this milestone was not committed or synced to GitHub because an isolated safe commit cannot be established from the mixed working tree.
- Lifecycle remains incomplete: `G0_02` is current with five open EHW tasks; no task, department review, stage, or release was altered in this action.

## HSI draft saved and reloaded in EHW TEST session — 16 Dec 2026

- Confirmed localhost `http://127.0.0.1:5199/` loaded the existing authenticated Shared TEST EHW Lead session (`Avery Vale`); the role banner remained `EHW Lead` after a full browser reload. No password was displayed or changed.
- Selected project `HLPL-AIS140-A3-TEST-01` in Project Analysis and Requirements & Feasibility. The shared sheet remains `Approved / frozen · Rev 01 v129`; all four guided gates are complete and the page explicitly states there are no pending requirement reviews.
- Opened the HSI generator from the frozen-baseline deliverables and saved an unissued, metadata-only Shared TEST Vault draft: `HLPL-AIS140-A3-TEST-01-EHW-DOC-F609F237281B409CB7C2CDF030FC1D43-01`. It snapshots four frozen requirement rows (three Master IDs mapped), the approved baseline and source references. No source file was attached, no approval/release was recorded, and the content is not treated as an approved HSI.
- Vault shows `Document: Draft / unissued · Release: Not recorded` and `Requirements baseline: Approved / frozen · Rev 1`. Reloaded the browser; the EHW session and the same project-linked draft remained available.
- Expanded the HSI draft preview before saving: it states requirements approval is complete and not pending; the 48 remaining entries are document details/evidence. This is a real document-completeness gap, distinct from requirement approval. Selected board/BOM/firmware revision, verified reusable-board disposition, confirmed interfaces and project-specific technical review remain unresolved; no values were fabricated to make the draft appear complete.
- EHW Project Analysis/Department Work still shows `G0_02` current, five open tasks and zero stage-linked deliverables. No task, feasibility review, lifecycle gate or release was marked complete. These remain the next evidence-backed lifecycle actions.

## AIS140 Product Requirements draft saved and reloaded — 16 Dec 2026

- From the same EHW-authenticated localhost session and selected `HLPL-AIS140-A3-TEST-01` project, opened Product requirements and confirmed the AIS140-specific 15-section PRS builder was used (not the generic three-field intake shell). The preview contains the controlled Amendment 3 source identity/hash and candidate reference revisions explicitly labelled as not yet selected for this project.
- Saved an unissued metadata-only Vault draft: `HLPL-AIS140-A3-TEST-01-EHW-DOC-D58227EBFC3E4D248BA624114C634EC7-01`. It contains four frozen requirement rows, maps three catalogue Master IDs, and identifies eight open document details/evidence. Requirements Rev 1 v129 remains approved/frozen; the preview says requirement approval is complete and not pending.
- Opened the draft in Vault and performed a full browser reload. The EHW TEST session restored, and the same draft ID, `Draft / unissued`, `Release: Not recorded`, and approved/frozen Rev 1 baseline were still visible.
- No original file, approval, release, or lifecycle progression was recorded. The PRS draft is a portal preview/index linked to the project, not a claim that a physical product design or certification is complete.

## Frozen-baseline draft status wording and localhost reload — 16 Dec 2026

- Reopened localhost `http://127.0.0.1:5199/` in the in-app browser, confirmed the existing TEST admin session restored after reload, and opened the AIS140 Product Requirements draft preview.
- Preview confirms the linked Rev 1 v129 requirements baseline is `Frozen / Approved` and explicitly says requirements approval is complete and not pending. The remaining items are document inputs/evidence and the document's own review/release record.
- Replaced the document-signoff fallback wording `Awaiting …` with `Not recorded — document … not submitted` in the portal preview, copied Markdown and Word draft generator. Updated the regression expectations. This keeps document control status distinct from requirement approval without claiming the unissued draft is reviewed or released.
- Focused AIS140 and Vault regression suite passed 81/81. The live TEST preview showed the revised document-review status and retained `Draft / unissued`, `Release: Not recorded`, and `Requirements baseline: Approved / frozen · Rev 1` after reload.
- No Shared TEST requirement, review, lifecycle gate, or release state was modified. The full AIS140 lifecycle remains in progress; this is a status-language refinement only.

## EHW TEST role and G0_02 live check — 16 Dec 2026

- Recovered localhost at `http://127.0.0.1:5199/`, signed in as the existing Shared TEST EHW Lead (Avery Vale), and reloaded. The EHW session restored and the selected AIS140 project remained `HLPL-AIS140-A3-TEST-01`.
- Project Analysis and the Department Work stage popup agree on current stage `G0_02 · Hardware Technical Feasibility & Preliminary Costing`. The project view records 2/95 applicable stages (2%). EHW has five saved tasks, all `Open`, assigned to Avery Vale; due dates are blank. The stage has zero linked deliverables. `G0_03` is Ready next, not started.
- The project document list contains two unissued drafts (Technical Product Requirement Specification and Hardware–Software Interface); both show `No original uploaded`, `Draft`, and no revision recorded. The EHW approvals panel has zero pending approvals in its current scope. Requirements baseline remains separately frozen/approved at Rev 1; no requirements review is pending.
- No tasks, approvals, stage state, or document release were changed during this check. Do not mark G0_02 or Gate 0 complete: the saved hardware task list still lacks project-specific selected board/BOM/firmware revisions, current sourcing evidence, and a reviewed feasibility disposition. The AIS140 reference inventory documents these evidence gaps and source-file defects.

## AIS140 EHW feasibility draft — 16 Dec 2026

- In localhost Shared TEST (`127.0.0.1:5199`), the existing EHW Lead session restored after a full page reload. The selected project is `HLPL-AIS140-A3-TEST-01`.
- Previewed and saved an EHW Hardware Feasibility & Preliminary Costing metadata-only draft: `HLPL-AIS140-A3-TEST-01-EHW-DOC-B70C86F4DB924C1BA1BC67ECE4EC5488-01`. Preview showed 4 frozen requirement rows and 3 mapped Master IDs, with 8 document details/evidence items open. It explicitly states requirements approval is complete and not pending; these remaining items apply only to document details/evidence.
- Draft records feasibility as not assessed, hardware variant as not selected, and BOM/NRE/unit cost as not estimated. No real cost, design compatibility, supplier availability, feasibility approval, release, or certification is claimed. Reference TCU-03 revisions are identified as candidates only.
- Reload readback retained `Requirements baseline: Approved / frozen · Rev 1`, `Draft / unissued`, `Release: Not recorded`, and no private file. The previously saved Architecture draft also retained the same frozen baseline state after reload.
- No lifecycle task or stage was marked complete. G0_02 still has five EHW tasks open; actual board/BOM/firmware revisions, current sourcing, cost inputs and authorized technical disposition are still missing. The lifecycle goal remains active.

## G0_02 document task update — 16 Dec 2026

- Because the EHW feasibility report draft was created, its linked task `Author, review, and baseline hardware feasibility technical report` was set to `In Progress` by EHW Lead Avery Vale. The task's project reference was checked against the AIS140 project ID before editing.
- Reloaded Department Work under the same EHW TEST session and reselected AIS140; the task still showed `In Progress` and remained assigned to Avery. The other G0_02 tasks stayed To Do/Open. No task was completed, no approval was submitted, and the stage remains current.

## G0_02 follow-up after document work — 16 Dec 2026

- Fresh Project Analysis workflow read after a full localhost reload shows two EHW tasks `In Progress`: `Author, review, and baseline hardware feasibility technical report` and `Draft preliminary hardware architecture block diagram and functional partition`. Both remain assigned to Avery Vale and belong to AIS140 project `c2d1d6ae-5452-4b46-8907-7ec6993c60c0`.
- The other three G0_02 tasks remain `Open`; G0_02 is still current and the lifecycle remains 2/95 stages (2%). The earlier five-open-task observation is superseded by this later readback after the drafts were saved.
- Stage exit and cross-department feasibility are not approved. The saved workflow shows four previous deliverables complete/approved, zero linked handoffs, and no G0_02 stage completion evidence.

## EHW Vault preview after reload — 16 Dec 2026

- Reopened the project-linked EHW architecture draft in the in-app localhost browser as Avery Vale (EHW Lead), then reloaded and reopened its Preview. TEST sign-in and the selected document restored successfully.
- Draft `HLPL-AIS140-A3-TEST-01-EHW-DOC-25B1A64EFDF14D829DB069061308205C-01` renders the saved synthetic AIS140 Amendment 3 scope and source trace. The preview shows requirements baseline Rev 1 / version 129 as Frozen / Approved and explicitly says requirements approval is not pending.
- The document remains `Draft · not submitted`, `Draft / unissued`, and `Release: Not recorded`. Its 15 open items are document/design inputs and evidence, including board and firmware revisions, RFID interface, operating limits, and backend/Fleet App contract. Those open items do not reopen the requirements baseline.
- A Sales-owned architecture draft is not visible to the EHW role; its inaccessible route returned a permission-safe empty-row result. The EHW-owned draft loaded normally. This confirms the read path enforces the document's department scope; it was not a localhost outage.
- No requirement, task, review, stage, approval, or release record was changed in this verification. G0_02 remains active at 2/95 stages; lifecycle progression still requires evidenced technical decisions and authorized reviews.

## Architecture flow draft — 16 Dec 2026

- Added a compact visual system-context flow to the AIS140 Amendment 3 architecture preview and DOCX template. It separates synthetic vehicle/sensor inputs, the unselected TCU hardware/firmware revisions, a simulated statutory-server adapter, and the optional Fleet App reuse boundary.
- Boundary wording is deliberately conservative: no live authority endpoint, production connection, approved server protocol, or Fleet App API is claimed. The example remains synthetic TEST evidence and is not certification or release evidence.
- Saved follow-up draft in Shared TEST as EHW Lead Avery Vale: `HLPL-AIS140-A3-TEST-01-EHW-DOC-CD29B6463EEE497DBE709A65A14E7345-01` (Vault document `fb28e9d6-8ee5-4f0f-b51f-e3858cd832fe`). After a full reload, TEST sign-in restored, the saved draft reopened, and the flow remained visible. The baseline still reads Approved / frozen · Rev 1 · v129; requirements approval is not pending. The document remains Draft / unissued, with 15 open document inputs/evidence and its own technical review not submitted.
- Verification: architecture unit tests pass (3/3); document-draft suite passed before the added DOCX export check (66/66); production build succeeded. No lifecycle tasks, reviews, approvals, or stage statuses were changed.

## Localhost EHW sign-in and saved-baseline lifecycle review control — 16 Dec 2026

- Recovered the in-app localhost portal at `http://127.0.0.1:5199/`. The existing Shared TEST EHW Lead session (Avery Vale) remained authenticated after a full page reload and reopened the selected AIS140 project/document.
- Vault continues to show the requirements baseline as `Approved / frozen · Rev 1`. The architecture report remains `Draft / unissued` with release not recorded. The preview explicitly says requirements approval is not pending; remaining technical document inputs and document sign-off stay separate from the frozen requirement baseline.
- Live Project Analysis and Department Work both showed AIS140 at `G0_02 · Hardware Technical Feasibility & Preliminary Costing`, 2/95 applicable stages complete. The five current EHW tasks remain open/in progress and no stage review or lifecycle transition was submitted.
- The advance dialog incorrectly called the saved G0_02 stage “legacy” because it checked only the static stage-template list, even though G0_02 exists in the project's validated, saved lifecycle baseline. Updated the dialog to recognize a current stage from that project baseline, show the authorized “Submit current stage for review” control, and suppress the false legacy warning.
- Verification: focused baseline-control check passed (1/1); production build passed; the authenticated localhost dialog live-rendered the review action without the legacy warning. Lifecycle status and Shared TEST data were not changed. Goal remains active: G0_02 feasibility evidence and authorized review are still needed before progression.

## G0_02 Stage Work draft linkage — 16 Dec 2026

- Stage Work previously showed only operational `Stage evidence` records, so project-linked auto-drafts were invisible inside the lifecycle stage even though Vault and Project Analysis listed them separately.
- Added a focused authenticated read that filters by the selected organization, project UUID and stage code, and returns only document identity, type, draft/release status and frozen baseline revision. Stage Work now shows saved drafts separately from approved stage evidence and opens each draft in Vault.
- Reloaded localhost `127.0.0.1:5199` as EHW Lead and selected `HLPL-AIS140-A3-TEST-01` → G0_02. The popup returned 6 saved drafts, each labelled `Draft / unissued · Requirements Rev 1 frozen`; stage evidence remains 0. This confirms no draft was misrepresented as approved stage evidence and no requirements approval is shown as pending.
- Live screenshot was shown during the verification turn. Focused Vault and Stage Work checks passed (12/12); full production build passed. No Shared TEST records, task statuses, approvals or lifecycle state were changed. G0_02 remains current.

## Frozen requirement Master ID coverage in Vault preview — 16 Dec 2026

- Reloaded the localhost Shared TEST session as EHW Lead Avery Vale and reopened AIS140 architecture Draft 05 in Vault. Before the fix, the preview listed all four locked requirement rows but reported `0 Master IDs mapped` because custom row labels include an internal UUID before the catalogue ID.
- Updated `mappedLockedRequirementCount` to recognize the catalogue ID in that custom-field label while continuing to count only populated, selected rows from the exact approved baseline. Added a regression assertion for the UUID-prefixed label and for drafts without an approved baseline.
- After reload, the live preview reports `3 Master IDs mapped to this draft`, `Frozen / Approved · Rev 1 · version 129`, and explicitly says requirements approval is not pending. The four rows include three catalogue IDs and one custom Amendment 3 RFID requirement. The draft remains `Draft / unissued`; document technical review and release authorization remain `Not recorded`.
- Verification: `tests/document-draft.test.cjs` passed 64/64 and `npm run build` succeeded. The in-app browser live preview screenshot was shown. No Shared TEST records or lifecycle approvals were changed.

## Frozen-baseline catalogue mapping correction — 16 Dec 2026

- Refreshed localhost Shared TEST as EHW Lead Avery Vale and reopened the AIS140 Amendment 3 project-linked System Architecture draft preview. Before correction, the frozen design-basis rows used internal generated parameter IDs, so the preview incorrectly reported `0 Master IDs mapped` while the project shortlist held three selected catalogue requirements.
- The architecture builder now preserves the stable `INT-####` catalogue ID from each selected parameter label when the sheet stores the row under a generated UUID. The wording continues to state that the requirement baseline is approved/frozen; outstanding items are document details/evidence and technical design inputs, not pending requirement review.
- After reload, the live preview reported 4 frozen requirement rows, 3 Master IDs mapped, 15 document details/evidence to complete, and baseline approved/frozen in Rev 1. No TEST draft or source records were saved or changed during this check.
- Verification: system architecture and document-draft suites passed 68/68; `npm run build` succeeded. Existing deprecated TanStack input-validator and large-chunk notices remain.

## AIS140 PRS requirement prose after lock — 16 Dec 2026

- Reopened the AIS140 Amendment 3 Product Requirement Specification preview in localhost Shared TEST as EHW Lead Avery Vale. Before the wording correction, a frozen voltage requirement rendered as the original question followed by `12 V`, and yes/no catalogue prompts remained question-shaped in the technical prose.
- The PRS builder now converts `What is the nominal voltage?` into `Nominal voltage: 12 V.` and an affirmative `Is GNSS/location function required?` into a direct specification sentence. It preserves the original Master ID, frozen value and source citation, and does not reinterpret missing document evidence as requirement approval.
- After reload, the live preview showed 4 frozen rows, 3 mapped Master IDs, `Approved / frozen · Rev 1 v129`, and 8 document details/evidence to complete. The preview explicitly says requirement approval is complete and not pending; document review remains separate. No TEST document was saved during this check.
- Verification: PRS, architecture and document-draft suites passed 70/70; `npm run build` succeeded with existing TanStack deprecation and large-chunk notices.

## Shared TEST PRS save and TEST footer correction — 16 Dec 2026

- Reopened localhost `http://127.0.0.1:5199/` in the in-app browser. Existing Shared TEST sign-in restored as EHW Lead; no password was exposed or changed.
- Saved an unissued AIS140 PRS draft to Shared TEST Vault: `HLPL-AIS140-A3-TEST-01-EHW-DOC-BF288A9AB4BD47A3922A279BFE9FC477-01` (Vault document `be995f48-8804-4743-9878-4dde04551346`). Reloaded the Vault route and confirmed the same record remained `Draft / unissued`, release `Not recorded`, baseline `Approved / frozen · Rev 1`.
- The draft preview explicitly distinguishes approved/frozen requirements from eight document inputs/evidence items; it says requirement approval is complete and not pending. Technical-review and release sign-off rows remain separately `Not recorded`.
- Live architecture preview exposed a footer mismatch: it called a Shared TEST Vault record a `browser-local TEST draft`. Changed the default footer to identify a synthetic TEST draft for internal validation and state that it is not approved for release, certification or customer use. After reload, the live footer showed the corrected wording. The report remains unissued and does not assert the reference TCU-03 board, firmware or interface as selected.
- `npm run build` passed. Existing validator-deprecation and large-chunk notices remain. No requirement, review, task, stage, approval or release record was changed in this check.
- Current lifecycle remains at `G0_02 · Hardware Technical Feasibility & Preliminary Costing`, 2/95 applicable stages complete. The stage has five EHW tasks and seven saved drafts, but zero stage evidence; the five tasks remain open/in progress. Project-specific board/BOM/firmware selection, current sourcing/cost evidence and cross-department feasibility decisions are still needed before advancing.

## Catalogue coverage audit after Rev 01 lock — 16 Dec 2026

- Audited the portal's embedded 699-entry automotive requirement catalogue against the frozen AIS140 Rev 01 shortlist and the controlled AIS-140 Amendment 3 / TCU-03 reference inventory. Rev 01 contains three catalogue selections (`INT-0022`, `INT-0026`, `INT-0047`) plus the custom trailer-RFID row.
- The selection confirms GNSS/location, vehicle monitoring and nominal 12 V only. It does not yet capture several design/validation decisions present in the TCU-03 reference scope: firmware/radio/backup-power applicability, electrical operating limits, modem/SIM/GNSS performance, server interface, environmental limits, emergency input and data continuity. These are candidate applicability questions, not approved values; catalogue examples are not treated as product evidence.
- Created `AIS140-A3-REQUIREMENT-COVERAGE-AUDIT.csv` to route these gaps to SAL, EHW, FW, MECH, SW, QA and PUR against the exact source revisions. No locked requirement, sheet revision, approval or project lifecycle state was changed. Any accepted scope change must use a controlled next revision and repeat the affected department reviews.
- Live localhost Shared TEST remains signed in as EHW Lead. Project Analysis shows `G0_02` current at 2/95; the AIS140 requirement page confirms Rev 01 is locked with its four required baseline gates completed. The current EHW tasks and feasibility status remain unchanged; the lifecycle cannot be advanced on the currently visible reference-only candidates.

## AIS140 source reconciliation for scope candidates — 16 Dec 2026

- Read the controlled-folder PRS Rev A, HSI Rev 0.4 and System Architecture Rev A DOCX text. They describe the named TCU-EG-03 reference, not an approved project-selected unit. The PRS/Architecture also explicitly place protocol, application firmware and backend/server layers outside their hardware scope.
- The references distinguish Standard AIS-140 from optional CAN/OBD; RPM over CAN is pending verification and not mandatory for the standard variant. The current TCU-EG-03 configuration excludes trailer RFID, while Amendment 3 requires a new trailer-reader interface decision for the trailer variant.
- The 12 V reference variant is described with an 8–16 V DC operating range; other source variants use 8–60 V. PRS Rev A also gives a candidate backup mode of at least 4 hours with position reporting at 60 seconds. These are candidate source values only, not approved limits for this Shared TEST project's selected hardware.
- Architecture Rev A identifies periodic/event reporting, backup energy, emergency request, tamper detection and store-and-forward as statutory-function blocks, while excluding the server/protocol implementation. These topics were added to the scope audit with explicit source citations and review owners.
- Reworked `AIS140-A3-REQUIREMENT-COVERAGE-AUDIT.csv` into eight source-linked scope decision groups. The frozen Rev 01 sheet, tasks and lifecycle records remain unchanged. `G0_02` stays open until the exact product variant, board/BOM/firmware and its project-specific feasibility evidence are reviewed.

## Project Analysis lifecycle summary wording — 16 Dec 2026

- Live Shared TEST review showed Project Analysis Quick View was labelling every non-task lifecycle record as a “deliverable”; stage evidence and stage-completion records therefore appeared as completed deliverables next to separate unissued Vault drafts.
- Changed the Quick View heading to “Lifecycle updates” and the Gantt phase metric to “linked records complete or approved.” The Vault project-documents list remains the place for actual draft/released document status.
- Verified in authenticated localhost EHW session: AIS140 stays at `G0_02`, 2/95 stages complete, five EHW tasks visible, 4/4 lifecycle records approved/complete, and seven Vault project documents remain separate. The Gantt shows 3/3 linked records for TG-0, not “deliverables complete.” No task, requirement, review, stage or document status was changed.
- `npm run build` passed. Existing TanStack validator-deprecation and large-chunk warnings remain.

## Frozen-baseline wording in generated technical drafts — 16 Dec 2026

- Live EHW Lead session in localhost Shared TEST confirmed AIS140 Rev 01 is `Approved` and `LOCKED`; the page explicitly reports that requirements reviews are complete. Parameter notes still contain intake wording such as “acceptance limits pending Firmware and QA review.”
- `normalizeFrozenHardwareDraftWording` previously normalized source text only. Requirement-value text in generated Vault previews therefore still looked like a pending baseline review. It now applies the same controlled wording transformation to all generated draft cells while preserving actual values and results (including `FAIL`), and never edits the canonical requirements sheet.
- Open technical evidence remains visible as an open technical/document review; the preview continues to separate “requirements approval is complete and not pending” from document details/evidence still to complete. HSI draft preview live check: Rev 1 v129 frozen baseline, 4 frozen rows, 3 mapped Master IDs, 48 document details/evidence to complete; the 12 V value and source references remain intact. No draft was saved or requirement data changed.
- Verification: focused frozen-wording test passed; `npm run build` passed with existing validator deprecation and large-chunk notices. Plain `node --test` is not a supported runner here because the TypeScript modules use extensionless imports; the project `tsx` runner is required.

## Frozen-baseline wording across Vault draft families — 16 Dec 2026

- The locked-baseline wording transform is applied to every generated preview and saved draft snapshot when an approved requirements baseline is linked, including the non-hardware document generators. The Vault document review/release state and genuine technical follow-ups remain separate from the frozen requirements approval.
- Expanded the regression coverage from the HSI case to representative product requirements, EOL SOP, architecture and unit-evidence families. Each preserves the original generated draft and keeps open technical follow-ups legible without describing the requirement approval as pending.
- Verification: `tsx --test tests/document-draft.test.cjs` passed (65/65), including both frozen-wording cases, and `npm run build` passed. Existing Vite path-plugin, server-function validator and large-chunk notices remain. This is local code verification; no Shared TEST document or lifecycle record was changed in this check.

## Localhost TEST sign-in and frozen-baseline draft preview — 16 Dec 2026

- Confirmed localhost `127.0.0.1:5199` responds HTTP 200. The in-app browser is authenticated as Shared TEST EHW Lead and remains signed in after a full reload; AIS140 Architecture draft opens from the same Vault URL.
- Live preview shows requirement baseline `Approved / frozen · Rev 1 · version 129`; the note explicitly says requirements approval is complete and not pending. Fifteen remaining items are technical document details/evidence, and document technical review/release authorization are separately `Not recorded`. The artifact remains `Draft / unissued`, not released.
- Verification: `tsx --test tests/system-architecture-draft.test.cjs tests/document-draft.test.cjs` passed 70/70; `npm run build` passed. No Shared TEST records or lifecycle state changed. The live screenshot was shown in the session.

## Frozen-baseline preview wording refinement — 16 Dec 2026

- Localhost `127.0.0.1:5199` returned HTTP 200. After reload, the in-app browser restored the existing Shared TEST EHW Lead session and reopened the AIS140 HSI draft in Vault.
- Removed the negated “approval is not pending” phrasing from the generated preview. The preview now says the baseline is `Frozen / Approved · Rev 1 · version 129` and that open document items leave the approved baseline unchanged. Document technical review/release remains `Not recorded`; 48 HSI detail/evidence inputs remain visible as document work.
- Live reload verified the new wording on the same saved draft. No requirements, review, approval, document or lifecycle records were changed.
- `npm run build` succeeded. Existing server-function validator deprecations, plugin timing notes and large-chunk notices remain.

## AIS140 architecture flow follow-up Draft 06 — 16 Dec 2026

- In authenticated localhost Shared TEST as EHW Lead Avery Vale, saved `AIS140 Amendment 3 · System Architecture Report · TEST follow-up Draft 06 · separated HW/FW context` in Vault (`ab763805-278d-49c4-aea7-b9029ed30117`, reference `HLPL-AIS140-A3-TEST-01-EHW-DOC-A6C4FF1895DB498883082E4A345337F8-01`). It is an unissued draft; no original file, document approval, release or lifecycle status was added.
- The live preview now presents five source-qualified flow rows: vehicle/sensor inputs, distinct tracker hardware and firmware, the synthetic TEST statutory-server adapter, and Fleet App as a disconnected reuse candidate. The frozen requirements are still Rev 1 / v129; 15 architecture evidence/design decisions remain document follow-ups. The wording states the approved baseline remains unchanged.
- Reload restored the EHW TEST session and the saved draft. Department Work showed it among the eight G0_02 saved drafts; the stage still has five tasks and zero stage evidence. No task, review, approval or lifecycle status changed.
- Verification: `npx tsx --test tests/system-architecture-draft.test.cjs` passed 5/5 and `npm run build` succeeded. The authenticated in-app browser showed both the architecture diagram and the G0_02 saved-draft list.

## AIS140 G0_02 architecture task readback — 16 Dec 2026

- In the live localhost Shared TEST EHW Lead session, the existing G0_02 task `Draft preliminary hardware architecture block diagram and functional partition` is now Complete. It is linked to the saved, unissued Architecture Report follow-up Draft 06; this closes the task for producing that draft, not the stage gate or design review.
- Reload/readback shows the same task as Complete in Stage Work. G0_02 remains In Progress with five tasks, four open and one complete; stage evidence remains zero and no stage review was submitted. The task completion does not assert the hardware variant, pinout, BOM, feasibility costing, or approvals are complete.
- The live HSI Vault preview shows the customer requirements baseline as `Frozen / Approved · Rev 1 · version 129`. Its 48 open items are explicitly labeled document inputs/evidence and do not reopen or block the frozen requirements baseline. The draft remains unissued and release is not recorded.
- Captured live screenshots were shown in the session: project status/Gantt and frozen-baseline HSI preview. No source code, requirement values, baseline, document release, or stage status changed in this readback.

## AIS140 hardware feasibility Vault preview — 16 Dec 2026

- Reopened the existing Shared TEST `HW-FEAS` record in localhost Vault (`b9725347-c1f2-4716-bae7-be4564313314`; reference `HLPL-AIS140-A3-TEST-01-EHW-DOC-B70C86F4DB924C1BA1BC67ECE4EC5488-01`). Its preview is linked to approved Client requirements Rev 1 / v129 and includes the four selected rows with SOR and Amendment 3 source references.
- The preview clearly separates `Frozen / Approved` requirements from eight open engineering/document inputs. It says the inputs do not reopen or block baseline approval. It remains an unissued draft, the feasibility disposition is not assessed, board/reuse is not selected, cost is not estimated, and document review/release is not recorded.
- Rechecked the supplied TOP/BOT BOM workbook: its BOT sheet has MPN, manufacturer, unit cost and stock columns, but the workbook includes a broken `#REF!` formula column and the identified sources do not establish a current supplier quotation or selected project variant. The BOT V3.3.5 standalone workbook has no pricing columns and contains `#ERROR!` in the pick-and-place data sheet. These source limitations are why the draft does not convert those candidate prices into an approved project cost or close the Purchasing task.
- Screenshot of the live unissued feasibility preview was shown in the session. No TEST data or baseline changed in this review.

## AIS140 G0_02 task delegation and lead visibility — 16 Dec 2026

- In the authenticated localhost Shared TEST EHW Lead session, assigned `Evaluate long-lead active and passive components in PartsBench` to the configured EHW employee and set its synthetic TEST target date to 18 Dec 2026. Its status remains Open because no selected BOM/PartsBench availability evidence is recorded.
- Full reload and reopening the same project/stage confirmed the assignment and date persisted. Initially the delegated task disappeared from the EHW Lead stage-work list. Updated the role filter so department leads retain their own department's task visibility after delegation; members remain limited to tasks assigned to their membership, and selected-department scoping remains enforced.
- The reloaded G0_02 popup shows all five tasks, the delegated employee and due date, eight linked unissued drafts, and zero stage evidence. G0_02 remains in progress; no task was falsely completed and no stage review or requirement was changed. Project remains at 2/95 applicable stages; Rev 1 stays frozen.
- Verification: `npx tsx --test tests/shared-task-assignees.test.cjs` passed 5/5. The in-app browser showed the persisted popup after reload. Screenshot was shown live; this TEST schedule is synthetic and not an actual supplier commitment.
