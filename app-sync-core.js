/* Pure merge/validation for private cross-device sync. No network or credentials. */
(function(root){
'use strict';
const clone=v=>v===undefined?undefined:structuredClone(v);
const own=(o,k)=>o!=null&&Object.hasOwn(o,k);
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const canonical=v=>Array.isArray(v)?v.map(canonical):obj(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
const equal=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const only=(v,allowed)=>obj(v)&&Object.keys(v).every(k=>allowed.includes(k));
const keys=(...values)=>[...new Set(values.flatMap(v=>obj(v)?Object.keys(v):[]))];
const encoded=name=>encodeURIComponent(name);
const cats=['bread','dessert','ice','other'];
function serializeMenus(store){
  return Object.fromEntries(cats.map(cat=>{
    const source=store[cat], items=Object.fromEntries(source.items.map(([name,enabled])=>[encoded(name),{name,enabled:!!enabled}]));
    return [cat,{displayCount:source.displayCount,items,order:source.items.map(([name])=>encoded(name))}];
  }));
}
function restoreMenus(menus,defaults){
  return Object.fromEntries(cats.map(cat=>{
    const source=menus[cat], ordered=[...new Set([...source.order,...Object.keys(source.items)])];
    if(!Number.isInteger(source.displayCount)||source.displayCount<1||source.displayCount>30)throw Error('表示件数が不正です');
    return [cat,{label:defaults[cat].label,displayCount:source.displayCount,items:ordered.filter(k=>own(source.items,k)).map(k=>{
      const v=source.items[k];
      if(typeof v.name!=='string'||v.name.length>120||encoded(v.name)!==k||typeof v.enabled!=='boolean')throw Error('メニューが不正です');
      return [v.name,v.enabled?1:0];
    })}];
  }));
}
function merge(base,local,cloud,prefer=null){
  const conflicts=[];
  function rec(b,l,c,path){
    if(path.at(-1)==='count'&&path[0]==='tone'&&[b,l,c].every(Number.isInteger)&&l>b&&c>b)return Math.min(9999,Math.max(l,c));
    if(equal(l,c))return clone(l);
    if(equal(l,b))return clone(c);
    if(equal(c,b))return clone(l);
    // A deletion vs another device's edit is a real conflict, not silent removal.
    if(path.at(-1)==='count'&&path[0]==='tone'&&[b,l,c].every(Number.isInteger)&&l>=b&&c>=b)return Math.min(9999,Math.max(l,c));
    if(path.at(-1)==='order'&&[b,l,c].every(Array.isArray)){
      const both=b.filter(k=>l.includes(k)&&c.includes(k)), order=x=>x.filter(k=>both.includes(k));
      const localMoved=!equal(order(l),both), cloudMoved=!equal(order(c),both);
      if(!(localMoved&&cloudMoved&&!equal(order(l),order(c))))return [...new Set([...(localMoved?l:c),...(localMoved?c:l)])];
    }
    if(obj(l)&&obj(c)&&(b===undefined||obj(b))){
      const out=Object.create(null);
      for(const k of keys(b,l,c)){
        const v=rec(own(b,k)?b[k]:undefined,own(l,k)?l[k]:undefined,own(c,k)?c[k]:undefined,[...path,k]);
        if(v!==undefined)Object.defineProperty(out,k,{value:v,enumerable:true,writable:true,configurable:true});
      }
      return out;
    }
    conflicts.push(path.join(' / '));
    return clone(prefer==='cloud'?c:l);
  }
  return {value:rec(base,local,cloud,[]),conflicts};
}
function validate(s,defaults){
  if(!only(s,['schema','menus','assets','tone'])||s.schema!==1||!only(s.menus,cats)||!obj(s.assets)||!only(s.tone,['x','instagram']))throw Error('同期データ形式が不正です');
  for(const cat of cats){const v=s.menus[cat];if(!only(v,['displayCount','items','order'])||!obj(v.items)||!Array.isArray(v.order)||!v.order.every(k=>typeof k==='string')||Object.values(v.items).some(item=>!only(item,['name','enabled'])))throw Error('メニューの形式が不正です');}
  restoreMenus(s.menus,defaults);
  if(Object.keys(s.assets).length>500)throw Error('登録画像・紹介文の件数が上限を超えています');
  for(const [id,v] of Object.entries(s.assets)){
    if(!only(v,['cat','name','short','description','photoId'])||!cats.includes(v.cat)||typeof v.name!=='string'||id!==encoded(v.cat)+'/'+encoded(v.name)||v.name.length>120)throw Error('紹介文キーが不正です');
    if(typeof v.short!=='string'||typeof v.description!=='string'||v.short.length>200||v.description.length>1200||typeof v.photoId!=='string'||!(/^$|^[0-9a-f]{64}$/.test(v.photoId)))throw Error('紹介データが不正です');
  }
  for(const p of ['x','instagram']){
    const v=s.tone[p], roles=['xMenu','bread','dessert','ice','other','reserveHeading','reserveNote','weatherRain','weatherSun','closing','greeting','visit'];
    const emoji=['','❣️','🍋','☕️','🍞','🍮','🍧','🏠','👉','📞','☂️','☀️','⭐︎','✨','👍','🥰','😊','😋','♡','🎁','🌲','🍁','🙌','♨️','💛','💦','‼️'];
    const phrase=(x,max)=>x===null||(only(x,['id','period'])&&Number.isInteger(x.id)&&x.id>=0&&x.id<max&&typeof x.period==='boolean');
    if(!only(v,['enabled','count','roles','closing','greeting','spacing'])||typeof v.enabled!=='boolean'||!Number.isInteger(v.count)||v.count<0||v.count>9999||!only(v.roles,roles)||!Object.values(v.roles).every(e=>emoji.includes(e))||!phrase(v.closing,15)||!phrase(v.greeting,4)||![null,'compact','spaced'].includes(v.spacing))throw Error('文体データが不正です');
  }
  const size=new TextEncoder().encode(JSON.stringify(s)).length;
  if(size>400000)throw Error('共有メニュー情報の容量が上限に達しました');
  return s;
}
const api={clone,equal,serializeMenus,restoreMenus,merge,validate,cats,encoded};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.LemonSyncCore=api;
})(typeof globalThis==='undefined'?this:globalThis);
