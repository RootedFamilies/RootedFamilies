const assert=require('node:assert/strict');
require('../business-tools.js');require('../growth-tools.js');
const B=global.RFBusiness,G=global.RFGrowth;
const rows=[{id:1,email:'TEST@example.invalid',name:'Synthetic contact',status:'Approved',referral_source:'instagram'},
{id:2,email:'test@example.invalid',name:'Synthetic contact',status:'approved',referral_source:'friend_family'},
{id:3,email:'second@example.invalid',name:'Synthetic 2',status:'Pending',referral_source:'facebook'},
{id:4,email:'second@example.invalid',name:'Synthetic 2',status:'Declined',referral_source:null},
{id:5,email:'bad',status:'Approved',referral_source:'__proto__'}];
const r=G.report(rows,B);assert.equal(r.total,5);assert.equal(r.known,3);assert.equal(r.contacts,2);assert.equal(r.repeat.length,2);assert.equal(r.repeatApproved,1);assert.equal(r.noEmail,1);
assert.equal(r.counts.find(c=>c.key==='unknown').requests,2);assert.equal(r.counts.find(c=>c.key==='instagram').approved,1);
assert.equal(G.source('constructor'),null);assert.equal(G.source('Instagram'),null);assert.equal(G.source('https://bad.invalid'),null);
assert.equal(G.campaignLink('friend_family'),'https://rootedfamilies.world/?source=friend_family#booking');assert.equal(G.campaignLink('bad'),'https://rootedfamilies.world/#booking');
assert.match(G.draft('graduation','facebook'),/source=facebook/);assert.match(G.draft('__proto__','website'),/moments that matter/);
assert(!G.csv(r).includes('example.invalid'));assert(!G.csv(r).includes('Synthetic contact'));assert.match(G.csv(r),/Not recorded/);
console.log('Growth source, campaign links, repeat contacts, aggregate privacy tests passed.');