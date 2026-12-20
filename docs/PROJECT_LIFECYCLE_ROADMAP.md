# SSM One project lifecycle roadmap

**Updated 19 December 2026.** Start here for the agreed portal flow and the next Shared TEST acceptance work. Use the [Web implementation plan](../SSM_ONE_WEB_IMPLEMENTATION_PLAN.md) for delivery detail, the [AIS140 source reference](AIS140_AUTODRAFT_REFERENCE.md) for document layout and source mappings, and the [Shared TEST progress log](AIS140_SHARED_TEST_PROGRESS_2026-12-15.md) for dated evidence. The earlier roadmap is preserved as [historical evidence](PROJECT_LIFECYCLE_ROADMAP_EVIDENCE_THROUGH_2026-12-18.md).

## One project flow

| Step | User action and result |
| --- | --- |
| Enquiry → Opportunity | Sales Lead starts from Enquiries & Opportunities, links the SOR if available, and opens the same project or its Requirements. Authorized Operations can coordinate where configured. A separate PM account is optional. |
| Requirements & Feasibility | Use the original seven-step graphical intake inside the portal shell. The portal owns light/dark mode. Keep the header compact, project search and selector visible, and full question wording in contextual help. Review the shortlist, then send only selected parameter IDs, concise labels, and any sourced draft values to the shared sheet. |
| Review → lock | The catalogue has 699 entries. Only applicable, selected parameters and explicitly retained project-specific requirements enter value discussion and sign-off. Standard legacy fields are preserved, but do not expand the active scope by default. Deselected catalogue rows retain their audit history and are excluded from active scope. Assign authorized reviewers and lock only with required reviews and applicable customer evidence. |
| Project Analysis | Keep Analysis and Requirements & Feasibility as separate tabs with the same project selected. With no project selected, show portfolio analytics and a project quick list. With one selected, highlight its current stage and show cross-department progress, blockers, deliverables, handoffs and the shared Gantt. |
| Department Work | Show role-authorized assigned work. Stage Work opens in place with tasks, assignee, due date, status, deliverables and reference files. Authorized leads manage their own work. Use the same saved task records and preserve project and stage context when the popup closes. |
| Documents & Vault | Open a project-scoped draft preview in the portal. Document registration details load on open, and the full draft loads only on Preview. Keep related documents and originals accessible with role checks. Use manual refresh when needed and offer editable export after the portal preview. |

Keep the graphical intake as the only wizard. The shared Requirements sheet is where selected parameters are discussed line by line. Preserve the Gantt's agreed Day/Week views and expanded view. Project track is chosen during feasibility based on new vs reused hardware, firmware and software, including in-house and third-party ready-made hardware where applicable. Keep test examples separate from operational data.

## Draft order and evidence

| Deliverable | Required sources and boundaries |
| --- | --- |
| PRS | Exact approved requirements revision, selected Master IDs and values, and linked controlled references. The supplied AIS140 PRS guides structure and wording. Project values must come from the project's own records. |
| DVP | Trace each planned test to locked requirements. Keep test conditions, methods, limits, samples and evidence needs explicit. Use approved sources where available. Actual readings, retests and approvals require records. |
| KPA and tentative BOM | Record the parts considered, variant, rationale and references. Label tentative selections until the relevant decision and BOM revision are approved. |
| SAR | Use the recorded architecture or reuse decision, linked KPA and tentative BOM, plus locked requirements. Show subsystem and interface decisions, assumptions, evidence gaps and tentative items. |
| Schematic, layout and downstream docs | Bind to the applicable controlled schematic, PCB layout, firmware, tooling and test evidence revisions as they become available. Missing inputs stay visible. Include HSI, bring-up and test workbooks, station/fixture wiring, Unit Evidence, NCR/retest, assembly, compliance and release as applicable. |

Match the relevant AIS140 reference layout per document type, including Arial where specified, table geometry, margins, spacing and configurable header/footer. Use actual document ID, revision, author, approval and dates. Generate readable parameter statements rather than copying questions. Label generated documents Draft / Unissued. Engineering gaps, document approvals and release state are separate from requirement baseline approval.

## Shared TEST status and acceptance

- The main AIS140 project `HLPL-AIS140-A3-TEST-01` has frozen requirements Rev 1 / v129. The last verified Rev 2 / v169 is Draft with 15 selected or retained rows and five recorded final-value fields. Keep both revisions distinct. The saved PRS, DVP and SAR drafts cite Rev 1 / v129. Architecture decision and linked tentative BOM evidence were still missing on the last check.
- Keep Supabase on Free. The 19 December dashboard showed 22.913 GB / 5 GB and an HTTP 402 restriction. Recheck from 23 December. The dedicated TEST project is `ssm-one-test`. Do not seed or clean the separate project labeled staging that runs on its main production branch.
- Shared TEST cleanup archived only the non-AIS140 deferred-SOR sample project and its opportunity in the last pass. Keep AIS140 and referenced originals. Remove only verified disposable TEST duplicates or unused files.
- With access restored, use the inbuilt browser to verify Sales Lead Requirements Save → Reload, any remaining authorized role boundaries, and the PRS/DVP/SAR previews with source references and review status. Verify downstream document dependencies, then measure Vault API calls and bytes on initial load, idle/focus, Preview and reload. Local tests, database read-back and signed-in browser evidence are recorded separately.
- Sync to GitHub in useful, verified feature batches with a clear visual reference when applicable. Code sync and deployment are separate decisions.
