const {test}=require('node:test')
const assert=require('node:assert/strict')
const {requestDraft}=require('../src/lib/draft-request.server.ts')
test('retry a short 503 once with the original deadline and body',async()=>{
  for(const status of [200,503]){
    const init={body:'test',signal:AbortSignal.timeout(5000)}
    let calls=0
    const res=await requestDraft(init,async(url,request)=>{
      assert.equal(request,init)
      return new Response(null,{status:++calls===1?503:status,headers:{'retry-after':'0'}})
    })
    assert.equal(calls,2)
    assert.equal(res.status,status)
  }
})
test('do not retry success, quota, auth, long backoffs or ambiguous failures',async()=>{
  for(const status of [200,401,403,429,500,503]){
    let calls=0
    await requestDraft({signal:AbortSignal.timeout(5000)},async()=>{
      calls++
      return new Response(null,{status,headers:{'retry-after':'60'}})
    })
    assert.equal(calls,1)
  }
})
