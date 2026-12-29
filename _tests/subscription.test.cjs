const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{stripTypeScriptTypes}=require('node:module');
const source=stripTypeScriptTypes(fs.readFileSync(__dirname+'/../_functions/marketing-subscription.ts','utf8'));let handler,mode='reserved',calls=[],payloads=[];
const fetch=async (url,opts)=>{calls.push(url);const b=JSON.parse(opts.body);payloads.push(b);if(url.endsWith('/rf_reserve_subscription'))return Response.json(mode);if(url.endsWith('/rf_confirm_subscription')||url.endsWith('/rf_unsubscribe_marketing'))return Response.json(true);if(url==='https://api.resend.com/emails')return Response.json({id:'mock'});throw Error('unexpected network call')};
const ctx={Deno:{serve:f=>handler=f,env:{get:k=>'https://mock.invalid'}},crypto,TextEncoder,Response,Request,URL,fetch,console};vm.runInNewContext(source,ctx);
const req=(body,origin='https://rootedfamilies.world')=>handler(new Request('https://mock.invalid',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)}));
(async()=>{
 const base={action:'subscribe',email:'owner@example.invalid',first_name:'Test',preferences:['seasonal'],consent:true};
 assert.equal((await req({...base,consent:false})).status,400);assert.equal(calls.length,0);
 assert.equal((await req(base,'https://untrusted.example')).status,403);assert.equal(calls.length,0);
 mode='limit';assert.equal((await req(base)).status,429);assert.equal(calls.filter(x=>x.includes('resend.com')).length,0);
 mode='already';assert.equal((await req(base)).status,200);assert.equal(calls.filter(x=>x.includes('resend.com')).length,0);
 mode='reserved';assert.equal((await req(base)).status,200);assert.equal(calls.filter(x=>x.includes('resend.com')).length,1);
 const mail=payloads.at(-1);const match=mail.text.match(/#confirm=([a-f0-9]{64})/);assert(match);assert(mail.text.includes('#unsubscribe='));assert(!payloads.at(-2).p_confirm_digest.includes(match[1]));
 assert.equal((await req({action:'confirm',token:'bad'})).status,400);assert.equal((await req({action:'confirm',token:match[1]})).status,200);
 assert.equal((await req({action:'unsubscribe',token:mail.text.match(/#unsubscribe=([a-f0-9]{64})/)[1]})).status,200);
 console.log('Mock verification passed: rejects unconsented and invalid-origin requests, daily limit, duplicate handling, token hashing, confirmation and unsubscribe. No network or actual emails.');
})().catch(e=>{console.error(e);process.exit(1)})
