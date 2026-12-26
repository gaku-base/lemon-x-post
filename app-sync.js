/* Local-only menu registration. Existing local and cloud records are not deleted. */
(function(){
'use strict';
const original=structuredClone(menuPresets),assetKey='lemonSyncV1:assets';
const readAssets=()=>{try{return JSON.parse(localStorage.getItem(assetKey)||'{}')||{}}catch{return {}}};
const key=(cat,name)=>JSON.stringify([cat,name]);
function selected(){return new Set([...document.querySelectorAll('#menuArea .chip input:checked')].map(e=>key(e.dataset.cat,e.value)))}
function preserve(old){for(const e of document.querySelectorAll('#menuArea .chip input'))e.checked=old.has(key(e.dataset.cat,e.value))}
function refreshAssets(){
  menuPresets.splice(0,menuPresets.length,...structuredClone(original));
  for(const [id,a] of Object.entries(readAssets())){
    if(!a||typeof a.name!=='string'||!store[a.cat]?.items.some(x=>x[0]===a.name))continue;
    if(!menuPresets.some(p=>p.cat===a.cat&&(p.name===a.name||p.aliases.includes(a.name))))menuPresets.push({id:'custom:'+id,cat:a.cat,name:a.name,aliases:[]});
  }
  initMenuPresetPanel();
}
function refresh(){
 const cat=$('syncNewCat'),previous=cat.value;
 cat.replaceChildren(...Object.entries(store).map(([id,m])=>{const o=document.createElement('option');o.value=id;o.textContent=m.label;return o}));
 cat.value=Object.hasOwn(store,previous)?previous:'other';
}
function saveAsset(){
 const cat=$('syncNewCat').value,name=$('syncNewName').value.trim(),button=$('syncSaveAsset'),status=$('syncAssetStatus');button.disabled=true;
 try{
  const latest=load();
  if(!Object.hasOwn(latest,cat)||!name||name.length>120)throw Error('メニュー名を120文字以内で入力してください');
  if(latest[cat].items.some(x=>x[0]===name)||original.some(p=>p.cat===cat&&[p.name,...p.aliases].includes(name)))throw Error('同じメニューが登録されています。');
  const old=selected();old.add(key(cat,name));latest[cat].items.push([name,1]);const count=latest[cat].items.filter(x=>x[1]).length;
  latest[cat].displayCount=Math.max(latest[cat].displayCount,Math.min(30,count));
  localStorage.setItem('lemonMenuStore',JSON.stringify(latest));store=latest;
  $('syncNewName').value='';renderMenus();preserve(old);refresh();refreshAssets();generatePost();
  status.textContent=count>30?'追加しました。表示件数を超える場合はメニュー管理で表示順を調整してください。':'メニューを追加しました。';
 }catch(e){status.textContent='登録できませんでした：'+e.message}finally{button.disabled=false}
}
$('syncSaveAsset').onclick=saveAsset;
$('syncNewName').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();saveAsset()}});
$('syncCancelAsset').onclick=()=>{$('syncNewName').value='';$('syncAssetStatus').textContent=''};
window.LemonLocalMenus={refresh};refresh();refreshAssets();
window.addEventListener('storage',e=>{
 if(!['lemonMenuStore',assetKey,STYLE_STORAGE+'x',STYLE_STORAGE+'instagram'].includes(e.key))return;
 const old=selected();if(e.key==='lemonMenuStore'){store=load();renderMenus();preserve(old);if($('modal').classList.contains('open'))renderManager()}
 if(e.key.startsWith(STYLE_STORAGE))for(const p of ['x','instagram'])styleProfiles[p]=readToneProfile(p);
 refresh();refreshAssets();generatePost();
});
})();
