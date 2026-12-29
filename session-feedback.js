(function(){'use strict';
window.RFSessionFeedback={mount(client,authorized){
 const $=id=>document.getElementById(id),list=$('feedback-list'),status=$('feedback-status'),refresh=$('feedback-refresh'),prev=$('feedback-prev'),next=$('feedback-next');
 let generation=0,page=0,loaded=false,busy=false;
 const node=(tag,value)=>{const e=document.createElement(tag);e.textContent=value;return e};
 function reset(){generation++;page=0;loaded=false;busy=false;list.replaceChildren();status.textContent='';refresh.disabled=false;prev.disabled=next.disabled=true;}
 async function load(){if(!authorized()||busy)return;const g=++generation;busy=true;refresh.disabled=prev.disabled=next.disabled=true;status.textContent='Loading private feedback…';
  try{const {data,error,count}=await client.from('customer_session_feedback').select('booking_id,rating,comment,submitted_at',{count:'exact'}).order('submitted_at',{ascending:false}).order('booking_id',{ascending:false}).range(page*25,page*25+24);if(!authorized()||g!==generation)return;if(error||!Array.isArray(data))throw Error();list.replaceChildren();for(const row of data){const item=document.createElement('article');item.className='session-feedback-row';item.append(node('strong','Booking #'+row.booking_id+' · '+row.rating+'/5'),node('small',new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeZone:'America/New_York'}).format(new Date(row.submitted_at))),node('p',row.comment||'No written comment.'));list.append(item);}if(!data.length)list.append(node('p','No feedback on this page.'));status.textContent=(count??0)+' submitted response(s) · Page '+(page+1);prev.disabled=page===0;next.disabled=(page+1)*25>=(count??0);loaded=true;}
  catch(_){if(authorized()&&g===generation){list.replaceChildren();status.textContent='Could not load feedback. Refresh to retry.';loaded=false;}}
  finally{if(authorized()&&g===generation){busy=false;refresh.disabled=false;}}
 }
 refresh.addEventListener('click',()=>{page=0;load()});prev.addEventListener('click',()=>{if(page>0){page--;load()}});next.addEventListener('click',()=>{page++;load()});reset();return{activate(){if(!loaded&&!busy)load()},reset};
}};
})();