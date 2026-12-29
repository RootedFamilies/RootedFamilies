const ORIGINS = new Set(["https://rootedfamilies.world", "https://www.rootedfamilies.world"]);
const baseHeaders = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
  "Vary": "Origin",
};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const emailOf = (value: unknown) => String(value ?? "").trim().toLowerCase();
function sessionClaims(token: string) {
  try {
    const part = token.split(".")[1];
    const claims = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=")));
    if (claims.role !== "authenticated" || !uuid.test(claims.session_id || "") ||
        !Number.isFinite(claims.exp) || claims.exp * 1000 <= Date.now() ||
        !Array.isArray(claims.amr) || !claims.amr.some((a: {method?: string}) => ["otp", "magiclink", "invite"].includes(a.method || ""))) return null;
    return claims;
  } catch { return null; }
}
const digest = async (value: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))), n=>n.toString(16).padStart(2,"0")).join("");
Deno.serve(async (req) => {
  const origin = req.headers.get("Origin") || "";
  const cors = { ...baseHeaders, ...(ORIGINS.has(origin) ? {"Access-Control-Allow-Origin": origin} : {}) };
  const respond = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
    status, headers: { ...cors, "Content-Type": "application/json" }
  });
  if (origin && !ORIGINS.has(origin)) return respond({error:"Origin not allowed."},403);
  if (req.method === "OPTIONS") return new Response(null,{status:204,headers:cors});
  if (req.method !== "POST") return respond({error:"POST required."},405);
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const resend = Deno.env.get("RESEND_API_KEY");
  if (!url || !key) return respond({error:"Service unavailable."},503);
  const token = req.headers.get("Authorization")?.match(/^Bearer ([^\s]+)$/i)?.[1];
  if (!token) return respond({error:"Sign in required."},401);
  const serviceHeaders = {apikey:key, Authorization:`Bearer ${key}`, "Content-Type":"application/json"};
  const userHeaders = {apikey:key, Authorization:`Bearer ${token}`, "Content-Type":"application/json"};
  const db = (path:string, params:Record<string,string>, init:RequestInit={}) =>
    fetch(`${url}/rest/v1/${path}?${new URLSearchParams(params)}`, {...init, headers:{...serviceHeaders,...(init.headers||{})}});
  try {
    const accountResponse = await fetch(`${url}/auth/v1/user`, {headers:userHeaders});
    if (!accountResponse.ok) return respond({error:"Invalid or expired sign-in."},401);
    const user = await accountResponse.json();
    const email = emailOf(user.email);
    if (!uuid.test(user.id || "") || !emailPattern.test(email) || user.is_anonymous || !user.email_confirmed_at)
      return respond({error:"Verified email account required."},403);
    let body;
    try { body = await req.json(); } catch { return respond({error:"Invalid request."},400); }
    if (!body || typeof body !== "object") return respond({error:"Invalid request."},400);

    if (body.action === "activate" || body.action === "history" || body.action === "logout" || body.action === "feedback") {
      // Auth verified the JWT above. Require both an email-link session and possession of
      // the distinct admin-issued invitation before granting access to any booking history.
      const claims = sessionClaims(token);
      if (!claims || claims.sub !== user.id) return respond({error:"Use the one-time link sent by Rooted Families."},403);
      const sessionParams = {session_id:`eq.${claims.session_id}`,customer_id:`eq.${user.id}`,verified_email:`eq.${email}`,expires_at:`gt.${new Date().toISOString()}`,select:"session_id"};
      const sessionResult = await db("customer_portal_sessions",sessionParams);
      if (!sessionResult.ok) return respond({error:"Could not verify portal access."},502);
      const active = (await sessionResult.json()).length === 1;
      if (body.action === "logout") {
        const removed = await db("customer_portal_sessions",{session_id:`eq.${claims.session_id}`,customer_id:`eq.${user.id}`},{method:"DELETE"});
        return removed.ok ? respond({success:true}) : respond({error:"Could not revoke the portal session."},502);
      }
      if (body.action === "activate") {
        if (active) return respond({success:true});
        const hash = body.token_hash;
        if (typeof hash !== "string" || !/^[a-zA-Z0-9_-]{20,256}$/.test(hash)) return respond({error:"Invalid invitation."},400);
        const consume = await db("customer_booking_links",{
          invite_digest:`eq.${await digest(hash)}`,customer_id:`eq.${user.id}`,linked_email:`eq.${email}`,
          invite_expires:`gt.${new Date().toISOString()}`
        },{method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify({invite_digest:null,invite_expires:null})});
        if (!consume.ok || (await consume.json()).length !== 1) return respond({error:"Invitation expired or no longer available. Request a new link."},403);
        const created = await db("customer_portal_sessions",{},{
          method:"POST",body:JSON.stringify({session_id:claims.session_id,customer_id:user.id,verified_email:email,expires_at:new Date(Math.min(claims.exp*1000,Date.now()+3600000)).toISOString()})
        });
        return created.ok ? respond({success:true}) : respond({error:"Could not activate your session. Request a fresh link."},502);
      }
      if (!active) return respond({error:"Please open the personal access link from Rooted Families."},403);
      if (body.action === "feedback") {
        const id = String(body.booking_id ?? "");
        if (!/^[1-9]\d{0,18}$/.test(id) || BigInt(id)>9223372036854775807n || !Number.isInteger(body.rating) || body.rating<1 || body.rating>5 || typeof body.comment!=="string" || body.comment.length>1000)
          return respond({error:"Choose a rating from 1 to 5 and keep your comments under 1,000 characters."},400);
        const result = await db("rpc/rf_submit_customer_feedback",{}, {method:"POST",body:JSON.stringify({p_session_id:claims.session_id,p_customer_id:user.id,p_email:email,p_booking_id:id,p_rating:body.rating,p_comment:body.comment.trim()})});
        if (!result.ok) return respond({error:"Feedback is temporarily unavailable."},502);
        const saved = await result.json();
        return saved==="saved"?respond({success:true}):respond({error:"Feedback has already been submitted or this session is no longer eligible. Refresh your bookings."},409);
      }
      const offset = Number(body.offset ?? 0);
      if (!Number.isSafeInteger(offset) || offset < 0 || offset > 10000) return respond({error:"Invalid page."},400);
      const size = 50;
      const result = await db("customer_booking_links",{
        select:"booking_id,linked_email,booking:Bookings!customer_booking_links_booking_id_fkey(id,email,category,date,time,status,session_completed_at)",
        customer_id:`eq.${user.id}`,
        order:"booking_id.desc",
        offset:String(offset),limit:String(size+1),
      });
      if (!result.ok) return respond({error:"Could not load booking history."},502);
      const rows = await result.json();
      if (!Array.isArray(rows)) return respond({error:"Could not load booking history."},502);
      const linkedRows = rows.slice(0,size).filter(row => row.booking && emailOf(row.linked_email) === email && emailOf(row.booking.email) === email);
      const completedIds = linkedRows.filter(row => String(row.booking.status).trim().toLowerCase()==="approved" && row.booking.session_completed_at).map(row=>String(row.booking.id)).filter(id=>/^[1-9]\d{0,18}$/.test(id));
      let feedbackAvailable = false;
      const feedbackIds = new Set<string>();
      if (completedIds.length) {
        try {
          const feedback = await db("customer_session_feedback",{select:"booking_id",booking_id:`in.(${completedIds.join(",")})`});
          if (feedback.ok) {const records=await feedback.json();if(Array.isArray(records)){feedbackAvailable=true;for(const row of records)feedbackIds.add(String(row.booking_id));}}
        } catch { /* Booking history stays available if feedback is unavailable. */ }
      }
      const bookings=linkedRows.map(row=>({id:String(row.booking.id),category:row.booking.category,date:row.booking.date,time:row.booking.time,status:row.booking.status,completed:completedIds.includes(String(row.booking.id)),feedback_eligible:feedbackAvailable&&completedIds.includes(String(row.booking.id))&&!feedbackIds.has(String(row.booking.id)),feedback_received:feedbackAvailable&&feedbackIds.has(String(row.booking.id))}));
      return respond({success:true,bookings,next_offset:rows.length>size?offset+size:null});
    }

    // All remaining actions are checked against the existing authoritative admin RPC using the caller's token.
    const adminResponse = await fetch(`${url}/rest/v1/rpc/is_rooted_booking_admin`,
      {method:"POST",headers:userHeaders,body:"{}"});
    if (!adminResponse.ok || await adminResponse.json() !== true) return respond({error:"Administrator access required."},403);
    if (!["invite","revoke","link_info"].includes(body.action)) return respond({error:"Unknown action."},400);
    const id = String(body.booking_id ?? "");
    if (!/^[1-9]\d{0,18}$/.test(id)) return respond({error:"Invalid booking reference."},400);
    const links = () => db("customer_booking_links",{booking_id:`eq.${id}`,select:"booking_id,customer_id,linked_email"});
    const existingResponse = await links();
    if (!existingResponse.ok) return respond({error:"Could not check customer access."},502);
    const existing = (await existingResponse.json())[0];
    if (body.action === "link_info") return respond({success:true,linked:Boolean(existing)});
    if (body.action === "revoke") {
      const result = await db("customer_booking_links",{booking_id:`eq.${id}`},{method:"DELETE"});
      return result.ok ? respond({success:true,message:"Customer access removed for this booking."}) : respond({error:"Could not remove access."},502);
    }
    if (body.identity_confirmed !== true) return respond({error:"Verify the customer's identity and email before inviting."},400);
    if (!resend) return respond({error:"Email service unavailable."},503);
    const bookingResponse = await db("Bookings",{id:`eq.${id}`,select:"id,email"});
    if (!bookingResponse.ok) return respond({error:"Could not load booking."},502);
    const booking = (await bookingResponse.json())[0];
    if (!booking) return respond({error:"Booking not found."},404);
    const customerEmail = emailOf(booking.email);
    if (!emailPattern.test(customerEmail) || customerEmail.length>254 || customerEmail === email)
      return respond({error:"A valid non-administrator customer email is required."},400);
    if (existing && emailOf(existing.linked_email) !== customerEmail)
      return respond({error:"Booking email changed. Revoke the old link before inviting."},409);
    // Admin API generates but does not send the one-time email. Use the existing verified Resend sender.
    const generated = await fetch(`${url}/auth/v1/admin/generate_link`,{
      method:"POST",headers:serviceHeaders,body:JSON.stringify({type:"magiclink",email:customerEmail})
    });
    if (!generated.ok) return respond({error:"Could not prepare a sign-in link."},502);
    const generatedBody = await generated.json();
    const customerId = generatedBody.user?.id || generatedBody.id;
    const generatedEmail = emailOf(generatedBody.user?.email || generatedBody.email);
    const hash = generatedBody.properties?.hashed_token || generatedBody.hashed_token;
    if (!uuid.test(customerId || "") || customerId === user.id || generatedEmail !== customerEmail ||
        typeof hash !== "string" || !/^[a-zA-Z0-9_-]{20,256}$/.test(hash))
      return respond({error:"Could not verify the generated customer account."},502);
    if (existing && existing.customer_id !== customerId) return respond({error:"Access is linked to another account. Revoke it before re-inviting."},409);
    const invitation = {invite_digest:await digest(hash),invite_expires:new Date(Date.now()+30*60*1000).toISOString()};
    if (!existing) {
      const inserted = await db("customer_booking_links",{},{
        method:"POST",body:JSON.stringify({booking_id:id,customer_id:customerId,linked_email:customerEmail,...invitation})
      });
      if (!inserted.ok) return respond({error:"Could not link the booking. Refresh and try again."},409);
    } else {
      const updated = await db("customer_booking_links",{booking_id:`eq.${id}`,customer_id:`eq.${customerId}`},{
        method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify(invitation)
      });
      if (!updated.ok || (await updated.json()).length !== 1) return respond({error:"Could not refresh customer access. Check access status before retrying."},409);
    }
    const link = "https://rootedfamilies.world/customer.html#token_hash="+encodeURIComponent(hash);
    const subject = "Your private Rooted Families booking access";
    const emailResult = await fetch("https://api.resend.com/emails",{
      method:"POST",headers:{Authorization:`Bearer ${resend}`,"Content-Type":"application/json"},
      body:JSON.stringify({
        from:"Rooted Families <bookings@rootedfamilies.world>",to:[customerEmail],reply_to:"rootedfamilies@icloud.com",
        subject,text:`Your private booking portal is ready. Open this one-time sign-in link: ${link}\n\nThis link expires in 30 minutes. If you did not request access, disregard this message. Do not forward the link. Need a new link? Contact rootedfamilies@icloud.com.\n\nRooted Families Photo Studios`,
        html:`<div style="font-family:Arial,sans-serif;line-height:1.6;color:#203b2a"><h2>Rooted Families</h2><p>Your private booking portal is ready. You can view the sessions linked to your account and their latest status.</p><p><a href="${link}">Open your private booking portal</a></p><p>This one-time sign-in link is personal and expires in 30 minutes. Do not forward it. If you did not request access, disregard this message. Need a fresh link? Contact <a href="mailto:rootedfamilies@icloud.com">Rooted Families</a>.</p></div>`
      })
    });
    if (!emailResult.ok) return respond({error:"Booking linked, but the access email was not accepted. Retry after checking the email service."},502);
    return respond({success:true,message:"Customer access linked. The email service accepted the invitation."});
  } catch (_) {
    // Never log bearer tokens, link hashes, customer email addresses or mail provider payloads.
    return respond({error:"The customer portal could not complete this request."},500);
  }
});
