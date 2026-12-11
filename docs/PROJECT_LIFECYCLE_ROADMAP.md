# SSM One project lifecycle roadmap

## Master specification rollout

SCMS Technical Deliverables and Auto-Drafting Master Spec, Parts I–III, extends the existing four hardware drafts across the project lifecycle. The first intake templates in Vault are Technical CRS, Clarification Log, Technical PRS, Target Spec and DVP Plan. They read the selected Master IDs from the saved project sheet and carry its source and revision. Draft answers populate working inputs. The approved baseline supplies agreed values. Verification planning carries requirements without generating measurements or execution results.

Shared TEST returned all five Gateway intake snapshots with the exact locked baseline at Rev 1, version 200 and denied the client account access. The Internal Harness Project Cycle Audit round-tripped through separate Hardware sessions with four approval entries and one exact requirement baseline reference. The audit is department-scoped and keeps full gate coverage and release evidence pending. Browser verification of these newer templates is open.

Vault recommends available templates from the saved project stage. Gateway’s P1 dependency draft reopened with all 32 technical handoffs. The Internal Diagnostics P2 draft reopened from a fresh Hardware Lead session with one planned day, four planned engineering hours, 4.5 actual elapsed hours, and a two-day external lead time. Both QA-reviewed synthetic source records retained their Rev 01 references. The TEST client could not read either draft. P1 project-specific critical path and P2 operations capacity remain pending review.

The P3 Internal Diagnostics snapshot reopened in a fresh Hardware Lead session with 2.5 synthetic usage hours and INR 125.40 in receipt-backed charges. The charge cited the approved goods receipt Rev 01. A second charge with an unresolved receipt remained a blocker and was excluded from the subtotal. The TEST client could not read the snapshot.

The Hardware Lead saved **Shared TEST P4 posted budget variance (localhost)** for PRJ-APP-001 in the Vault and reopened it after browser reload. A separate Finance approver accepted the synthetic INR 2,500 allocation. The draft cites ledger version 4 and the December 2026 allocation period. It shows INR 175.40 actual spend, INR 0 committed and a variance of INR −2,324.60 (−92.98%). Posting required independently verified synthetic evidence. Finance reconciliation remains a release blocker because P4 covers the authorized allocation ledger and full PMSS, purchase, GRN and R&D reconciliation is pending.

Remaining work includes automatic stage-triggered drafting, verified-source bindings for later technical domains, full PMSS reconciliation for P4, P5–P6 calculations, release interlocks, RACI and archival evidence, and separate QMS audit-module integration. Verify each path against Shared TEST before treating its generated output as usable for review.

P5 needs a reviewed commercial input revision with a selling price, variable unit cost, fixed costs and annual volume in consistent units and currency. PMSS currently exposes target cost, tooling budget and the BOM reference. Finance still needs an authoritative source for the missing inputs. P6 also needs approved schedule and posted financial evidence, including a clear distinction between forecast and actuals.

## Controlled hardware drafts

Vault drafts use the approved requirement sheet for the selected project. The current mapping routes 609 of 699 master catalogue entries to named sections in HSI, Bring-Up & Test, Station Wiring or Unit Evidence. The other 90 have a documented disposition for application scope, project context, planning or unresolved ownership. Device telemetry requirements now reach interface verification and firmware handoff. Safety and cybersecurity requirements reach the review sections without creating test results or approvals. Draft labels omit legacy sample values where those could be confused with the approved requirement.

Saved hardware drafts keep the selected requirements routed to other templates, the documented reasons for exclusions and the catalogue mapping blockers alongside the technical rows. These entries retain the owner and locked baseline revision. If an exclusion lacks a recorded reason, the draft lists it as an open review item. The Bring-Up workbook retains these dispositions on Firmware and Jig Handoff. A full-catalogue round-trip test accounts for all 699 Master IDs in each of the four snapshots.

In Shared TEST, Firmware and QA reviewed the selected telemetry inputs for `PRJ-UPG-001` and Admin approved requirements Rev 1, version 48. After localhost reload, HSI and the Bring-Up workbook retained `INT-0657` at 1800 s and `INT-0630` at MQTT 5.0, QoS 1 with the source and owner. The downloaded workbook kept the heartbeat as reference-only and omitted the catalogue title's sample interval. The TEST client could not read either draft. [HSI example](http://127.0.0.1:5181/?vaultDocument=b0aa78dd-2e60-439f-a1c5-46b3f799441a) · [Bring-Up example](http://127.0.0.1:5181/?vaultDocument=4a2743aa-07f8-403f-96f7-6036cdd26b72)

On localhost, Hardware Lead reopened all four Gateway drafts against Rev 1, version 200, and the Fleet OBD HSI and Station Wiring drafts against Rev 1, version 58, after reload. The Gateway Station and Unit Evidence drafts and the Fleet Station draft showed requirements routed to other templates. The downloaded Gateway workbook retained the exact locked baseline on its handoff tab. The TEST client could read none of the six internal drafts.

Generated rows carry the Master ID, agreed value, owner and baseline revision. Bring-Up & Test exports five XLSX tabs from the saved draft. Actual results and technician sign-off stay blank. Nominal values without a verified tolerance appear as reference values.

The Bring-Up workbook and Station Wiring draft now carry wire color and gauge, drive/sense direction and NC/DNP fields from approved project records. The workbook also carries the firmware release's declared supported PCB revision, programming instructions, and test-mode entry and exit where supplied. QA can record an internal station calibration review. Its evidence fills the calibration field only when the approved review names the same approved fixture reference and revision and the earliest stated expiry has not passed. A local test covers eligible, expired, mismatched and wrong-department reviews. The Gateway Shared TEST workbook reopened after reload with baseline Rev 1, version 200, its expanded handoff fields and an open calibration item. Its internal snapshot was unavailable to the TEST client.

Enter circuit rows on the Fixture wiring record before requesting approval. If several approved fixture records are visible, select the intended one as the Related record in Vault. The Bring-Up workbook puts each circuit in the Jig Connection Map with connector, pin, channel, signal, direction, wire color, wire gauge, connection state and reviewed revision. The same rows appear in Station Wiring. Duplicate pins, incomplete connected rows and NC or DNP rows with a channel keep the table open for review. The two `PRJ-UPG-001` drafts reopened after localhost reload with the three synthetic circuits from `HLPL-TEST-UPG-VERIFIED-JIG-01` Rev 01 and requirements Rev 1, version 48. The exported workbook retained CONNECTED, NC and DNP separately. The TEST client could not read either draft. [Bring-Up workbook](http://127.0.0.1:5181/?vaultDocument=7251c632-8b71-4511-8724-627b4a394e98) · [Station Wiring draft](http://127.0.0.1:5181/?vaultDocument=b3ba7d2c-819e-4087-b047-99a5fa58d7e8)

Station Wiring now exports an eight-column Word circuit table with a repeating header and the approved fixture citation. An authenticated recheck generated both formats directly from their saved Shared TEST snapshots and confirmed the same three circuit rows and exact fixture revision. Blocked fixture evidence stays visible as an open review item in Word. Client Viewer read neither saved draft.

The QA Lead approved synthetic review `HLPL-TEST-GW-STATION-CAL-01` Rev 01 for `HLPL-TEST-GW-SOURCE-FIXTURE` Rev 01. Admin saved and reopened the Gateway Bring-Up draft after localhost reload. The downloaded EOL Setup tab cites the review, exact fixture revision and synthetic expiry of 31 December 2027. The calibration item cleared in that snapshot. The workbook remains unissued and tied to requirements Rev 1, version 200. The Hardware Lead and TEST client could read neither the QA review nor this internal workbook.

New Bring-Up drafts verify the firmware handoff against a controlled `.bin`, `.hex` or `.elf` original at the exact approved firmware record revision. The file must be linked to the same project and firmware record, have an intact stored-byte verification receipt and match the release's declared SHA-256. Missing, ambiguous or mismatched originals remain blockers. Saved workbook drafts continue to show the evidence captured at their own creation time.

All four hardware formats now include a controlled original review for linked approved schematic, BOM, pinout and fixture records. A verified original must match the same project, source record, document type and revision. The saved review shows its file ID and SHA-256. Wrong revisions, duplicate originals and missing verification receipts stay open. The five-tab workbook includes the review in Firmware and Jig Handoff.

For Internal Harness, the Hardware Lead reopened Station Wiring, HSI, and Bring-Up from the Vault after localhost reload. All three accepted the synthetic verified schematic at Rev 01 and flagged the synthetic BOM file at Rev 02 against the approved BOM record at Rev 01. The Word and workbook exports retained those outcomes and locked requirements Rev 1, version 43. The TEST client could read none of the three drafts.

Saved internal hardware drafts now expose verified source downloads in Vault. The server checks the saved draft citation, current file permissions, exact revision and checksum, and stored-byte verification before issuing a short-lived link. Localhost downloads from reopened Shared TEST drafts matched the saved SHA-256 for the Internal Harness schematic, Fleet OBD reusable PCB, and Cold-Chain firmware and Smart SOR originals. The wrong-revision Internal Harness BOM had no draft download action. The TEST client could not read the internal snapshots.

The Cold-Chain Shared TEST draft reopened with the inert synthetic binary, release and file Rev 01, exact file ID and SHA-256 on Firmware and Jig Handoff. Its locked requirements remained at Rev 1, version 51. The Gateway draft reopened at Rev 1, version 200 with an explicit blocker for its missing firmware original despite an approved declaration. The downloaded workbooks preserved both outcomes, and the TEST client could read neither draft.

The create form, application registration endpoint and Shared TEST database require Internal project scope for generated hardware and lifecycle intake drafts. The source resolver excludes engineering records whose saved project identifiers and coordination links point to different projects. Localhost blocked preview and Save in Client project scope. After switching to Internal project scope, the Hardware Lead could save and reload the Internal Harness Station Wiring draft with both approved Rev 01 sources. The TEST client could not read the draft.

Selected like-for-like HSI and setup fields also read exact Master IDs, including nominal and operating voltage, wake latency and I/O counts. Conflicting source and baseline values remain visible with both references and the responsible department. They count as unresolved fields.

The HSI reads the reviewed MCU pin matrix from the selected Pinout schedule. The schedule must identify each pin, net, direction, active state, pull configuration, reset state, and peripheral. An incomplete or ambiguous schedule remains an EHW and Firmware review item. The [PRJ-UPG-001 HSI](http://127.0.0.1:5181/?vaultDocument=c3c9a9ef-8bf0-4fe3-927a-7f56540485c6) reopened after localhost reload with both synthetic pins from `HLPL-TEST-UPG-MCU-PINOUT-01` Rev 01 and requirements Rev 1, version 48. The downloaded Word draft contained a seven-column table with the reviewed source reference and remained unissued. The TEST client could not read the draft.

Approved engineering records, the Requirements reuse comparison and the Vault recognize equivalent explicit SI quantities, such as 24 V and 24,000 mV when entered as `24000 mV`. They preserve original values in source evidence. Different qualifiers, ranges, unsupported units and unitless values require review when they differ. Multiple conflicting values for the same Master ID remain visible, even if one value matches the PCB. A fresh Fleet OBD HSI draft reopened on localhost with the exact PCB file, revision, checksum and baseline version 58. Its Auxiliary versus Tamper difference stayed open, and the TEST client could not read the draft.

The Shared TEST fixture has saved snapshots for all four families and a live workbook download. Fleet OBD Tracker PoC has an HSI draft verified in Vault after reload. Its locked values include 24 V, four digital inputs, and a Tamper signal. The linked PCB revision matches voltage and count, while its Auxiliary signal differs from the approved Tamper requirement. The draft retains the PCB original's file reference, revision and checksum, and records the difference for Hardware review.

A linked PCB whose original cannot be verified remains an EHW release review item. It retains the linked asset and expected file references without comparing parameters from the unverified revision. The Fleet HSI source recheck retrieved the exact Rev 01 file through Hardware Lead access and matched the downloaded SHA-256 against the saved draft. Client Viewer could access neither the snapshot nor the controlled file. [Fleet HSI reuse example](http://127.0.0.1:5181/?vaultDocument=47f488cd-a23f-4abd-90a4-9cd47b03cac3)

In Shared TEST, the Internal Harness Station Wiring draft cites approved schematic and BOM Rev 01. Missing pin details stay unresolved. The Unit Evidence draft preserves a QA-reviewed synthetic FAIL and a separate same-unit PASS against the reviewed NCR. Follow-up drafts link to the previous snapshot and keep previously saved owner notes intact.

Both large-snapshot migrations are applied to `ssm-one-test`. A 23,619-byte draft with 96 synthetic persistence markers reopened on localhost as Hardware Lead after reload. A local round-trip using all 699 Master IDs retained mapped rows and missing-value flags across the four draft families.

The new-development Gateway Pilot example uses 27 selected catalogue requirements from the locked Rev 1, version 200 baseline. Hardware, Firmware and Quality completed the assigned TEST reviews. All four internal drafts reopened on localhost and were hidden from the TEST client account. The Bring-Up workbook snapshot retains 43 mapped entries across its sections and uses 17,092 bytes. Unit Evidence stays unissued with empty execution evidence. Exact field coverage beyond the current direct mappings remains open.

Hardware Lead saved and reopened owner-note follow-ups for all four draft families in Gateway Pilot and Fleet OBD Tracker. Each retained its previous draft link and unissued status after reloading localhost. The Unit Evidence follow-up accepts review preparation notes with a reference. The evidence workflow supplies recorded results and sign-off separately.

The Cold-Chain Shared TEST example traces INT-0047 and INT-0116 from its privately uploaded Smart SOR original through the locked Rev 1, version 51 requirements to a saved HSI. Localhost reload preserved the agreed values, file ID, revision and SHA-256. The Internal Harness Unit Evidence follow-up also preserved the mapped serial and both reviewed runs after reload, with QA dispatch approval pending.

Export verification from freshly retrieved Shared TEST snapshots confirmed that the Cold-Chain HSI Word file carries the saved review register and SOR checksum, and that the Gateway workbook carries its review register on the Procedure tab and the approved tolerance on the Test Parameters tab.

The Gateway Bring-Up draft produced by Hardware Lead uses approved Pinout Schedule and Fixture Wiring records at Rev 01. The firmware source is outside that role’s detailed record scope. A Firmware Lead saved a separate workbook against the same Rev 1, version 200 requirements. A fresh Firmware session verified the SHA-256 of the synthetic manifest in its handoff tab and the TEST client could not read the draft.

Gateway CAN routing was saved from the same locked revision and reopened after localhost reload. INT-0121 appears in HSI Protocol and Verification, INT-0123 in Station and Fixture Interconnect, and INT-0122 in Firmware and Jig Handoff. The drafts retain the baseline and remain unissued.

For Gateway INT-0047, QA approved the synthetic 23.5 to 24.5 V setpoint window in `HLPL-TEST-GW-TOL-0047` Rev 01 against the exact locked requirements. Hardware Lead saved it in the workbook on localhost. An independent authenticated readback verified the tolerance and its source in the exported five-tab file, CAN data rate as reference-only, and blank actual-reading and result cells.

Bring-Up checks voltage tolerances for the selected nominal supply and battery Master IDs against their locked nominal values. If an approved range excludes the nominal or the units cannot be compared, the workbook keeps the parameter reference-only and sends the tolerance and its source to Handoff for QA and Hardware review. Shared TEST accepted and reopened a synthetic Fleet draft tied to Rev 1, version 58. Its workbook withheld 11.5 to 12.5 V against the locked 24 V and retained the reviewed source `HLPL-TEST-FLEET-LIMIT-12V` Rev 01 in Handoff. Client Viewer could not read the draft. [Fleet verification draft](http://127.0.0.1:5181/?vaultDocument=8a9a8d42-f677-4433-a978-b86b52b4b2db)

The [Gateway supply conflict workbook](http://127.0.0.1:5181/?vaultDocument=3026c363-c791-45e6-a0bd-5c15362a5af2) reopened after localhost reload as Hardware Lead. It retained the synthetic schematic's 12 V and locked 24 V for INT-0047 at requirements Rev 1, version 200. EOL Setup records the conflict and owner. The exported Test Parameters tab marks the row as reference-only. Firmware and Jig Handoff records the proposed 23.5 to 24.5 V and its reviewed source for reconciliation. The TEST client could not read the draft. Regression checks also cover withholding limits for conflicting locked values and unresolved verified PCB comparisons.

Wired-interface comparisons tie approved pinout and firmware records to selected rate, message definition, and termination Master IDs. They require the same explicit interface and retain the locked requirement, approved source revision, and owner for any unresolved comparison. Hardware Lead reopened all three Gateway drafts after a localhost reload. HSI and Bring-Up retained the locked 250 kbit/s against the QA-approved synthetic 500 kbit/s pinout in `HLPL-TEST-GW-WIRED-COMPARISON-01` Rev 01. Station Wiring confirmed the matching termination. The exported workbook kept the disputed rate reference-only and retained both values in Handoff. The TEST client could not read these internal drafts.

The Internal Harness Unit Evidence follow-up reopened after localhost reload with QA-reviewed synthetic dispatch record `HLPL-TEST-INT-DISPATCH-01` Rev 01, the same-unit passing retest, restoration evidence and the original failed run. The snapshot remained unissued. Automated checks cover stale baselines and unresolved failures as dispatch blockers.

QA and Electronics Manufacturing can record separate Unit retest records linked to the NCR, original failed run and immediately preceding run. Unit Evidence keeps the approved sequence, including earlier failures. Dispatch evidence must use the terminal passing retest or an explicitly linked passing final check. Branched, wrong-unit, older and unlinked runs stay open for review. In Shared TEST, Admin reopened the Cold-Chain Word draft after localhost reload. It retained the original FAIL, a failing retest, two subsequent PASS results and the QA dispatch reference to the terminal run under requirements Rev 1, version 51. The TEST client could not read the draft. This exercise records synthetic evidence only and the draft remains unissued.

QA and Electronics Manufacturing can also file first-pass Unit test records. Choose a reviewed run as the Related record when generating Unit Evidence. Its unit and PCB serial, operator, recorded result and available evidence references populate from that exact record revision. The [Gateway first-pass draft](http://127.0.0.1:5181/?vaultDocument=694d32ad-231d-42f7-902b-9dda45f9c2f3) reopened after localhost reload as Admin with the synthetic PASS and raw-log reference from `HLPL-TEST-GW-FIRST-PASS-01` Rev 01 under requirements Rev 1, version 200. Waveform and dispatch evidence stayed pending. The TEST client could not read the draft. A regression check also verifies that an unreviewed recorded FAIL for the same unit blocks dispatch without affecting another serial.

Upload the controlled file as **Unit test evidence** in Vault under Internal project scope and select the related test record. The saved Unit Evidence draft cites the original only when it belongs to the same reviewed run and revision and has a stored-byte verification receipt. In the [Gateway verified-original draft](http://127.0.0.1:5181/?vaultDocument=7fa4ebbb-3cea-474a-85ef-d9e272a85d7a), Admin reopened the saved draft and downloaded the synthetic log from its Rev 01 source. The downloaded bytes matched the uploaded file. Neither the draft nor original was readable by the TEST client.

### Shared TEST acceptance evidence

| Scenario | Locked baseline | Selected Master IDs present in each of four saved formats | Saved owner-note follow-ups | TEST client visibility |
| --- | --- | ---: | ---: | --- |
| Gateway Pilot new development | Rev 1, version 200 | 27 of 27 | 4 of 4 | Hidden |
| Fleet OBD PCB reuse | Rev 1, version 58 | 3 of 3 | 4 of 4 | Hidden |

Fresh authenticated reads verified both projects against their approved requirements sheets. Each saved owner-note follow-up linked to an internal previous draft of the same project, format and department. The generated workbooks had all five tabs and left actual readings, results, initials and timestamps blank. A fresh Word export of the Internal Harness dispatch snapshot retained the original FAIL, passing retest, QA dispatch reference and unissued status against Rev 1, version 43. The latest Fleet Bring-Up and Unit Evidence drafts were also reopened after localhost reload.

The acceptance recheck used the account whose server membership returned Viewer with Client access. All eight Gateway and Fleet coverage snapshots remained hidden from that account. Admin read each snapshot and confirmed its exact approved baseline, all 27 Gateway or three Fleet selected Master IDs, and open review items. A separate access check confirmed that neither Client Viewer nor HR Lead could read any of 12 more recent internal verification records, including the controlled synthetic unit log. The approved registration check saved a 33,371-byte draft snapshot.

Vault draft links point to a saved document ID and preserve the selection through sign-in and reload. **Copy draft link** copies a link without the current role or sign-in parameters. Vault resolves the document from the authenticated actor's permitted list and gives a generic unavailable message when the actor lacks access. Returning to All documents clears the selection from the URL. Localhost walkthroughs verified the Internal Harness Station Wiring link for Hardware Lead and the Cold-Chain Unit Evidence link for Admin.

An open internal draft compares its captured baseline with the approved requirement revision visible to the signed-in actor. Vault flags a different approved baseline, a draft revision in review, or unavailable requirements access. The saved snapshot and its exports continue to use their original source values. An Admin readback verified that all 76 internal Shared TEST snapshots carrying baseline metadata matched the current approved baseline at the time of the check. Regression checks cover a superseded baseline, a revision in review, mismatched source identity and unavailable access.

The [Gateway HSI draft](http://127.0.0.1:5181/?vaultDocument=aafe53ca-fbb2-41b8-9496-f622653e4ace) reopened from its direct link after Hardware Lead signed in and again after reload. The same link gave the TEST client an unavailable message without showing the draft title or source values.

Migration `20261211124000_require_internal_hardware_draft_scope.sql` was applied to `ssm-one-test` and recorded in its migration ledger. Direct registration rejected all nine guarded templates under Common, Client and Department scope. An Issued snapshot and a stale baseline were rejected. A valid internal HSI snapshot exceeded 16 KiB, retained requirements Rev 1, version 48, and returned the same draft on retry. The TEST client could not read it. Leaving an authenticated example open in the user's side browser remains pending. [Shared TEST verification draft](http://127.0.0.1:5181/?vaultDocument=8ee39025-03f0-40e0-9797-f4d39aca9d0f)

The local PostgreSQL preflight now runs the actual requirements schema and Vault migration stack. It reopens a hardware snapshot larger than 16 KiB under Internal project scope, confirms an identical retry returns the same draft, and rejects client scope, a stale baseline, and an Issued snapshot. The localhost server still serves the verified Station Wiring link.

## Decide the project scope

Choose the Project Track after feasibility review. Record what will be built, what will be reused, who owns each deliverable, and what verifies the reused platform.

| Track | Example and scope |
| --- | --- |
| Hardware only | Build the harness test jig and reuse the existing diagnostics software. |
| Firmware only | Update controller firmware on a proven in-house board. |
| Software only | Build the service dashboard against the existing device API. |
| Hardware + firmware | Build a Fleet Tracker PCB and firmware and reuse the existing web portal. |
| Firmware + software on existing hardware | Upgrade firmware and cloud ingestion on a reused gateway. Exercise the in-house and third-party variants separately. |
| Hardware + firmware + software | Build and integrate all three streams for the vehicle gateway pilot. |
| Ready-made deployment | Qualify, configure, install and hand over a catalog device. |

## Run the project

1. **Project preview** shows the saved phase, current stage and status.
2. **Workflow** organizes phases, stages, tasks, assignees, due dates, statuses, deliverables and explicitly linked file references. Save updates the existing task also shown on the cross-project Tasks page.
3. **Gantt** shows the same saved lifecycle on a Day or Week scale. Quick View and Gantt report deliverable progress and handoff blockers from shared data.
4. **Department controls** use authenticated role permissions. Leads manage their department’s work. Submission and review of stage evidence are separate from marking a task Complete.

## TEST evidence and remaining work

- Verified: Hardware Lead completed the Internal Harness bench task, saved its due date from Workflow, and read both values back in a fresh TEST session.
- Verified: Hardware and Manufacturing saw the same Fleet Tracker handoff status in Quick View and Gantt after reload.
- Remaining: demonstrate reassignment with a second eligible roster member, confirm the same due date on the Tasks page, and verify write denial from an unrelated role for this editor.
- Remaining: seed each Shared TEST track with representative stage work, both reused-hardware variants, and explicit task or deliverable file links. Leave unstarted tasks labelled as planned work.

For implementation history, configuration, verification commands and acceptance details, see the [extended Web Implementation Plan](../SSM_ONE_WEB_IMPLEMENTATION_PLAN.md).
