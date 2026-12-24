/* Device-local and opt-in private cloud sync. Only allowlisted data is included. */
(function(){
'use strict';
const C=window.LemonSyncCore;
const K='lemonSyncV1:', assetKey=K+'assets', backupKey=K+'migrationBackup', headKey=K+'head', ownerKey=K+'owner';
const original=structuredClone(menuPresets);
const blankTone=()=>({enabled:true,count:0,roles:{},closing:null,greeting:null,spacing:null});
const json=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key)||'null')??fallback}catch{return fallback}};
let assets=json(assetKey,{}),adapter=null,user=null,busy=false,timer,repeat=false,conflict=null;
let enabled=false,assetDraftDirty=false,lastEditorId="",initPromise=null;
function status(t){$('syncStatus').textContent=t;$('syncBadge').textContent=t.startsWith('同期済み')?t:enabled?'同期確認中・要確認':'端末内保存'}
const key=(cat,name)=>C.encoded(cat)+'/'+C.encoded(name);
function state(){return C.validate({schema:1,menus:C.serializeMenus(load()),assets:json(assetKey,{}),tone:{x:readToneProfile('x'),instagram:readToneProfile('instagram')}},defaults)}
function blank(){return {schema:1,menus:C.serializeMenus(defaults),assets:{},tone:{x:blankTone(),instagram:blankTone()}}}
function stats(s){
  const base=C.serializeMenus(defaults), added=Object.keys(s.menus).reduce((n,cat)=>n+Object.keys(s.menus[cat].items).filter(k=>!Object.hasOwn(base[cat].items,k)).length,0);
  return '追加メニュー '+added+'件／登録紹介文 '+Object.values(s.assets).filter(v=>v.short||v.description).length+'件／文体学習 X '+s.tone.x.count+'件・Instagram '+s.tone.instagram.count+'件';
}
function renderDeviceStats(){
  try{
    $('syncDeviceStats').textContent=(localStorage.getItem(ownerKey)?'この端末の現在の保存内容：':'同期前のこの端末の保存内容：')+stats(state());
    const prior=json(backupKey,null);
    $('syncMigrationStats').textContent=prior?'初回同期前の記録：'+stats(prior):'';
  }catch(e){$('syncDeviceStats').textContent='この端末の登録内容を確認できませんでした。'}
}
function selected(){return new Set([...document.querySelectorAll('#menuArea .chip input:checked')].map(e=>key(e.dataset.cat,e.value)))}
function preserveMenuSelection(old){
  for(const e of document.querySelectorAll('#menuArea .chip input'))e.checked=old.has(key(e.dataset.cat,e.value));
}
function refreshAssets(){
  menuPresets.splice(0,menuPresets.length,...structuredClone(original));
  for(const [id,a] of Object.entries(assets)){
    if(!store[a.cat]?.items.some(x=>x[0]===a.name)&&!original.some(p=>p.cat===a.cat&&p.name===a.name))continue;
    const p=menuPresets.find(x=>x.cat===a.cat&&x.name===a.name);
    if(p){if(a.short)p.short=a.short;if(a.description)p.description=a.description;if(a.short)p.shortAlternatives=[];if(a.description)p.descriptionAlternatives=[]}
    else menuPresets.push({id:'custom:'+id,cat:a.cat,name:a.name,aliases:[],photo:'',source:'',short:a.short||a.description,description:a.description||a.short,shortAlternatives:[],descriptionAlternatives:[],photoNote:'登録紹介文'});
  }
  initMenuPresetPanel();
}
function refreshSelect(){
  if(assetDraftDirty)return;
  const el=$('syncMenuSelect'),prior=el.value;
  const choices=new Map();
  for(const [cat,entry] of Object.entries(store))for(const [name] of entry.items)choices.set(key(cat,name),{cat,name,label:entry.label});
  for(const p of original)choices.set(key(p.cat,p.name),{cat:p.cat,name:p.name,label:store[p.cat].label});
  const add=document.createElement('option');add.value='__new__';add.textContent='＋ 新しいメニューを登録';
  el.replaceChildren(add,...[...choices].map(([id,m])=>{const o=document.createElement('option');o.value=id;o.textContent=m.label+'：'+m.name;return o}));
  if(choices.has(prior)||prior==='__new__')el.value=prior;else el.value='__new__';
  const cat=$('syncNewCat'),previousCat=cat.value;cat.replaceChildren(...Object.entries(store).map(([id,m])=>{const o=document.createElement('option');o.value=id;o.textContent=m.label;return o}));cat.value=previousCat in store?previousCat:'other';
  fillEditor();
}
function fillEditor(){
  const id=$('syncMenuSelect').value,a=assets[id];lastEditorId=id;assetDraftDirty=false;
  const fresh=id==='__new__';$('syncNewFields').hidden=!fresh;$('syncNewName').value='';
  if(fresh){$('syncShort').value='';$('syncDescription').value='';return}
  const [cat,name]=id.split('/').map(decodeURIComponent),p=original.find(x=>x.cat===cat&&x.name===name);
  $('syncShort').value=a?.short??p?.short??'';$('syncDescription').value=a?.description??p?.description??'';
}
async function saveAsset(){
  const choice=$('syncMenuSelect').value;if(!choice)return;
  const fresh=choice==='__new__';
  const [cat,name]=fresh?[$('syncNewCat').value,$('syncNewName').value.trim()]:choice.split('/').map(decodeURIComponent);
  const button=$('syncSaveAsset');button.disabled=true;
  try{
    if(!Object.hasOwn(store,cat)||!name||name.length>120)throw Error('メニュー名を120文字以内で入力してください');
    const latest=load(),currentAssets=json(assetKey,{});
    if(fresh&&(latest[cat].items.some(x=>x[0]===name)||original.some(p=>p.cat===cat&&p.name===name)))throw Error('同じメニューが登録されています。既存メニューを選んで編集してください');
    const id=key(cat,name),short=$('syncShort').value.trim(),description=$('syncDescription').value.trim();
    if(fresh&&!short&&!description)throw Error('紹介文を一つ以上入力してください');
    if(fresh)latest[cat].items.push([name,1]);
    const candidate={...currentAssets,[id]:{cat,name,short,description,photoId:currentAssets[id]?.photoId||''}};
    C.validate({...state(),menus:C.serializeMenus(latest),assets:candidate},defaults);
    const old=selected(),oldMenu=localStorage.getItem('lemonMenuStore'),oldAssets=localStorage.getItem(assetKey);
    try{localStorage.setItem('lemonMenuStore',JSON.stringify(latest));localStorage.setItem(assetKey,JSON.stringify(candidate))}
    catch(e){try{if(oldMenu===null)localStorage.removeItem('lemonMenuStore');else localStorage.setItem('lemonMenuStore',oldMenu);if(oldAssets===null)localStorage.removeItem(assetKey);else localStorage.setItem(assetKey,oldAssets)}catch{}throw e}
    store=latest;assets=candidate;assetDraftDirty=false;
    if(fresh){renderMenus();preserveMenuSelection(old)}
    refreshSelect();$('syncMenuSelect').value=id;fillEditor();refreshAssets();generatePost();
    $('syncAssetStatus').textContent='メニューに登録しました。';status('この端末に登録しました。');changed();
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
  refreshSelect();refreshAssets();generatePost();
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
for(const id of ['syncShort','syncDescription','syncNewCat','syncNewName'])$(id).addEventListener('input',()=>{assetDraftDirty=true});
$('syncCancelAsset').onclick=()=>{fillEditor();changed()};
$('openSyncSettings').onclick=()=>{document.querySelector('[data-section=menu]').open=true;$('syncSettings').open=true;$('syncSettings').scrollIntoView({block:'nearest'});};
$('syncSettings').addEventListener('toggle',()=>{if($('syncSettings').open&&window.LemonSyncCloud.configured&&!adapter){initialize().catch(e=>status('接続準備に失敗：'+e.message))}});
$('syncExport').onclick=()=>{
  const data=JSON.stringify({current:state(),migrationBackup:json(backupKey,null),previous:json(K+'previous',null)},null,2);
  const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='lemon-menu-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
window.LemonSync={changed};
refreshSelect();refreshAssets();renderDeviceStats();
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
  refreshSelect();refreshAssets();renderDeviceStats();generatePost();
});
})();
