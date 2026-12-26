const APP_VERSION='4.12.1';
const APP_BUILD_DATE='2026-12-26';
const defaults={bread:{label:'パン・軽食',displayCount:6,items:[['サンド各種',1],['小倉トースト',1],['ハムチーズトースト',1]]},dessert:{label:'デザート',displayCount:6,items:[['プリンアラモード',1],['ベイクドチーズ',1],['ロールケーキ',1]]},ice:{label:'かき氷',displayCount:10,items:[['黒蜜きな粉',1],['ジンジャーココア',1],['クリームソーダ',1],['グリーンラッチー',1],['ピーチカスタード',1],['カフェオレ大福',1],['梅とうぐいす',1]]},other:{label:'その他',displayCount:6,items:[]}};
let store=load();let activeCat='bread';let variant=0;let inputTimer;let activePostPlatform=localStorage.getItem('postConciergePlatform')==='instagram'?'instagram':'x';let emojiMode=loadPlatformEmojiMode(activePostPlatform);let availability=null;let selectedReserveDates=new Set();let reserveSelectionTouched=false;let reserveSelectionBase=null;let availabilityLoading=false;let weatherForecast=null;let weatherLoading=false;
const $=id=>document.getElementById(id);
function load(){try{const x=JSON.parse(localStorage.getItem('lemonMenuStore'));if(x)return x}catch(e){}return structuredClone(defaults)}
function save(){localStorage.setItem('lemonMenuStore',JSON.stringify(store));window.LemonLocalMenus?.refresh()}
function localIso(date=new Date()){const y=date.getFullYear(),m=String(date.getMonth()+1).padStart(2,'0'),d=String(date.getDate()).padStart(2,'0');return `${y}-${m}-${d}`}
function addDays(iso,days){const [y,m,d]=iso.split('-').map(Number);const x=new Date(y,m-1,d+days);return localIso(x)}
function formatDate(v,weekday=false){const [y,m,d]=v.split('-').map(Number);const date=new Date(y,m-1,d);return weekday?`${m}/${d}（${'日月火水木金土'[date.getDay()]}）`:`${m}/${d}`}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
const learnedPatterns={openings:['おはようございます。','本日も営業いたします。',''],closings:['よろしくお願いいたします。','本日もよろしくお願いいたします。','ご来店お待ちしております。'],weather:{sunny:['今日は気持ちのよいお天気になりそうです。ひと息つきに、ぜひお立ち寄りください。','穏やかな一日になりそうです。店内でゆっくりお過ごしください。'],hot:['今日は暑い一日になりそうです。冷たいメニューでひと息つきに、ぜひお立ち寄りください。','暑さの合間に、店内でゆっくり涼んでいきませんか。'],veryhot:['今日も厳しい暑さになりそうです。冷たいメニューをご用意してお待ちしております。','暑さの厳しい一日です。どうぞ無理のないよう、涼みにお立ち寄りください。'],rain:['今日は雨の予報です。店内でゆっくりお過ごしいただけるメニューをご用意しています。お足元にお気を付けてお越しください。','雨の一日になりそうです。ほっとひと息つきに、ぜひお立ち寄りください。'],cloudy:['今日は雲の多い一日になりそうです。店内でゆっくり喫茶時間をお楽しみください。','少し落ち着いたお天気になりそうです。ひと休みにぜひお立ち寄りください。'],cool:['今日は少し過ごしやすい一日になりそうです。ゆっくり喫茶時間をお楽しみください。','心地よく過ごせそうな一日です。メニューをご用意してお待ちしております。'],none:['']}};
function loadPlatformEmojiMode(platform){const value=localStorage.getItem('postConciergeEmoji:'+platform);return ['auto','none','few','many'].includes(value)?value:'auto'}
const emojiSets={auto:{weather:'',reserve:'',close:''},none:{weather:'',reserve:'',close:''},few:{weather:'',reserve:'❣️',close:''},many:{weather:'🌞',reserve:'❣️',close:'✨'}};
function pick(arr,offset=0){return arr[(variant+offset)%arr.length]}
function applyEmoji(text,kind){if(!text)return text;const e=emojiSets[emojiMode][kind]||'';if(!e)return text;const lines=text.split('\n');lines[lines.length-1]+=e;return lines.join('\n')}
function renderVersion(){const text=`v${APP_VERSION}`;if($('appVersion'))$('appVersion').textContent=text;if($('appVersionFooter'))$('appVersionFooter').textContent=`${text}（${APP_BUILD_DATE}）`}
function renderMenus(){const area=$('menuArea');area.innerHTML='';Object.entries(store).forEach(([key,cat])=>{const active=cat.items.filter(x=>x[1]).slice(0,cat.displayCount);const block=document.createElement('div');block.innerHTML=`<div class="menu-head"><div class="menu-label">${esc(cat.label)}</div><button class="mini-btn" data-manage="${key}">管理</button></div><div class="chips" data-chips="${key}"></div>`;const chips=block.querySelector('.chips');if(!active.length)chips.innerHTML='<div class="empty">表示中のメニューはありません</div>';active.forEach(([name])=>{const lab=document.createElement('label');lab.className='chip';lab.innerHTML=`<input type="checkbox" value="${esc(name)}" data-cat="${key}"><span>${esc(name)}</span>`;chips.appendChild(lab)});area.appendChild(block)});area.querySelectorAll('input[type=checkbox]').forEach(e=>e.addEventListener('change',generatePost));area.querySelectorAll('[data-manage]').forEach(b=>b.onclick=()=>openManage(b.dataset.manage))}
function selectedMenus(){const result={};document.querySelectorAll('.chips .chip input:checked').forEach(i=>(result[i.dataset.cat]??=[]).push(i.value));const custom=$('customMenu').value.trim();if(custom)(result.other??=[]).push(...custom.split(/[、,，]/).map(x=>x.trim()).filter(Boolean));return typeof mergePresetSelections==='function'?mergePresetSelections(result):result}
function buildMenuLine(groups){const chunks=[];Object.entries(store).forEach(([key,cat])=>{const list=groups[key]||[];if(!list.length)return;if(key==='ice')chunks.push(`かき氷（${list.join('、')}）`);else chunks.push(list.join('、'))});return chunks.join('、')||'メニューをご用意しております'}
function syncDateShortcuts(){const base=$('postDate').value;document.querySelectorAll('[data-offset]').forEach(b=>b.classList.toggle('active',addDays(base,+b.dataset.offset)===$('menuDate').value))}

function openingDateDistance(fromDate,toDate){
  const [fy,fm,fd]=String(fromDate).split('-').map(Number);
  const [ty,tm,td]=String(toDate).split('-').map(Number);
  if([fy,fm,fd,ty,tm,td].some(value=>!Number.isFinite(value)))return 0;
  return Math.round(
    (Date.UTC(ty,tm-1,td)-Date.UTC(fy,fm-1,fd))/86400000
  );
}

function buildDateAwareOpening(ctx){
  if(ctx?.holidayMode)return '';

  const postDate=ctx?.postDate||localIso();
  const targetDate=ctx?.effectiveMenuDate||ctx?.selectedMenuDate||postDate;
  const distance=openingDateDistance(postDate,targetDate);

  if(distance===0)return '本日も営業いたします。';
  if(distance===1)return '明日も営業いたします。';

  return `${formatDate(targetDate,true)}も営業いたします。`;
}

// Relative to the planned posting date, not the browser's current date.
function menuTargetLabel(ctx){
  const target=ctx?.effectiveMenuDate||ctx?.selectedMenuDate||ctx?.postDate||localIso();
  const distance=openingDateDistance(ctx?.postDate||localIso(),target);
  if(distance===0)return '本日';
  if(distance===1)return '明日';
  return formatDate(target,true);
}
