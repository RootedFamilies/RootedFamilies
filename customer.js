'use strict';
const URL_BASE = 'https://fmuypxuoejddafphygwl.supabase.co';
const PUBLIC_KEY = 'sb_publishable_NX_Mna1_gFmouvhuRGkHqw_fmcYKR5H';
const STORAGE = 'rooted-families-customer-token';
const byId = id => document.getElementById(id);
const login = byId('portal-login'), panel = byId('portal-history'), list = byId('portal-list');
const statusMsg = byId('portal-status'), next = byId('portal-more'), empty = byId('portal-empty');
let invitation = window.portalInvitationHash; delete window.portalInvitationHash;
let accessToken = null, generation = 0, nextOffset = null, busy = false;
try { accessToken = sessionStorage.getItem(STORAGE); } catch (_) {}
const setStatus = text => { statusMsg.textContent = text; };
function saveToken(token) {
  accessToken = token;
  try { if (token) sessionStorage.setItem(STORAGE, token); else sessionStorage.removeItem(STORAGE); } catch (_) {}
}
function clearSession() {
  generation++; saveToken(null); list.replaceChildren(); nextOffset = null; next.hidden = true;
  busy = false; panel.hidden = true; login.hidden = false;
}
function renderBooking(booking) {
  const el = document.createElement('article'); el.className = 'portal-booking';
  const title = document.createElement('h3'); title.textContent = booking.category || 'Photography session';
  const date = document.createElement('p');
  const d = typeof booking.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(booking.date)
    ? new Date(booking.date + 'T12:00:00Z') : null;
  const formattedDate = d && !Number.isNaN(d.getTime()) ? new Intl.DateTimeFormat('en-US',{dateStyle:'long',timeZone:'UTC'}).format(d) : 'Date to be arranged';
  const t = String(booking.time || '').match(/^(\d{1,2}):(\d{2})/);
  const formattedTime = t && Number(t[1])<=23 && Number(t[2])<=59 ? (Number(t[1])%12||12)+':'+t[2]+' '+(Number(t[1])>=12?'PM':'AM') : 'Time to be arranged';
  date.textContent = formattedDate + ' · ' + formattedTime + ' (local session time)';
  const badge = document.createElement('span'); badge.className = 'portal-badge';
  const status = String(booking.status || '').toLowerCase();
  badge.textContent = ({pending:'Pending review',approved:'Approved',declined:'Not approved'})[status] || 'Contact us for status';
  const ref = document.createElement('p'); ref.textContent = 'Booking reference: ' + String(booking.id);
  if(booking.completed===true)badge.textContent='Completed';
  el.append(title,date,badge,ref);
  if(booking.feedback_received===true){const thanks=document.createElement('p');thanks.className='portal-small';thanks.textContent='Thank you for your private feedback.';el.append(thanks);}
  else if(booking.feedback_eligible===true)renderFeedback(el,booking.id);
  list.append(el);
}
function renderFeedback(card,bookingId){
  const form=document.createElement('form');form.className='portal-feedback';
  const heading=document.createElement('h4');heading.textContent='How was your session?';
  const note=document.createElement('p');note.className='portal-small';note.textContent='Your feedback is private and helps Rooted Families improve. It is not a public review. Please do not include sensitive personal details.';
  const ratingLabel=document.createElement('label');ratingLabel.textContent='Overall experience';
  const rating=document.createElement('select');rating.required=true;rating.setAttribute('aria-label','Overall experience');
  for(const [value,label] of [['','Choose a rating'],['5','5 — Excellent'],['4','4 — Very good'],['3','3 — Good'],['2','2 — Fair'],['1','1 — Poor']]){const option=new Option(label,value);rating.add(option);}ratingLabel.append(rating);
  const commentLabel=document.createElement('label');commentLabel.textContent='Comments (optional)';
  const comment=document.createElement('textarea');comment.maxLength=1000;comment.rows=3;comment.setAttribute('aria-label','Comments (optional)');commentLabel.append(comment);
  const button=document.createElement('button');button.type='submit';button.className='button button-primary';button.textContent='Send private feedback';
  const result=document.createElement('p');result.setAttribute('role','status');result.setAttribute('aria-live','polite');
  form.append(heading,note,ratingLabel,commentLabel,button,result);card.append(form);
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(!accessToken||button.disabled||!form.reportValidity())return;const selected=Number(rating.value);if(!Number.isInteger(selected)||selected<1||selected>5)return;
    const current=generation;button.disabled=true;result.textContent='Sending your private feedback…';
    try{
      const response=await fetch(URL_BASE+'/functions/v1/Customer_Bookings',{method:'POST',headers:{apikey:PUBLIC_KEY,Authorization:'Bearer '+accessToken,'Content-Type':'application/json'},body:JSON.stringify({action:'feedback',booking_id:String(bookingId),rating:selected,comment:comment.value.trim()}),cache:'no-store'});
      if(current!==generation)return;if(response.status===401||response.status===403){clearSession();setStatus('Your sign-in has expired. Request a new access link.');return;}
      const data=await response.json();if(current!==generation)return;
      if(!response.ok||!data.success){result.textContent=data.error||'Feedback is temporarily unavailable. Please try again.';return;}
      const thanks=document.createElement('p');thanks.className='portal-small';thanks.textContent='Thank you for your private feedback.';form.replaceWith(thanks);setStatus('Feedback received. Thank you!');
    }catch(_){if(current===generation)result.textContent='Feedback is temporarily unavailable. Please try again.';}
    finally{if(current===generation)button.disabled=false;}
  });
}
async function fetchHistory(offset=0) {
  if (!accessToken || busy) return;
  busy = true; const current = generation;
  byId('portal-refresh').disabled = true; next.disabled = true;
  setStatus('Loading your bookings…');
  try {
    const response = await fetch(URL_BASE+'/functions/v1/Customer_Bookings',{
      method:'POST', headers:{apikey:PUBLIC_KEY,Authorization:'Bearer '+accessToken,'Content-Type':'application/json'},
      body:JSON.stringify({action:'history',offset}),cache:'no-store'
    });
    if (current !== generation) return;
    if (response.status===401 || response.status===403) {
      clearSession(); setStatus('Your sign-in has expired or is not eligible. Request a new access link.'); return;
    }
    const data = await response.json();
    if (current!==generation) return;
    if (!response.ok || !data.success || !Array.isArray(data.bookings)) throw Error('History unavailable');
    if (offset===0) list.replaceChildren();
    for (const booking of data.bookings) renderBooking(booking);
    nextOffset = Number.isSafeInteger(data.next_offset)&&data.next_offset>offset ? data.next_offset : null;
    next.hidden = nextOffset===null;
    empty.hidden = list.childElementCount>0 || nextOffset!==null;
    login.hidden=true; panel.hidden=false; setStatus('Booking history updated.');
  } catch (_) {
    if(current===generation){
      if(offset===0){list.replaceChildren();panel.hidden=false;login.hidden=true;empty.hidden=true;next.hidden=true;}
      setStatus('Booking history is temporarily unavailable. Please refresh or contact us.');
    }
  } finally {
    if(current===generation){busy=false;byId('portal-refresh').disabled=false;next.disabled=false;}
  }
}
byId('portal-continue').addEventListener('click',async()=>{
  if(!invitation || busy)return;
  busy=true; const btn=byId('portal-continue');btn.disabled=true;setStatus('Verifying your private link…');
  try{
    const response=await fetch(URL_BASE+'/auth/v1/verify',{
      method:'POST',headers:{apikey:PUBLIC_KEY,'Content-Type':'application/json'},cache:'no-store',
      body:JSON.stringify({token_hash:invitation,type:'email'})
    });
    const result=await response.json();
    if(!response.ok || typeof result.access_token!=='string')throw Error('Invalid link');
    const activation=await fetch(URL_BASE+'/functions/v1/Customer_Bookings',{
      method:'POST',headers:{apikey:PUBLIC_KEY,Authorization:'Bearer '+result.access_token,'Content-Type':'application/json'},
      body:JSON.stringify({action:'activate',token_hash:invitation}),cache:'no-store'
    });
    const activationData=await activation.json();
    if(!activation.ok || !activationData.success)throw Error('Invite could not activate');
    clearSession(); saveToken(result.access_token); invitation=null;btn.hidden=true;busy=false;
    await fetchHistory();
  }catch(_){setStatus('This link could not be verified. It may have expired or already been used. Request a fresh link.');}
  finally{busy=false;btn.disabled=false;}
});
byId('portal-refresh').addEventListener('click',()=>fetchHistory());
next.addEventListener('click',()=>{if(nextOffset!==null)fetchHistory(nextOffset);});
byId('portal-signout').addEventListener('click',async()=>{
  const token=accessToken;clearSession();setStatus('Signed out of this browser tab.');
  if(token){
    try{await fetch(URL_BASE+'/functions/v1/Customer_Bookings',{method:'POST',headers:{apikey:PUBLIC_KEY,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({action:'logout'}),cache:'no-store'});}catch(_){}
    try{await fetch(URL_BASE+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:PUBLIC_KEY,Authorization:'Bearer '+token}});}catch(_){}
  }
});
if(invitation && /^[a-zA-Z0-9_-]{20,256}$/.test(invitation)){
  clearSession();byId('portal-continue').hidden=false;setStatus('Select Continue securely to open your private portal.');
}else if(accessToken){invitation=null;fetchHistory();}
