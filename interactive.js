'use strict';
const stories=(()=>{
 const scenes=[
  {line:'钟声响起前，你想怎样留住今晚？',hint:'你想怎样留住今晚？',
   paths:[['让时钟停下','轻触怀表，定格此刻',293,683,'#ffd38e'],['陪她到天亮','轻触玫瑰，迎接日出',285,538,'#ff9fa7']]},
  {line:'跟随一只冰蝶，还是等一场极光？',hint:'你想和她一起去哪里？',
   paths:[['留下等极光','轻触冰晶，点亮极光',295,611,'#8affed'],['跟随蝴蝶','轻触蝶翼，唤醒春天',273,570,'#a7eaff']]},
  {line:'今夜，和她放一盏天灯，或扬帆出海。',hint:'今夜留下，还是出海？',
   paths:[['一起放天灯','轻触天灯，放飞心愿',395,311,'#ffbc62'],['扬帆去看海','轻触罗盘，扬帆出海',273,671,'#ffe892']]}
 ];
 const dialogue=[
  [['钟声响起之前，','选一个留住今晚的办法吧。'],['让指针停在此刻。','今夜，整座钟楼只属于我们。'],['陪我走到天亮吧。','看，第一朵玫瑰开了。']],
  [['跟着蝴蝶走，还是留在这里，','等一场极光？'],['那就再等一会儿。','抬头看，整片天空都亮了。'],['原来春天真的在这里。','第一枝梅花，送给你。']],
  [['城里要放天灯了。','你想留下，还是跟我去看海？'],['好啊，一起许个愿吧。','看，天灯飞得比星星还高。'],['上船！风正好。','明天醒来，我们就到新的国度了。']]
 ];
 const changes=[[2.56,2.86,2.94],[4.14,2.67,3.1],[2.65,3.02,2.84]];
 let who=0,source,focusBefore,showHub=false,phase='',branch=-1,v,seq=0,paintId=0,wait,quiet,storyPref;
 const samples=cast.map(()=>({seen:0})),info=()=>cast[who],plot=()=>scenes[who],path=()=>plot().paths[branch];
 const file=(i,n)=>'assets/interactive/'+cast[i].key+'-'+n,cover=i=>file(i,'cover.webp');
 const finalPoster=()=>media('assets/films/'+info().key+'s'+(branch+2)+'.webp');
 const earned=()=>!(source==='won'&&demoRecord)&&progress[stageKey(who,2)];
 const book=()=>earned()||samples[who],tally=()=>Number(!!(book().seen&1))+Number(!!(book().seen&2));
 function silenceUI(){
  $('reelAudio').innerHTML=icon(quiet?'mute':'sound')+(quiet?'开声音':'有声');
  $('roomAudio').innerHTML=icon(quiet?'mute':'sound');
  for(const b of [$('reelAudio'),$('roomAudio')])b.setAttribute('aria-label',quiet?'开启影片声音':'关闭影片声音');
  v.muted=quiet||phase==='object'
 }
 function roomArt(){
  const c=info();
  $('coverArt').src=media(cover(who));$('coverArt').alt=c.name+' · '+c.films[2];
  $('series').textContent=c.name+'　✦　双结局';$('storyTitle').textContent=c.films[2];$('hook').textContent=plot().line;
  $('storyCount').textContent=(earned()&&storageOK?'已收藏':'本次体验')+'　'+tally()+' / 2 个结局';
  $$('#lineup button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===who)));
 }
 function stop(keepFrame=false){
  seq++;clearTimeout(wait);cancelAnimationFrame(paintId);
  v.onended=v.onplaying=v.onpause=v.ontimeupdate=v.onwaiting=v.onerror=v.onloadedmetadata=null;
  v.pause();$('still').onload=null;
  if(!keepFrame){v.removeAttribute('src');v.removeAttribute('poster');v.load()}
  $('magic').hidden=true;$('filmNotice').hidden=true;$('tryReel').hidden=true
 }
 function room(){
  stop();phase='room';showHub=true;mode='storyRoom';
  $('story').hidden=true;$('storyRoom').hidden=false;
  roomArt();silenceUI()
 }
 function leave(){
  stop();phase='';$('story').hidden=$('storyRoom').hidden=true;
  if(source==='album'){
   const card=focusBefore?.dataset.film;
   openShelf(true);
   focusBefore=card?document.querySelector('[data-film="'+card+'"]'):$('albumStories')
  }else{mode=source;layers(source==='won'?null:source)}
  if(focusBefore?.isConnected)focusBefore.focus({preventScroll:true})
 }
 function enter(i,play=false,direct=false){
  if(!['lobby','album','won'].includes(mode))return;
  source=mode;focusBefore=document.activeElement;who=i;
  if(source==='album')shelfScroll=$('shelf').scrollTop;
  showHub=direct||!play;
  quiet=direct&&play?true:(storyPref??muted);
  stopVoice();tell('');layers('stories');
  if(play)start('intro');else room()
 }
 function back(){
  if(mode==='reel'&&showHub)room();else leave()
 }
 function header(label,title){
  $('part').textContent=label;$('reelName').textContent=info().name+' · '+title
 }
 function display(kind){
  phase=kind;mode='reel';$('storyRoom').hidden=true;$('story').hidden=false;
  $('story').dataset.step=kind;
  const clocked=kind==='intro'||kind==='ending';
  $('stripPrompt').hidden=$('reelTools').hidden=!clocked;
  $('dialogue').textContent='';$('respond').hidden=kind!=='intro';
  $('touchNote').hidden=$('spot').hidden=kind!=='object';
  $('fork').hidden=kind!=='choose';$('finishStory').hidden=kind!=='done';
  $('still').hidden=true;
  if(kind==='choose'||kind==='done'){
   const img=$('still');
   img.onload=()=>{img.hidden=false};
   if(img.complete&&img.naturalWidth)img.hidden=false
  }
  $('tryReel').hidden=$('filmNotice').hidden=true;
  $('reelPlay').innerHTML=icon('pause');$('reelSeek').value=0;$('reelTime').textContent='0:00 / 0:06';
  if(kind==='intro'||kind==='choose')header(kind==='intro'?'互动视频 · 序幕':'第一步 · 选择剧情',info().films[2]);
  else if(kind==='object')header('第二步 · 触碰道具',path()[0]);
  else header('结局 '+(branch+1)+' / 2',info().films[3+branch])
 }
 function position(){
  const w=$('story').clientWidth,h=$('story').clientHeight,s=Math.max(w/540,h/960);
  const x=(w-540*s)/2+path()[2]*s,y=(h-960*s)/2+path()[3]*s;
  const spot=$('spot');spot.style.left=x+'px';spot.style.top=y+'px';spot.style.setProperty('--light',path()[4]);
  return [x,y,w,h]
 }
 function showChoices(){
  if(phase==='done')$('still').src=media(cover(who));
  stop(true);display('choose');
  const used=book().seen;
  $('fork').innerHTML='<p>'+plot().hint+'</p><div class="paths">'+plot().paths.map(([label],i)=>
   '<button class="option" data-pick="'+i+'"><i></i><b>'+label+'</b><span>'+(used&(1<<i)?'✓ 已看':'选择 ›')+'</span></button>').join('')+
   '</div><div class="footlinks"><button id="introAgain">重看开场</button><button id="hubFromFork">换位女王</button></div>';
  $$('#fork .option').forEach((b,i)=>{
   const art=b.querySelector('i');background(art,file(who,i+'.webp'));art.style.backgroundPosition=(plot().paths[i][2]/540*100)+'% '+(plot().paths[i][3]/960*100)+'%';
   b.onclick=()=>start('object',i)
  });
  $('introAgain').onclick=()=>start('intro');$('hubFromFork').onclick=room
 }
 function done(){
  const r=book();r.seen|=1<<branch;
  if(earned())save();
  stop(true);display('done');
  const msg=earned()&&storageOK?'已收藏':'本次已看';
  $('finishStory').innerHTML='<small>'+msg+'　'+tally()+' / 2 个结局</small><h2>'+info().films[3+branch]+'</h2>'+
    '<button id="otherPath" class="primary">试试另一条路 · '+plot().paths[1-branch][0]+'</button>'+
    '<div class="footlinks"><button id="revisit">重看结局</button><button id="againPick">重新选择</button><button id="returnStory">'+
    (showHub?'换位女王':source==='won'?'返回结算':source==='album'?'返回影集':'返回选角')+'</button></div>';
  $('otherPath').onclick=()=>start('object',1-branch);$('againPick').onclick=showChoices;
  $('revisit').onclick=()=>start('ending',branch);$('returnStory').onclick=back
 }
 function update(){
  if(phase!=='intro'&&phase!=='ending')return;
  const s=v.currentTime||0,i=phase==='intro'?0:branch+1;
  $('reelSeek').max=v.duration||6.5;$('reelSeek').value=s;
  $('reelTime').textContent='0:0'+Math.floor(s)+' / 0:06';
  $('dialogue').textContent=s<.58?'':dialogue[who][i][+(s>=changes[who][i])];
  $('reelPlay').innerHTML=icon(v.paused?'play':'pause');
  $('reelPlay').setAttribute('aria-label',v.paused?'继续播放':'暂停')
 }
 function notice(txt){
  clearTimeout(wait);$('filmNotice').hidden=!txt;$('filmNotice').textContent=txt
 }
 function manual(text,action){
  notice('');$('tryReel').innerHTML=icon('play')+text;$('tryReel').hidden=false;$('tryReel').onclick=action
 }
 function run(){
  const ticket=seq;
  if(document.hidden)return;
  $('tryReel').hidden=true;
  v.play().catch(e=>{
   if(ticket!==seq||e.name==='AbortError'||v.error)return;
   manual('点击播放',run)
  })
 }
 function toggle(){
  if(!['intro','ending','object'].includes(phase))return;
  if(v.error){start(phase,branch);return}
  if(v.paused)run();else v.pause()
 }
 function start(kind,pick=-1,hit=false){
  stop();branch=pick;display(kind);const current=seq;
  const valid=()=>seq===current&&mode==='reel'&&kind===phase;
  const stem=file(who,kind==='intro'?'intro':pick);
  const uri=kind==='ending'?'assets/films/'+info().key+(3+branch)+'.mp4':stem+'.mp4';
  const poster=kind==='intro'?file(who,'scene.webp'):stem+'.webp';
  v.poster=kind==='ending'&&!hit?finalPoster():media(poster);
  v.loop=kind==='object';silenceUI();
  if(kind==='object'){
   position();$('tapProp').textContent=path()[1];$('spot').setAttribute('aria-label',path()[1]);
  }
  function buffer(){
   clearTimeout(wait);wait=setTimeout(()=>{if(valid()&&!v.error&&!v.ended&&v.readyState<3)notice('视频加载中…')},550)
  }
  v.onloadedmetadata=v.ontimeupdate=update;
  v.onwaiting=buffer;
  v.onplaying=()=>{if(!valid())return;if(document.hidden){v.pause();return}notice('');$('tryReel').hidden=true;update()};
  v.onpause=()=>{if(valid()&&!v.ended&&!v.error&&!v.loop&&v.currentTime<v.duration-.02){update();manual('继续播放',run)}};
  v.onended=()=>{if(valid()&&!v.loop){if(kind==='intro')showChoices();else done()}};
  v.onerror=()=>{if(valid()&&v.getAttribute('src'))manual('视频加载失败，点此重试',()=>start(kind,pick))};
  // Keep the last decoded frame under the overlay until the still is ready.
  $('still').src=kind==='ending'?finalPoster():media(cover(who));
  v.src=media(uri);buffer();run();
  if(hit)spark()
 }
 function spark(){
  if(reduce)return;
  const canvas=$('magic'),ctx=canvas.getContext('2d'),[x,y,w,h]=position();
  const res=Math.min(2,devicePixelRatio||1),col=path()[4],idx=who*2+branch;
  canvas.width=w*res;canvas.height=h*res;canvas.hidden=false;ctx.scale(res,res);
  const stars=Array.from({length:76},(_,i)=>{const a=i*2.39996,r=(.4+.6*Math.random())*w;
   return {vx:r*Math.cos(a),vy:r*Math.sin(a),a,d:1+Math.random()*3.3}});
  const since=performance.now();
  function step(now){
   const t=(now-since)*.001;if(t>=1.45){canvas.hidden=true;return}
   ctx.clearRect(0,0,w,h);ctx.save();ctx.translate(x,y);
   ctx.globalCompositeOperation='lighter';
   const g=ctx.createRadialGradient(0,0,0,0,0,w*(.09+t));
   g.addColorStop(0,'white');g.addColorStop(.33,col);g.addColorStop(1,col+'00');
   ctx.globalAlpha=Math.max(0,1-t*1.95);ctx.fillStyle=g;ctx.fillRect(-w,-h,2*w,2*h);
   for(let i=0;i<3;i++){
    const r=(t*1.4-i*.18)*w;if(r<0)continue;
    ctx.globalAlpha=Math.max(0,.8-r/w);ctx.lineWidth=2;ctx.strokeStyle=col;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke()
   }
   for(const p of stars){
    const drift=1-Math.exp(-t*2.2);ctx.save();ctx.globalAlpha=Math.max(0,1-t*.71);
    ctx.translate(p.vx*drift,p.vy*drift+(idx===4?-240*t:idx===2?-100*t:68*t*t));
    ctx.rotate(p.a+t*3.2);ctx.fillStyle=col;ctx.beginPath();
    if(idx===1||idx===3)ctx.ellipse(0,0,p.d*.88,p.d*2.3,0,0,Math.PI*2);
    else{ctx.moveTo(0,-p.d*2);ctx.lineTo(p.d*.6,0);ctx.lineTo(0,p.d*2);ctx.lineTo(-p.d*.6,0)}
    ctx.fill();ctx.restore()
   }
   ctx.restore();paintId=requestAnimationFrame(step)
  }
  paintId=requestAnimationFrame(step)
 }
 function bind(){
  v=$('reel');storyPref=cache('storySilent')===null?null:cache('storySilent')==='1';
  $('storyEntry').onclick=$('albumStories').onclick=()=>enter(role);
  $('storyExtra').onclick=()=>enter(role,true);
  $('roomBack').onclick=leave;$('reelBack').onclick=back;
  $('lineup').innerHTML=cast.map((c,i)=>'<button aria-label="'+c.name+'" data-queen="'+i+'"><i></i><span>'+c.name+'</span></button>').join('');
  $$('#lineup button').forEach((b,i)=>{background(b.firstChild,cover(i));b.onclick=()=>{who=i;roomArt()}});
  $('screenNow').onclick=()=>start('intro');
  $('roomAudio').onclick=$('reelAudio').onclick=()=>{storyPref=quiet=!quiet;cache('storySilent',+quiet);silenceUI()};
  $('respond').onclick=$('repick').onclick=showChoices;
  $('spot').onclick=$('tapProp').onclick=()=>{if(phase==='object')start('ending',branch,true)};
  $('reelPlay').onclick=toggle;
  v.onclick=()=>{if(phase!=='object')toggle()};
  $('reelReplay').onclick=()=>start(phase,branch);
  $('reelSeek').oninput=e=>{if(Number.isFinite(v.duration)){v.currentTime=Number(e.target.value);update()}};
  document.addEventListener('visibilitychange',()=>{
   if(mode!=='reel')return;
   if(document.hidden)v.pause();else if(phase==='object'&&!v.error)run();else if(['intro','ending'].includes(phase)&&v.paused&&!v.error)manual('继续播放',run)
  });
  addEventListener('keydown',e=>{if(e.key==='Escape'&&['reel','storyRoom'].includes(mode)){e.preventDefault();e.stopImmediatePropagation();back()}},true);
  new ResizeObserver(()=>{if(phase==='object')position()}).observe($('story'))
 }
 return {enter,bind,cover}
})();
