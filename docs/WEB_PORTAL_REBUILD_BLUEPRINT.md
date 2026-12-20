# SSM One Web Portal Rebuild Blueprint

Start here when recreating the portal in a fresh repository or environment. This blueprint describes what to build, which records own each workflow, and what to verify before calling the rebuild ready.

## Foundation

- Use authenticated organization membership, department and project scope, and explicit capabilities for server-side access. Configure the initial 12 internal departments and L1–L4 roles. One person can hold multiple assignments. Client is a separate audience. RACI identifies responsibility and never grants access or signer authority.
- One shared backend owns Customer, Supplier, Part, Product, Enquiry, Opportunity, Project, Task, Approval, document and revision IDs. Link records by canonical ID. Keep lifecycle, task templates, RACI and document profiles versioned. Existing projects retain their pinned configuration until a reviewed change.
- Keep development, Shared TEST and production isolated. A fresh portal starts with an empty operational dataset. Use small, explicitly fictional fixtures only in isolated TEST. Preserve private originals, exact revisions and audit history. Issue short-lived file links after server authorization.
- Use a compact responsive shell with role-aware navigation, search, project selection and one light/dark control. Put lengthy guidance behind accessible help. Keep project context through tabs, dialogs, reload and deep links.

## Technical starting point

- For an implementation compatible with the current Web repo, use React, TanStack Start, Vite and Supabase. The app routes and UI live in `src/`, and versioned database changes live in `supabase/migrations/`.
- Install from the dependency lockfile. Use the checked-in [staging environment example](../.env.staging.example) to configure an ignored local TEST environment. Apply the reviewed schema migrations to the new isolated database before loading fictional fixtures or signing in.
- Use `npm run dev:staging` to run the TEST-connected portal locally. Check the deployed target and database contract separately before promoting a build.

## The project path

| Destination | Required behavior |
| --- | --- |
| Sales · Enquiries & Opportunities | Sales starts the enquiry, links the canonical customer and SOR where applicable, and creates or opens the opportunity. Authorized Operations can coordinate where configured. Project start remains a separate accountable decision after feasibility. |
| Requirements & Feasibility | Use one seven-step graphical wizard inside the portal. Use stable IDs from the 699-entry catalogue, concise parameter labels, and full questions in help. Send the selected scope and draft values to the canonical sheet. Keep original source references, review comments, controlled revisions and approval history. Require authorized sign-off and applicable customer evidence before freezing a baseline. |
| Project Analysis | With no project selected, show portfolio analytics and a quick project list. With one selected, highlight its current stage, handoffs, blockers, deliverables and saved progress. Show the shared Gantt with compact and expanded Day/Week views. Analysis and Requirements & Feasibility are separate tabs with the same project selected. |
| Department Work and Tasks | Department Work focuses on the selected project's authorized work. The Tasks page gives the same saved tasks across projects. Open Stage Work in place with tasks, assignee, due date, status, deliverables and reference files. Allow edits and decisions only for authorized roles. |
| Documents & Vault | Open a project-scoped preview first. Load the list as summaries, then registration details when opening a document and the full draft on Preview. Keep versioned originals available to authorized users. Provide explicit refresh and editable export. |

During feasibility, record which hardware, firmware and software are new, modified or reused. Identify reusable in-house designs or third-party products by their exact revision and evidence. Apply the selected track to the configured TG-0–TG-9 phases, stages and tasks. Task completion and stage approval are separate actions.

## Draft order and source rules

1. Generate **PRS** and **DVP** from the exact frozen requirement revision, selected values and available controlled evidence. Write readable parameter statements and retain stable source IDs. DVP is the test plan. Record execution results and retests separately.
2. Record **Key Part Analysis (KPA)**, the decided architecture or reuse path, and the linked tentative **BOM**. Use those records and the locked baseline for **SAR**. Label tentative items and missing inputs.
3. Generate applicable HSI, bring-up and test workbooks, wiring, unit evidence and downstream records only with the controlled schematic, layout, firmware, tooling and test evidence required by each template. Mark generated drafts **Draft / Unissued** until their own reviews and release are recorded.
4. Use the document-specific AIS140 reference layout with editable content, consistent fonts, margins and tables, and configurable header/footer metadata. Populate ID, author, revision, dates and approval from actual records.

## Build and accept in order

| Build slice | Confirm before proceeding |
| --- | --- |
| Shared foundation and portal shell | Sign in under distinct roles. Verify allowed and denied access, project selection, authenticated save and reload, and clear empty or error states. |
| Project intake through work | Run one fictional enquiry through graphical selection and feasibility. Reopen the shared sheet, verify the selected scope, record only authorized approvals, and check the same project state across Analysis, Department Work and Gantt. |
| Controlled documents | Preview editable PRS, DVP and SAR from verifiable sources. Check baseline/version trace, missing inputs, authorized file access and reload persistence. Measure initial Vault requests and bytes separately from Preview and verify idle/focus does not trigger bulk loads. |
| Operational modules | Add purchasing, inventory, finance, quality, manufacturing, service/IT, and HR/Operations using the shared master records and each module's existing permission, transaction and evidence rules. Verify modules independently before claiming parity. |

## Where the detail lives

- [Cross-platform master plan](https://github.com/narendok/SSM-new/blob/main/01_Master_Architecture_and_Governance/SSM_ONE_MASTER_PLAN.md) governs shared product, data and role policy.
- [Project lifecycle roadmap](PROJECT_LIFECYCLE_ROADMAP.md) lists current project workflow decisions and open Shared TEST acceptance.
- [Document catalogue](https://github.com/narendok/SSM-new/blob/main/02_Backend_and_API_Contracts/SSM%20One%20Document%20Catalogue%20-%20Auto-Drafting%20Audit%20and%20Native%20Upload%20Rules.md) owns document families, revision and release rules.
- [Web implementation plan](../SSM_ONE_WEB_IMPLEMENTATION_PLAN.md) contains implementation detail, regression checkpoints and historical evidence.
