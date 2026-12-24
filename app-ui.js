function openManage(key){
  activeCat=key;
  $('modal').classList.add('open');
  renderManager();
}

function renderManager(){
  const tabs=$('tabs');
  tabs.innerHTML='';
  Object.entries(store).forEach(([key,cat])=>{
    const button=document.createElement('button');
    button.className='tab'+(key===activeCat?' active':'');
    button.textContent=cat.label;
    button.onclick=()=>{activeCat=key;renderManager()};
    tabs.appendChild(button);
  });
  $('displayCount').value=store[activeCat].displayCount;
  renderList();
}

function renderList(){
  const list=$('menuList');
  list.innerHTML='';
  store[activeCat].items.forEach((item,index)=>{
    const wrap=document.createElement('div');
    wrap.className='swipe-wrap';
    wrap.innerHTML=`<button class="trash" aria-label="削除">🗑</button><div class="manage-item ${item[1]?'':'off'}" data-index="${index}"><div class="drag">≡</div><div class="item-name">${esc(item[0])}</div><div class="state-dot"></div></div>`;
    list.appendChild(wrap);
    setupGestures(wrap,index);
    wrap.querySelector('.trash').onclick=()=>{
      if(confirm(`「${item[0]}」を削除しますか？`)){
        store[activeCat].items.splice(index,1);
        save();
        renderList();
        renderMenus();
        generatePost();
      }
    };
  });
}

function setupGestures(wrap,index){
  const item=wrap.querySelector('.manage-item');
  let startX=0,startY=0,timer=null,drag=false,moved=false;
  item.addEventListener('pointerdown',event=>{
    startX=event.clientX;
    startY=event.clientY;
    moved=false;
    timer=setTimeout(()=>{
      drag=true;
      item.classList.add('dragging');
      item.setPointerCapture(event.pointerId);
    },380);
  });
  item.addEventListener('pointermove',event=>{
    const dx=event.clientX-startX;
    const dy=event.clientY-startY;
    if(Math.abs(dx)>8||Math.abs(dy)>8)moved=true;
    if(drag){
      event.preventDefault();
      const elements=[...$('menuList').querySelectorAll('.manage-item')];
      const target=elements.find(element=>{
        const rect=element.getBoundingClientRect();
        return event.clientY>rect.top&&event.clientY<rect.bottom;
      });
      if(target&&target!==item){
        const from=+item.dataset.index;
        const to=+target.dataset.index;
        const [value]=store[activeCat].items.splice(from,1);
        store[activeCat].items.splice(to,0,value);
        save();
        renderList();
      }
    }else if(dx<-45&&Math.abs(dy)<35){
      wrap.classList.add('swiped');
    }else if(dx>25){
      wrap.classList.remove('swiped');
    }
  });
  function end(){
    clearTimeout(timer);
    if(drag){
      drag=false;
      item.classList.remove('dragging');
      renderMenus();
      generatePost();
      return;
    }
    if(!moved){
      const itemIndex=+item.dataset.index;
      store[activeCat].items[itemIndex][1]=store[activeCat].items[itemIndex][1]?0:1;
      save();
      renderList();
      renderMenus();
      generatePost();
    }
  }
  item.addEventListener('pointerup',end);
  item.addEventListener('pointercancel',()=>{
    clearTimeout(timer);
    drag=false;
    item.classList.remove('dragging');
  });
}

$('closeModal').onclick=()=>$('modal').classList.remove('open');
$('modal').addEventListener('click',event=>{if(event.target===$('modal'))$('modal').classList.remove('open')});
$('displayCount').addEventListener('input',()=>{
  store[activeCat].displayCount=Math.max(1,Math.min(30,+$('displayCount').value||1));
  save();
  renderMenus();
  generatePost();
});
$('addMenu').onclick=()=>{
  const name=$('newMenu').value.trim();
  if(!name)return;
  if(store[activeCat].items.some(item=>item[0]===name)){
    alert('同じメニューが登録されています。');
    return;
  }
  store[activeCat].items.push([name,1]);
  $('newMenu').value='';
  save();
  renderList();
  renderMenus();
  generatePost();
};
$('newMenu').addEventListener('keydown',event=>{if(event.key==='Enter')$('addMenu').click()});


function updatePostPlatformUi(){
  const instagram=activePostPlatform==='instagram';
  document.body.classList.toggle('instagram-post-mode',instagram);
  document.body.classList.toggle('x-post-mode',!instagram);

  const xTab=$('xPostTab');
  const instagramTab=$('instagramPostTab');
  if(xTab){
    xTab.classList.toggle('active',!instagram);
    xTab.setAttribute('aria-selected',String(!instagram));
  }
  if(instagramTab){
    instagramTab.classList.toggle('active',instagram);
    instagramTab.setAttribute('aria-selected',String(instagram));
  }

  if($('platformDescription')){
    $('platformDescription').textContent=instagram
      ?'Instagramは季節の挨拶・メニュー分類・ご予約案内・タグ5個。作り直すと別の言い回しに切り替わります。'
      :'Xはメニュー・空席・数量を優先した短いお知らせ。作り直すと別の言い回しに切り替わります。';
  }
  document.querySelectorAll('[data-emoji]').forEach(button=>button.classList.toggle('active',button.dataset.emoji===emojiMode));
  refreshTonePanel();
  if($('generate')){
    $('generate').textContent=instagram
      ?'Instagram用の文章を作り直す'
      :'X用の文章を作り直す';
  }
  if($('openX')){
    $('openX').textContent=instagram?'Instagramを開く':'Xを開く';
    $('openX').classList.toggle('btn-instagram',instagram);
    $('openX').classList.toggle('btn-x',!instagram);
  }
}

const manualPostDrafts={x:null,instagram:null};
function showEditedDraftState(){
  $('generatedAt').textContent='手動編集中／最新の条件を反映するには作り直してください';
}
function setPostPlatform(platform){
  const next=platform==='instagram'?'instagram':'x';
  if(activePostPlatform===next){
    updatePostPlatformUi();
    return;
  }
  if(postTextEdited)manualPostDrafts[activePostPlatform]=$('preview').value;
  $('toneImportText').value='';
  activePostPlatform=next;
  emojiMode=loadPlatformEmojiMode(next);
  localStorage.setItem('postConciergePlatform',next);
  postTextEdited=false;
  updatePostPlatformUi();
  const saved=manualPostDrafts[next];
  if(saved!==null){
    $('preview').value=saved;
    postTextEdited=true;
    updatePostCharacterCount();
    showEditedDraftState();
  }else{
    generatePost({force:true});
  }
}

document.querySelectorAll('[data-platform]').forEach(button=>{
  button.addEventListener('click',()=>setPostPlatform(button.dataset.platform));
});

document.querySelectorAll('[data-emoji]').forEach(button=>button.onclick=()=>{
  emojiMode=button.dataset.emoji;
  localStorage.setItem('postConciergeEmoji:'+activePostPlatform,emojiMode);
  document.querySelectorAll('[data-emoji]').forEach(item=>item.classList.toggle('active',item===button));
  generatePost();
});

document.querySelectorAll('[data-offset]').forEach(button=>button.onclick=()=>{
  $('menuDate').value=addDays($('postDate').value,+button.dataset.offset);
  syncDateShortcuts();
  renderMenuDateStatus();
  renderReservations(true);
});

document.querySelectorAll('input[name="todayTime"]').forEach(radio=>radio.addEventListener('change',generatePost));
$('generate').onclick=()=>{
  if(postTextEdited&&!window.confirm('手動編集した文章を置き換えて作り直しますか？'))return;
  manualPostDrafts[activePostPlatform]=null;
  advancePostWording(activePostPlatform);
  variant++;
  generatePost({force:true});
};
$('postDate').addEventListener('change',()=>{
  syncDateShortcuts();
  renderMenuDateStatus();
  renderReservations(false);
  loadWeather();
});
$('menuDate').addEventListener('change',()=>{
  syncDateShortcuts();
  renderMenuDateStatus();
  renderReservations(true);
});
$('weatherMode').addEventListener('change',()=>{updateWeatherDisplay();generatePost()});
$('reloadWeather').onclick=()=>loadWeather(true);
['customMenu','limitedInfo'].forEach(id=>$(id).addEventListener('input',realtime));
$('reloadAvailability').onclick=()=>loadAvailability(false);
$('refreshLiveAvailability').onclick=refreshLiveAvailability;
$('saveLiveRefreshSettings').onclick=saveLiveRefreshSettings;
$('forgetLiveRefreshToken').onclick=forgetLiveRefreshToken;
$('selectAvailable').onclick=()=>{
  reserveSelectionTouched=true;
  selectedReserveDates.clear();
  [0,1,2,3].map(i=>addDays(reservationBaseDate(),i)).forEach(date=>{
    const day=findDay(date);
    if(day?.status?.code==='available')selectedReserveDates.add(date);
  });
  renderReservations(false);
};
$('preview').addEventListener('input',()=>{
  postTextEdited=true;
  manualPostDrafts[activePostPlatform]=$('preview').value;
  updatePostCharacterCount();
  showEditedDraftState();
});
$('copy').onclick=async()=>{
  const platform=activePostPlatform,finalText=currentPostText(),baseline=toneInputSnapshot(platform);
  try{
    await navigator.clipboard.writeText(finalText);
    showToneLearningResult(platform,learnToneFromFinal(platform,finalText,baseline));
    const button=$('copy');
    const old=button.textContent;
    button.textContent='コピーしました';
    setTimeout(()=>button.textContent=old,1300);
  }catch(e){
    alert('コピーできませんでした。Safariで開いてお試しください。');
  }
};
$('openX').onclick=()=>{
  if(activePostPlatform==='instagram'){
    window.open('https://www.instagram.com/','_blank','noopener');
    return;
  }
  const platform=activePostPlatform,text=currentPostText(),baseline=toneInputSnapshot(platform);
  const opened=window.open('https://twitter.com/intent/tweet?text='+encodeURIComponent(text),'_blank');
  if(opened)showToneLearningResult(platform,learnToneFromFinal(platform,text,baseline,'intent'));
};

const today=localIso();
$('postDate').value=today;
$('menuDate').value=today;
renderVersion();
renderMenus();
initMenuPresetPanel();
syncDateShortcuts();
renderMenuDateStatus();
updateWeatherDisplay();
updatePostPlatformUi();
initTonePanel();
generatePost();
initLiveRefreshSettings();
loadAvailability(false);
loadWeather(true);
