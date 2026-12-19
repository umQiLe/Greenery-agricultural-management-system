// Run with node smoke.cjs [path-to-playwright-core] [optional-screenshot-folder]
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require(process.argv[2] ? path.resolve(process.argv[2]) : 'playwright-core');
const {preview, pages, assets} = require('./server.cjs');

async function test() {
  const server = preview();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port + '/';
  let browser;
  try {
    browser = await chromium.launch({channel:'chrome', headless:true});
    const context = await browser.newContext({baseURL:base});
    const errors = [];
    const page = await context.newPage();
    page.setDefaultTimeout(4500);
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    page.on('response', response => {
      if (response.status() >= 400) errors.push(response.status() + ' ' + new URL(response.url()).pathname);
    });
    page.on('dialog', dialog => dialog.accept());
    const el = selector => page.locator(selector);
    const click = selector => el(selector).first().click();
    const text = selector => el(selector).first().innerText();
    const fill = (selector, value) => el(selector).fill(value);
    const visit = async target => { await page.goto(target); await page.waitForSelector('#site-header nav', {state:'attached'}); };
    const shot = async name => {
      if (process.argv[3]) await page.screenshot({path:path.join(process.argv[3],name+'.png')});
    };

    for (const width of [1366, 768, 320, 375]) {
      await page.setViewportSize({width, height:850});
      for (const slug of pages) {
        await visit(slug + '.html');
        await page.waitForLoadState('load');
        if (slug === 'farmhub') await page.waitForSelector('#itemContainer a');
        if (slug === 'Community') await page.waitForSelector('.thread');
        if (slug === 'hubdetail') await page.waitForSelector('#product:not([hidden])');
        if (['homepage','farmhub','Community','learning/learning','loggedInHomepage'].includes(slug)) {
          await shot(slug.split('/').pop() + width);
        }
        const issues = await page.evaluate(() => ({
          overflow:document.documentElement.scrollWidth > innerWidth,
          duplicateIds:[...document.querySelectorAll('[id]')].filter(e => document.getElementById(e.id) !== e).map(e => e.id),
          links:[...document.links].filter(a => a.origin === location.origin).map(a => a.pathname.slice(1))
        }));
        if (issues.overflow) errors.push(slug+' overflows at '+width);
        if (issues.duplicateIds.length) errors.push(slug+' duplicate '+issues.duplicateIds.join(','));
        for (const target of issues.links) if (!assets.has(target)) errors.push(slug+' broken link '+target);
      }
      console.log('Visited', pages.length, 'routes at width', width);
    }
    console.log('Layout, navigation and resource errors', errors);
    await visit('learning/learning.html');
    await click('#menu-toggle');
    assert(await el('#site-nav').isVisible());
    await page.keyboard.press('Escape');
    assert(!await el('#site-nav').isVisible());
    await click('#menu-toggle');
    await click('#site-nav a[href$="loggedInHomepage.html"]');
    await click('#compare');
    assert(!await el('#results').isVisible());
    await click('#example');
    assert.equal(await text('#crops h3'),'Okra');
    await click('#compare');
    await page.reload();
    assert.equal(await text('#crops h3'),'Okra');
    await fill('[name=temperature]','18');
    await el('[name=humidity]').selectOption('Medium');
    await el('[name=previous]').selectOption('');
    await click('#compare');
    assert.equal(await text('#crops h3'),'Spinach');
    await click('#crops summary');
    await shot('farm-match');
    await fill('[name=temperature]', '0');
    await click('#compare');
    assert.match(await text('#matches'), /Outside/);

    let placeFound = false;
    await context.route('https://geocoding-api.open-meteo.com/**', route => route.fulfill({
      json:{results:placeFound ? [{name:'Test',latitude:6,longitude:100}] : []}
    }));
    await context.route('https://api.open-meteo.com/**', route => route.fulfill({
      json:{current:{temperature_2m:29,relative_humidity_2m:80,wind_speed_10m:12}}
    }));
    await click('#weather');
    await page.waitForSelector('#weather:enabled');
    assert.match(await text('#forecast'), /not found/);
    placeFound = true;
    await click('#weather');
    await page.waitForSelector('#weather:enabled');
    assert.match(await text('#forecast'), /12 km\/h/);
    assert.equal(await el('[name=humidity]').inputValue(),'High');
    let pausedRequest;
    const paused = new Promise(resolve => { pausedRequest = resolve; });
    await page.route('https://geocoding-api.open-meteo.com/**', route => pausedRequest(route), {times:1});
    await click('#weather');
    const delayed = await paused;
    await click('#compare');
    await delayed.fulfill({json:{results:[]}});
    if ((await text('#forecast')).includes('Looking up')) errors.push('Weather stuck after submit');
    assert.equal(await text('#crops h3'),'Okra');
    await page.route('https://api.open-meteo.com/**', route => route.fulfill({json:{current:null}}), {times:1});
    await click('#weather');
    await page.waitForSelector('#weather:enabled');
    assert.match(await text('#forecast'),/unavailable/);
    assert.equal(await el('[name=temperature]').inputValue(),'29.0');
    console.log('Keyboard, crop ranking, save and weather fixtures passed');

    await page.setViewportSize({width:1280,height:880});
    await visit('pricing.html');
    await click('[data-plan=Growth]');
    await visit('settings.html');
    assert.equal(await text('#plan-name'),'Growth');
    await fill('#display-name','   ');
    await click('#profile-form button[type=submit]');
    assert.equal(await text('.profile-name'),'Demo farmer');
    await fill('#display-name','Ari Test');
    await click('#profile-form button[type=submit]');
    await page.reload();
    assert.equal(await text('.profile-name'),'Ari Test');
    await visit('support.html');
    await fill('#message','Sample draft');
    await click('#support-form button[type=submit]');
    await page.reload();
    assert.equal(await el('#message').inputValue(),'Sample draft');
    const [download] = await Promise.all([page.waitForEvent('download'), click('button[value=download]')]);
    assert.equal(download.suggestedFilename(),'greenery-support.txt');
    await click('#clear-draft');
    await page.reload();
    assert.equal(await el('#message').inputValue(),'');
    console.log('Plan, profile, draft and download passed');

    await visit('farmhub.html');
    await page.waitForSelector('#itemContainer a');
    await fill('#searchInput','ginger');
    assert.equal(await el('#itemContainer a').count(),1);
    await click('.bookmark');
    await fill('#searchInput','');
    await click('button[value=saved]');
    assert.equal(await el('#itemContainer a').count(),1);
    await click('#itemContainer a');
    await page.waitForSelector('#product:not([hidden])');
    assert.equal(await text('h1'),'Local Ginger');
    await click('#buyButton');
    await click('#cancelOffer');
    await click('#sellButton');
    await fill('[name=price]','-1');
    await click('#offerForm [type=submit]');
    assert(await el('#offerDialog').isVisible());
    await fill('[name=price]','4.50');
    await fill('[name=contact]','0000000000');
    await fill('[name=location]','Demo field');
    await click('#offerForm [type=submit]');
    await page.reload();
    await page.waitForSelector('#sellDetails article');
    assert.match(await text('#sellDetails'), /Demo field/);
    await visit('hubdetail.html?id=carrot');
    await page.waitForSelector('#product:not([hidden])');
    assert.doesNotMatch(await text('#sellDetails'), /Demo field/);
    await visit('hubdetail.html?id=ginger');
    await click('#sellDetails button');
    await page.reload();
    await page.waitForSelector('#product:not([hidden])');
    assert.equal(await el('#sellDetails article').count(),0);
    await visit('hubdetail.html?id=unknown');
    await page.waitForSelector('#marketStatus:text("Product not found")');
    console.log('Bookmark, product lookup, cancellation, isolation and removal passed');

    await visit('Community.html');
    await page.waitForSelector('.thread');
    await fill('#searchBar','zz_no_match');
    assert.equal(await el('.thread').count(),0);
    await fill('#postForm textarea','Dummy <b>post</b>');
    await click('#postForm button');
    assert.equal(await text('.thread .message'),'Dummy <b>post</b>');
    const other = await context.newPage();
    other.setDefaultTimeout(4500);
    other.on('pageerror', error => errors.push(error.message));
    await other.goto('Community.html');
    await other.locator('.thread').first().waitFor();
    await click('.thread button[value=like]');
    await click('.thread .comment');
    await el('.replies textarea').first().fill('Sample reply');
    await click('.replies button');
    await other.locator('.thread button[value=dislike]').first().click();
    await page.reload();
    await page.waitForSelector('.thread');
    assert.equal(await el('.thread button[value=dislike]').first().getAttribute('aria-pressed'),'true');
    await click('.comment');
    assert.match(await text('.reply-list'), /Sample reply/);
    await click('.reply-list .remove');
    await click('.thread-actions .remove');
    await page.bringToFront();
    console.log('Post, reaction, comment, reload and removal passed');

    await visit('learning/course1.html?course=unknown');
    assert.match(await text('#course-title'), /unavailable/);
    await visit('learning/learning.html');
    const courses = await el('#ct1 a.btn').evaluateAll(links => links.map(a => a.href));
    assert.equal(courses.length,6);
    let lessons = 0;
    for (const url of courses) {
      await visit(url);
      const count = await el('#lesson-list button').count();
      for (let i=0;i<count;i++) {
        await click('#toggle-completion');
        if (i+1<count) await click('#next-lesson');
      }
      lessons += count;
      await page.reload();
      assert.match(await text('#course-status'), /Course complete/);
    }
    assert.equal(lessons,20);
    console.log('Completed all lessons. Checking reset across tabs.');
    await other.goto('support.html');
    await other.fill('#message','Second tab draft');
    await other.click('#support-form button[type=submit]');
    await other.reload();
    assert.equal(await other.inputValue('#message'),'Second tab draft');
    await visit('settings.html');
    await click('#reset-demo');
    await page.waitForURL('**/homepage.html');
    try {
      await other.waitForFunction(() => document.querySelector('#message')?.value === '');
    } catch { errors.push('Reset left saved draft visible in another tab'); }
    await other.close();
    assert.equal(await text('.profile-name'),'Demo farmer');
    await visit('loggedInHomepage.html');
    assert(!await el('#results').isVisible());
    await visit(courses[0]);
    assert.match(await text('#course-status'), /^0 of 5/);
    assert.deepEqual(errors,[]);
    console.log('Six courses, 20 lessons and demo reset passed');
  } finally {
    await browser?.close();
    server.close();
  }
}
test().catch(error => {console.error(error); process.exitCode = 1;});
