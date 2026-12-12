import { shops } from '../src/market/catalog.ts';
import { route, originForQuestion } from '../src/market/navigation.ts';
import { Problem } from './ledger.mjs';

const normalize=text=>text.toLowerCase().replace(/[\s·＆&-]/g,'');
const named=(text,place)=>normalize(text).includes(normalize(place.name))||
  (place.name.match(/^[a-zA-Z]{3,}/)?.[0] && normalize(text).includes(place.name.match(/^[a-zA-Z]+/)[0].toLowerCase()));
const groups=[
  [/奶茶|果茶|烧仙草/,['shuyi','yidian']], [/咖啡|拿铁|美式|coffee/i,['azaz','manner']],
  [/火锅|涮肉/,['hotpot']], [/面馆|面食|面条|吃面|碗面|烩面|刀削面/,['noodle']], [/炸鸡|鸡排/,['chicken']],
  [/夜市|夜宵|夜游|市集/,['market','melody']], [/小吃|垫肚子/,['market','chicken','noodle']],
  [/零食|便利店|矿泉水|买水|补给/,['seven','childhood']], [/酒吧|小酌|喝酒|听歌/,['melody']],
  [/手机|贴膜|数码/,['aura']], [/书店|读书|明信片|看书|文创|安静/,['book']],
  [/纪念|伴手礼|礼物|礼品|送人|特产/,['book','flower','miniso','childhood']],
  [/拍照|自拍|打卡|写真/,['photo','childhood','book']], [/亲子|孩子|带娃|小朋友/,['childhood','book','puzzle']],
  [/拼装|手工|手作|模型/,['puzzle']], [/游戏|沉浸|虚拟|VR/i,['xr']],
  [/聚餐|晚餐|午餐|正餐|午饭|晚饭|主食|吃饭/,['hotpot','noodle']],
];
const categories=[[/吃|餐|饭|饿|美食|快餐/,'餐饮'],[/喝|饮|解渴|下午茶/,'茶饮'],[/逛|购物|买|好店/,'购物'],[/体验|玩|娱乐/,'体验']];
const matched=(q,stores)=>{
  const direct=stores.filter(s=>named(q,s));
  if (direct.length)return direct;
  const ids=groups.find(([re])=>re.test(q))?.[1];
  if(ids)return stores.filter(s=>ids.includes(s.id));
  const category=categories.find(([re])=>re.test(q))?.[1];
  if(category)return stores.filter(s=>s.category===category);
  return stores.filter(s=>s.tags.some(t=>q.includes(t)));
};
function localGuide(q,start,stores,history,state) {
  const say=(answer,items=[])=>({answer,shopIds:items.map(s=>s.id),source:'local'});
  if(/核销|领.*怎么用|券怎么|怎么领|在哪领|如何领|券包|优惠码/.test(q))
    return say('点店铺里的「领券」，到店后在「我的券包」打开六位券码，给对应商家核销。每人每活动限领一张，核销后不能再用。这里的券用于演示。');
  if(/我的.*券|领过|已领|剩几张/.test(q)) {
    const owned=state.tickets.filter(t=>!t.redeemed).map(t=>state.offers.find(o=>o.id===t.offerId));
    const picked=stores.filter(s=>owned.some(o=>o.shopId===s.id));
    return say(owned.length?'你还有 '+owned.length+' 张可用的券。'+owned.map(o=>stores.find(s=>s.id===o.shopId).name+' · '+o.title).join('，')+'。在券包出示即可。':'目前没有待用的券。点「领优惠」看看今天的活动吧。',picked.slice(0,3));
  }
  if(/地铁|停车|厕所|洗手间|卫生间|服务中心/.test(q)) {
    if(/地铁/.test(q))return say('导览牌标有地铁 5 号线沙口路站 C、D 出口，南门靠黄河路一侧。请按现场标识进出。');
    if(/停车/.test(q))return say('实拍图在西一门内侧、北侧和东侧标了停车区域。没有实时车位，建议先看入口处的余位提示。');
    if(/服务中心/.test(q))return say('游客服务中心在导览牌西二门内侧，中一路西端附近。');
    return say('导览牌上西三门往南、北门往东和朱雀市集西侧均有卫生间标识，请按现场指示寻找。');
  }
  const previous=history.filter(m=>m.role==='user').at(-1)?.content;
  const lastReply=history.filter(m=>m.role==='assistant').at(-1)?.content??'';
  const zone=shops.find(s=>q.includes(s.zone))?.zone;
  const wantsCoupon=/优惠|福利|减免|折扣|打折|领券|有券|活动|满减/.test(q);
  const closest=/附近|最近|近点|周边|顺路|离我近/.test(q);
  const cheap=/便宜|实惠|省钱|划算|平价/.test(q);
  const nav=/怎么走|多远|几分钟|路线|带我去|在哪里|导航|怎么去|在哪儿|怎么到/.test(q);
  const price=q.match(/(?:预算|人均|不超过|最多|限价|[￥¥])\s*(\d+)|([0-9]+)\s*(?:元|块)/);
  const total=Number(price?.[1]??price?.[2]??Infinity);
  const party=q.match(/(\d+|两|二|三|四|五|六)(?:个)?[人位]/)?.[1];
  const share=party&& !/人均|每人/.test(q) ? Number(({两:2,二:2,三:3,四:4,五:5,六:6})[party]??party)||1:1;
  const max=total/share;
  const remaining=q.match(/(\d+)\s*分钟/);
  let results=matched(q,stores);
  if(nav && results.length>1 && q.includes(start.name))results=results.filter(s=>s.id!==start.id);
  const single=results.length===1;
  if(!results.length && previous && /那|它|这家|还有|便宜|优惠|多久|哪家|怎么走|第二|第一|第三|近点|几分钟/.test(q)) {
    const prior=stores.filter(s=>named(lastReply,s)).sort((a,b)=>lastReply.indexOf(a.name)-lastReply.indexOf(b.name));
    const n=q.includes('第二')?1:q.includes('第三')?2:0;
    results=(nav||/这家|它|第[一二三]/.test(q))&&prior[n] ? [prior[n]] : matched(previous,stores);
  }
  if(!results.length && !zone && !wantsCoupon && !price && !cheap && !closest && !remaining &&
    !/排队|推荐|随便|人少|分流|等位|人多|人流|不挤/.test(q)) {
    return say('我能查园内样本店、步行路线、排队和可领的券。试试问「两人 80 元吃什么」或「从西二门去猫的天空之城怎么走」。具体菜品、库存和营业时间请向店内确认。');
  }
  if(!results.length)results=stores;
  if(zone)results=results.filter(s=>s.zone===zone);
  if(/营业|几点|关门|开门|开着|过敏|素食|清真|忌口|无障碍|菜单|预订|预定/.test(q))
    return say('暂时没有门店确认的营业时间、菜单或预约信息。可在下方查看位置，出发前请向门店核实。',results.slice(0,2));
  if(nav && results.length===1) {
    const s=results[0],path=route(start.id,s.id);
    return say(start.id===s.id?'你选的出发点就是目的地。':
      '从'+start.name+'到'+s.name+'约 '+path.meters+' 米，步行约 '+s.minutes+' 分钟。'+path.steps.slice(0,2).join('，')+'。点下方门店查看完整步行路线。'+(s.id==='puzzle'?'该店位置待核，仅作示意。':''),[s]);
  }
  const eligible=results.filter(s=>s.price<=max && (!wantsCoupon||s.coupons.length) &&
    (!remaining||s.minutes+s.wait<=Number(remaining[1])));
  if(!eligible.length) {
    if(wantsCoupon && !results.some(s=>s.coupons.length))return say('这些店暂时没有可新领的优惠，已领取的券仍可在「我的券包」查看。',results.slice(0,2));
    return say('按这个预算或时间暂时找不到匹配的店。可以放宽一点条件，或告诉我出发点和想吃的品类。');
  }
  const score=s=>cheap?s.price:closest?s.meters:s.minutes+s.wait;
  eligible.sort((a,b)=>wantsCoupon&&!single?b.latest-a.latest||score(a)-score(b):score(a)-score(b));
  const picks=eligible.slice(0,3);
  const parts=picks.map(s=>s.name+'（'+s.zone+'），人均约 '+s.price+' 元，步行 '+s.minutes+' 分钟，'+
    (s.wait?'等位约 '+s.wait+' 分钟':'无需等位')+(s.coupons.length?'，可领「'+s.coupons[0]+'」':'')+'。');
  const head=single?picks[0].description+' ':wantsCoupon?'这些店还有可领的券。':
    cheap?'按模拟人均从低到高看，':closest?'从'+start.name+'出发，按步行距离推荐。':
    '从'+start.name+'出发，先看步行和等位合计较短的店。';
  let tail='';
  if(picks.length===1 && picks[0].wait>=10 && !wantsCoupon) {
    const current=picks[0];
    const alt=stores.filter(s=>s.category===current.category && s.id!==current.id && s.price<=max &&
      (s.category==='餐饮'||s.tags.some(t=>current.tags.includes(t) && t!=='外带')))
      .sort((a,b)=>a.minutes+a.wait-b.minutes-b.wait)[0];
    if(alt) {
      const saved=current.minutes+current.wait-alt.minutes-alt.wait;
      if(saved>0){tail='如果愿意换一家，同类的'+alt.name+'连走路带排队约省 '+saved+' 分钟。';picks.push(alt);}
    }
  }
  return say(head+parts.join('\n')+tail,picks);
}
export async function answerQuestion({question,origin,history=[]},state) {
  if(typeof question!=='string'||!question.trim()||question.length>500)throw new Problem('请输入 1 到 500 个字');
  const q=question.trim();
  const context=(Array.isArray(history)?history:[]).slice(-6)
    .filter(m=>['user','assistant'].includes(m?.role)&&typeof m.content==='string')
    .map(({role,content})=>({role,content:content.slice(0,600)}));
  const start=originForQuestion(q,origin);
  const stores=shops.map(shop=>{
    const {minutes,meters}=route(start.id,shop.id);
    const active=state.offers.filter(o=>o.shopId===shop.id&&o.active&&o.claimed<o.limit&&!state.tickets.some(t=>t.offerId===o.id));
    return {...shop,minutes,meters,coupons:active.map(o=>o.title),latest:active[0]?.createdAt??0};
  });
  const local=localGuide(q,start,stores,context,state);
  const {MARKET_AI_URL:url,MARKET_AI_KEY:key,MARKET_AI_MODEL:model}=process.env;
  if(!url||!model||/我的.*券|券码|核销|已领/.test(q))return local;
  try {
    const info=stores.map(({id,name,zone,tags,price,wait,meters,minutes,coupons})=>({id,name,zone,tags,price,wait,meters,minutes,coupons}));
    const instruction='你是郑州记忆油化厂的游客向导。只回答园内消费和游览。请用简体中文，根据给定商店、实拍分区和模拟数据，结合问题与上下文推荐，比较步行和等位的总时间。不要捏造商户、菜品、营业时间、库存或真实优惠。酷拼的位置未核实。不得声称已经代领、支付或预约。给出一个 JSON 对象，answer 为 180 字内纯文本，shopIds 为推荐顺序中至多 3 个店 id 的数组。起点为'+start.name+'。每条记录含模拟人均元、排队分钟、步行米数与分钟、可领券。'+JSON.stringify(info);
    const response=await fetch(url,{
      method:'POST',signal:AbortSignal.timeout(10500),
      headers:{'Content-Type':'application/json',...(key?{Authorization:'Bearer '+key}:{})},
      body:JSON.stringify({model,temperature:.25,max_tokens:550,messages:[
        {role:'system',content:instruction},...context,{role:'user',content:q}
      ]})
    });
    if(!response.ok)return local;
    const raw=(await response.json()).choices[0].message.content;
    const data=JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/gi,''));
    if(typeof data.answer!=='string'||!data.answer.trim()||!Array.isArray(data.shopIds)||
      !data.shopIds.every(id=>shops.some(s=>s.id===id)))return local;
    return {answer:data.answer.slice(0,600),shopIds:[...new Set(data.shopIds)].slice(0,3),source:'ai'};
  } catch { return local; }
}
