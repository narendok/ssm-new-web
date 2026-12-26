const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {PGlite}=require("@electric-sql/pglite");
const {packCoordination,unpackCoordination}=require("../src/lib/coordination-wire.ts");
const project=(id,lifecycleBaseline)=>({id,fields:{lifecycleBaseline,currentStage:"G0_01"}});
const sample={records:[project("a","same"),{id:"task"},project("b","same"),project("c","different"),project("d","")],documents:[{id:"only-visible"}],taskMembers:[]};
test("lossless fallback, separate same-ID variants and fail closed for missing entries",()=>{
 const wire=packCoordination(sample);
 assert.deepEqual(wire.baselines,{1:"same",4:"different",5:""});
 assert.deepEqual(unpackCoordination(wire),sample);
 delete wire.baselines[1];
 assert.throws(()=>unpackCoordination(wire),/Missing lifecycle/);
});
test("SQL and fallback have identical wire format, including empty scope and anonymous denial",async()=>{
 const db=new PGlite();
 try{
   await db.exec(`create role anon;create role authenticated;
     create function public.get_project_coordination() returns jsonb language sql as
     $$select current_setting('test.visible')::jsonb$$;`);
   await db.exec(fs.readFileSync("supabase/migrations/20261225235500_compact_coordination_baselines.sql","utf8"));
   await db.exec("set role anon");
   await assert.rejects(db.query("select public.get_compact_project_coordination()"),/permission denied/);
   await db.exec("reset role;set role authenticated");
   for(const data of [sample,{records:[],documents:[]}]){
     await db.query("select set_config('test.visible',$1,false)",[JSON.stringify(data)]);
     const result=(await db.query("select public.get_compact_project_coordination() as wire")).rows[0].wire;
     assert.deepEqual(result,packCoordination(data));
     assert.deepEqual(unpackCoordination(result),data);
   }
 }finally{await db.close()}
});
