const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

test("shared task creation and reassignment carry employee membership IDs", () => {
  const coordination = fs.readFileSync("src/components/DepartmentLeadCoordinationCenter.tsx", "utf8");
  const operations = fs.readFileSync("src/components/SharedOperationalWorkspace.tsx", "utf8");
  const projectWorkspace = fs.readFileSync("src/components/DepartmentProjectWorkspace.tsx", "utf8");

  assert.match(coordination, /<SharedMasterSelect label="Task assignee" required[\s\S]*?teamMembers\.map\(member=>\(\{value:member\.id \|\| member\.name,label:`\$\{member\.name\} · \$\{member\.role\}`\}\)\)/);
  assert.match(coordination, /assigneeName: teamMembers\.find\(\(member\) => \(member\.id \|\| member\.name\) === newTaskAssignee\)/);
  assert.ok(operations.includes('selectedTaskOwner(patch.fields["assigneeId"], patch.fields["assignee"], eligible)'));
  assert.match(operations, /m\.id === task\.assignee \|\| m\.display_name === task\.assignee/);
  assert.match(projectWorkspace, /options=\{props\.team\.flatMap\(\(member\) => member\.id\?\.trim\(\) \? \[\{value:member\.id,label:member\.name\}\] : \[\]\)\}/);
  assert.match(projectWorkspace, /assigneeId: member\?\.id \|\| assigneeId, assignee/);
});

test("task assignee filters resolve canonical membership IDs even when names collide", async () => {
  const { resolveTaskAssigneeMemberValue } = await import("../src/lib/shared-task-assignees.ts");
  const members = [
    { id: "member-a", name: "Alex Morgan" },
    { id: "member-b", name: "Alex Morgan" },
  ];

  assert.equal(resolveTaskAssigneeMemberValue("member-b", "Alex Morgan", members), "member-b");
  assert.equal(resolveTaskAssigneeMemberValue(null, "Alex Morgan", members), "Alex Morgan");
});

test("department leads retain visibility of their team's delegated tasks while members see only their own", async () => {
  const { isSharedTaskVisibleToActor } = await import("../src/lib/shared-task-assignees.ts");
  const delegatedTask = { departmentId: "ehw", assigneeId: "ehw-employee" };
  const lead = { role: "department_lead", membershipId: "ehw-lead" };
  const employee = { role: "member", membershipId: "ehw-employee" };
  const otherEmployee = { role: "member", membershipId: "ehw-other" };

  assert.equal(isSharedTaskVisibleToActor(delegatedTask, lead, "ehw"), true);
  assert.equal(isSharedTaskVisibleToActor(delegatedTask, employee, "ehw"), true);
  assert.equal(isSharedTaskVisibleToActor(delegatedTask, otherEmployee, "ehw"), false);
  assert.equal(isSharedTaskVisibleToActor(delegatedTask, lead, "fw"), false);
});

test("Shared TEST task assignees come from configured department L1–L4 profiles", async () => {
  const { sharedTaskAssigneeOptions } = await import("../src/lib/shared-task-assignees.ts");
  const members = [
    { id: "l1", display_name: "Avery Vale", role: "department_lead", department_id: "ehw" },
    { id: "l2", display_name: "Morgan Reed", role: "member", department_id: "ehw" },
    { id: "unmapped", display_name: "Unmapped Member", role: "member", department_id: "ehw" },
    { id: "viewer", display_name: "Read Only", role: "viewer", department_id: "ehw" },
    { id: "other-dept", display_name: "Taylor Quinn", role: "member", department_id: "hr" },
  ];
  const roles = [
    { id: "r1", departmentId: "ehw", name: "Hardware Lead", active: true, hierarchyLevel: 1, memberIds: ["l1"] },
    { id: "r2", departmentId: "ehw", name: "Senior Hardware Engineer", active: true, hierarchyLevel: 2, memberIds: ["l2"] },
    { id: "r3", departmentId: "ehw", name: "Unclassified Role", active: true, hierarchyLevel: null, memberIds: ["unmapped"] },
    { id: "r4", departmentId: "hr", name: "HR Lead", active: true, hierarchyLevel: 1, memberIds: ["other-dept"] },
    { id: "r5", departmentId: "ehw", name: "Inactive Operator", active: false, hierarchyLevel: 4, memberIds: ["unmapped"] },
  ];

  const options = sharedTaskAssigneeOptions("ehw", "unmapped", members, roles);
  assert.deepEqual(options, [
    {
      value: "unmapped",
      label: "Current assignment · profile not configured — Unmapped Member",
      configuredProfile: false,
    },
    {
      value: "l1",
      label: "L1 · Lead · Hardware Lead — Avery Vale",
      configuredProfile: true,
    },
    {
      value: "l2",
      label: "L2 · Senior / Specialist · Senior Hardware Engineer — Morgan Reed",
      configuredProfile: true,
    },
  ]);
});

test("an unconfigured department keeps the current assignment but offers no guessed assignee", async () => {
  const { sharedTaskAssigneeOptions } = await import("../src/lib/shared-task-assignees.ts");
  const members = [
    { id: "member", display_name: "Casey Rowan", role: "member", department_id: "emf" },
  ];

  assert.deepEqual(sharedTaskAssigneeOptions("emf", "member", members, []), [
    {
      value: "member",
      label: "Current assignment · profile not configured — Casey Rowan",
      configuredProfile: false,
    },
  ]);
  assert.deepEqual(sharedTaskAssigneeOptions("emf", null, members, []), []);
});

test("assignment rejects ambiguous names and invalid IDs, clearing requires explicit intent", async()=>{
 const {selectedTaskOwner}=await import("../src/lib/shared-task-assignees.ts");
 const team=[{id:"a",display_name:"Alex"},{id:"b",display_name:"Alex"}];
 assert.equal(selectedTaskOwner("b","Alex",team),"b");
 assert.equal(selectedTaskOwner(undefined,"Alex",team),undefined);
 assert.equal(selectedTaskOwner("outside","Alex",team.slice(0,1)),undefined);
 assert.equal(selectedTaskOwner(undefined,"",team),undefined);
 assert.equal(selectedTaskOwner("","",team),null);
});
