# AIS-140 tracker reference for project auto-drafting

The AIS-140 TCU document set is a reference example for hardware, firmware, test, manufacturing and customer-facing deliverables. The Fleet App documents supply a separate example of an existing software product. For each new project, determine applicability from its approved scope, selected requirements, product configuration and reuse decisions. Carry forward source references and revisions with every generated value.

## Reference set and portal coverage

| Reference material | Expected draft content | Current portal starting point | Further work to verify or implement |
| --- | --- | --- | --- |
| Product requirement specification | Product scope, electrical and environmental requirements, interfaces and verification | PRS and EHW-PRS templates, selected requirements baseline | Check section-by-section coverage and preserve each selected Master ID, unit, owner and source revision. |
| Hardware–software interface | Board and connector configuration, MCU pins, power, communication, firmware and failure states | HSI draft, engineering-source reviews and HSI workbook | Compare the AIS-140 interface tables and variant-specific content against exports. Preserve separate top-board, bottom-board and external connector identities. |
| Bring-Up and EOL workbook; bring-up procedure | Ordered operating steps, equipment, limits, fixture maps, programming and handoff | BRINGUP-MATRIX five-tab workbook and BRINGUP-SOP | Compare the reference's eight-stage procedure and per-DUT run record with generated procedures. Keep missing test limits and measurements open. |
| EOL facility setup and functional-testing SOP | Station equipment, interlocks, test sequence, serial traceability, reaction plan and calibration | STATION-WIRING, EOL, Unit Evidence and reviewed station records | Check full EOL SOP coverage and the link from station revision and test procedure to actual unit evidence. |
| BOT and TOP/BOT BOMs; connector pinout | Exact board variants, components, connector interfaces and applicability | Reviewed BOM, pinout and controlled-original citations | Verify variant-aware row selection and traceability to exact approved source files and reusable PCB revisions. |
| Shared BOT engineering change notice and lessons learned | Revision changes, impact, verification, effectivity and affected documents | Existing record and draft workflows require detailed comparison | Verify structured change-impact, effectivity, affected-document and lessons-learned generation, including intended, implemented and verified states. |
| System architecture and key-part analysis | System boundaries, power tree, interfaces, design trade-offs, calculations and risks | Requirements and approved engineering sources can provide inputs | Verify dedicated architecture and component-analysis output. Calculations require recorded input values and methods. |
| Datasheet; user manual and installation guide | Approved product features, variants, connector details, indicators, installation and troubleshooting | Controlled documents and generic template infrastructure | Verify dedicated, editable customer-facing templates, approval and release controls, and source-backed configuration filtering. |
| OTA command guide | Commands, use cases, replies, errors, SMS and unsupported functions by variant | Firmware requirements and handoff fields provide partial source structure | Verify a reviewed command catalogue and an editable guide that distinguishes supported, unsupported and pending firmware behavior. |
| Fleet App requirements, product requirements, functional documentation, testing and verification | Software scope, roles, features, integration boundaries, requirements, tests and acceptance | SW-SRS and QA templates exist | Compare current generic templates with the four documents. Map application reuse, changes, integration and verification to explicit approved project scope. |

## Project decisions and shared sources

1. Connect enquiry and opportunity to the guided requirement wizard and approved project baseline. Select only applicable catalogue entries, preserving stable IDs, values, units, ownership and provenance.
2. Record whether each hardware assembly and firmware component is reused, modified or new. Record whether the Fleet App is reused, modified, integrated or outside scope. Select the exact approved revisions and controlled originals.
3. Define external interfaces explicitly, including the government server where applicable and the Fleet App and backend services where selected. Capture approved interface definitions and acceptance evidence for each connection.
4. Determine applicable documents and department owners from scope and lifecycle. Generate drafts from the same locked requirements and approved sources. Track missing, conflicting and unverified values with owners and release blockers.
5. Preserve actual test evidence, failures, retests, approvals and prior revisions. Product variants and firmware capabilities must remain independently identifiable throughout generation and export.

## Verification needed

The approved product variant (`INT-0013`) is now routed to the HSI interface baseline, Bring-Up EOL Setup, Station Wiring interconnect and Unit Evidence test record. The existing draft conflict check keeps competing locked variant values and their sources visible for review. This identifies the applicable product variant in each draft. Selecting variant-specific BOM, pinout, fixture and firmware source rows still requires separate verification.

After a full localhost reload, Vault previewed the previously saved [Shared TEST scope-routing HSI](http://127.0.0.1:5181/?vaultDocument=b149f10b-c06f-4284-844f-e7787b20aaba), whose snapshot predates the catalogue family field. The saved row retained `INT-0013`, Synthetic variant V2, the Hardware owner, and the Smart SOR citation at approved requirements Rev 1, version 73.

Two fresh Rugged Fleet Tracker Shared TEST drafts were generated and saved through Vault. Both [Station Wiring](http://127.0.0.1:5181/?vaultDocument=c56b3cfd-2cc4-4832-9eaf-20c14bdfa5b2) and [Unit Evidence](http://127.0.0.1:5181/?vaultDocument=a25addc0-fc46-40b9-92cd-cbbcda63ad9c) retained the same locked variant, Hardware owner and Smart SOR citation after a full browser reload. Unit Evidence kept the missing result open for Electronics Manufacturing and QA with release review pending.

Use the AIS-140 tracker as a source-backed acceptance example. Compare generated files against the supplied editable documents by section, table and column, including variant applicability, document control, lifecycle handoffs and editable formats. Exercise both a reused Fleet App integration and a project without that integration. Validate role-based access, source and revision links, draft edits, reload, export and release blockers in Shared TEST. The supplied files establish reference content; the individual comparisons and end-to-end checks above remain to be completed.
