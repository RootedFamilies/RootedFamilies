(function(root){
'use strict';
const z=n=>String(n).padStart(2,'0');
const key=(y,m,d)=>y+'-'+z(m)+'-'+z(d);
function day(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(v||''))return null;const d=new Date(v+'T12:00:00Z');return Number.isFinite(d.valueOf())&&d.toISOString().slice(0,10)===v?d:null;}
function shift(v,n){const d=day(v);if(!d||!Number.isInteger(n))return '';d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
function nth(y,m,w,n){const first=new Date(Date.UTC(y,m-1,1));return key(y,m,1+(w-first.getUTCDay()+7)%7+(n-1)*7);}
function last(y,m,w){const d=new Date(Date.UTC(y,m,0));return key(y,m,d.getUTCDate()-(d.getUTCDay()-w+7)%7);}
function easter(y){const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),x=h+l-7*m+114;return key(y,Math.floor(x/31),x%31+1);}
const fixed=[
 ['new-year','New Year’s Day',1,1,'US federal','celebration'],
 ['orthodox-christmas','Orthodox Christmas (January 7 traditions)',1,7,'Faith & culture','celebration'],
 ['three-kings','Three Kings Day / Día de Reyes',1,6,'Faith & culture','celebration'],
 ['black-history','Black History Month begins',2,1,'Heritage month','recognition'],
 ['valentine','Valentine’s Day',2,14,'Family & seasonal','celebration'],
 ['womens-history','Women’s History Month begins',3,1,'Heritage month','recognition'],
 ['st-patrick','St. Patrick’s Day',3,17,'Faith & culture','celebration'],
 ['arab-heritage','Arab American Heritage Month begins',4,1,'Heritage month','recognition'],
 ['earth','Earth Day',4,22,'Community','recognition'],
 ['aapi','Asian American, Native Hawaiian & Pacific Islander Heritage Month begins',5,1,'Heritage month','recognition'],
 ['cinco','Cinco de Mayo',5,5,'Faith & culture','celebration'],
 ['graduation','Graduation season (planning date)',5,1,'Family & seasonal','celebration'],
 ['pride','Pride Month begins',6,1,'Community','recognition'],
 ['juneteenth','Juneteenth',6,19,'US federal','recognition'],
 ['independence','Independence Day',7,4,'US federal','celebration'],
 ['hispanic','Hispanic Heritage Month begins',9,15,'Heritage month','recognition'],
 ['patriot','September 11 Remembrance',9,11,'Remembrance','recognition'],
 ['halloween','Halloween',10,31,'Family & seasonal','celebration'],
 ['native-heritage','Native American Heritage Month begins',11,1,'Heritage month','recognition'],
 ['dia-muertos','Día de los Muertos begins',11,1,'Faith & culture','recognition'],
 ['veterans','Veterans Day',11,11,'US federal','recognition'],
 ['christmas-eve','Christmas Eve',12,24,'Faith & culture','celebration'],
 ['christmas','Christmas Day',12,25,'US federal','celebration'],
 ['kwanzaa','Kwanzaa begins',12,26,'Faith & culture','celebration'],
 ['new-years-eve','New Year’s Eve',12,31,'Family & seasonal','celebration']
];
const moving=[
 ['lunar-new-year','Lunar New Year','Faith & culture','celebration','02-06'],
 ['ramadan','Ramadan begins','Faith & culture','recognition','02-08'],
 ['eid-fitr','Eid al-Fitr','Faith & culture','celebration','03-10'],
 ['nowruz','Nowruz','Faith & culture','celebration','03-20'],
 ['holi','Holi','Faith & culture','celebration','03-22'],
 ['purim','Purim','Faith & culture','celebration','03-23'],
 ['passover','Passover begins (evening start may differ)','Faith & culture','celebration','04-21'],
 ['orthodox-easter','Orthodox Easter','Faith & culture','celebration','05-02'],
 ['eid-adha','Eid al-Adha','Faith & culture','celebration','05-17'],
 ['vesak','Vesak','Faith & culture','recognition','05-19'],
 ['shavuot','Shavuot (local start may differ)','Faith & culture','celebration','06-10'],
 ['mid-autumn','Mid-Autumn Festival','Faith & culture','celebration',null],
 ['rosh-hashanah','Rosh Hashanah (evening start may differ)','Faith & culture','recognition','10-02'],
 ['yom-kippur','Yom Kippur (evening start may differ)','Faith & culture','recognition','10-11'],
 ['sukkot','Sukkot (evening start may differ)','Faith & culture','celebration','10-16'],
 ['diwali','Diwali','Faith & culture','celebration','10-29'],
 ['hanukkah','Hanukkah (evening start may differ)','Faith & culture','celebration','12-25']
];
function calendar(y){if(!Number.isInteger(y)||y<2026||y>2100)throw Error('Unsupported planning year');
 const out=fixed.map(([id,name,m,d,group,kind])=>({id,name,date:key(y,m,d),group,kind,review:false}));
 function add(id,name,date,group,kind,review=false){out.push({id,name,date,group,kind,review});}
 add('mlk','Martin Luther King Jr. Day',nth(y,1,1,3),'US federal','recognition');
 add('presidents','Presidents’ Day / Washington’s Birthday',nth(y,2,1,3),'US federal','recognition');
 add('memorial','Memorial Day',last(y,5,1),'US federal','recognition');
 add('labor','Labor Day',nth(y,9,1,1),'US federal','celebration');
 add('indigenous','Indigenous Peoples’ Day / Columbus Day',nth(y,10,1,2),'US federal & local observance','recognition');
 add('thanksgiving','Thanksgiving Day',nth(y,11,4,4),'US federal','celebration');
 add('mothers','Mother’s Day',nth(y,5,0,2),'Family & seasonal','celebration');
 add('fathers','Father’s Day',nth(y,6,0,3),'Family & seasonal','celebration');
 add('easter','Easter Sunday',easter(y),'Faith & culture','celebration');
 add('good-friday','Good Friday',shift(easter(y),-2),'Faith & culture','recognition');
 add('small-business','Small Business Saturday',shift(nth(y,11,4,4),2),'Community','celebration');
 for(const [id,name,group,kind,md] of moving)add(id,name,y===2027&&md?y+'-'+md:'',group,kind,true);
 return out.sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999')||a.name.localeCompare(b.name));
}
function template(occasion){let name=occasion.name;const isRecognition=occasion.kind==='recognition';return {subject:isRecognition?'Recognizing '+name:'Celebrate '+name+' with Rooted Families',body:isRecognition?'Rooted Families Photo Studios takes a moment to acknowledge '+name+'. We honor the stories, traditions and experiences of our community. Wishing everyone who observes this occasion a meaningful time.\n\nRooted Families Photo Studios':'To everyone celebrating '+name+', we wish you a joyful occasion. Preserve the moments and connections that matter with Rooted Families Photo Studios. Explore photography sessions or request an appointment at https://rootedfamilies.world/#booking.\n\nRooted Families Photo Studios'};}
function plannedDate(date,lead,kind){return shift(date,kind==='recognition'?0:-Number(lead));}
function validate(row,today){if(!row||!row.campaign_key||!row.holiday_name.trim()||!row.subject.trim()||!row.body.trim())return 'Complete the occasion name, subject and message.';if(!['draft','planned','paused'].includes(row.state)||!['celebration','recognition'].includes(row.kind))return 'Invalid campaign type or status.';if(!day(row.occasion_date))return 'Enter a valid occasion date.';if(!day(row.planned_date)||row.planned_date>row.occasion_date||row.planned_date<shift(row.occasion_date,-60))return 'The planned date must be within 60 days before the occasion.';if(row.kind==='recognition'&&row.planned_date!==row.occasion_date)return 'Recognition messages are planned for the occasion itself.';if(row.state==='planned'&&!row.date_confirmed)return 'Confirm the occasion date before planning.';if(row.state==='planned'&&row.planned_date<today)return 'Choose a future planning date or save as a draft.';return '';}
root.RFHoliday={calendar,template,plannedDate,validate,shift,day};
})(typeof window!=='undefined'?window:globalThis);
