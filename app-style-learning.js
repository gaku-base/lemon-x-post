/* Local, deterministic style learning. No raw post or changing facts are persisted. */
const STYLE_STORAGE='postConciergeToneProfile:v1:';
const STYLE_EMOJIS=['❣️','🍋','☕️','🍞','🍮','🍧','🏠','👉','📞','☂️','☀️','⭐︎','✨','👍','🥰','😊','😋','♡','🎁','🌲','🍁','🙌','♨️','💛','💦','‼️'];
const STYLE_CLOSINGS=['よろしくお願いします','よろしくお願いいたします','宜しくお願いします','本日もよろしくお願いします','ご利用をお待ちしております','ご利用お待ちしております','ご来店をお待ちしております','ご来店お待ちしております','ご予約をお待ちしております','ご予約お待ちしております','皆様のご利用をお待ちしております','皆さまのご利用をお待ちしております','皆様のご来店をお待ちしております','お気軽にお越し下さいね','お気軽にお越しくださいね'];
const STYLE_GREETINGS=['津市の和洋喫茶レモンの木です','津市の喫茶店レモンの木です','和洋喫茶レモンの木です','いつもありがとうございます'];
const STYLE_ROLES=['xMenu','bread','dessert','ice','other','reserveHeading','reserveNote','weatherRain','weatherSun','closing','greeting','visit'];
const STYLE_BLANK={enabled:true,count:0,roles:{},closing:null,greeting:null,spacing:null};
const generatedToneBaseline={x:null,instagram:null};
const lastToneSample={x:null,instagram:null}; // Only temporary in-page deduplication.
const styleProfiles={x:readToneProfile('x'),instagram:readToneProfile('instagram')};
function safeToneEmoji(value){return value===''||STYLE_EMOJIS.includes(value);}
function readToneProfile(platform){
  let obj;try{obj=JSON.parse(localStorage.getItem(STYLE_STORAGE+platform)||'null')}catch{}
  const p={...STYLE_BLANK,roles:{}};
  if(!obj||typeof obj!=='object')return p;
  p.enabled=obj.enabled!==false;
  p.count=Number.isSafeInteger(obj.count)?Math.min(9999,Math.max(0,obj.count)):0;
  for(const role of STYLE_ROLES)if(safeToneEmoji(obj.roles?.[role]))p.roles[role]=obj.roles[role];
  const valid=(v,choices)=>v&&Number.isInteger(v.id)&&v.id>=0&&v.id<choices.length&&typeof v.period==='boolean';
  if(valid(obj.closing,STYLE_CLOSINGS))p.closing={id:obj.closing.id,period:obj.closing.period};
  if(valid(obj.greeting,STYLE_GREETINGS))p.greeting={id:obj.greeting.id,period:obj.greeting.period};
  if(['compact','spaced'].includes(obj.spacing))p.spacing=obj.spacing;
  return p;
}
function writeToneProfile(platform,next){
  try{localStorage.setItem(STYLE_STORAGE+platform,JSON.stringify(next));styleProfiles[platform]=next;window.LemonSync?.changed();return true}catch{return false}
}
function toneTextBase(text){
  let s=String(text||'').trim().replace(/[\uFE0E\uFE0F]/gu,'');
  s=s.replace(/\p{Extended_Pictographic}/gu,'').replace(/[♡。！!？?\s]/gu,'');
  return s;
}
function readToneEmoji(line){
  const match=[...String(line).matchAll(/(?:\p{Extended_Pictographic}[\uFE0E\uFE0F]?|♡)/gu)].map(x=>x[0]);
  if(match.length>1)return null;
  if(!match.length)return '';
  const found=STYLE_EMOJIS.find(e=>e.replace(/[\uFE0E\uFE0F]/gu,'')===match[0].replace(/[\uFE0E\uFE0F]/gu,''));
  return found??null;
}
function toneRole(line){
  const b=toneTextBase(line);
  if(/^(?:(本日|明日|\d+\/\d+（[日月火水木金土]）)の)?(?:ご用意予定|ご用意予定のメニュー|メニューのご用意予定)$/.test(b))return 'xMenu';
  const fixed={'パンメニュー':'bread','パン・軽食':'bread','パンのメニュー':'bread','デザート':'dessert','喫茶のデザート':'dessert','デザートメニュー':'dessert','かき氷':'ice','かき氷メニュー':'ice','かき氷のご案内':'ice','その他・限定メニュー':'other','その他のご案内':'other','その他のメニュー':'other','ご予約状況':'reserveHeading','ご予約方法や営業日はホームページ・LINEをご参考下さいね':'reserveNote','営業日・ご予約の詳しい内容はホームページやLINEにてご確認下さいませ':'reserveNote','ホームページ・LINEで営業日やご予約方法をご確認いただけます':'reserveNote','ゆっくり喫茶時間をお楽しみ下さいませ':'visit'};
  if(fixed[b])return fixed[b];
  if(/^((今日|明日|日中|\d+\/\d+（[日月火水木金土]）)は)?(?:雨の予報ですね|雨の予報です|雨模様になりそうですね|雨が降る予報ですね|雨が降る予報です)(?:お足元にお気を付け下さいね)?$/.test(b))return 'weatherRain';
  if(/^((今日|明日|日中|\d+\/\d+（[日月火水木金土]）)は)?(?:穏やかなお天気になりそうですね|晴れの予報ですね|お天気が良さそうですね)$/.test(b))return 'weatherSun';
  if(STYLE_CLOSINGS.includes(b))return 'closing';
  if(STYLE_GREETINGS.includes(b))return 'greeting';
  return null;
}
function recognizedPhrase(lines,choices,last=false){
  const found=lines.map(line=>({line,id:choices.indexOf(toneTextBase(line))})).filter(x=>x.id>=0);
  return last?found.at(-1):found[0];
}
function hasJapaneseFullStop(line){return /。\s*(?:\p{Extended_Pictographic}[\uFE0E\uFE0F]?|♡)?\s*$/u.test(line)}
function recordGeneratedTone(platform,text){
  generatedToneBaseline[platform]={text:String(text),emojiMode};
}
function toneInputSnapshot(platform){return generatedToneBaseline[platform]?{...generatedToneBaseline[platform]}:null}
function learnToneFromFinal(platform,finalText,baseline,source='copy'){
  const current=styleProfiles[platform];
  const final=String(finalText||'').trim();
  if(!current.enabled)return {status:'off'};
  if(!final||final.length>15000)return {status:'invalid'};
  if(lastToneSample[platform]===final)return {status:'duplicate'};
  const next={...current,roles:{...current.roles}};
  const lines=final.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const original=String(baseline?.text||'').trim();
  const oldLines=original.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const changes=[];
  const canLearnEmojis=baseline?baseline.emojiMode==='auto':source==='import'&&loadPlatformEmojiMode(platform)==='auto';
  const closing=recognizedPhrase(lines.slice(-12),STYLE_CLOSINGS,true);
  const oldClosing=recognizedPhrase(oldLines.slice(-12),STYLE_CLOSINGS,true);
  if(closing&&(!oldClosing||toneTextBase(closing.line)!==toneTextBase(oldClosing.line)||hasJapaneseFullStop(closing.line)!==hasJapaneseFullStop(oldClosing.line))){
    next.closing={id:closing.id,period:hasJapaneseFullStop(closing.line)};changes.push('締めの言い回し');
  }
  if(platform==='instagram'){
    const greeting=recognizedPhrase(lines.slice(0,3),STYLE_GREETINGS);
    const oldGreeting=recognizedPhrase(oldLines.slice(0,3),STYLE_GREETINGS);
    if(greeting&&(!oldGreeting||toneTextBase(greeting.line)!==toneTextBase(oldGreeting.line)||hasJapaneseFullStop(greeting.line)!==hasJapaneseFullStop(oldGreeting.line))){
      next.greeting={id:greeting.id,period:hasJapaneseFullStop(greeting.line)};changes.push('挨拶');
    }
  }
  // Match only a unique recognized template role, not arbitrary menu, quantities, dates or reservation facts.
  if(canLearnEmojis){
    for(const role of STYLE_ROLES){
      const candidates=lines.filter(x=>toneRole(x)===role);
      const before=oldLines.filter(x=>toneRole(x)===role);
      if(candidates.length!==1||(!before.length&&source!=='import')||before.length>1)continue;
      const emoji=readToneEmoji(candidates[0]), prior=before.length?readToneEmoji(before[0]):null;
      if(emoji!==null&&emoji!==prior&&next.roles[role]!==emoji){next.roles[role]=emoji;changes.push('絵文字');}
    }
  }
  // Blank-line preference only when enough distinct lines exist.
  if(lines.length>=5&&oldLines.length>=5){
    const blank=/\n\s*\n/.test(final), oldBlank=/\n\s*\n/.test(original);
    if(blank!==oldBlank){next.spacing=blank?'spaced':'compact';changes.push('改行');}
  }
  next.count=Math.min(9999,next.count+1);
  if(!writeToneProfile(platform,next))return {status:'error'};
  lastToneSample[platform]=final;
  return {status:'learned',changes:[...new Set(changes)]};
}
function autoToneEmoji(role,fallback){
  const p=styleProfiles[activePostPlatform];
  return emojiMode==='auto'&&p.enabled&&role&&Object.hasOwn(p.roles,role)?p.roles[role]:fallback;
}
function toneSentence(phrase,symbol,period=true){return phrase+(symbol||'')+(period&&!symbol?'。':'')}
function learnedClosingLine(platform,phrase,emoji,period){
  const p=styleProfiles[platform],close=p.enabled?p.closing:null;
  const text=close?STYLE_CLOSINGS[close.id]:phrase;
  return toneSentence(text,emoji,close?close.period:period);
}
function learnedGreetingLine(){
  const p=styleProfiles.instagram,g=p.enabled?p.greeting:null;
  return toneSentence(g?STYLE_GREETINGS[g.id]:STYLE_GREETINGS[0],autoToneEmoji('greeting',''),g?g.period:true);
}
function applyToneSpacing(platform,text){
  return styleProfiles[platform].enabled&&styleProfiles[platform].spacing==='compact'?text.replace(/\n{2,}/g,'\n'):text;
}
function refreshTonePanel(message=''){
  const platform=activePostPlatform,p=styleProfiles[platform],label=platform==='instagram'?'Instagram':'X';
  const summary=$('toneSummary');if(!summary)return;
  summary.textContent=`文体学習 ${p.enabled?'ON':'停止中'}｜${label} ${p.count}件`;
  $('toneToggle').checked=p.enabled;
  $('toneImportButton').disabled=!p.enabled;
  $('toneMessage').textContent=message||'コピー・X用の下書き転送で学習。SNSで直した最終文も取り込めます。';
}
function initTonePanel(){
  $('toneToggle').addEventListener('change',()=>{
    const platform=activePostPlatform,next={...styleProfiles[platform],enabled:$('toneToggle').checked};
    refreshTonePanel(writeToneProfile(platform,next)?'設定を保存しました。':'この端末に設定を保存できませんでした。');
    generatePost();
  });
  $('toneReset').addEventListener('click',()=>{
    const platform=activePostPlatform,label=platform==='instagram'?'Instagram':'X';
    if(!confirm(label+'の学習内容だけを初期化しますか？'))return;
    const next={...STYLE_BLANK,enabled:styleProfiles[platform].enabled,roles:{}};
    if(writeToneProfile(platform,next)){lastToneSample[platform]=null;refreshTonePanel(label+'の学習を初期化しました。');generatePost();}
    else refreshTonePanel('初期化できませんでした。');
  });
  $('toneImportButton').addEventListener('click',()=>{
    const platform=activePostPlatform,t=$('toneImportText').value;
    const r=learnToneFromFinal(platform,t,toneInputSnapshot(platform),'import');
    if(r.status==='learned'||r.status==='duplicate')$('toneImportText').value='';
    showToneLearningResult(platform,r);
    // Do not replace a manually edited preview.
    generatePost();
  });
  refreshTonePanel();
}
function showToneLearningResult(platform,result){
  if(platform!==activePostPlatform)return;
  const msg={off:'学習は停止中です。',invalid:'投稿文を入力してください。',duplicate:'同じ文は学習済みです。',error:'端末に学習内容を保存できませんでした。'};
  refreshTonePanel(result.status==='learned'?(result.changes.length?'学習しました：'+result.changes.join('・'):'文体を記録しました（新しい設定変更なし）。'):msg[result.status]||'');
}
