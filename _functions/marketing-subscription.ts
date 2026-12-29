const ORIGINS=new Set(["https://rootedfamilies.world","https://www.rootedfamilies.world"]);
const PREFS=new Set(["seasonal","national","cultural","studio"]);
const BASE="https://rootedfamilies.world/subscription.html";
const tokenPattern=/^[a-f0-9]{64}$/;
const randomToken=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,"0")).join("");
const digest=async(value:string)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))),n=>n.toString(16).padStart(2,"0")).join("");
const emailPattern=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("Origin")||"";
 const headers={"Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store","Vary":"Origin",...(ORIGINS.has(origin)?{"Access-Control-Allow-Origin":origin}:{})};
 const reply=(obj:unknown,status=200)=>new Response(JSON.stringify(obj),{status,headers:{...headers,"Content-Type":"application/json"}});
 if(!ORIGINS.has(origin))return reply({error:"Origin not allowed."},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return reply({error:"POST required."},405);
 const contentLength=Number(req.headers.get("content-length")||"0");
 if(contentLength>4096)return reply({error:"Invalid request."},400);
 const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),resend=Deno.env.get("RESEND_API_KEY");
 if(!url||!key)return reply({error:"Subscription service is unavailable."},503);
 const rpc=async(name:string,body:unknown)=>{const r=await fetch(url+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify(body)});if(!r.ok)throw Error("RPC failed");return await r.json();};
 try{
  const raw=await req.text();if(raw.length>4096)return reply({error:"Invalid request."},400);
  let body;try{body=JSON.parse(raw);}catch{return reply({error:"Invalid request."},400);}
  if(!body||typeof body!=="object"||Array.isArray(body))return reply({error:"Invalid request."},400);
  if(body.action==="confirm"||body.action==="unsubscribe"){
    if(typeof body.token!=="string"||!tokenPattern.test(body.token))return reply({error:"Invalid or expired subscription link."},400);
    const valid=await rpc(body.action==="confirm"?"rf_confirm_subscription":"rf_unsubscribe_marketing",{p_digest:await digest(body.token)});
    return valid===true?reply({success:true}):reply({error:"This link is invalid, expired or already used. You can request a new subscription or contact Rooted Families."},400);
  }
  if(body.action!=="subscribe")return reply({error:"Invalid request."},400);
  if(!resend)return reply({error:"Subscription service is unavailable. Please try again later."},503);
  const email=typeof body.email==="string"?body.email.trim().toLowerCase():"";
  const name=typeof body.first_name==="string"?body.first_name.trim():"";
  const preferences=Array.isArray(body.preferences)?[...new Set(body.preferences)]:[];
  if(body.consent!==true||!emailPattern.test(email)||email.length>254||name.length>80||!preferences.length||preferences.length>4||preferences.some(p=>typeof p!=="string"||!PREFS.has(p)))return reply({error:"Enter a valid email address, choose at least one preference and agree to marketing emails."},400);
  const token=randomToken(),unsub=randomToken();
  const reservation=await rpc("rf_reserve_subscription",{p_email:email,p_first_name:name,p_preferences:preferences,p_confirm_digest:await digest(token),p_unsubscribe_digest:await digest(unsub)});
  if(reservation==="already")return reply({success:true,message:"If your address needs confirmation, check your inbox. If you already subscribed, no further action is needed."});
  if(reservation==="limit")return reply({error:"Today's verification limit has been reached. Please try again tomorrow."},429);
  if(reservation!=="reserved")return reply({error:"Could not prepare your subscription."},400);
  const confirm=BASE+"#confirm="+token,stop=BASE+"#unsubscribe="+unsub;
  const sent=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+resend,"Content-Type":"application/json","Idempotency-Key":"rf-subscribe-"+await digest(token)},body:JSON.stringify({
    from:"Rooted Families <bookings@rootedfamilies.world>",to:[email],reply_to:"rootedfamilies@icloud.com",subject:"Confirm your Rooted Families subscription",text:"We received a request to subscribe to updates from Rooted Families Photo Studios. To confirm your email and preferences, open the following link and select Confirm subscription:\n"+confirm+"\n\nThis link expires after 24 hours. If you did not request this, ignore this email or cancel the request here:\n"+stop+"\n\nRooted Families Photo Studios"
  })});
  if(!sent.ok){console.error("Subscription confirmation email rejected",sent.status);return reply({error:"We could not send the confirmation email. Please try again tomorrow or contact Rooted Families."},502);}
  return reply({success:true,message:"Check your inbox for a confirmation link. You are not subscribed until you confirm your email."});
 }catch{console.error("Subscription service error");return reply({error:"Subscription service is unavailable. Please try again later."},503);}
});
