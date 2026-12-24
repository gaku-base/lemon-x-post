/* Device-local and opt-in private cloud sync. Only allowlisted data is included. */
(function(){
'use strict';
const C=window.LemonSyncCore;
const K='lemonSyncV1:', assetKey=K+'assets', backupKey=K+'migrationBackup', headKey=K+'head', ownerKey=K+'owner';
const original=structuredClone(menuPresets);
const blankTone=()=>({enabled:true,count:0,roles:{},closing:null,greeting:null,spacing:null});
const json=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key)||'null')??fallback}catch{return fallback}};
let assets=json(assetKey,{}),adapter=null,user=null,busy=false,timer,repeat=false,photoDb,conflict=null,photoUrls=new Map();
let enabled=false,assetDraftDirty=false,lastEditorId="",initPromise=null;
function status(t){$('syncStatus').textContent=t;$('syncBadge').textContent=t.startsWith('同期済み')?t:enabled?'同期確認中・要確認':'端末内保存'}
const key=(cat,name)=>C.encoded(cat)+'/'+C.encoded(name);
function state(){return C.validate({schema:1,menus:C.serializeMenus(load()),assets:json(assetKey,{}),tone:{x:readToneProfile('x'),instagram:readToneProfile('instagram')}},defaults)}
function blank(){return {schema:1,menus:C.serializeMenus(defaults),assets:{},tone:{x:blankTone(),instagram:blankTone()}}}
function stats(s){
  const base=C.serializeMenus(defaults), added=Object.keys(s.menus).reduce((n,cat)=>n+Object.keys(s.menus[cat].items).filter(k=>!Object.hasOwn(base[cat].items,k)).length,0);
  return '追加メニュー '+added+'件／登録紹介文 '+Object.values(s.assets).filter(v=>v.short||v.description).length+'件／登録写真 '+Object.values(s.assets).filter(v=>v.photoId).length+'件／文体学習 X '+s.tone.x.count+'件・Instagram '+s.tone.instagram.count+'件';
}
function renderDeviceStats(){
  try{
    $('syncDeviceStats').textContent=(localStorage.getItem(ownerKey)?'この端末の現在の保存内容：':'同期前のこの端末の保存内容：')+stats(state());
    const prior=json(backupKey,null);
    $('syncMigrationStats').textContent=prior?'初回同期前の記録：'+stats(prior):'';
  }catch(e){$('syncDeviceStats').textContent='この端末の登録内容を確認できませんでした。'}
}
function db(){
  if(!photoDb)photoDb=new Promise((resolve,reject)=>{
    const q=indexedDB.open('lemon-private-photo-cache-v1',1);
    q.onupgradeneeded=()=>{if(!q.result.objectStoreNames.contains('photos'))q.result.createObjectStore('photos')};
    q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);
  });
  return photoDb;
}
async function cache(id,value){
  const d=await db();
  return new Promise((resolve,reject)=>{
    const tx=d.transaction('photos',value===undefined?'readonly':'readwrite'),s=tx.objectStore('photos');
    const req=value===undefined?s.get(id):s.put(value,id);let result;
    req.onsuccess=()=>{result=req.result};
    tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('写真保存に失敗'));
  });
}
async function hash(s){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(x=>x.toString(16).padStart(2,'0')).join('')}
async function checkedPhoto(id,data){if(typeof data!=='string'||data.length>700000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(data)||await hash(data)!==id)throw Error('写真の整合性を確認できません');return data}
async function imageToJpeg(file){
  if(!file||!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type)||file.size>30*1024*1024)throw Error('30MB以下のJPEG・PNG・WebP・HEIC画像を選択してください');
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();img.src=url;await img.decode();
    const scale=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight)),canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
    const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
    for(const quality of [.86,.76,.64,.5,.35]){
      const data=canvas.toDataURL('image/jpeg',quality);
      if(data.length<=650000)return data;
    }
    throw Error('画像を縮小してから再試行してください');
  }finally{URL.revokeObjectURL(url)}
}
function selected(){return new Set([...document.querySelectorAll('#menuArea input:checked')].map(e=>key(e.dataset.cat,e.value)))}
function preserveMenuSelection(old){
  for(const e of document.querySelectorAll('#menuArea input'))e.checked=old.has(key(e.dataset.cat,e.value));
}
function refreshAssets(){
  menuPresets.splice(0,menuPresets.length,...structuredClone(original));
  for(const [id,a] of Object.entries(assets)){
    if(!store[a.cat]?.items.some(x=>x[0]===a.name)&&!original.some(p=>p.cat===a.cat&&p.name===a.name))continue;
    const p=menuPresets.find(x=>x.cat===a.cat&&x.name===a.name);
    const photo=photoUrls.get(a.photoId)||p?.photo||'';
    if(p){if(a.short)p.short=a.short;if(a.description)p.description=a.description;if(a.short)p.shortAlternatives=[];if(a.description)p.descriptionAlternatives=[];p.photo=photo}
    else menuPresets.push({id:'custom:'+id,cat:a.cat,name:a.name,aliases:[],photo,source:'',short:a.short||a.description,description:a.description||a.short,shortAlternatives:[],descriptionAlternatives:[],photoNote:a.photoId?'登録写真':'登録紹介文'});
  }
  initMenuPresetPanel();
}
async function restorePhotos(){
  const items=Object.values(assets).filter(a=>a.photoId);
  for(const a of items){
    try{let data=await cache(a.photoId);if(!data&&adapter&&user){data=await adapter.getPhoto(a.photoId);if(data){await checkedPhoto(a.photoId,data);await cache(a.photoId,data)}}
      if(data)photoUrls.set(a.photoId,await checkedPhoto(a.photoId,data));
    }catch(e){status('写真の取得待ち。紹介文は端末で使用できます。')}
  }
  refreshAssets();generatePost();
}
function refreshSelect(){
  if(assetDraftDirty)return;
  const el=$('syncMenuSelect'),prior=el.value;
  const choices=new Map();
  for(const [cat,entry] of Object.entries(store))for(const [name] of entry.items)choices.set(key(cat,name),{cat,name,label:entry.label});
  for(const p of original)choices.set(key(p.cat,p.name),{cat:p.cat,name:p.name,label:store[p.cat].label});
  el.replaceChildren(...[...choices].map(([id,m])=>{const o=document.createElement('option');o.value=id;o.textContent=m.label+'：'+m.name;return o}));
  if(choices.has(prior))el.value=prior;
  fillEditor();
}
function fillEditor(){
  const id=$('syncMenuSelect').value,a=assets[id];lastEditorId=id;assetDraftDirty=false;
  const [cat,name]=id.split('/').map(decodeURIComponent),p=original.find(x=>x.cat===cat&&x.name===name);
  $('syncShort').value=a?.short??p?.short??'';$('syncDescription').value=a?.description??p?.description??'';
  $('syncPhoto').value='';$('syncPhotoNote').textContent=a?.photoId?'登録写真あり':p?.photo?'デフォルト写真あり':'写真未登録';
}
async function saveAsset(){
  const id=$('syncMenuSelect').value;if(!id)return;
  const [cat,name]=id.split('/').map(decodeURIComponent);
  const before=assets[id];let photoId=before?.photoId||'';
  const button=$('syncSaveAsset');button.disabled=true;
  try{
    const f=$('syncPhoto').files[0];
    if(f){const data=await imageToJpeg(f);photoId=await hash(data);await cache(photoId,data);photoUrls.set(photoId,data)}
    const candidate={...json(assetKey,{}),[id]:{cat,name,short:$('syncShort').value.trim(),description:$('syncDescription').value.trim(),photoId}};
    C.validate({...state(),assets:candidate},defaults);
    localStorage.setItem(assetKey,JSON.stringify(candidate));assets=candidate;
    fillEditor();refreshAssets();generatePost();$('syncAssetStatus').textContent='メニューに登録しました。';status('この端末に登録しました。');changed();
  }catch(e){$('syncAssetStatus').textContent='登録できませんでした：'+e.message;status('登録できませんでした：'+e.message)}finally{button.disabled=false}
}
function apply(s){
  C.validate(s,defaults);
  const previous=state(), old=selected();
  if(C.equal(previous,s))return;
  // Keep the pre-migration data and a rolling recovery copy. Never delete the input.
  if(!localStorage.getItem(backupKey))localStorage.setItem(backupKey,JSON.stringify(previous));
  localStorage.setItem(K+'previous',JSON.stringify(previous));
  try{
    localStorage.setItem('lemonMenuStore',JSON.stringify(C.restoreMenus(s.menus,defaults)));
    localStorage.setItem(assetKey,JSON.stringify(s.assets));
    for(const p of ['x','instagram'])localStorage.setItem(STYLE_STORAGE+p,JSON.stringify(s.tone[p]));
  }catch(e){
    try{localStorage.setItem('lemonMenuStore',JSON.stringify(C.restoreMenus(previous.menus,defaults)));localStorage.setItem(assetKey,JSON.stringify(previous.assets));for(const p of ['x','instagram'])localStorage.setItem(STYLE_STORAGE+p,JSON.stringify(previous.tone[p]))}catch{}
    throw e;
  }
  store=C.restoreMenus(s.menus,defaults);assets=structuredClone(s.assets);
  for(const p of ['x','instagram'])styleProfiles[p]=readToneProfile(p);
  renderMenus();preserveMenuSelection(old);if($('modal').classList.contains('open'))renderManager();
  refreshSelect();refreshAssets();generatePost();void restorePhotos();
}
async function uploadPhotos(s,cloud){
  const known=new Set(Object.values(cloud.assets).map(a=>a.photoId).filter(Boolean));
  for(const id of new Set(Object.values(s.assets).map(a=>a.photoId).filter(Boolean))){
    if(known.has(id))continue;
    const data=await cache(id);
    if(data)await adapter.putPhoto(id,await checkedPhoto(id,data));
    else {const cloud=await adapter.getPhoto(id);await checkedPhoto(id,cloud);await cache(id,cloud)}
  }
}
function changed(menuChanged=false){
  if(menuChanged)refreshSelect();renderDeviceStats();
  if(!enabled||!user)return;
  clearTimeout(timer);timer=setTimeout(()=>sync(),800);
}
async function sync(prefer=null){
  if(!enabled||!adapter||!user)return;
  if(busy){repeat=true;return}
  // Do not replace forms while the user is editing menu management or asset editor.
  if(assetDraftDirty||$('modal').classList.contains('open')){status('メニュー編集中のため同期を待機しています。');clearTimeout(timer);timer=setTimeout(()=>sync(),2500);return}
  busy=true;let again=false;
  try{
    const owner=localStorage.getItem(ownerKey);
    if(owner&&owner!==user.uid)throw Error('以前のアカウントと異なります。別の端末データを送信しません。');
    const captured=state(), saved=json(headKey,null);
    if(!localStorage.getItem(backupKey)){localStorage.setItem(backupKey,JSON.stringify(captured));renderDeviceStats()}
    const base=saved?.uid===user.uid?saved.state:blank();
    const remote=await adapter.read();
    const cloud=remote?C.validate(JSON.parse(remote.payload),defaults):blank();
    const merge=C.merge(base,captured,cloud,prefer);
    if(merge.conflicts.length&&!prefer){
      conflict=merge.conflicts;$('syncConflictItems').textContent=merge.conflicts.slice(0,8).map(x=>{try{return decodeURIComponent(x)}catch{return x}}).join('、');status('同じ項目が別端末で変更されています。どちらを優先するか選んでください。');$('syncConflict').hidden=false;return;
    }
    C.validate(merge.value,defaults);
    await uploadPhotos(merge.value,cloud);
    if(assetDraftDirty||!C.equal(captured,state())){again=true;return}
    if(!remote||!C.equal(cloud,merge.value)){
      const ok=await adapter.compareWrite(remote?.revision||0,JSON.stringify(merge.value));
      if(!ok){again=true;return}
    }
    if(!user||!enabled)return;
    if(assetDraftDirty){again=true;return}
    const after=state();
    const pending=C.merge(captured,after,merge.value,'local');
    if(pending.conflicts.length)localStorage.setItem(K+'concurrentBackup',JSON.stringify({local:after,cloud:merge.value}));
    apply(pending.value);localStorage.setItem(headKey,JSON.stringify({uid:user.uid,state:merge.value}));localStorage.setItem(ownerKey,user.uid);renderDeviceStats();
    conflict=null;$('syncConflict').hidden=true;
    status('同期済み '+new Date().toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'}));
    if(!C.equal(pending.value,merge.value))again=true;
  }catch(e){status('同期できませんでした。端末データは保持しています。 '+e.message)}
  finally{busy=false;if(again||repeat){repeat=false;clearTimeout(timer);timer=setTimeout(()=>sync(),1000)}}
}
function authChanged(u){
  user=u;enabled=!!u&&localStorage.getItem(K+'enabled')==='1';
  $('syncConnect').hidden=!!u&&enabled;$('syncDisconnect').hidden=!u;$('syncNow').disabled=!enabled;
  if(u&&!enabled)status('ログイン済み。同期を開始するには接続ボタンを押してください。');
  else if(u){status('クラウドを確認中…');setTimeout(()=>sync(),100)}
  else status('未接続（端末内で保存）');
}
async function initialize(){
  if(adapter)return adapter;
  if(!initPromise){$('syncConnect').disabled=true;status('接続を準備しています…');initPromise=window.LemonSyncCloud.connect(authChanged).then(a=>{adapter=a;if(enabled&&user)sync();else status('Googleで接続できます。');return a}).catch(e=>{initPromise=null;throw e}).finally(()=>{$('syncConnect').disabled=false})}
  return initPromise;
}
async function connect(){
  try{
    if(!adapter){await initialize();status('接続準備ができました。もう一度「Googleで接続」を押してください。');return}
    localStorage.setItem(K+'enabled','1');enabled=true;
    if(!user){await adapter.signIn()}else await sync();
  }catch(e){status('接続できませんでした：'+e.message)}
}
$('syncConnect').onclick=connect;
$('syncDisconnect').onclick=async()=>{enabled=false;localStorage.setItem(K+'enabled','0');clearTimeout(timer);await adapter?.signOut();status('同期を停止しました。端末データは保持しています。')};
$('syncNow').onclick=()=>sync();
$('syncPreferLocal').onclick=()=>sync('local');
$('syncPreferCloud').onclick=()=>sync('cloud');
$('syncMenuSelect').onchange=()=>{if(assetDraftDirty&&!confirm('未保存の編集があります。切り替えますか？')){$('syncMenuSelect').value=lastEditorId;return}fillEditor()};$('syncSaveAsset').onclick=saveAsset;
for(const id of ['syncShort','syncDescription','syncPhoto'])$(id).addEventListener('input',()=>{assetDraftDirty=true});
$('syncCancelAsset').onclick=()=>{fillEditor();changed()};
$('openSyncSettings').onclick=()=>{document.querySelector('[data-section=menu]').open=true;$('syncSettings').open=true;$('syncSettings').scrollIntoView({block:'nearest'});};
$('syncSettings').addEventListener('toggle',()=>{if($('syncSettings').open&&window.LemonSyncCloud.configured&&!adapter){initialize().catch(e=>status('接続準備に失敗：'+e.message))}});
$('syncExport').onclick=()=>{
  const data=JSON.stringify({current:state(),migrationBackup:json(backupKey,null),previous:json(K+'previous',null)},null,2);
  const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='lemon-menu-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
window.LemonSync={changed};
refreshSelect();renderDeviceStats();void restorePhotos();
if(window.LemonSyncCloud.configured&&localStorage.getItem(K+'enabled')==='1')initialize().catch(e=>status('クラウドに接続できません：'+e.message));
setInterval(()=>{if(enabled&&!conflict&&document.visibilityState==='visible')sync()},30000);
document.addEventListener('visibilitychange',()=>{if(enabled&&document.visibilityState==='visible'&&!conflict)sync()});
window.addEventListener('online',()=>{if(enabled&&!conflict)sync()});
// A different tab on the same browser shares localStorage. Refresh the view,
// and always build sync snapshots from persisted data, never an obsolete tab.
window.addEventListener('storage',event=>{
  if(!['lemonMenuStore',assetKey,STYLE_STORAGE+'x',STYLE_STORAGE+'instagram'].includes(event.key))return;
  const old=selected();
  if(event.key==='lemonMenuStore'){store=load();renderMenus();preserveMenuSelection(old);if($('modal').classList.contains('open'))renderManager()}
  if(event.key===assetKey)assets=json(assetKey,{});
  if(event.key.startsWith(STYLE_STORAGE))for(const p of ['x','instagram'])styleProfiles[p]=readToneProfile(p);
  refreshSelect();refreshAssets();renderDeviceStats();generatePost();if(event.key===assetKey)void restorePhotos();
});
})();
