/* Verified past posts from the shop's own official Instagram. No live stock/calendar claims. */
const menuPresets=[
 {id:'pudding',cat:'dessert',name:'プリンアラモード',aliases:['プリンアラモードセット'],photo:'menu-photo-pudding.jpg',source:'https://www.instagram.com/p/DftvsKHytaQ/',short:'プリンと手作りアイス、季節のフルーツを舟形の器に。',description:'昔ながらの舟形の器にプリンと手作りアイス。季節のフルーツと一緒にお楽しみ下さいませ。',shortAlternatives:["舟形の器にプリン、手作りアイスと季節のフルーツ。", "舟形の器で、プリン・手作りアイス・季節のフルーツを。"],descriptionAlternatives:["プリンと手作りアイスを舟形の器に盛り付けています。季節のフルーツとともにどうぞ。", "喫茶店らしい舟形の器で味わうプリンアラモード。手作りアイスと季節のフルーツも一緒に。"],photoNote:'以前のリール表紙。フルーツは季節により変わります。'},
 {id:'matcha',cat:'ice',name:'粉雪氷【抹茶ホワイトベリー】',aliases:['抹茶ホワイトベリー','粉雪氷No.1【抹茶ホワイトベリー】','粉雪氷No.1 抹茶ホワイトベリー'],photo:'menu-photo-matcha.jpg',source:'https://www.instagram.com/p/DgxEEK1SOLd/',short:'抹茶ミルクとホワイトチョコクリーム、ベリーの酸味。',description:'抹茶ミルクにホワイトチョコクリーム。メレンゲの食感とベリーの酸味もお楽しみ下さいませ。',shortAlternatives:["抹茶ミルクにホワイトチョコクリームとベリー。", "抹茶ミルクとホワイトチョコクリームにベリーを合わせて。"],descriptionAlternatives:["抹茶ミルクとホワイトチョコクリームに、サクサクのメレンゲとベリーの酸味を合わせました。", "抹茶ミルクのほろ苦さにホワイトチョコクリーム。メレンゲとベリーの味わいもお楽しみ下さい。"],photoNote:'冬の投稿写真。星形の飾りは時期により異なります。'},
 {id:'marron',cat:'ice',name:'マロンドネージュ（雪のケーキ）',aliases:['マロンドネージュ','雪のケーキ【マロンドネージュ】','雪のケーキ'],photo:'menu-photo-marron.jpg',source:'https://www.instagram.com/p/Df9XExuyfO8/',short:'栗とミルクに雪のようなメレンゲを添えて。',description:'栗とミルクをメインに、雪のようなメレンゲを添えた、ケーキのようなかき氷です。',shortAlternatives:["栗とミルクにメレンゲを添えたケーキ風のかき氷。", "栗とミルク、雪を思わせるメレンゲ。"],descriptionAlternatives:["栗とミルクを合わせて、メレンゲを雪のように添えています。ケーキ風のかき氷です。", "ケーキのような形をかき氷で。栗とミルク、雪を思わせるメレンゲをお楽しみ下さいませ。"],photoNote:'季節限定商品の過去写真。提供日は確認してください。'},
 {id:'lunchbox',cat:'other',name:'ランチボックス',aliases:[],photo:'menu-photo-lunchbox.jpg',source:'https://www.instagram.com/p/DfV-9ucSWP7/',short:'サンドイッチとロールケーキの詰め合わせ。',description:'サンドイッチとロールケーキの詰め合わせです。おうちでのお昼ごはんやお出かけのおともに。内容は今回の案内をご確認下さい。',shortAlternatives:["サンドイッチとロールケーキをひと箱に。", "ロールケーキとサンドイッチのセット。"],descriptionAlternatives:["サンドイッチとロールケーキをひと箱に。お出かけにも、おうちのランチにも。今回の内容をご確認下さい。", "いつものお店のメニューとは少し違った詰め合わせ。サンドイッチとロールケーキの内容は今回のご案内をご参考下さい。"],photoNote:'過去の作例。今回の内容・価格・販売日は入力してください。'}
];
const extraPresetSelected=new Set();
const presetForName=name=>menuPresets.find(p=>p.name===String(name).trim()||p.aliases.includes(String(name).trim()));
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
function selectedMenuPresets(groups=selectedMenus()){
  const result=[],seen=new Set();
  for(const names of Object.values(groups))for(const name of names){
    const p=presetForName(name);if(p&&!seen.has(p.id)){result.push(p);seen.add(p.id)}
  }
  return result;
}
function toggleMenuPreset(id){
  const preset=menuPresets.find(p=>p.id===id);if(!preset)return;
  const inputs=[...document.querySelectorAll('#menuArea .chips input[type=checkbox]')].filter(e=>presetForName(e.value)?.id===id);
  const selected=selectedMenuPresets().some(p=>p.id===id);
  if(selected){inputs.forEach(e=>e.checked=false);extraPresetSelected.delete(id)}
  else if(inputs.length){inputs[0].checked=true;extraPresetSelected.delete(id)}
  else extraPresetSelected.add(id);
  generatePost();
}
function initMenuPresetPanel(){
  const area=$('menuPresetArea');if(!area)return;
  area.replaceChildren();
  for(const p of menuPresets){
    const button=document.createElement('button');button.type='button';button.className='menu-preset-button';button.dataset.presetId=p.id;button.setAttribute('aria-pressed','false');
    const img=document.createElement('img');if(p.photo)img.src=p.photo;img.alt='';img.loading='lazy';
    const name=document.createElement('span');name.textContent=p.name;
    if(p.photo)button.append(img);button.append(name);button.addEventListener('click',()=>toggleMenuPreset(p.id));area.append(button);
  }
  updateMenuPresetPanel();
}
function updateMenuPresetPanel(){
  const area=$('menuPresetArea'),panel=$('menuPresetAssets'),list=$('menuPresetAssetList');if(!area||!panel||!list)return;
  const selected=selectedMenuPresets();const ids=new Set(selected.map(p=>p.id));
  area.querySelectorAll('[data-preset-id]').forEach(b=>{const active=ids.has(b.dataset.presetId);b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))});
  panel.hidden=!selected.length;
  list.replaceChildren();
  for(const p of selected){
    const card=document.createElement('article');card.className='menu-preset-asset';
    const img=document.createElement('img');if(p.photo)img.src=p.photo;img.alt=p.name+'の過去投稿写真';img.loading='lazy';
    const details=document.createElement('div');
    const title=document.createElement('strong');title.textContent=p.name;
    const info=document.createElement('p');info.textContent=p.description;
    const note=document.createElement('small');note.textContent=p.photoNote;
    const links=document.createElement('div');links.className='preset-links';
    const download=document.createElement('a');download.href=p.photo;download.download=p.id+'.jpg';download.textContent='写真を保存';
    const source=document.createElement('a');source.href=p.source;source.target='_blank';source.rel='noopener noreferrer';source.textContent='元投稿';
    if(p.photo)links.append(download);if(p.source)links.append(source);details.append(title,info,note,links);if(p.photo)card.append(img);card.append(details);list.append(card);
  }
}
