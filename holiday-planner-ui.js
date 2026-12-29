(function(root){
'use strict';
const H=root.RFHoliday,$=id=>document.getElementById(id);
function mount(client,guard,today){
 const ids=['year','occasion','name','date','lead','plan-date','kind','subject','body','state','confirmed','save','saved','reload','custom','status','upcoming'];
 const el=Object.fromEntries(ids.map(x=>[x,$('holiday-'+x)]));
 if(!H||!client||ids.some(x=>!el[x]))return {activate(){},reset(){}};
 let rows=[],generation=0,loaded=false,loading=false,busy=false,activeKey='',events=[];
 const status=s=>{el.status.textContent=s;};
 const current=g=>guard()&&g===generation;
 const option=(label,value)=>new Option(label,value);
 const dateToday=()=>today();
 function displayDate(v){if(!H.day(v))return 'Date to confirm';return new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(H.day(v));}
 function clearForm(){activeKey='';el.name.value='';el.date.value='';el['plan-date'].value='';el.kind.value='celebration';el.lead.value='14';el.subject.value='';el.body.value='';el.state.value='draft';el.confirmed.checked=false;}
 function defaultYear(){const now=dateToday();return Number(now.slice(0,4))+(now.slice(5,7)==='12'?1:0);}
 function buildYears(){const year=Number(dateToday().slice(0,4));el.year.replaceChildren(...[year,year+1,year+2].map(y=>option(String(y),String(y))));el.year.value=String(defaultYear());}
 function drawUpcoming(){el.upcoming.replaceChildren();const todayKey=dateToday(); const upcoming=events.filter(x=>x.date&&x.date>=todayKey).slice(0,8);if(!upcoming.length){const p=document.createElement('p');p.textContent='No remaining dated occasions in this year.';el.upcoming.append(p);return;}
 for(const x of upcoming){const article=document.createElement('div');article.className='holiday-upcoming-row';const left=document.createElement('div'),strong=document.createElement('strong'),small=document.createElement('small');strong.textContent=x.name;small.textContent=displayDate(x.date)+' · '+(x.review?'Confirm date · ':'')+(x.kind==='recognition'?'Recognition only':'Suggested campaign '+displayDate(H.plannedDate(x.date,14,x.kind)));left.append(strong,small);const button=document.createElement('button');button.type='button';button.className='light-button';button.textContent='Open';button.addEventListener('click',()=>{if(guard()){el.occasion.value=x.id;selectOccasion();}});article.append(left,button);el.upcoming.append(article);}
 }
 function drawYear(){events=H.calendar(Number(el.year.value));el.occasion.replaceChildren(option('Choose a holiday or occasion',''),...events.map(x=>option(x.name+' — '+(x.date?displayDate(x.date):'date to confirm')+(x.review?' (review)':''),x.id)));clearForm();drawUpcoming();}
 function drawSaved(){el.saved.replaceChildren(option('Choose a saved plan',''),...rows.map(x=>option(displayDate(x.planned_date)+' · '+x.holiday_name+' · '+x.state,x.campaign_key)));}
 function fillPlan(row){activeKey=row.campaign_key;el.name.value=row.holiday_name;el.date.value=row.occasion_date;el.kind.value=row.kind;el['plan-date'].value=row.planned_date;el.subject.value=row.subject;el.body.value=row.body;el.state.value=row.state;el.confirmed.checked=row.date_confirmed;const delta=Math.round((H.day(row.occasion_date)-H.day(row.planned_date))/86400000);el.lead.value=['0','7','14','21','30'].includes(String(delta))?String(delta):'custom';}
 function updateDate(){if(el.lead.value==='custom'&&el.kind.value!=='recognition')return;el['plan-date'].value=H.plannedDate(el.date.value,Number(el.lead.value),el.kind.value);}
 function selectOccasion(){if(!guard())return;const event=events.find(x=>x.id===el.occasion.value);if(!event){clearForm();return;}
 const campaignKey=el.year.value+'-'+event.id;const saved=rows.find(x=>x.campaign_key===campaignKey);if(saved){fillPlan(saved);status('Saved campaign opened. No live sending.');return;}
 activeKey=campaignKey;el.name.value=event.name;el.date.value=event.date;el.kind.value=event.kind;el.lead.value=event.kind==='recognition'?'0':'14';el.state.value='draft';el.confirmed.checked=false;const t=H.template(event);el.subject.value=t.subject;el.body.value=t.body;updateDate();status(event.review?'Suggested date requires your local verification before planning.':'Draft prepared. Confirm the date before planning.');}
 function startCustom(){if(!guard())return;clearForm();el.occasion.value='';activeKey='custom-'+crypto.randomUUID();el.name.focus();status('Custom occasion ready. Enter its date and message.');}
 async function refresh(){if(!guard()||loading||busy)return;const g=generation;loading=true;el.reload.disabled=true;status('Loading private saved plans…');
 try{const {data,error}=await client.from('holiday_campaign_plans').select('campaign_key,holiday_name,occasion_date,planned_date,kind,subject,body,state,date_confirmed').order('planned_date',{ascending:true}).limit(1000);if(!current(g))return;if(error||!Array.isArray(data))throw Error('Could not load plans');rows=data;loaded=true;drawSaved();el.save.disabled=false;status(rows.length+' saved campaign plan(s). Sending remains locked.');}catch(e){if(current(g)){loaded=false;el.save.disabled=true;status('Could not load saved plans. Use Refresh plans before saving.');}}finally{if(current(g)){loading=false;el.reload.disabled=false;}}}
 async function save(){if(!guard()||!loaded||busy)return;const row={campaign_key:activeKey,holiday_name:el.name.value.trim(),occasion_date:el.date.value,planned_date:el['plan-date'].value,kind:el.kind.value,subject:el.subject.value.trim(),body:el.body.value.trim(),state:el.state.value,date_confirmed:el.confirmed.checked};const errorText=H.validate(row,dateToday());if(errorText){status(errorText);return;}
 const g=generation;busy=true;el.save.disabled=true;status('Saving private campaign plan…');
 try{const {data,error}=await client.from('holiday_campaign_plans').upsert(row,{onConflict:'campaign_key'}).select('campaign_key,holiday_name,occasion_date,planned_date,kind,subject,body,state,date_confirmed').single();if(!current(g))return;if(error||!data||data.campaign_key!==row.campaign_key)throw Error('Could not save');rows=rows.filter(x=>x.campaign_key!==data.campaign_key).concat(data).sort((a,b)=>a.planned_date.localeCompare(b.planned_date));drawSaved();el.saved.value=data.campaign_key;status('Saved '+data.state+' campaign. No message or automatic job created.');}catch(e){if(current(g))status('Could not save the campaign plan. Refresh and retry.');}finally{if(current(g)){busy=false;el.save.disabled=false;}}}
 el.year.addEventListener('change',()=>{if(guard())drawYear();});
 el.occasion.addEventListener('change',selectOccasion);
 el.custom.addEventListener('click',startCustom);
 el.date.addEventListener('change',()=>{el.confirmed.checked=false;updateDate();});
 el.lead.addEventListener('change',updateDate);
 el.kind.addEventListener('change',()=>{if(el.kind.value==='recognition'){el.lead.value='0';updateDate();status('Recognition-only occasion: use a respectful message without an offer.');}});
 el.saved.addEventListener('change',()=>{if(!guard())return;const row=rows.find(x=>x.campaign_key===el.saved.value);if(row){fillPlan(row);status('Saved campaign opened. No live sending.');}});
 el.save.addEventListener('click',save);
 el.reload.addEventListener('click',refresh);
 function reset(){generation++;rows=[];events=[];loaded=false;loading=false;busy=false;clearForm();el.saved.replaceChildren(option('Choose a saved plan',''));el.upcoming.replaceChildren();el.occasion.replaceChildren(option('Choose a holiday or occasion',''));el.save.disabled=true;el.reload.disabled=false;status('');}
 return {activate(){if(!guard())return;if(!events.length){buildYears();drawYear();}if(!loaded&&!loading)refresh();},reset};
}
root.RFHolidayPlanner={mount};
})(window);
