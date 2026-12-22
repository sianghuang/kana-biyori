'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const LINES=window.SENTENCE_LINES||window.AOT_LINES||[];
  const FAVORITES_KEY='kana-biyori-aot-favorites-v1';
  const STUDY_KEY='kana-biyori-aot-study-v1';
  const VOICE_READY='speechSynthesis' in window&&typeof SpeechSynthesisUtterance!=='undefined';
  const clean=value=>String(value||'').replace(/[、。！？!?.,「」]/g,'').trim();
  const make=(tag,cls,value)=>{
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(value!==undefined)node.textContent=value;
    return node;
  };
  const readSaved=(key,fallback)=>{
    try{const raw=localStorage.getItem(key);return raw===null?fallback:JSON.parse(raw)}catch{return fallback}
  };
  const savedFavorites=readSaved(FAVORITES_KEY,[]);
  const savedStudy=readSaved(STUDY_KEY,{});
  const state={
    series:'all',favoritesOnly:false,query:'',spotlight:null,
    favorites:new Set(Array.isArray(savedFavorites)?savedFavorites.filter(x=>typeof x==='string'):[]),
    hideReadings:savedStudy&&savedStudy.hideReadings===true,
    hideMeaning:savedStudy&&savedStudy.hideMeaning===true
  };
  const save=()=>{
    try{
      localStorage.setItem(FAVORITES_KEY,JSON.stringify([...state.favorites]));
      localStorage.setItem(STUDY_KEY,JSON.stringify({hideReadings:state.hideReadings,hideMeaning:state.hideMeaning}));
    }catch{/* 無痕模式仍可正常練習 */}
  };
  let noticeTimer;
  function notice(message){
    clearTimeout(noticeTimer);
    const target=$('toast');
    target.textContent=message;
    target.hidden=false;
    noticeTimer=setTimeout(()=>{target.hidden=true},3500);
  }

  // Shared Japanese TTS engine with native ja-JP fallback.
  const JAPANESE_SPEECH=window.KanaJapaneseSpeech;
  function savedVoicePreference(){
    try{
      const saved=JSON.parse(localStorage.getItem('kanabiyori_state_v2')||'{}');
      return typeof saved.voiceId==='string'?saved.voiceId:'google';
    }catch{return 'google'}
  }
  function say(japanese,rate=.82){
    $('toast').hidden=true;
    JAPANESE_SPEECH.speak(japanese,{rate,preference:savedVoicePreference(),onError:reason=>{
      notice(reason==='unsupported'?'此瀏覽器不支援語音播放。':
        '無法播放日文語音。可在首頁的設定中選「基本發音」，或確認裝置的日文語音包。');
    }});
  }
  function spokenWord(part){
    const written=clean(part[0]);
    const reading=clean(part[1]);
    if(written==='は'&&part[2]==='wa')return 'わ';
    if(written==='を'&&part[2]==='o')return 'お';
    if(written==='へ'&&part[2]==='e')return 'え';
    return reading||written;
  }
  function phraseUnit(part,end){
    const [surface,reading,roman]=part;
    const button=make('button','phrase-unit');
    button.type='button';
    button.title='播放詞語：'+clean(surface);
    button.setAttribute('aria-label','播放詞語 '+clean(surface)+'，讀音 '+reading+'，羅馬拼音 '+roman);
    button.disabled=!VOICE_READY;
    const display=make('span','unit-jp');
    if(/[\u3400-\u9fff々]/.test(surface)){
      const ruby=make('ruby');
      ruby.append(make('rb','',surface),make('rt','',reading));
      display.append(ruby);
    }else display.textContent=surface;
    if(end)display.append(end);
    button.append(display,make('span','unit-roman',roman));
    button.addEventListener('click',()=>say(spokenWord(part),.76));
    return button;
  }
  function cardFor(item,spotlight=false){
    const article=make('article','quote-card');
    const head=make('div','quote-head');
    const source=spotlight&&state.series==='all'?[item.series,item.speaker].filter(Boolean).join(' · '):item.speaker;
    const favorited=state.favorites.has(item.id);
    const favorite=make('button','favorite'+(favorited?' active':''),favorited?'★':'☆');
    favorite.type='button';
    favorite.setAttribute('aria-pressed',String(favorited));
    favorite.setAttribute('aria-label',favorited?'取消收藏名句':'收藏名句');
    favorite.addEventListener('click',()=>{
      if(state.favorites.has(item.id))state.favorites.delete(item.id);
      else state.favorites.add(item.id);
      save();render();
    });
    head.append(make('span','speaker',source));
    article.append(head);
    const phrase=make('div','phrase-units');
    phrase.lang='ja';
    phrase.setAttribute('role','group');
    phrase.setAttribute('aria-label',item.jp);
    item.parts.forEach((part,index)=>phrase.append(phraseUnit(part,index===item.parts.length-1?item.end:'')));
    article.append(phrase,make('p','meaning',item.zh));
    const controls=make('div','quote-controls');
    const play=make('button','play-button','整句播放');
    play.type='button';
    play.disabled=!VOICE_READY;
    play.setAttribute('aria-label','播放完整日文句子：'+item.jp);
    play.addEventListener('click',()=>say(item.jp,.83));
    const copy=make('button','copy-button','複製日文');
    copy.type='button';
    copy.addEventListener('click',async()=>{
      try{
        await navigator.clipboard.writeText(item.jp);
        notice('已複製日文句子');
      }catch{
        // Keep a selectable, unannotated copy available without clipboard access.
        window.prompt('複製日文',item.jp);
      }
    });
    controls.append(favorite,copy,play);
    head.append(controls);
    return article;
  }

  // Build ordered series list (by quote count descending, then locale order)
  const SERIES_ORDER=(()=>{
    const counts=new Map();
    for(const line of LINES)counts.set(line.series,(counts.get(line.series)||0)+1);
    return [...counts.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'zh-Hant'));
  })();

  function populateSeriesFilter(){
    const select=$('seriesSelect');
    select.replaceChildren();
    const allOpt=make('option','',`全部作品（${LINES.length} 句）`);
    allOpt.value='all';
    select.append(allOpt);
    for(const [name,count] of SERIES_ORDER){
      const opt=make('option','',`${name}（${count} 句）`);
      opt.value=name;
      select.append(opt);
    }
    select.value=state.series;
  }

  function matches(){
    return LINES.filter(item=>{
      if(state.series!=='all'&&item.series!==state.series)return false;
      if(state.favoritesOnly&&!state.favorites.has(item.id))return false;
      if(!state.query)return true;
      return [item.jp,item.zh,item.series,item.speaker||'',
        item.parts.map(part=>part[1]).join(''),
        item.parts.map(part=>part[1]).join(' '),
        item.parts.map(part=>part[2]).join(' '),
        ...item.parts.flatMap(part=>[part[1],part[2]])]
        .some(field=>String(field).toLocaleLowerCase().includes(state.query));
    });
  }

  function renderToggles(){
    document.body.classList.toggle('hide-readings',state.hideReadings);
    document.body.classList.toggle('hide-meaning',state.hideMeaning);
    const favBtn=$('favoriteToggle');
    favBtn.textContent=state.favoritesOnly?'★ 只看收藏':'☆ 只看收藏';
    favBtn.setAttribute('aria-pressed',String(state.favoritesOnly));
    $('readingToggle').textContent=state.hideReadings?'顯示讀音':'隱藏讀音';
    $('readingToggle').setAttribute('aria-pressed',String(state.hideReadings));
    $('meaningToggle').textContent=state.hideMeaning?'顯示中文':'隱藏中文';
    $('meaningToggle').setAttribute('aria-pressed',String(state.hideMeaning));
  }

  function render(){
    $('seriesSelect').value=state.series;
    renderToggles();
    const found=matches();
    $('resultCount').textContent=state.query||state.favoritesOnly?found.length+' 句':'';
    const host=$('sections');
    host.replaceChildren();
    for(const [seriesName] of SERIES_ORDER){
      const quotes=found.filter(line=>line.series===seriesName);
      if(!quotes.length)continue;
      const section=make('section','section');
      if(state.series==='all')section.append(make('h2','section-heading',seriesName));
      const grid=make('div','quote-grid');
      quotes.forEach(quote=>grid.append(cardFor(quote)));
      section.append(grid);
      host.append(section);
    }
    if(!found.length){
      const empty=make('div','empty');
      empty.append(make('p','',state.favoritesOnly&&!state.favorites.size?'尚無收藏':'找不到符合的名句'));
      const reset=make('button','reset-button','顯示全部');
      reset.type='button';
      reset.addEventListener('click',()=>{
        state.series='all';state.favoritesOnly=false;state.query='';state.spotlight=null;
        $('searchInput').value='';render();
      });
      empty.append(reset);host.append(empty);
    }
    const feature=$('featured');
    feature.replaceChildren();
    const selected=found.find(item=>item.id===state.spotlight);
    feature.hidden=!selected;
    if(selected)feature.append(cardFor(selected,true));
  }

  $('searchInput').addEventListener('input',event=>{
    state.query=event.target.value.trim().toLocaleLowerCase();
    state.spotlight=null;
    render();
  });
  $('seriesSelect').addEventListener('change',event=>{
    state.series=event.target.value;
    state.spotlight=null;
    render();
  });
  $('favoriteToggle').addEventListener('click',()=>{
    state.favoritesOnly=!state.favoritesOnly;
    state.spotlight=null;
    render();
  });
  $('randomBtn').addEventListener('click',()=>{
    const pool=matches();
    if(!pool.length){notice('目前沒有符合條件的名句。');return;}
    const line=pool[Math.floor(Math.random()*pool.length)];
    state.spotlight=line.id;
    render();
    $('featured').scrollIntoView?.({block:'start',behavior:'smooth'});
  });
  $('readingToggle').addEventListener('click',()=>{
    state.hideReadings=!state.hideReadings;save();renderToggles();
  });
  $('meaningToggle').addEventListener('click',()=>{
    state.hideMeaning=!state.hideMeaning;save();renderToggles();
  });
  populateSeriesFilter();
  render();
})();
