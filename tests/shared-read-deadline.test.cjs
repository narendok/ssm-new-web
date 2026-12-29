const {test}=require("node:test");
const assert=require("node:assert/strict");
const {sharedRead}=require("../src/lib/shared-read-deadline.ts");
test("deadline aborts the expired request before a fresh retry",async()=>{
  const parent=new AbortController();
  let expired;
  await assert.rejects(sharedRead(({signal})=>{
    expired=signal;
    return new Promise(()=>{});
  },"Project analysis sync",parent.signal,5),/Project analysis sync timed out/);
  assert.equal(expired.aborted,true);
  assert.equal(await sharedRead(async({signal})=>signal.aborted,"retry",parent.signal),false);
});
test("leaving analysis aborts a pending read and skips cancelled starts",async()=>{
  const parent=new AbortController();
  let live;
  const result=sharedRead(({signal})=>{live=signal;return new Promise(()=>{})},"tasks",parent.signal);
  parent.abort(new Error("left project"));
  await assert.rejects(result,/left project/);
  assert.equal(live.aborted,true);
  await assert.rejects(sharedRead(()=>assert.fail(),"tasks",parent.signal),/left project/);
});
