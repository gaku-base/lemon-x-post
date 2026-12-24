/* X・Instagram別の投稿文生成。X公式 weightedLength は最大270（安全余白10）。 */
const POST_X_TARGET_MAX=250;
const POST_X_HARD_MAX=270;

function xPostWeightedLength(text){
  return window.twitterText.parseTweet(String(text||'')).weightedLength;
}

function compactReservationForX(text){
  const firstLine=String(text||'').split('\n')[0];
  return firstLine
    .replace(/午前・午後ともにご案内できるお時間が残りわずかとなっております/g,'午前・午後ともに残りわずかです')
    .replace(/午前・午後ともに、まだご案内できるお時間がございます/g,'午前・午後ともに空きがございます')
    .replace(/午前・午後ともに、比較的ゆったりとご案内できます/g,'午前・午後ともに比較的ゆったりご案内できます')
    .replace(/ご案内できるお時間が残りわずかとなっております/g,'空きが残りわずかです')
    .replace(/まだご案内できるお時間がございます/g,'まだ空きがございます')
    .replace(/比較的ゆったりとご利用いただけます/g,'比較的ゆったりご利用いただけます')
    .replace(/比較的ゆったりとご案内できます/g,'比較的ゆったりご案内できます')
    .replace(/満席となっております/g,'満席です')
    .replace(/ご案内しております/g,'ご案内します')
    .trim();
}

function joinPostParts(parts){
  const lines=[];
  for(const part of parts){
    if(part===null||part===undefined)continue;
    const text=String(part).trim();
    if(!text)continue;
    if(lines.length&&lines[lines.length-1]!=='')lines.push('');
    lines.push(text);
  }
  return lines.join('\n').replace(/\n{3,}/g,'\n\n').trim();
}

function updateXPostCharacterCount(){
  const text=currentPostText();
  const weightedLength=xPostWeightedLength(text);
  const counter=$('charCount');
  let note='';

  if(weightedLength<=POST_X_TARGET_MAX)note='';
  else if(weightedLength<=POST_X_HARD_MAX)note='上限に近い';
  else note=`${weightedLength-POST_X_HARD_MAX}オーバー・要編集`;
  counter.textContent=`Xカウント ${weightedLength} / ${POST_X_HARD_MAX}${note?'（'+note+'）':''}`;
  counter.setAttribute('aria-label',`X公式カウント ${weightedLength}、最大${POST_X_HARD_MAX}`);
  counter.classList.toggle('is-near-limit',weightedLength>POST_X_TARGET_MAX&&weightedLength<=POST_X_HARD_MAX);
  counter.classList.toggle('is-over-limit',weightedLength>POST_X_HARD_MAX);

  const empty=!text.trim();
  $('copy').disabled=empty;
  $('openX').disabled=empty||weightedLength>POST_X_HARD_MAX;
}

// Platform-specific writing rules based on the shop's actual posts (2026-12).
// No generation API, guessed ingredients/hours, posting or scheduling.
function styleEmoji(symbol,level='normal'){
  if(emojiMode==='none')return '';
  if(emojiMode==='few'&&level!=='key')return '';
  if(emojiMode==='auto'&&activePostPlatform==='x'&&level!=='key')return '';
  return symbol;
}
function shopMenuGroups(){
  const selected=selectedMenus();
  return [
    {key:'bread',title:'パンメニュー',emoji:'🍞',items:selected.bread||[]},
    {key:'dessert',title:'デザート',emoji:'🍮',items:selected.dessert||[]},
    {key:'ice',title:'かき氷',emoji:'🍧',items:selected.ice||[]},
    {key:'other',title:'その他・限定メニュー',emoji:'⭐︎',items:selected.other||[]}
  ].filter(g=>g.items.length);
}
function hasKnownMenuDate(ctx){
  return !(ctx.menuClosed&&!ctx.nextBusiness);
}
function learnedWeatherLine(ctx,forX){
  const mode=$('weatherMode').value;
  if(mode==='none'||ctx.holidayMode)return '';
  if(mode==='auto'&&(!weatherForecast||weatherForecast.date!==weatherTargetDate()))return '';
  const label=menuTargetLabel(ctx);
  const prefix=label==='本日'?'今日は':label+'は';
  let kind=mode==='auto'?weatherKind(weatherForecast):mode;
  if(mode==='auto'&&forX&&!['rain','veryhot','hot'].includes(kind))return '';
  const lines={
    rain:prefix+'雨の予報ですね'+styleEmoji('☂️')+'。お足元にお気を付け下さいね。',
    sunny:prefix+'穏やかなお天気になりそうですね'+styleEmoji('☀️')+'。',
    cloudy:prefix+'曇り空の予報ですね。',
    cool:prefix+'過ごしやすいお天気になりそうですね。',
    hot:prefix+'気温が上がりそうですね。',
    veryhot:prefix+'厳しい暑さの予報です。'
  };
  if(mode==='auto'&&[71,73,75,77,85,86].includes(weatherForecast.weatherCode))
    return prefix+'雪の予報です。お気を付け下さいね。';
  if(mode==='auto'&&[95,96,99].includes(weatherForecast.weatherCode))
    return prefix+'雷雨の予報です。お気を付け下さいね。';
  return lines[kind]||'';
}
function compactLearnedReservation(text){
  const [first,...rest]=String(text||'').split('\n');
  return [compactReservationForX(first),...rest].join('\n');
}
function learnedXPostParts(ctx,groups,limited,reservationLines){
  const date=formatDate(ctx.holidayMode?ctx.postDate:ctx.effectiveMenuDate,true);
  const intro=buildHolidayIntroduction(ctx);
  const label=menuTargetLabel(ctx);
  const unknown=!hasKnownMenuDate(ctx);
  const menu=unknown||!groups.length?'':groups.map(g=>g.key==='ice'?'かき氷（'+g.items.join('、')+'）':g.items.join('、')).join('、');
  const menuLine=menu?(label+'のご用意予定'+styleEmoji('❣️','key')+'\n'+menu):'';
  const quantity=limited; // User-entered facts must not be cropped or reworded.
  const compact=reservationLines.map(compactLearnedReservation);
  const brief=compact.map(line=>line.split('\n')[0]);
  const weather=learnedWeatherLine(ctx,true);
  const closing=ctx.holidayMode?'':('よろしくお願いします'+styleEmoji('🍋')+'。');
  const variants=[
    {parts:[date,...intro,menuLine,quantity,compact.join('\n'),weather,closing],shortened:false},
    {parts:[date,...intro,menuLine,quantity,compact.join('\n'),weather],shortened:true},
    {parts:[date,...intro,menuLine,quantity,compact.join('\n')],shortened:true},
    {parts:[date,...intro,menuLine,quantity,brief.join('\n')],shortened:true,slotsOmitted:brief.some((line,i)=>line!==compact[i])}
  ];
  for(const item of variants){
    const text=joinPostParts(item.parts);
    if(xPostWeightedLength(text)<=POST_X_HARD_MAX)return {...item,text};
  }
  // Keep dates, menu names, stock notes and reservation status intact; don't silently
  // truncate an important part or invent a shortened message.
  return {text:joinPostParts(variants.at(-1).parts),shortened:true,slotsOmitted:variants.at(-1).slotsOmitted,needsEdit:true};
}
function generateXPost(options={}){
  if(postTextEdited&&options?.force!==true)return;
  const ctx=getPostContext();
  const result=learnedXPostParts(ctx,shopMenuGroups(),$('limitedInfo').value.trim(),buildReservationLines());
  $('preview').value=result.text;
  postTextEdited=false;
  updateXPostCharacterCount();
  const time=new Date().toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'});
  $('generatedAt').textContent=`更新 ${time}／X用${result.needsEdit?'・長いため短く編集して下さい':result.slotsOmitted?'・空き時間の詳細を省略':''}`;
}
function instagramHashtags(groups){
  const tags=['#和洋喫茶レモンの木','#喫茶店','#津市'];
  if(groups.some(g=>g.key==='ice'))tags.push('#かき氷');
  if(groups.some(g=>g.key==='bread'&&g.items.some(name=>/サンド/.test(name))))tags.push('#サンドイッチ');
  if(groups.some(g=>g.key==='dessert'))tags.push('#津市カフェ');
  for(const t of ['#津市カフェ','#三重カフェ'])if(!tags.includes(t))tags.push(t);
  return tags.slice(0,5).join('\n');
}
function instagramMenuSections(groups,ctx){
  if(!hasKnownMenuDate(ctx)||!groups.length)return '';
  const label=menuTargetLabel(ctx);
  const blocks=groups.map(g=>{
    const heading=[styleEmoji(g.emoji,'key'),g.title].filter(Boolean).join(' ');
    return heading+'\n'+g.items.map(name=>'・'+name).join('\n');
  });
  return label+'のご用意予定です。\n\n'+blocks.join('\n\n');
}
function generateInstagramPost(options={}){
  if(postTextEdited&&options?.force!==true)return;
  const ctx=getPostContext();
  const groups=shopMenuGroups();
  const date=formatDate(ctx.holidayMode?ctx.postDate:ctx.effectiveMenuDate,true);
  const opening=ctx.holidayMode?'':hasKnownMenuDate(ctx)?menuTargetLabel(ctx)+'のメニューをご案内します。':'';
  const holidayIntro=buildHolidayIntroduction(ctx);
  const season=learnedWeatherLine(ctx,false);
  const reservation=buildReservationLines();
  const limited=$('limitedInfo').value.trim();
  const menu=instagramMenuSections(groups,ctx);
  const reservationHeading=styleEmoji('📞','key')+' ご予約状況';
  const note=styleEmoji('👉','key')+'ご予約方法や営業日はホームページ・LINEをご参考下さいね。';
  const closing=ctx.holidayMode?(ctx.nextBusiness?'次回のご利用をお待ちしております。':''):
    'おひとり様でも、ご家族やお友達とでも。\nゆっくり喫茶時間をお楽しみ下さいませ'+styleEmoji('☕️','key')+'\nご利用をお待ちしております'+styleEmoji('🍋','key');
  const parts=[
    '津市の和洋喫茶レモンの木です。',
    (ctx.holidayMode?'':('【'+date+'のお知らせ】')),
    ...holidayIntro,
    season,
    opening,
    menu,
    limited,
    reservation.length?reservationHeading.trim()+'\n'+reservation.join('\n'):'',
    '【ご予約優先】での営業です。\n'+note,
    closing,
    '和洋喫茶レモンの木',
    instagramHashtags(hasKnownMenuDate(ctx)?groups:[])
  ];
  $('preview').value=joinPostParts(parts);
  postTextEdited=false;
  updateInstagramCharacterCount();
  const time=new Date().toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'});
  $('generatedAt').textContent=`更新 ${time}／Instagram用`;
}

function updateInstagramCharacterCount(){
  const text=currentPostText();
  const length=[...text].length;
  const counter=$('charCount');
  counter.textContent=`Instagram文字数 ${length} / 2,200`;
  counter.setAttribute('aria-label',`Instagram文字数 ${length} / 2200`);
  counter.classList.toggle('is-near-limit',length>=1800&&length<=2200);
  counter.classList.toggle('is-over-limit',length>2200);
  const empty=!text.trim();
  $('copy').disabled=empty;
  $('openX').disabled=empty;
}

function updatePostCharacterCount(){
  if(activePostPlatform==='instagram')updateInstagramCharacterCount();
  else updateXPostCharacterCount();
}

function generatePost(options={}){
  if(activePostPlatform==='instagram')generateInstagramPost(options);
  else generateXPost(options);
}

