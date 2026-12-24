/* X・Instagram別の投稿文生成。X公式 weightedLength は最大270（安全余白10）。 */
const POST_X_TARGET_MAX=250;
const POST_X_HARD_MAX=270;
// A new wording is chosen only by the explicit regenerate button.
// Refreshing reservations or weather and switching tabs do not change the choice.
const postWordingVariant={x:0,instagram:0};
function advancePostWording(platform){postWordingVariant[platform]=(postWordingVariant[platform]+1)%3;}
function wording(platform,choices){return choices[postWordingVariant[platform]%choices.length];}
function wordingNote(platform){return '別案 '+(postWordingVariant[platform]+1)+'/3';}
function naturalHolidayIntro(ctx,platform){
  const intro=buildHolidayIntroduction(ctx);
  if(intro.length<2)return intro;
  const tail=intro[1];
  if(tail==='次回営業日は改めてご案内いたします。'){
    return [intro[0],wording(platform,[tail,'次回の営業日は、改めてお知らせします。','営業日が決まりましたら、ご案内いたします。'])];
  }
  return [intro[0],wording(platform,[tail,tail.replace(/のメニューです。$/,'のメニューをご案内します。'),tail.replace(/のメニューです。$/,'のご用意予定です。')])];
}
function targetReservationLines(ctx){
  const targetDate=formatDate(ctx.effectiveMenuDate,true);
  return buildReservationLines(postWordingVariant[activePostPlatform],activePostPlatform).map(line=>line.startsWith(targetDate+'は')?'当日は'+line.slice(targetDate.length+1):line.startsWith(targetDate+'の')?'当日の'+line.slice(targetDate.length+1):line);
}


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
function styleEmoji(symbol,level='normal',role=null){
  if(emojiMode==='auto'&&role&&styleProfiles[activePostPlatform].enabled&&Object.hasOwn(styleProfiles[activePostPlatform].roles,role))return autoToneEmoji(role,symbol);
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
  const platform=forX?'x':'instagram',label=menuTargetLabel(ctx);
  const prefix=forX?(label==='本日'?'今日は':label==='明日'?'明日は':''):'';
  let kind=mode==='auto'?weatherKind(weatherForecast):mode;
  if(mode==='auto'&&[71,73,75,77,85,86].includes(weatherForecast.weatherCode))kind='snow';
  if(mode==='auto'&&[95,96,99].includes(weatherForecast.weatherCode))kind='thunder';
  if(mode==='auto'&&[45,48].includes(weatherForecast.weatherCode))kind='fog';
  const words={
    rain:forX?['雨の予報です','雨模様になりそうですね','雨が降る予報ですね']:['雨の予報ですね','雨模様になりそうですね','雨が降る予報です'],
    sunny:['穏やかなお天気になりそうですね','晴れの予報ですね','お天気が良さそうですね'],
    cloudy:['曇り空の予報ですね','雲が多めのお天気になりそうですね','曇りがちの予報です'],
    cool:['過ごしやすいお天気になりそうですね','少し涼しくなりそうですね','気温は控えめの予報ですね'],
    hot:['気温が上がりそうですね','暑くなる予報ですね','気温が高くなりそうですね'],
    veryhot:['厳しい暑さの予報です','かなり暑い一日になりそうですね','暑さが厳しくなる予報です'],
    fog:['霧の予報です','霧が出る予報ですね','霧がかかりそうですね'],
    snow:['雪の予報です','雪が降る予報ですね','雪にお気を付け下さい'],
    thunder:['雷雨の予報です','雷を伴う雨の予報ですね','雷雨にお気を付け下さい']
  };
  let phrase=wording(platform,words[kind]||[kind+'の予報です']);
  // Don't call a midwinter forecast "comfortable" or invent warmth.
  // All temperature variants retain the same numerical forecast.
  if(mode==='auto'&&kind==='cool'&&Number.isFinite(weatherForecast.maxTemp)){
    const max=Math.round(weatherForecast.maxTemp);
    phrase=wording(platform,[`最高気温は${max}℃の予報です`,`日中は最高${max}℃の予報ですね`,`最高${max}℃まで上がる予報ですね`]);
  }
  const em=kind==='rain'?styleEmoji('☂️','normal','weatherRain'):kind==='sunny'?styleEmoji('☀️','normal','weatherSun'):'';
  const safety=!forX&&['rain','snow','thunder'].includes(kind)?'\n'+wording(platform,['お足元にお気を付け下さいね。','ご来店の際は、どうぞお気を付け下さいませ。','お越しの際はお気を付けて。']):'';
  return toneSentence(prefix+phrase,em)+safety;
}
function presetWording(p,platform){
  if(!p)return '';
  const short=platform==='x';
  return wording(platform,[short?(p.short||p.description):(p.description||p.short),...(short?p.shortAlternatives||[]:p.descriptionAlternatives||[])]);
}
function compactLearnedReservation(text){
  const [first,...rest]=String(text||'').split('\n');
  return [compactReservationForX(first),...rest].join('\n');
}
function learnedXPostParts(ctx,groups,limited,reservationLines){
  const rawDate=formatDate(ctx.holidayMode?ctx.postDate:ctx.effectiveMenuDate,true);
  const date=wording('x',[rawDate,rawDate+'のお知らせ','【'+rawDate+'のご案内】']);
  const intro=naturalHolidayIntro(ctx,'x');
  const label=menuTargetLabel(ctx);
  const unknown=!hasKnownMenuDate(ctx);
  const menu=unknown||!groups.length?'':groups.map(g=>g.key==='ice'?'かき氷（'+g.items.join('、')+'）':g.items.join('、')).join('、');
  const menuLine=menu?((label==='本日'?'本日の':label==='明日'?'明日の':'') + wording('x',['ご用意予定','ご用意予定のメニュー','メニューのご用意予定'])+styleEmoji('❣️','key','xMenu')+'\n'+menu):'';
  const description=unknown?'':selectedMenuPresets().map(p=>presetWording(p,'x')).join('\n');
  const quantity=limited; // User-entered facts must not be cropped or reworded.
  const compact=reservationLines.map(compactLearnedReservation);
  const brief=compact.map(line=>line.split('\n')[0]);
  const weather=learnedWeatherLine(ctx,true);
  const closing=ctx.holidayMode?'':learnedClosingLine('x',wording('x',['よろしくお願いします','ご来店お待ちしております','よろしくお願いいたします']),styleEmoji('🍋','normal','closing'),true);
  const variants=[
    {parts:[date,...intro,menuLine,quantity,compact.join('\n'),description,weather,closing],shortened:false},
    {parts:[date,...intro,menuLine,quantity,compact.join('\n'),description,weather],shortened:true},
    ...(description?[
      {parts:[date,...intro,menuLine,description,quantity,compact.join('\n')],shortened:true},
      {parts:[date,...intro,menuLine,description,quantity,brief.join('\n')],shortened:true,slotsOmitted:brief.some((line,i)=>line!==compact[i])}
    ]:[
    {parts:[date,...intro,menuLine,quantity,compact.join('\n'),weather,closing],shortened:false},
    {parts:[date,...intro,menuLine,quantity,compact.join('\n'),weather],shortened:true},
    {parts:[date,...intro,menuLine,quantity,compact.join('\n')],shortened:true},
    {parts:[date,...intro,menuLine,quantity,brief.join('\n')],shortened:true,slotsOmitted:brief.some((line,i)=>line!==compact[i])}
    ])
  ];
  for(const item of variants){
    const text=applyToneSpacing('x',joinPostParts(item.parts));
    if(xPostWeightedLength(text)<=POST_X_HARD_MAX)return {...item,text};
  }
  // Keep dates, menu names, stock notes and reservation status intact; don't silently
  // truncate an important part or invent a shortened message.
  return {text:applyToneSpacing('x',joinPostParts(variants.at(-1).parts)),shortened:true,slotsOmitted:variants.at(-1).slotsOmitted,needsEdit:true};
}
function generateXPost(options={}){
  if(postTextEdited&&options?.force!==true)return;
  const ctx=getPostContext();
  const result=learnedXPostParts(ctx,shopMenuGroups(),$('limitedInfo').value.trim(),targetReservationLines(ctx));
  $('preview').value=result.text;
  recordGeneratedTone('x',result.text);
  postTextEdited=false;
  updateXPostCharacterCount();
  const time=new Date().toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'});
  $('generatedAt').textContent=`更新 ${time}／X用・${wordingNote('x')}${result.needsEdit?'・説明・予約等を残しています。短く編集して下さい':result.slotsOmitted?'・空き時間の詳細を省略':''}`;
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
  const blocks=groups.map(g=>{
    const titles={bread:['パンメニュー','パン・軽食','パンのメニュー'],dessert:['デザート','喫茶のデザート','デザートメニュー'],ice:['かき氷','かき氷メニュー','かき氷のご案内'],other:['その他・限定メニュー','その他のご案内','その他のメニュー']};
    const heading=[styleEmoji(g.emoji,'key',g.key),wording('instagram',titles[g.key]||[g.title])].filter(Boolean).join(' ');
    return heading+'\n'+g.items.map(name=>{const p=presetForName(name);return '・'+name+(p&&hasSelectedIntro(name)?'\n　'+presetWording(p,'instagram'):'')}).join('\n');
  });
  return wording('instagram',['ご用意予定のメニューです。','こちらのメニューをご用意予定です。','ご用意を予定しているメニューはこちらです。'])+'\n\n'+blocks.join('\n\n');
}
function generateInstagramPost(options={}){
  if(postTextEdited&&options?.force!==true)return;
  const ctx=getPostContext();
  const groups=shopMenuGroups();
  const date=formatDate(ctx.holidayMode?ctx.postDate:ctx.effectiveMenuDate,true);
  const opening='';
  const holidayIntro=naturalHolidayIntro(ctx,'instagram');
  const season=learnedWeatherLine(ctx,false);
  const reservation=targetReservationLines(ctx);
  const limited=$('limitedInfo').value.trim();
  const menu=instagramMenuSections(groups,ctx);
  const reservationHeading=styleEmoji('📞','key','reserveHeading')+' ご予約状況';
  const note=styleEmoji('👉','key','reserveNote')+wording('instagram',['ご予約方法や営業日はホームページ・LINEをご参考下さいね。','営業日・ご予約の詳しい内容はホームページやLINEにてご確認下さいませ。','ホームページ・LINEで営業日やご予約方法をご確認いただけます。']);
  const closing=ctx.holidayMode?(ctx.nextBusiness?wording('instagram',['次回のご利用をお待ちしております。','次回営業日もご利用お待ちしております。','またのご来店をお待ちしております。']):''):
    wording('instagram',['おひとり様でも、ご家族やお友達とでも。','お友達とのおしゃべりにも、ちょっとひと息にも。','おひとり様時間にも、ご家族と過ごすひとときにも。'])+'\nゆっくり喫茶時間をお楽しみ下さいませ'+styleEmoji('☕️','key','visit')+'\n'+learnedClosingLine('instagram',wording('instagram',['ご利用をお待ちしております','皆様のご利用をお待ちしております','ご来店お待ちしております']),styleEmoji('🍋','key','closing'),false);
  const parts=[
    learnedGreetingLine(),
    (ctx.holidayMode?'':wording('instagram',['【'+date+'のお知らせ】','【'+date+'のご案内】',date+'のお知らせ'])),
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
  $('preview').value=applyToneSpacing('instagram',joinPostParts(parts));
  recordGeneratedTone('instagram',$('preview').value);
  postTextEdited=false;
  updateInstagramCharacterCount();
  const time=new Date().toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'});
  $('generatedAt').textContent=`更新 ${time}／Instagram用・${wordingNote('instagram')}`;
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
  updateMenuPresetPanel();
  if(activePostPlatform==='instagram')generateInstagramPost(options);
  else generateXPost(options);
}

