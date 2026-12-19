'use strict';
// Hosted billing is opt-in. Account and card details are never collected on this site.
const {randomUUID} = require('node:crypto');
const {check,ClientError} = require('./records.cjs');

function billingAdapter(call,prices) {
  return (db,origin) => {
    if (!origin) throw new Error('Hosted billing requires GREENERY_ORIGIN with HTTPS.');
    db.exec(`CREATE TABLE IF NOT EXISTS billing(
      owner INTEGER PRIMARY KEY REFERENCES users ON DELETE CASCADE,
      reference TEXT NOT NULL UNIQUE, customer TEXT UNIQUE, attempt TEXT, pendingPlan TEXT
    )`);
    const busy = new Set();
    const returnUrl = origin+'/pricing.html';
    async function execute(user,body) {
      const owner = user.id;
      const action = body?.action;
      if (body) check(action === 'checkout' || action === 'portal');
      if (action === 'checkout') check(['Growth','Harvest'].includes(body.plan),'Choose a paid plan.');
      let row = db.prepare('SELECT * FROM billing WHERE owner=?').get(owner);
      if (!row?.customer) {
        if (!body) return {plan:'Free',status:'none',manage:false};
        check(action === 'checkout');
        db.prepare('INSERT OR IGNORE INTO billing(owner,reference) VALUES(?,?)').run(owner,randomUUID());
        row = db.prepare('SELECT * FROM billing WHERE owner=?').get(owner);
        const customer = await call('customers',{'metadata[reference]':row.reference},'customer-'+row.reference);
        check(customer.id,'Unable to create a billing profile.',502);
        db.prepare('UPDATE billing SET customer=? WHERE owner=?').run(customer.id,owner);
        row.customer = customer.id;
      }
      const customer = row.customer;
      if (action === 'portal') {
        const portal = await call('billing_portal/sessions',{customer,return_url:returnUrl});
        return {url:portal.url};
      }
      const query = new URLSearchParams({customer,limit:100,status:'all'});
      const {data} = await call('subscriptions?'+query);
      const current = data.find(item => !['canceled','incomplete_expired'].includes(item.status));
      if (current) {
        db.prepare('UPDATE billing SET attempt=NULL,pendingPlan=NULL WHERE owner=?').run(owner);
        check(!body,'Manage your existing subscription in the billing portal.',409);
        const price = current.items.data[0]?.price?.id;
        const plan = Object.keys(prices).find(key => prices[key] === price) || 'Other';
        return {plan,status:current.status,manage:true};
      }
      if (!body) return {plan:'Free',status:'none',manage:true};

      const open = await call('checkout/sessions?'+new URLSearchParams({customer,status:'open',limit:1}));
      if (open.data.length) {
        const session = open.data[0];
        check(session.metadata?.plan === body.plan,'An earlier checkout is open. Finish it or wait for it to expire.',409);
        return {url:session.url};
      }
      const price = await call('prices/'+encodeURIComponent(prices[body.plan]));
      check(price.active && price.currency === 'myr' && price.recurring?.interval === 'month'
        && price.recurring.interval_count === 1 && price.unit_amount === (body.plan === 'Growth' ? 990 : 1590),
        'The configured price does not match the advertised plan.',409);
      const attempt = row.attempt && row.pendingPlan === body.plan ? row.attempt : randomUUID();
      db.prepare('UPDATE billing SET attempt=?,pendingPlan=? WHERE owner=?').run(attempt,body.plan,owner);
      const session = await call('checkout/sessions',{
        customer,mode:'subscription','line_items[0][price]':price.id,'line_items[0][quantity]':1,
        'metadata[plan]':body.plan,success_url:returnUrl,cancel_url:returnUrl
      },attempt);
      if (session.expires_at * 1000 <= Date.now()) {
        db.prepare('UPDATE billing SET attempt=NULL,pendingPlan=NULL WHERE owner=?').run(owner);
        throw new ClientError('The previous checkout expired. Please try again.',409);
      }
      return {url:session.url};
    }
    return async (user,body) => {
      check(!busy.has(user.id),'Billing request already in progress.',409);
      busy.add(user.id);
      try { return await execute(user,body); }
      catch (error) {
        if (error instanceof ClientError) throw error;
        throw new ClientError('Billing provider unavailable. Try again later.',502);
      } finally { busy.delete(user.id); }
    };
  };
}

function configuredBilling() {
  const secret = process.env.STRIPE_SECRET_KEY;
  const prices = {Growth:process.env.GREENERY_GROWTH_PRICE,Harvest:process.env.GREENERY_HARVEST_PRICE};
  if (!secret || !prices.Growth || !prices.Harvest || prices.Growth === prices.Harvest) {
    throw new Error('Hosted billing requires a provider credential and two distinct price IDs.');
  }
  return billingAdapter(async (path,body,idempotency) => {
    const headers = {Authorization:'Bearer '+secret};
    if (idempotency) headers['Idempotency-Key'] = idempotency;
    const response = await fetch('https://api.stripe.com/v1/'+path,{
      method:body ? 'POST' : 'GET', headers, redirect:'error',
      body:body ? new URLSearchParams(body) : undefined, signal:AbortSignal.timeout(5000)
    });
    check(response.ok,'Billing provider unavailable. Try again later.',502);
    return response.json();
  },prices);
}
module.exports = {configuredBilling,billingAdapter};
