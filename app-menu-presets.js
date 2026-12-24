/* Verified past posts from the shop's own official Instagram. No live stock/calendar claims. */
const menuPresets=[
 {id:'pudding',cat:'dessert',name:'プリンアラモード',aliases:['プリンアラモードセット'],photo:'menu-photo-pudding.jpg',source:'https://www.instagram.com/p/DftvsKHytaQ/',short:'プリンと手作りアイス、季節のフルーツを舟形の器に。',description:'昔ながらの舟形の器にプリンと手作りアイス。季節のフルーツと一緒にお楽しみ下さいませ。',shortAlternatives:["舟形の器にプリン、手作りアイスと季節のフルーツ。", "舟形の器で、プリン・手作りアイス・季節のフルーツを。"],descriptionAlternatives:["プリンと手作りアイスを舟形の器に盛り付けています。季節のフルーツとともにどうぞ。", "喫茶店らしい舟形の器で味わうプリンアラモード。手作りアイスと季節のフルーツも一緒に。"],photoNote:'以前のリール表紙。フルーツは季節により変わります。'},
 {id:'matcha',cat:'ice',name:'粉雪氷【抹茶ホワイトベリー】',aliases:['抹茶ホワイトベリー','粉雪氷No.1【抹茶ホワイトベリー】','粉雪氷No.1 抹茶ホワイトベリー'],photo:'menu-photo-matcha.jpg',source:'https://www.instagram.com/p/DgxEEK1SOLd/',short:'抹茶ミルクとホワイトチョコクリーム、ベリーの酸味。',description:'抹茶ミルクにホワイトチョコクリーム。メレンゲの食感とベリーの酸味もお楽しみ下さいませ。',shortAlternatives:["抹茶ミルクにホワイトチョコクリームとベリー。", "抹茶ミルクとホワイトチョコクリームにベリーを合わせて。"],descriptionAlternatives:["抹茶ミルクとホワイトチョコクリームに、サクサクのメレンゲとベリーの酸味を合わせました。", "抹茶ミルクのほろ苦さにホワイトチョコクリーム。メレンゲとベリーの味わいもお楽しみ下さい。"],photoNote:'冬の投稿写真。星形の飾りは時期により異なります。'},
 {id:'marron',cat:'ice',name:'マロンドネージュ（雪のケーキ）',aliases:['マロンドネージュ','雪のケーキ【マロンドネージュ】','雪のケーキ'],photo:'menu-photo-marron.jpg',source:'https://www.instagram.com/p/Df9XExuyfO8/',short:'栗とミルクに雪のようなメレンゲを添えて。',description:'栗とミルクをメインに、雪のようなメレンゲを添えた、ケーキのようなかき氷です。',shortAlternatives:["栗とミルクにメレンゲを添えたケーキ風のかき氷。", "栗とミルク、雪を思わせるメレンゲ。"],descriptionAlternatives:["栗とミルクを合わせて、メレンゲを雪のように添えています。ケーキ風のかき氷です。", "ケーキのような形をかき氷で。栗とミルク、雪を思わせるメレンゲをお楽しみ下さいませ。"],photoNote:'季節限定商品の過去写真。提供日は確認してください。'},
 {id:'lunchbox',cat:'other',name:'ランチボックス',aliases:[],photo:'menu-photo-lunchbox.jpg',source:'https://www.instagram.com/p/DfV-9ucSWP7/',short:'サンドイッチとロールケーキの詰め合わせ。',description:'サンドイッチとロールケーキの詰め合わせです。おうちでのお昼ごはんやお出かけのおともに。内容は今回の案内をご確認下さい。',shortAlternatives:["サンドイッチとロールケーキをひと箱に。", "ロールケーキとサンドイッチのセット。"],descriptionAlternatives:["サンドイッチとロールケーキをひと箱に。お出かけにも、おうちのランチにも。今回の内容をご確認下さい。", "いつものお店のメニューとは少し違った詰め合わせ。サンドイッチとロールケーキの内容は今回のご案内をご参考下さい。"],photoNote:'過去の作例。今回の内容・価格・販売日は入力してください。'}
];
// Names and spot descriptions are independent. Descriptions are never selected by default.
const extraPresetSelected=new Set(),introPresetSelected=new Set();
const presetForName=name=>menuPresets.find(p=>p.name===String(name).trim()||p.aliases.includes(String(name).trim()));
const hasIntro=p=>!!(p&&(p.short||p.description));
const normalMenuInputs=()=>[...document.querySelectorAll('#menuArea .chip input[type=checkbox]')];
function mergePresetSelections(groups){
  const unique=new Set();
  for(const [cat,names] of Object.entries(groups)){
    groups[cat]=names.filter(name=>{const id=presetForName(name)?.id;if(!id)return true;if(unique.has(id))return false;unique.add(id);return true});
  }
  for(const id of extraPresetSelected){
    const p=menuPresets.find(x=>x.id===id);if(p&&!unique.has(id)){(groups[p.cat]??=[]).push(p.name);unique.add(id)}
  }
  return groups;
}
function namedPresets(groups=selectedMenus()){
  const result=[],seen=new Set();
  for(const names of Object.values(groups))for(const name of names){
    const p=presetForName(name);if(p&&!seen.has(p.id)){result.push(p);seen.add(p.id)}
  }
  return result;
}
function selectedMenuPresets(groups=selectedMenus()){
  return namedPresets(groups).filter(p=>hasIntro(p)&&introPresetSelected.has(p.id));
}
function hasSelectedIntro(name){
  const p=presetForName(name);return hasIntro(p)&&introPresetSelected.has(p.id);
}
function toggleMenuPreset(id){
  const p=menuPresets.find(x=>x.id===id);if(!p)return;
  if(extraPresetSelected.has(id)){extraPresetSelected.delete(id);introPresetSelected.delete(id)}
  else extraPresetSelected.add(id);
  generatePost();
}
function introControl(name,p,selectName){
  const label=document.createElement('label');label.className='menu-intro-toggle';
  const input=document.createElement('input');input.type='checkbox';input.className='menu-intro-check';
  input.setAttribute('aria-label',name+'の説明を付ける');
  const text=document.createElement('span');label.append(input,text);
  function configure(current){
    const available=hasIntro(current);input.disabled=!available;
    input.dataset.introId=available?current.id:'';
    input.checked=available&&introPresetSelected.has(current.id);
    text.textContent=available?'説明':'説明文なし';
    label.classList.toggle('unavailable',!available);label.classList.toggle('active',input.checked);
    label.title=available?'チェックすると紹介文も投稿文に追加':'紹介文を登録すると選択できます';
  }
  input.addEventListener('change',()=>{
    const id=input.dataset.introId;if(!id)return;
    if(input.checked){selectName(id);introPresetSelected.add(id)}else introPresetSelected.delete(id);
    generatePost();
  });
  label.configureIntro=configure;configure(p);return label;
}
function initMenuPresetPanel(){updateMenuPresetPanel();}
function updateMenuPresetPanel(){
  const area=$('menuPresetArea'),panel=$('menuPresetAssets'),list=$('menuPresetAssetList');if(!area||!panel||!list)return;
  const normal=normalMenuInputs(),visibleIds=new Set();
  for(const input of normal){
    const p=presetForName(input.value);if(p){visibleIds.add(p.id);if(extraPresetSelected.has(p.id)){input.checked=true;extraPresetSelected.delete(p.id)}}
    const chip=input.closest('.chip');let pair=chip.parentElement;
    if(!pair.classList.contains('menu-choice-pair')){
      pair=document.createElement('div');pair.className='menu-choice-pair';chip.before(pair);pair.append(chip);
      pair.append(introControl(input.value,p,()=>{input.checked=true}));
    }
    pair.querySelector('.menu-intro-toggle').configureIntro(p);
  }
  const validIds=new Set(menuPresets.map(p=>p.id));
  for(const id of extraPresetSelected)if(!validIds.has(id))extraPresetSelected.delete(id);
  const named=new Set(namedPresets().map(p=>p.id));
  for(const id of introPresetSelected)if(!named.has(id)||!hasIntro(menuPresets.find(p=>p.id===id)))introPresetSelected.delete(id);
  for(const input of normal){input.closest('.menu-choice-pair').querySelector('.menu-intro-toggle').configureIntro(presetForName(input.value))}
  // Only registered items not already visible among the regular daily menu chips.
  const supplemental=menuPresets.filter(p=>!visibleIds.has(p.id));
  const signature=JSON.stringify(supplemental.map(p=>[p.id,p.name,hasIntro(p)]));
  if(area.dataset.signature!==signature){
    area.dataset.signature=signature;area.replaceChildren();
    for(const p of supplemental){
      const row=document.createElement('div');row.className='menu-choice-pair supplemental-pair';
      const button=document.createElement('button');button.type='button';button.className='menu-preset-button';button.dataset.presetId=p.id;button.setAttribute('aria-pressed','false');
      const name=document.createElement('span');name.textContent=p.name;
      button.append(name);button.addEventListener('click',()=>toggleMenuPreset(p.id));row.append(button,introControl(p.name,p,id=>extraPresetSelected.add(id)));area.append(row);
    }
  }
  area.closest('.preset-menu-details').hidden=!supplemental.length;
  area.querySelectorAll('[data-preset-id]').forEach(b=>{const active=named.has(b.dataset.presetId);b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));b.parentElement.querySelector('.menu-intro-toggle').configureIntro(menuPresets.find(p=>p.id===b.dataset.presetId))});
  const selected=selectedMenuPresets();
  panel.hidden=!selected.length;list.replaceChildren();
  for(const p of selected){
    const card=document.createElement('article');card.className='menu-preset-asset';
    const title=document.createElement('strong');title.textContent=p.name;
    const info=document.createElement('p');info.textContent=activePostPlatform==='instagram'?(p.description||p.short):(p.short||p.description);
    card.append(title,info);list.append(card);
  }
}
