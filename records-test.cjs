'use strict';
// No real accounts, sessions, payment credentials, network calls or disk writes.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {DatabaseSync} = require('node:sqlite');
const {records} = require('./records.cjs');
const {billingAdapter} = require('./billing.cjs');

function setup(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(`CREATE TABLE users(id INTEGER PRIMARY KEY, name TEXT);
    INSERT INTO users VALUES(1,'A'),(2,'B'),(3,'Moderator');`);
  const api = records(db);
  function call(path,id,body) {
    const target = new URL(path,'http://localhost/');
    return api.handle(target.pathname,target.searchParams,{id,admin:id===3},body);
  }
  return {db,api,call};
}
test('support inbox orders by ticket ID, restricts replies and separates users',t => {
  const {call} = setup(t);
  for (const message of ['First','Second']) {
    call('/tickets',1,{action:'create',topic:'Farm suggestions',message});
  }
  assert.deepEqual(call('/tickets',1).tickets.map(r => r.message),['Second','First']);
  assert.equal(call('/tickets',2).tickets.length,0);
  const reply = {action:'reply',id:2,reply:'Resolved',closed:true};
  assert.throws(() => call('/tickets',2,reply),{status:403});
  call('/tickets',3,reply);
  const result = call('/tickets',1).tickets;
  assert.equal(result[1].closed,true);
  assert.equal(result[1].reply,'Resolved');
});
test('stale writes, invalid progress and invalid offers are rejected',t => {
  const {call,api} = setup(t);
  const progress = {key:'learning.pests',value:[0,2],version:0};
  call('/preferences',1,progress);
  assert.throws(() => call('/preferences',1,progress),{status:409});
  assert.throws(() => call('/preferences',1,{...progress,value:[3],version:1}),{status:400});
  assert.deepEqual(api.state(1).values[progress.key],[0,2]);
  assert.deepEqual(api.state(2).values,{});
  const offer = {product:'ginger',action:'add',side:'buy',name:'Sample',contact:'0000000000',price:3.55};
  for (const price of [-1,0,0.001,'3.55',null]) assert.throws(() => call('/offers',1,{...offer,price}),{status:400});
  call('/offers',1,offer);
  assert.equal(call('/offers?product=ginger',2).offers[0].price,3.55);
  assert.equal(call('/offers?product=corn',2).offers.length,0);
  assert.throws(() => call('/offers',2,{product:'ginger',action:'delete',id:1}),{status:404});
});
test('members own their posts, reactions and replies. Admin removal cascades',t => {
  const {call,db} = setup(t);
  call('/community',1,{action:'post',content:'Example',topic:'Question'});
  call('/community',2,{action:'reply',id:1,text:'Test'});
  call('/community',2,{action:'react',id:1,reaction:'like'});
  assert.equal(call('/community',1).posts[0].reaction,null);
  assert.equal(call('/community',2).posts[0].reaction,'like');
  assert.throws(() => call('/community',1,{action:'deleteReply',id:1}),{status:404});
  call('/community',3,{action:'deletePost',id:1});
  assert.equal(db.prepare('SELECT count(*) AS n FROM replies').get().n,0);
  assert.equal(db.prepare('SELECT count(*) AS n FROM reactions').get().n,0);
});
test('hosted billing checks prices and provider state, avoids duplicate checkout and supports portal', async t => {
  const {db} = setup(t);
  let price=100, checkouts=0, active=false, open=false;
  const checkout = {url:'https://checkout.stripe.com/example',metadata:{plan:'Growth'}};
  const transport = async (path,body) => {
    if (path === 'customers') return {id:'fixture-customer'};
    if (path.startsWith('subscriptions?')) return {data: active ?
      [{status:'active',items:{data:[{price:{id:'sample-growth'}}]}}] : []};
    if (path.startsWith('checkout/sessions?')) return {data:open ? [checkout] : []};
    if (path === 'prices/sample-growth') return {id:'sample-growth',active:true,currency:'myr',
      unit_amount:price,recurring:{interval:'month',interval_count:1}};
    if (path === 'checkout/sessions') {
      assert.equal(body.customer,'fixture-customer');
      assert.equal(body['line_items[0][price]'],'sample-growth');
      checkouts++;
      return checkout;
    }
    if (path === 'billing_portal/sessions') return {url:'https://billing.stripe.com/example'};
    throw new Error('Unexpected request');
  };
  const billing = billingAdapter(transport,{Growth:'sample-growth',Harvest:'sample-harvest'})(db,'https://example.invalid');
  const member = {id:1};
  const buy = {action:'checkout',plan:'Growth'};
  assert.equal((await billing(member)).status,'none');
  await assert.rejects(billing(member,buy),{status:409});
  price=990;
  assert.equal((await billing(member,buy)).url,checkout.url);
  open=true;
  assert.equal((await billing(member,buy)).url,checkout.url);
  assert.equal(checkouts,1);
  active=true;
  await assert.rejects(billing(member,buy),{status:409});
  assert.equal((await billing(member)).plan,'Growth');
  assert.match((await billing(member,{action:'portal'})).url,/billing\.stripe\.com/);
});
