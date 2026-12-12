// Start an isolated instance, never publish to the service a user is using.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium } from 'playwright-core';
const tmp=await mkdtemp(join(tmpdir(),'park-2clients-'));
const output=process.env.SHOTS||'/tmp/jinshop-check';
await mkdir(output,{recursive:true});
const proc=spawn(process.execPath,['server/serve.mjs'],{env:{...process.env,PORT:'0',HOST:'127.0.0.1',MARKET_DATA_DIR:tmp,MARKET_AI_URL:''},stdio:['ignore','pipe','inherit']});
let browser;
try {
  const line=await Promise.race([once(proc.stdout,'data'),once(proc,'exit').then(()=>{throw Error('service exited');})]);
  const url=String(line[0]).match(/http:\/\/127\.0\.0\.1:\d+/)[0];
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||chromium.executablePath()});
  const errors=[];
  const open=async(pageName,width=390)=>{
    const p=await browser.newPage({viewport:{width,height:844},locale:'zh-CN'});
    p.setDefaultTimeout(8000);
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(url+'/'+pageName+'.html');
    await p.locator(pageName==='visitor'?'.mini-offer':'.record[data-offer]').first().waitFor();
    return p;
  };
  const [m,v,v2]=await Promise.all([open('merchant',1350),open('visitor'),open('visitor',420)]);
  const button=(scope,name)=>scope.getByRole('button',{name,exact:true});
  const shot=(p,name)=>p.screenshot({path:join(output,name+'.png'),animations:'disabled'});
  await shot(v,'visitor');
  await shot(m,'merchant');
  await button(m,'发布福利').click();
  const fields=m.locator('.fields input');
  await button(m,'满减券').click();
  await fields.nth(0).fill('32');
  await fields.nth(1).fill('7');
  await fields.nth(2).fill('1');
  await shot(m,'new-offer');
  const now=Date.now();
  const [res]=await Promise.all([
    m.waitForResponse(r=>r.url().endsWith('/api/publish')),
    button(m,'确认发布').click(),
    ...[v,v2].map(p=>p.locator('.flash').filter({hasText:'满 32 元 减 7 元'}).waitFor())
  ]);
  assert(res.ok());
  const offer=await res.json();
  console.log('two visitor banners after merchant click (ms)',Date.now()-now);
  await shot(v,'visitor-push');
  await v.locator('.flash button').first().click();
  assert.match(await v.locator('.coupon.highlight').innerText(),/32 元 减 7/);
  await shot(v,'visitor-offer');
  await v.locator('.coupon.highlight .coupon-button').click();
  await v.locator('.receipt').waitFor();
  const code=await v.locator('.receipt strong').innerText();
  assert.match(code,/^\d{6}$/);
  await v2.locator('.flash').waitFor({state:'hidden'});
  const state=async p=>(await p.request.get(url+'/api/state')).json();
  assert.equal((await state(v2)).tickets.length,0);
  assert.equal((await state(m)).offers[0].claimed,1);
  assert.equal((await state(v)).tickets[0].offerId,offer.id);
  await button(v,'去店里').click();
  await button(v,'分步导航').waitFor();
  await shot(v,'visitor-route');
  await button(v,'分步导航').click();
  for(let i=0;i<20 && await button(v,'下一步').count();i++)await button(v,'下一步').click();
  await button(v,'确认到达').click();
  await button(v,'设为新起点').click();
  await button(v,'我的券包').click();
  await button(v,'出示券码').click();
  await button(m,'核销券码').click();
  const input=m.getByRole('textbox',{name:'6 位核销码'});
  await input.fill(code);
  await button(m,'确认核销').click();
  await v.locator('.receipt').getByText('已使用').waitFor();
  await m.locator('.success').waitFor();
  assert.equal((await state(m)).offers[0].redeemed,1);
  await input.fill(code);
  await button(m,'确认核销').click();
  await m.getByRole('alert').filter({hasText:'已核销'}).waitFor();
  await shot(v,'visitor-used');
  await v.reload();
  await button(v,'我的券包').click();
  await button(v,'已核销').click();
  await v.locator('.coupon.used').waitFor();
  await button(v,'AI 向导').click();
  const ask=v.getByLabel('向小油提问');
  await ask.fill('从西二门到猫的天空之城怎么走？');
  await button(v,'发送').click();
  await v.locator('.assistant .bubble').filter({hasText:'从西二门到猫的天空之城'}).waitFor();
  await v.locator('.ai-shop .direction').first().click();
  assert.match(await v.locator('.itinerary').innerText(),/西二门/);
  await button(v,'AI 向导').click();
  await ask.fill('人均 50 元能吃什么？');
  await button(v,'发送').click();
  await v.locator('.assistant .bubble').filter({hasText:'山西面馆'}).waitFor();
  await shot(v,'visitor-guide');
  await button(v,'逛园区').click();
  await button(v,'喝一杯').click();
  await shot(v,'visitor-divert');
  // Browser-only delivery test for the notification handler. No real push subscription
  // or outbound message is used. Actual Web Push transport depends on the provider.
  const session=await v2.context().newCDPSession(v2);
  await v2.context().grantPermissions(['notifications']);
  const ready=new Promise(resolve=>session.on('ServiceWorker.workerRegistrationUpdated',({registrations})=>{
    const r=registrations.find(r=>r.scopeURL===url+'/'&&!r.isDeleted);
    if(r)resolve(r.registrationId);
  }));
  await session.send('ServiceWorker.enable');
  await v2.evaluate(async()=>{await navigator.serviceWorker.register('/market-sw.js');await navigator.serviceWorker.ready;});
  const registrationId=await Promise.race([ready,new Promise(resolve=>setTimeout(()=>resolve(''),3000))]);
  assert(registrationId);
  await session.send('ServiceWorker.deliverPushMessage',{
    origin:url,registrationId,data:JSON.stringify({shop:'猫的天空之城',id:offer.id,title:offer.title})
  });
  await v2.waitForFunction(async()=> (await (await navigator.serviceWorker.ready).getNotifications()).length>0);
  const notification=await v2.evaluate(async()=>{
    const [notice]=await (await navigator.serviceWorker.ready).getNotifications();
    const result=[notice.title,notice.data.url];notice.close();return result;
  });
  assert.deepEqual(notification,['猫的天空之城 · 新福利','/visitor.html?offer='+offer.id]);
  console.log('Local service worker push handler and notification deep link OK');
  // While a returning visitor has no page open, issue two offers. Reopening
  // backfills both and a later withdrawal removes its queued reminder.
  await v2.goto('about:blank');
  const publish=async amount=>(await m.request.post(url+'/api/publish',{data:{
    shopId:'book',kind:'discount',amount,threshold:0,limit:10
  }})).json();
  const older=await publish(7.6), recent=await publish(7.2);
  await v2.goto(url+'/visitor.html');
  await v2.locator('.flash').filter({hasText:recent.title}).waitFor();
  await button(v2,'关闭新优惠').click();
  await v2.locator('.flash').filter({hasText:older.title}).waitFor();
  await m.request.post(url+'/api/stop',{data:{offerId:older.id}});
  await v2.locator('.flash').waitFor({state:'hidden'});
  await v2.goto(url+'/visitor.html?offer='+recent.id);
  await v2.locator('.coupon.highlight').filter({hasText:recent.title}).waitFor();
  assert.equal(await v2.locator('.flash').count(),0);
  console.log('Offer backfill, withdrawal and deep link OK');
  assert.deepEqual(errors,[]);
  console.log('published → notified two independent visitors → highlight → claim → walk → redeem → persistent wallet → AI route OK');
} finally {
  await browser?.close();
  proc.kill();
  await rm(tmp,{recursive:true,force:true});
}
