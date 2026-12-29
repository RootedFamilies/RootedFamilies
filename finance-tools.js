(function(root){
  'use strict';
  const B=root.RFBusiness;
  // Existing booking amounts are manually entered USD records, not processor transactions.
  // Parse decimal text exactly; do not silently round invalid input or assume that an absent quote is zero.
  const missing=v=>v===null||v===undefined||v==='';
  function cents(v){
    if(missing(v)||!['string','number'].includes(typeof v))return null;
    const m=String(v).match(/^(\d+)(?:\.(\d{1,2})0*)?$/);
    if(!m)return null;
    const whole=Number(m[1]),fraction=Number((m[2]||'').padEnd(2,'0'));
    const value=whole*100+fraction;
    return Number.isSafeInteger(value)&&value>=0&&value<=9999999999?value:null;
  }
  function usd(n){
    return n===null||!Number.isSafeInteger(n)?'Not set':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n/100);
  }
  function record(r,today=B.dateKey()){
    const status=B.statusOf(r.status),active=['pending','approved'].includes(status);
    const total=cents(r.total_amount),required=cents(r.deposit_amount),received=cents(r.deposit_received);
    const dep=missing(r.deposit_amount)?0:required,rec=missing(r.deposit_received)?0:received;
    const deadline=B.validDate(r.deposit_deadline)?r.deposit_deadline:null;
    const needsDeposit=r.deposit_required===true,markedVerified=r.deposit_verified===true;
    const invalid=(!missing(r.total_amount)&&total===null)||dep===null||rec===null||
      (total!==null&&(dep>total||rec>total))||
      (markedVerified&&(!rec||!needsDeposit))||(!needsDeposit&&rec>0)||
      (!missing(r.deposit_deadline)&&!deadline);
    const priceReady=total!==null&&total>0;
    const settingsReady=r.deposit_required===true||r.deposit_required===false;
    const valid=priceReady&&!invalid&&settingsReady&&(!needsDeposit||dep>0);
    const verified=valid&&markedVerified?rec:0;
    const balance=valid?total-verified:null;
    const remainingDeposit=valid&&needsDeposit?Math.max(0,dep-verified):null;
    let key,label;
    if(!active){key='inactive';label=status==='declined'?(rec>0||markedVerified?'Declined · check recorded deposit':'Declined · no action'):'Unknown booking status · check record';}
    else if(invalid){key='review';label='Review inconsistent payment record';}
    else if(!priceReady){key='review';label='Set booking price';}
    else if(!settingsReady||(needsDeposit&&!dep)){key='review';label='Review required deposit settings';}
    else if(rec>0&&!markedVerified){key='review';label='Verify recorded deposit manually';}
    else if(!needsDeposit){key='none';label='No deposit required';}
    else if(remainingDeposit===0){key='verified';label='Full deposit marked verified';}
    else if(!deadline){key='review';label='Set agreed deposit deadline';}
    else if(deadline<today){key='review';label='Deposit overdue · review manually';}
    else if(deadline===today){key='review';label='Deposit due today';}
    else {key='awaiting';label=verified>0?'Partial deposit marked verified':'Deposit awaiting manual review';}
    return {row:r,status,total,deposit:needsDeposit?dep:null,received,verified:valid?verified:null,
      balance,remainingDeposit,deadline,key,label,valid};
  }
  function snapshot(rows,today=B.dateKey()){
    const items=rows.map(r=>record(r,today));
    const counts={review:0,awaiting:0,verified:0,none:0,inactive:0};
    let approved=0,approvedPriced=0,approvedExcluded=0,quoted=0,verified=0,balance=0,unverified=0;
    for(const i of items){
      counts[i.key]++;
      if(i.status!=='approved')continue;
      approved++;
      if(!i.valid){approvedExcluded++;continue;}
      approvedPriced++;quoted+=i.total;verified+=i.verified;balance+=i.balance;
      if(i.row.deposit_verified!==true&&i.received>0)unverified+=i.received;
    }
    return {today,items,counts,approved,approvedPriced,approvedExcluded,quoted,verified,balance,unverified};
  }
  function filter(s,kind,query){
    const q=B.norm(query);
    const order={review:0,awaiting:1,verified:2,none:3,inactive:4};
    return s.items.filter(i=>(kind==='all'||i.key===kind)&&(!q||[i.row.id,i.row.name,i.row.category].some(v=>B.norm(v).includes(q))))
      .sort((a,b)=>order[a.key]-order[b.key]||(a.deadline||'9999-99-99').localeCompare(b.deadline||'9999-99-99')||B.newest(a.row,b.row));
  }
  function summaryCsv(s){
    const rows=[['Rooted Families manual deposit summary','Value'],['As of (Eastern)',s.today],['Scope','All loaded booking records; approved valid records only in amounts'],['Approved booking records',s.approved],['Approved records included',s.approvedPriced],['Approved records excluded (review)',s.approvedExcluded],['Approved recorded booking prices (USD)',(s.quoted/100).toFixed(2)],['Approved manually verified deposits (USD)',(s.verified/100).toFixed(2)],['Approved remaining after verified deposits (USD)',(s.balance/100).toFixed(2)],['Approved recorded unverified deposits (USD; not deducted)',(s.unverified/100).toFixed(2)],['Active records needing review',s.counts.review],['Active records awaiting deposit review',s.counts.awaiting],['Active full deposits marked verified',s.counts.verified],['Active records with no deposit required',s.counts.none],['Inactive or unknown records',s.counts.inactive],['Important','Manual booking estimates only; not transaction history, revenue, or bank reconciliation.']];
    return rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\r\n');
  }
  root.RFFinance={cents,usd,record,snapshot,filter,summaryCsv};
})(typeof window!=='undefined'?window:globalThis);
