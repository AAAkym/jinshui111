import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:http';
import {openLedger} from '../server/ledger.mjs';
import {createApi} from '../server/api.mjs';
import {answerQuestion} from '../server/guide.mjs';
import {shops} from '../src/market/catalog.ts';
import {gates,route} from '../src/market/navigation.ts';

function folder(t) {
  const dir=mkdtempSync(join(tmpdir(),'jinshui-tests-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  return dir;
}
const discount={shopId:'childhood',kind:'discount',amount:8.1,threshold:0,limit:2};
test('four districts, photo supplement and 784 routes with matching anchors',()=>{
  const seen=new Set();
  for (const z of ['上国区','崇山区','顺河区','风祖区'])assert.equal(shops.filter(s=>s.zone===z).length,5);
  assert.equal(shops.filter(s=>s.photo).length,4);
  const places=[...shops,...gates];
  assert.equal(places.length,28);
  for(const from of places) {
    assert(!seen.has(from.id));seen.add(from.id);
    for(const to of places) {
      const {points,steps,meters,minutes}=route(from.id,to.id);
      assert.deepEqual(points[0],[from.x,from.y]);
      assert.deepEqual(points.at(-1),[to.x,to.y]);
      assert.equal(points.length,steps.length+1);
      assert.equal(route(to.id,from.id).meters,meters);
      assert.equal(meters===0,from===to);
      assert(Number.isFinite(minutes)&&minutes>=0);
    }
  }
});
test('wallet isolation, persisted inventory, withdrawn campaigns and one-time redemption',t=>{
  const dir=folder(t),db=openLedger(dir);
  for(const error of [{limit:0},{threshold:-1},{amount:10},{amount:8.126},{kind:'other'},{kind:'minus',amount:5,threshold:5},{shopId:'foo'}])
    assert.throws(()=>db.act('publish',{...discount,...error},'m'));
  const o=db.act('publish',discount,'m');
  const claim=who=>db.act('claim',{offerId:o.id},who);
  const ticket=claim('a');
  assert.deepEqual(claim('a'),ticket);
  assert(!JSON.stringify(db.state('b').tickets).includes(ticket.code));
  assert.notEqual(claim('b').code,ticket.code);
  assert.throws(()=>claim('c'),/领完/);
  db.act('stop',{offerId:o.id},'m');
  assert.throws(()=>claim('c'),/下架/);
  const reopened=openLedger(dir);
  const redeem=shopId=>reopened.act('redeem',{shopId,code:ticket.code},'m');
  assert.throws(()=>redeem('book'),/当前门店/);
  redeem('childhood');
  assert.throws(()=>redeem('childhood'),/已核销/);
  assert.equal(reopened.state('a').tickets[0].redeemed,true);
  assert.equal(reopened.state('b').tickets[0].redeemed,false);
  assert.equal(reopened.state('m').offers[0].redeemed,1);
  assert.equal(reopened.state('m').offers[0].claimed,2);
});
test('concurrent claims never oversell a limited release',async t=>{
  const api=createApi(folder(t));
  const server=createServer(api);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const post=(action,body)=>fetch('http://127.0.0.1:'+server.address().port+'/api/'+action,
    {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const offer=await (await post('publish',discount)).json();
  const results=await Promise.all(Array.from({length:14},()=>post('claim',{offerId:offer.id})));
  assert.equal(results.filter(r=>r.ok).length,2);
  assert.equal(results.filter(r=>r.status===400).length,12);
});
test('local guide answers budgets, cafes, gifts, alerts and follow-ups; optional model receives no wallet data',async t=>{
  const ledger=openLedger(folder(t));
  const state=ledger.state('a');
  const old={...process.env};
  t.after(()=>{process.env=old;});
  delete process.env.MARKET_AI_URL;
  delete process.env.MARKET_AI_KEY;
  const ask=(question,history=[])=>answerQuestion({question,origin:'south',history},state);
  assert.deepEqual((await ask('人均 50 元能吃什么？')).shopIds,['noodle','chicken','market']);
  assert.deepEqual((await ask('两人50元能吃什么？')).shopIds,['noodle','chicken']);
  assert.equal((await ask('推荐伴手礼')).shopIds[0],'book');
  assert.equal((await ask('买手机壳')).shopIds[0],'aura');
  assert.equal((await ask('哪里看书')).shopIds[0],'book');
  assert.match((await ask('去酷拼工坊怎么走')).answer,/待核/);
  const coffee=await ask('想喝咖啡，哪家不用久等？');
  assert.equal(coffee.shopIds[0],'azaz');
  const follow=await ask('第二家怎么走？',[{role:'user',content:'想喝咖啡'},{role:'assistant',content:coffee.answer}]);
  assert.deepEqual(follow.shopIds,['manner']);
  assert.match((await ask('书店有券吗')).answer,/8.8 折/);
  const offer=state.offers[0];
  const ticket=ledger.act('claim',{offerId:offer.id},'a');
  let body='', valid=true;
  const llm=createServer(async(req,res)=>{
    for await(const data of req)body+=data;
    res.end(JSON.stringify({choices:[{message:{content:JSON.stringify({answer:'推荐去书店。',shopIds:[valid?'book':'unknown']})}}]}));
  });
  await new Promise(resolve=>llm.listen(0,'127.0.0.1',resolve));
  t.after(()=>llm.close());
  process.env.MARKET_AI_URL='http://127.0.0.1:'+llm.address().port+'/v1/chat/completions';
  process.env.MARKET_AI_MODEL='test';
  const result=await answerQuestion({question:'推荐书店'},ledger.state('a'));
  assert.equal(result.source,'ai');
  assert(!body.includes(ticket.code)&&!body.includes('park_wallet'));
  valid=false;
  assert.equal((await ask('吃饭')).source,'local');
});
