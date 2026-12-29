const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{stripTypeScriptTypes}=require('node:module');
const source=stripTypeScriptTypes(fs.readFileSync(__dirname+'/../_functions/customer-bookings-feedback.ts','utf8'));
const uid='11111111-1111-4111-8111-111111111111',sid='22222222-2222-4222-8222-222222222222',email='qa@example.invalid';
let handler,active=true,mode='saved',rpcCalls=0;
const token='header.'+Buffer.from(JSON.stringify({role:'authenticated',sub:uid,session_id:sid,exp:Math.floor(Date.now()/1000)+3600,amr:[{method:'otp'}]})).toString('base64url')+'.signature';
let mockFetch=async(v,opts={})=>{const u=new URL(v);
 if(u.pathname==='/auth/v1/user')return Response.json({id:uid,email,email_confirmed_at:'2026-12-29'});
 if(u.pathname==='/rest/v1/customer_portal_sessions')return Response.json(active?[{session_id:sid}]:[]);
 if(u.pathname==='/rest/v1/customer_booking_links')return Response.json([{linked_email:email,booking:{id:42,email,category:'Portrait',date:'2026-12-28',time:'10:00',status:'approved',session_completed_at:'2026-12-28T12:00:00Z'}},{linked_email:'other@example.invalid',booking:{id:43,email:'other@example.invalid',status:'approved',session_completed_at:'2026-12-28T12:00:00Z'}}]);
 if(u.pathname==='/rest/v1/customer_session_feedback'){assert.equal(u.searchParams.get('booking_id'),'in.(42)');return Response.json(mode==='received'?[{booking_id:42}]:[])}
 if(u.pathname==='/rest/v1/rpc/rf_submit_customer_feedback'){rpcCalls++;const b=JSON.parse(opts.body);assert.equal(b.p_session_id,sid);assert.equal(b.p_customer_id,uid);assert.equal(b.p_email,email);assert.equal(b.p_booking_id,'42');return Response.json(mode)}
 throw Error('Unexpected network URL '+v);
};
vm.runInNewContext(source,{Deno:{serve:f=>handler=f,env:{get:k=>k==='SUPABASE_URL'?'https://mock.invalid':'mock-key'}},fetch:mockFetch,URLSearchParams,Response,Request,TextEncoder,crypto,atob,Date});
const req=(body)=>handler(new Request('https://mock.invalid',{method:'POST',headers:{Origin:'https://rootedfamilies.world',Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)}));
(async()=>{let r=await req({action:'history'}),d=await r.json();assert.equal(r.status,200);assert.equal(d.bookings.length,1);assert.equal(d.bookings[0].feedback_eligible,true);assert.equal(d.bookings[0].email,undefined);
 mode='received';d=await (await req({action:'history'})).json();assert.equal(d.bookings[0].feedback_received,true);assert.equal(d.bookings[0].feedback_eligible,false);
 active=false;r=await req({action:'feedback',booking_id:'42',rating:5,comment:'QA'});assert.equal(r.status,403);assert.equal(rpcCalls,0);
 active=true;r=await req({action:'feedback',booking_id:'42',rating:6,comment:'QA'});assert.equal(r.status,400);assert.equal(rpcCalls,0);
 mode='saved';r=await req({action:'feedback',booking_id:'42',rating:5,comment:'QA'});assert.equal(r.status,200);assert.equal(rpcCalls,1);
 mode='unavailable';r=await req({action:'feedback',booking_id:'42',rating:5,comment:'QA'});assert.equal(r.status,409);
 console.log('Portal history privacy, feedback eligibility, inactive session, invalid rating, submit and duplicate tests passed (mock only).');
})().catch(e=>{console.error(e);process.exitCode=1});
