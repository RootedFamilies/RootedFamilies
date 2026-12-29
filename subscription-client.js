(function(){
'use strict';
const endpoint='https://fmuypxuoejddafphygwl.supabase.co/functions/v1/Marketing_Subscription';
async function api(body){
 const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 let data;try{data=await r.json();}catch{throw Error('Subscription service unavailable. Please try again later.');}
 if(!r.ok||!data.success)throw Error(data.error||'Subscription service unavailable. Please try again later.');return data;
}
const form=document.getElementById('subscribe-form');
if(form){
 const state=document.getElementById('subscribe-status'),button=document.getElementById('subscribe-submit');
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(button.disabled)return;
  const email=form.elements['subscribe-email'].value.trim(),first_name=form.elements['subscribe-name'].value.trim(),preferences=Array.from(form.querySelectorAll('input[name="subscribe-preference"]:checked'),el=>el.value),consent=form.elements['subscribe-consent'].checked;
  if(!preferences.length||!consent){state.textContent='Select at least one interest and confirm consent.';return;}
  button.disabled=true;state.textContent='Preparing your subscription request…';
  try{const data=await api({action:'subscribe',email,first_name,preferences,consent});state.textContent=data.message;form.reset();}
  catch(e){state.textContent=e.message||'Please try again later.';}
  finally{button.disabled=false;}
 });
}
const actionButton=document.getElementById('subscription-action');
if(actionButton){
 const status=document.getElementById('subscription-result'),heading=document.getElementById('subscription-heading'),copy=document.getElementById('subscription-copy');
 const params=new URLSearchParams(location.hash.slice(1));const confirm=params.get('confirm'),unsubscribe=params.get('unsubscribe');
 const token=confirm||unsubscribe,action=confirm&&!unsubscribe?'confirm':unsubscribe&&!confirm?'unsubscribe':'';
 if(location.hash)history.replaceState(null,'',location.pathname);
 if(!action||!/^[a-f0-9]{64}$/.test(token||'')){copy.textContent='Open the personal link from your Rooted Families subscription email, or request a new subscription.';actionButton.hidden=true;return;}
 heading.textContent=action==='confirm'?'Confirm your subscription':'Unsubscribe from marketing';
 copy.textContent=action==='confirm'?'Confirm that you want to receive the updates you selected. No booking is required.':'Confirm that you want to stop receiving Rooted Families marketing emails. Booking-related messages are not affected.';
 actionButton.textContent=action==='confirm'?'Confirm subscription':'Unsubscribe';actionButton.hidden=false;
 actionButton.addEventListener('click',async()=>{if(actionButton.disabled)return;actionButton.disabled=true;status.textContent='Processing your request…';try{await api({action,token});status.textContent=action==='confirm'?'Your email is verified. Thank you for subscribing!':'You have unsubscribed from promotional emails.';actionButton.hidden=true;}catch(e){status.textContent=e.message||'Try again later.';actionButton.disabled=false;}});
}
})();
