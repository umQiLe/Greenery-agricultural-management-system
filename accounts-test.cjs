'use strict';
// Each run creates isolated, disposable browser contexts and an in-memory database.
// Never print a page, HTTP body, browser state or an exception containing form data.
const {randomBytes} = require('node:crypto');
const {chromium} = require(process.argv[2] ? require('node:path').resolve(process.argv[2]) : 'playwright-core');
const {service} = require('./service.cjs');
const {preview} = require('./server.cjs');
const assert = require('node:assert/strict');
let step = 'Start isolated server';
const mark = label => { console.log('PASS',step); step=label; };
async function run() {
  const api = service({database:':memory:'});
  const server = preview(api);
  let browser;
  try {
    await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
    const baseURL = 'http://127.0.0.1:'+server.address().port+'/';
    browser = await chromium.launch({channel:'chrome',headless:true});
    let errors = 0;
    async function isolated(width) {
      const context = await browser.newContext({baseURL,viewport:{width,height:880}});
      await context.route('**/*',route => route.request().url().startsWith(baseURL) ? route.continue() : route.abort());
      const page = await context.newPage();
      page.on('pageerror',() => errors++);
      page.on('dialog',dialog => dialog.accept());
      page.setDefaultTimeout(8000);
      return page;
    }
    const a = await isolated(1280);
    const b = await isolated(375);
    async function visit(page,path) {
      await page.goto(path);
      await page.locator('body[data-ready=true]').waitFor();
    }
    async function click(page,selector) { await page.locator(selector).first().click(); }
    async function contains(page,selector,value) {
      await page.locator(selector).filter({hasText:value}).first().waitFor();
    }
    async function submitIdentity(page,handle,password,create) {
      await visit(page,'workspace.html'+(create ? '#register' : ''));
      if (create) await page.fill('#access [name=name]','Test '+handle);
      await page.fill('[name=handle]',handle);
      await page.fill('#access [name=password]',password);
      await click(page,'#continue');
      await page.locator('#logout').waitFor();
      await contains(page,'#intro','@'+handle);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    async function denied(page,action,body) {
      const rejected = await page.evaluate(async ({action,body}) => {
        try { await Greenery.api(action,body); return false; }
        catch (err) { return /permission denied|Administrator access required|changed elsewhere/.test(err.message); }
      },{action,body});
      assert(rejected);
    }
    mark('Register two accounts in different browser profiles');
    const password = randomBytes(24).toString('hex');
    await submitIdentity(a,'farmer_one',password,true);
    await submitIdentity(b,'farmer_two',randomBytes(24).toString('hex'),true);
    mark('Private profile and saved farm');
    await visit(a,'settings.html');
    await a.fill('#display-name','Sample Grower');
    await click(a,'#profile-form [type=submit]');
    await contains(a,'#profile-status','saved');
    await visit(a,'loggedInHomepage.html');
    await click(a,'#example');
    await click(a,'#compare');
    await contains(a,'#saved','saved to your account');
    await visit(b,'loggedInHomepage.html');
    assert.equal(await b.inputValue('#town'),'');
    mark('Course progress, preference conflicts and account-specific bookmarks');
    await visit(a,'learning/course1.html?course=fundamentals');
    await click(a,'#toggle-completion');
    await contains(a,'#course-status','1 of 5');
    await visit(a,'pricing.html');
    await click(a,'[data-plan=Growth]');
    await contains(a,'#plan-status','Growth');
    await denied(a,'/preferences',{key:'plan',value:'Harvest',version:0});
    await visit(a,'farmhub.html');
    await click(a,'.bookmark');
    await a.locator('.bookmark[aria-pressed=true]').first().waitFor();
    await visit(b,'farmhub.html');
    await b.locator('.bookmark').first().waitFor();
    assert.equal(await b.locator('.bookmark[aria-pressed=true]').count(),0);
    mark('Create shared offer');
    await visit(a,'hubdetail.html?id=ginger');
    await click(a,'#sellButton');
    await a.fill('[name=price]','4.50');
    await a.fill('[name=contact]','0000000000');
    await a.fill('[name=location]','Demo field');
    await click(a,'#offerForm [type=submit]');
    await contains(a,'#sellDetails','Demo field');
    mark('Another account can read an offer but cannot delete it');
    await visit(b,'hubdetail.html?id=ginger');
    await contains(b,'#sellDetails','Demo field');
    assert.equal(await b.locator('#sellDetails button').count(),0);
    await denied(b,'/offers',{action:'delete',product:'ginger',id:1});
    mark('Shared community post, independent reactions and replies');
    await visit(a,'Community.html');
    await a.fill('#postForm textarea','How is your field?');
    await click(a,'#postForm button');
    await contains(a,'.thread','How is your field?');
    await visit(b,'Community.html');
    await contains(b,'.thread','Sample Grower');
    await denied(b,'/community',{action:'deletePost',id:1});
    await click(b,'.thread button[value=like]');
    await b.locator('.thread button[value=like][aria-pressed=true]').waitFor();
    await click(b,'.comment');
    await b.fill('.replies textarea','Ready to plant');
    await click(b,'.replies button');
    await contains(b,'.reply-list','Ready to plant');
    await visit(a,'Community.html');
    await click(a,'.comment');
    await contains(a,'.reply-list','Ready to plant');
    await denied(a,'/community',{action:'deleteReply',id:1});
    mark('Private draft, support submission and member permissions');
    await visit(a,'support.html');
    await a.fill('#message','Sample ticket');
    await click(a,'#support-form [value=draft]');
    await contains(a,'#support-status','draft saved');
    await visit(a,'support.html');
    assert.equal(await a.inputValue('#message'),'Sample ticket');
    await click(a,'#support-form [value=create]');
    await contains(a,'.ticket-message','Sample ticket');
    await visit(b,'support.html');
    await contains(b,'#ticket-status','No support tickets');
    await denied(b,'/tickets',{action:'reply',id:1,closed:true,reply:'No'});
    mark('Administrator reply, closure and moderation');
    api.grantAdmin('farmer_two');
    await visit(b,'support.html');
    await b.fill('.ticket-reply textarea','Resolved in test');
    await b.check('.ticket-reply [name=closed]');
    await click(b,'.ticket-reply button');
    await contains(b,'.ticket-state','Closed');
    await click(a,'#refresh-tickets');
    await contains(a,'.ticket-answer','Resolved in test');
    await visit(b,'Community.html');
    await click(b,'.thread-actions .remove');
    await contains(b,'#postCount','Start the first discussion');
    mark('Sign out, sign back in and restore private data');
    await visit(a,'workspace.html');
    await click(a,'#logout');
    await a.waitForURL('**/homepage.html');
    await visit(a,'loggedInHomepage.html');
    assert.equal(await a.inputValue('#town'),'');
    await submitIdentity(a,'farmer_one',password,false);
    await visit(a,'loggedInHomepage.html');
    await contains(a,'#saved','restored');
    assert.equal(await a.inputValue('#town'),'Alor Setar');
    await visit(a,'learning/course1.html?course=fundamentals');
    await contains(a,'#course-status','1 of 5');
    assert.equal(errors,0);
    console.log('PASS',step);
  } finally {
    await browser?.close();
    server.close();
    api.close();
  }
}
run().catch(() => {console.error('FAIL',step); process.exitCode=1;});
