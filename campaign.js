'use strict';
const cast=[
 {key:'moon',name:'绯月',realm:'蔷薇王庭',power:'荆棘回春',detail:'为受损最重的守塔恢复生命',tint:'#ffaca8',shade:'#4c102a',levels:['月影庭院','蔷薇长廊','深夜钟楼'],films:['假面舞会','未寄的信','午夜之约','停驻的时光','第一朵玫瑰'],choices:['让时钟停下','陪她走到天亮']},
 {key:'ice',name:'霜璃',realm:'极光冰宫',power:'极地寒潮',detail:'降低全军移速与攻速',tint:'#9beaff',shade:'#103459',levels:['飞雪回廊','镜湖冰桥','极光之巅'],films:['沉睡的琴','冰镜蝶影','雪境岔路','极光降临','赠你春天'],choices:['留下等极光','跟随蝴蝶']},
 {key:'flame',name:'烬歌',realm:'赤焰帝都',power:'流火齐射',detail:'灼伤每一路的前排士兵',tint:'#ffc586',shade:'#61291a',levels:['金沙城门','不死鸟殿','天灯港湾'],films:['沙丘竞逐','掌上火凰','灯火与海','天灯许愿','向海出发'],choices:['一起放天灯','扬帆去看海']}
];
const cueLines={"moon":["月色正好，来一局？","剑士，跟上！","弓弦拉满！","盾卫，列阵！","选好路了吗？","魔力不够了。","小心蔷薇！","漂亮的一击！","披风归你。","还真有两下子。","王冠就先借你。","好快的剑！","红裙好看吗？","你赢了，跟我来。","舞会开始了。猜猜看，面具下面的人是谁？","这封信，我写了三次。最后，只留下了你的名字。","钟声响起之前，选一个留住今晚的办法吧。","让指针停在此刻。今夜，整座钟楼只属于我们。","陪我走到天亮吧。看，第一朵玫瑰开了。"],"ice":["踏过冰桥，来见我吧。","剑锋出鞘。","瞄准冰晶。","举起盾牌。","冰面很滑哦。","等魔力恢复。","寒潮来了。","竟然击中了。","风停了。","寒冰碎了。","王冠融化了。","好准。","冰封解除了。","是你，唤醒了我。","听，这架琴已经沉默了百年。你来了，它才肯开口。","冰镜里飞出一只蝴蝶。它说，春天就在山的另一边。","跟着蝴蝶走，还是留在这里，等一场极光？","那就再等一会儿。抬头看，整片天空都亮了。","原来春天真的在这里。第一枝梅花，送给你。"],"flame":["我的城门，可没那么好破！","剑士，冲锋！","一箭穿心！","盾卫，顶住！","来，追上我！","先攒点魔力。","当心烈焰！","好身手！","披风送你！","打得漂亮！","拿去吧！","出手够快！","痛快！","这场算你赢！","越过这片沙丘，就到我的故乡了。敢不敢和我赛一场？","这是我的老朋友。别怕，它只是在和你打招呼。","城里要放天灯了。你想留下，还是跟我去看海？","好啊，一起许个愿吧。看，天灯飞得比星星还高。","上船！风正好。明天醒来，我们就到新的国度了。"]};
const cueTimes=[[0.38,3.1],[3.88,5.65],[6.43,8.2],[8.98,10.75],[11.53,13.3],[14.08,15.85],[16.63,18.4],[19.18,20.95],[21.73,23.5],[24.28,26.05],[26.83,28.6],[29.38,31.15],[31.93,33.7],[34.48,36.7]];
const challenges=['初探','强攻','决战'];
let powerUntil=-1,role=0,stage=0,progress={},nextSkill=0,pose='',poseTimer,talking,priority=-1,untilVoice=0,speakSeq=0,lastCue={},clipIndex,fromTheatre,storageOK=true;
const person=()=>cast[role],stageKey=(i=role,n=stage)=>cast[i].key+n;
const media=src=>window.mediaMap?.[src]||src;
const poster=(i,n)=>'assets/'+(n===2?(i===0?'rose':cast[i].key+'g'):'films/'+cast[i].key+'s'+n)+'.webp';
const background=(el,url)=>el.style.backgroundImage='url("'+media(url)+'")';
const bank={},samples={},decoded={},artCache={};
function rolePaths(i){
 const k=cast[i].key,files=i?[k,k+'g',k+'b',k+'w',k+'f']:['armor','gown','blink','moonw','moonf'];
 return Object.fromEntries(['armor','gown','blink','wink','fierce'].map((f,j)=>[f,'assets/'+files[j]+'.webp']))
}
function readChoice(){
 role=Math.max(0,cast.findIndex(h=>h.key===(query.get('role')||cache('role'))));
 stage=[1,2,3].includes(+query.get('stage'))?+query.get('stage')-1:Math.max(0,[0,1,2].indexOf(Number(cache('stage-'+role))));
 try{const p=JSON.parse(cache('films'));if(p&&typeof p==='object')progress=p}catch{}
}
function save(){
 const data=JSON.stringify(progress);storageOK=cache('films',data)===data;
}
function keepChoice(){cache('role',person().key);cache('stage-'+role,stage)}
async function loadCast(i){
 if(!artCache[i]){
  const art={};await Promise.all(Object.entries(rolePaths(i)).map(([key,src])=>new Promise((resolve,reject)=>{
   const img=art[key]=new Image();img.onload=resolve;img.onerror=reject;img.src=media(src)
  })));artCache[i]=art
 }
 return artCache[i]
}
function preloadVoice(i){
 const src='assets/voice/'+cast[i].key+'.mp3';
 if(!samples[i])samples[i]=fetch(media(src)).then(r=>{if(!r.ok)throw Error('audio');return r.arrayBuffer()}).catch(()=>{delete samples[i];return null});
 return samples[i]
}
function syncButtons(){
 for(const id of ['music','filmSound']){
  $(id).innerHTML=icon(muted?'mute':'sound');$(id).setAttribute('aria-label',muted?'开启声音':'关闭声音')
 }
 $('player').muted=muted
}
function toggleSound(){
 muted=!muted;cache('silent',+muted);soundIcon();syncButtons();stopVoice();
 if(!muted){audioOn();if(mode==='lobby')react(0);else if(mode==='play')react(1+selected)}
 if(mode==='play')tell(muted?'声音已关':'声音已开',620)
}
function currentPose(){if(breaking)return ['fierce','wink','fierce','blink','wink'][breaking.t.id];return mode==='play'?pose:''}
function stopVoice(){
 speakSeq++;if(talking){try{talking.stop()}catch{}talking=null}
 clearTimeout(poseTimer);pose='';priority=-1;untilVoice=0;$('speech').hidden=true;
}
function holdVoice(flag){
 if(!actx||muted)return;
 if(flag&&actx.state==='running')actx.suspend().catch(()=>{});
 if(!flag&&actx.state==='suspended'&&!document.hidden)actx.resume().catch(()=>{});
}
function react(n){
 const now=performance.now(),i=role,key=cast[i].key,text=cueLines[key][n];
 const rank=n>=8?4:n===6?3:n===7?0:n===4?1:2;
 if(n<8&&((now-(lastCue[n]??-1e5)<(n===7?6800:n===5?3500:n===6?2500:625))||(now<untilVoice&&(priority>rank||rank===priority&&n!==0&&n>3))))return;
 stopVoice();lastCue[n]=now;priority=rank;
 const [start,end]=cueTimes[n],length=(end-start+.29)/1.17;
 untilVoice=now+length*1000;
 pose=['wink','fierce','wink','fierce','wink','blink','fierce','blink','fierce','wink','fierce','blink','wink','wink'][n];
 if(mode==='play'&&!breaking){
  $('speech').textContent='“'+text+'”';$('speech').hidden=false;
  paint(wear(),false)
 }
 poseTimer=setTimeout(()=>{pose='';$('speech').hidden=true},length*1000);
 if(muted)return;
 audioOn();if(!actx)return;
 const id=speakSeq;
 (async()=>{
  if(!decoded[i]){
   const bytes=await preloadVoice(i);if(!bytes)throw Error('voice');if(id!==speakSeq)return;
   decoded[i]=await actx.decodeAudioData(bytes.slice(0))
  }
  if(id!==speakSeq||muted||document.hidden||i!==role)return;
  const src=talking=actx.createBufferSource();src.buffer=decoded[i];src.connect(actx.destination);
  src.start(0,(start-.14)/1.17,length)
 })().catch(()=>{if(speakSeq===id)tell('语音加载失败，暂用字幕')})
}
function makeTower(t){
 t.lane=(t.lane+stage)%3;t.hp=t.max=Math.round(t.max*[.82,1,1.18][stage]);
 $('road'+t.lane).querySelector('.path').style.width=([1,2,0][stage]===t.lane?'48%':'32%');t.line=cueLines[person().key][8+t.id];$('mark'+t.id).style.bottom=((2-t.lane)*100/3+1)+'%';return t
}
function castReset(){
 demoRecord=null;powerUntil=-1;nextSkill=3.2;lastCue={};lastPaint='';$('inspect').querySelector('b').textContent=person().name+' · 第'+(stage+1)+'关';
 $('picture').setAttribute('aria-label',person().name+'的战甲');
 game.style.setProperty('--heroArt','url("'+media(rolePaths(role).armor)+'")');theme();
}
function powerTick(){
 if(elapsed<nextSkill||!army.some(u=>u.hp>0&&front(u.lane)))return;
 const color=person().tint;
 if(role===0){
  const target=towers.filter(t=>alive(t)&&t.hp<t.max).sort((a,b)=>b.max-b.hp-(a.max-a.hp))[0];
  if(!target)return;
  const heal=Math.min(target.max-target.hp,14+stage*5);target.hp+=heal;
  burst(target.x,(target.lane+.45)/3,color,16,false);
  fxList.push({type:'text',str:'+'+heal,x:target.x-.04,y:(target.lane+.4)/3,total:1,life:1,color:'#83ffae'})
 }else{
  const victims=role===1?army:L.map((_,a)=>army.filter(u=>u.lane===a).sort((a,b)=>b.x-a.x)[0]).filter(Boolean);
  for(let u of victims){
   if(role===1){u.chill=u.slow=1.7+stage*.2}else{u.hp-=16+stage*4;u.hit=.23;u.burn=.64}
   burst(u.x,(u.lane+.47)/3,color,14,false);
   boltList.push({lane:u.lane,from:.93,to:u.x,life:.35,total:.35,color});
  }
  army=army.filter(u=>u.hp>0)
 }
 nextSkill=elapsed+[7.2,6.3,5.4][stage];powerUntil=elapsed+1.6;react(6)
}
function theme(){
 const c=person();game.style.setProperty('--hue',c.tint);game.style.setProperty('--tone',c.shade)
}
function layers(active){
 for(const id of ['theatre','album','lobby'])$(id).hidden=active!==id;
 for(const id of ['hero','battle','orders'])$(id).inert=!!active;
 $('ending').inert=!!active
}
function home(){
 demoRecord=null;stopVoice();hold=null;mode='lobby';$('modal').hidden=true;$('modal').className='';$('ending').hidden=true;tell('');
 layers('lobby');drawLobby();
}
function drawLobby(){
 const c=person(),p=progress[stageKey()];theme();
 $('keyArt').src=media(rolePaths(role).armor);$('keyArt').alt=c.name+'女王';
 $('realm').textContent=c.realm;$('queen').textContent=c.name;
 $('power').innerHTML='<b>'+c.power+'</b>　'+c.detail;
 $('total').textContent=Object.keys(progress).length+'/9';
 $$('#roster button').forEach((el,j)=>el.setAttribute('aria-pressed',String(j===role)));
 $('stages').innerHTML=c.levels.map((name,j)=>'<button data-stage="'+j+'" aria-pressed="'+(j===stage)+'"><small>'+(progress[stageKey(role,j)]?'✓ ':'')+'0'+(j+1)+' · '+challenges[j]+'</small>'+name+'</button>').join('');
 $$('#stages button').forEach((b,j)=>b.onclick=()=>{stage=j;keepChoice();drawLobby();audioOn();sfx('select')});
 $('reward').disabled=!p&&stage!==2;$('reward').onclick=()=>openMovie(role,stage);
 $('reward').innerHTML=icon('play')+(p?'点击回看':stage===2?'直接体验':'通关解锁')+(stage===2?'互动视频':'短片')+'《'+c.films[stage]+'》';
 preloadVoice(role);
}
function chooseRole(j){
 role=(j+3)%3;stage=Math.max(0,[0,1,2].indexOf(Number(cache('stage-'+role))));keepChoice();
 drawLobby();lastCue={};react(0);loadCast(role).catch(()=>{})
}
async function startBattle(){
 if(mode==='prepare')return;
 keepChoice();audioOn();stopVoice();mode='prepare';$('loading').hidden=false;$('loadNote').textContent='正在集结军团…';
 try{
  Object.assign(assets,await loadCast(role));layers(null);reset();$('loading').hidden=true;react(0)
 }catch{
  $('loading').hidden=true;home();$('reward').textContent='立绘加载失败，请重新挑战'
 }
}
// Demo endings use a transient record, even for a previously cleared stage.
let demoRecord=null;
function skipStage(){
 const paused=mode==='modal'&&uiFrom==='play'&&$('modal').classList.contains('menu');
 if(mode!=='play'&&mode!=='lobby'&&!paused)return;
 const cleared=mode!=='lobby'&&!towers.some(alive);
 keepChoice();stopVoice();audioOn();hold=null;tell('');
 if(breaking)film.stopLive();
 queue=[];endingAt=0;boltsReset();$('modal').hidden=true;$('modal').className='';
 layers(null);end(!cleared)
}
function completeStage(demo){
 const key=stageKey(),old=progress[key],c=person(),root=$('ending');
 demoRecord=demo?{seen:0}:null;
 if(!demo){
  progress[key]={best:Math.min(old?.best||Infinity,elapsed),runs:(old?.runs||0)+1,seen:old?.seen||0};
  save();react(13)
 }
 background(root,poster(role,stage));
 root.querySelector('.eyebrow').textContent=c.name+'　✦　'+c.levels[stage]+'　✦　'+(demo?'演示模式':'第 '+progress[key].runs+' 次通关');
 root.querySelector('h1').textContent=demo?'已跳过本关':old?'再度攻陷':'五塔尽破';
 root.querySelector('p').textContent=demo?'可直接观看剧情，演示不计入战绩':storageOK?'“'+cueLines[c.key][13]+'”':'浏览器限制存储，进度仅本次有效';
 $('record').hidden=demo;$('history').hidden=demo;$('nextDemo').hidden=!demo||stage===2;
 $('again').textContent=demo?'挑战本关':'重打本关';
 $('watch').innerHTML=icon('play')+(demo?'观看':old?'回看':'新解锁')+(stage===2?'互动视频':'短片')+'《'+c.films[stage]+'》';
 $('storyExtra').hidden=stage===2;$('storyExtra').innerHTML=icon('play')+'互动视频 · '+c.films[2]+' ›';
 $('advance').textContent=stage<2?'挑战下一关 · '+c.levels[stage+1]+'  ›':'进入女王影集  ›';
 return progress[key]?.best
}
function showEntry(){
 if(['cinema','interactive'].includes(query.get('view'))){home();stories.enter(role,query.get('view')==='interactive',true)}
 else if(query.get('view')==='demo')skipStage();
 else if(query.get('view')==='album')openShelf();
 else if(!query.has('layout')&&!['battle','armor','break','layout'].includes(query.get('view')))home()
}
async function initCast(){
 if(location.protocol==='file:'&&!window.mediaMap){
  await new Promise(resolve=>{const js=document.createElement('script');js.onload=js.onerror=resolve;js.src='assets/voice/local.js';document.head.append(js)})
 }
 artCache[role]=Object.fromEntries(Object.keys(rolePaths(role)).map(k=>[k,assets[k]]));
 $('roster').innerHTML=cast.map((c,i)=>'<button data-role="'+c.key+'" aria-label="'+c.name+'"><i></i><span>'+c.name+'</span></button>').join('');
 $$('#roster button').forEach((b,i)=>{background(b.firstChild,rolePaths(i).armor);b.onclick=()=>chooseRole(i)});
 $('backRole').onclick=()=>chooseRole(role-1);$('nextRole').onclick=()=>chooseRole(role+1);
 $('lobbySkip').onclick=$('battleSkip').onclick=skipStage;
 $('nextDemo').onclick=()=>{if(mode!=='won'||!demoRecord||stage>=2)return;stage++;keepChoice();sfx('select');completeStage(true)};
 $('toHome').onclick=home;$('start').onclick=startBattle;$('music').onclick=toggleSound;$('openAlbum').onclick=openShelf;
 $('albumBack').onclick=home;$('watch').onclick=()=>openMovie(role,stage);
 $('advance').onclick=()=>{if(stage===2)openShelf();else{stage++;startBattle()}};
 let origin;$('lobby').onpointerdown=e=>{origin=e.clientX};
 $('lobby').onpointerup=e=>{if(e.target.closest('button')||origin==null)return;let dx=e.clientX-origin;if(Math.abs(dx)>54)chooseRole(role-Math.sign(dx));origin=null};
 bindPlayer();stories.bind();syncButtons();preloadVoice(role)
}

let movieRecord,movieRole=0,movieStage=0,playId=0,shelfScroll=0;
function openShelf(restore=false){
 stopVoice();mode='album';layers('album');$('ending').hidden=true;
 $('albumCount').textContent=Object.keys(progress).length+' / 9';
 $('shelf').innerHTML=cast.map((c,i)=>'<section><h3>'+c.name+'<small>'+c.realm+'</small></h3><div class="shelfRow">'+c.levels.map((n,j)=>{
  const p=progress[stageKey(i,j)],seen=(p?.seen||0),tag=j===2?(p?'互动 '+((seen&1)+(seen>>1))+'/2':'互动试看'):'短片';
  return '<button data-film="'+i+j+'" class="'+(p?'lit':j===2?'sample':'locked')+'"><i><em>'+tag+'</em><b>'+(p||j===2?icon('play'):'<svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3M12 14v3"/></svg>')+'</b></i><strong>'+c.films[j]+'</strong><small>'+(p?'播放影片':j===2?'体验互动视频 ›':'挑战第 '+(j+1)+' 关 ›')+'</small></button>'
 }).join('')+'</div></section>').join('')+'<p>'+(storageOK?'通关后收藏影片，进度保存在当前浏览器。':'当前浏览器限制存储，关闭后进度会丢失。')+'</p>';
 $$('#shelf button').forEach((b,k)=>{
  const i=Math.floor(k/3),j=k%3;background(b.firstChild,j===2?stories.cover(i):poster(i,j));
  b.onclick=()=>{
   if(j===2||progress[stageKey(i,j)])openMovie(i,j);
   else{role=i;stage=j;keepChoice();home();$('start').focus({preventScroll:true})}
  }
 });$('shelf').scrollTop=restore===true?shelfScroll:0
}
function openMovie(i,j){
 if(j===2){stories.enter(i,true);return}
 movieRecord=mode==='won'&&demoRecord?demoRecord:progress[stageKey(i,j)];
 if(!movieRecord)return;
 fromTheatre=mode;movieRole=i;movieStage=j;shelfScroll=$('shelf').scrollTop;
 stopVoice();mode='movie';layers('theatre');playClip(j)
}
function closeMovie(){
 ++playId;const v=$('player');v.pause();v.removeAttribute('src');v.load();
 if(fromTheatre==='album')openShelf(true);
 else if(fromTheatre==='lobby')home();
 else{layers(null);mode='won';$('watch').focus({preventScroll:true})}
}
function playClip(idx){
 const c=cast[movieRole],v=$('player');clipIndex=idx;const id=++playId;
 $('decisions').hidden=true;$('captions').textContent='';$('seek').value='0';$('elapsed').textContent='0:00';
 $('movieName').textContent=c.name+' · '+c.films[idx];$('videoCenter').hidden=true;
 v.muted=muted;v.poster=media(idx<3?poster(movieRole,idx):'assets/films/'+c.key+'s'+(idx-1)+'.webp');
 v.src=media('assets/films/'+c.key+idx+'.mp4');v.play().catch(()=>{if(id===playId&&!v.error)$('videoCenter').hidden=false})
}
function movieEnd(){
 if(mode!=='movie')return;
 const idx=clipIndex,c=cast[movieRole],area=$('decisions');
 $('captions').textContent='';$('videoCenter').hidden=true;area.hidden=false;
 const back=fromTheatre==='won'?'返回结算':fromTheatre==='album'?'返回影集':'返回选角';
 area.innerHTML='<h3>'+c.films[idx]+' · 完</h3><button class="primary" id="moreStory">互动视频 · '+c.films[2]+' ›</button><div class="row"><button class="alt" id="alternative">再看一次</button><button class="alt" id="videoReturn">'+back+'</button></div>';
 $('moreStory').onclick=()=>{const i=movieRole;closeMovie();stories.enter(i,true)};
 $('alternative').onclick=()=>playClip(idx);$('videoReturn').onclick=closeMovie
}
function bindPlayer(){
 const v=$('player'),slider=$('seek');
 function updateVideo(){
  if(mode!=='movie')return;
  const t=v.currentTime;slider.max=v.duration||6.5;slider.value=t;$('elapsed').textContent='0:0'+Math.floor(t);
  const script=cueLines[cast[movieRole].key][14+clipIndex],parts=script.match(/^(.+?[。！？])(.+)$/);
  $('captions').textContent=t<.48||v.ended||!$('decisions').hidden?'':parts&&parts[1].length>=5&&parts[2].length>=5?(t<.76+5.04*parts[1].length/script.length?parts[1]:parts[2]):script
 }
 function state(){
  $('moviePlay').innerHTML=icon(v.paused?'play':'pause');$('moviePlay').setAttribute('aria-label',v.paused?'播放':'暂停');
  $('videoCenter').hidden=!v.paused||v.ended||!$('decisions').hidden
 }
 function toggle(){
  if(v.ended||v.error){playClip(clipIndex);return}
  if(!v.paused)v.pause();else v.play().catch(state)
 }
 $('moviePlay').onclick=$('videoCenter').onclick=v.onclick=toggle;
 $('movieBack').onclick=closeMovie;$('filmSound').onclick=toggleSound;$('replay').onclick=()=>playClip(clipIndex);
 v.onplay=v.onpause=state;v.ontimeupdate=v.onloadedmetadata=updateVideo;v.onended=movieEnd;
 v.onerror=()=>{if(mode!=='movie'||!v.getAttribute('src'))return;$('decisions').hidden=false;$('decisions').innerHTML='<h3>影片加载失败</h3><button id="retryFilm" class="primary">重新加载</button>';$('retryFilm').onclick=()=>playClip(clipIndex)};
 slider.oninput=()=>{if(!Number.isFinite(v.duration))return;$('decisions').hidden=true;v.currentTime=Number(slider.value);updateVideo();state()};
 slider.onchange=()=>{if(v.ended||Number(slider.value)>=v.duration)movieEnd()};
}
