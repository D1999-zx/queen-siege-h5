'use strict';
const $=id=>document.getElementById(id), $$=s=>Array.from(document.querySelectorAll(s)),game=$('game');
const URLS={armor:'assets/armor.webp',gown:'assets/gown.webp',blink:'assets/blink.webp',atlas:'assets/atlas.webp',court:'assets/court.webp',rose:'assets/rose.webp'};
const assets={}, pic=$('picture').getContext('2d'), board=$('units').getContext('2d'), fx=$('fx').getContext('2d');
const query=new URLSearchParams(location.search),layouts=[52,57,62],reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const L=['上路','中路','下路'],jobs=[
 {name:'剑士',color:'#346fba',cost:12,hp:88,range:.113,speed:.415,rate:.54,dmg:19,desc:'近战快攻'},
 {name:'游侠',color:'#9f49de',cost:16,hp:56,range:.36,speed:.385,rate:.68,dmg:24,desc:'远程狙击'},
 {name:'盾卫',color:'#d85029',cost:20,hp:205,range:.117,speed:.286,rate:.75,dmg:19,desc:'前排承伤'}
];
// The front tower in a lane shields the one behind it.
const specs=[
 ['披风',0,.616,3,89,'#78eaff','这件披风，算你的了。',[[.087,.681],[.93,.671]]],
 ['肩甲',0,.847,4,284,'#d18aff','这次，我可要认真了。',[[.203,.467],[.857,.504]]],
 ['王冠',1,.847,7,385,'#ffdc71','没了王冠，我依然是女王。',[[.49,.086]]],
 ['腰甲',2,.616,6,149,'#77ffc0','你的剑，还真够快。',[[.56,.85]]],
 ['胸甲',2,.847,5,305,'#ff8654','这身红裙，你喜欢吗？',[[.589,.597]]]
];
const pieces=[
'M0 705 L69 648 151 610 295 731 Q286 784 262 854 L212 919 184 1003 Q157 1105 43 1402 H0Z M1122 736 L1060 674 888 743 Q925 845 938 980 L963 1091 1090 1402 H1122Z',
'M132 465 Q212 497 276 586 L307 641 340 665 318 701 290 741 292 804 274 770 241 805 222 808 170 850 171 822 Q136 861 78 880 L118 819 172 722 123 730 76 723 122 690 Q61 706 21 654 Q70 677 105 647 L70 626 49 607 63 606 Q49 562 41 503 L92 556 141 576 122 549 155 555Z M889 626 L948 566 1042 519 1011 622 1044 610 1027 632 1083 606 1119 567 1112 647 1107 678 1074 701 1122 712 1093 741 1062 746 1084 773 1039 768 1085 846 1102 889 Q1056 866 1012 824 L1031 870 974 819 971 841 946 803 933 827 897 782 895 814 872 755Z',
'M262 0H822L764 275 662 212 460 223 329 303Z',
'M202 1402 L295 1255 358 1150 410 1132 409 1080 Q506 1029 576 1095 L615 1093 640 1047 679 1083 704 1103 780 1062 811 1159 882 1284 925 1402Z',
'M358 730 L386 692 414 668 540 679 698 710 848 698 864 729 883 775 892 823 Q889 887 824 940 L804 1018 Q800 985 773 978 L743 995 756 954 Q704 967 661 997 L650 1037 632 1002 Q581 965 541 957 L546 998 Q480 936 430 1017 L399 938 377 888Z'
].map(p=>new Path2D(p));
const faceMask=new Path2D('M449 332 Q461 269 542 265 L659 252 Q724 260 699 356 L653 455 Q614 511 563 477 L488 419Z');
const rects=[[0,0,416,378],[418,0,416,389],[837,0,417,388],[41,383,336,404],[447,391,353,395],[872,392,342,394],[40,801,343,449],[444,793,364,459],[844,931,404,294]];
const sprites=[];
function cropSprites(){
 rects.forEach(([x,y,w,h],i)=>{
 const s=document.createElement('canvas');s.width=w;s.height=h;
 s.getContext('2d').drawImage(assets.atlas,x,y,w,h,0,0,w,h);sprites.push(s);
 if(i<3){s.setAttribute('aria-hidden','true');$('art'+i).append(s)}
 });
}
let layout=Number(query.get('layout')),muted=false,actx;
if(!layouts.includes(layout))layout=57;
function cache(k,v){try{if(v!=null)localStorage.setItem('siege-v1-'+k,String(v));return localStorage.getItem('siege-v1-'+k)}catch{return null}}
muted=cache('silent')==='1';
const alive=t=>t.hp>0;
const front=lane=>towers.find(t=>t.lane===lane&&alive(t)),wear=()=>towers.map(alive);
const timeString=sec=>String(Math.floor(sec/60)).padStart(2,'0')+':'+String(Math.floor(sec%60)).padStart(2,'0');
const icon=k=>'<svg><use href="#i-'+k+'"/></svg>';
let towers,army,selected,mana,elapsed,started,mode='boot',historyLog,elapsedAll=0,ready=false,queue,breaking,endingAt,orders;
let focus=-1,highlight=-1,until=0,hold=null,nextDeploy=0,fxList=[],boltList=[],toastTimer,viewSet=null,viewIdx=0,uiFrom='play',viewButton,previousFrame=0;
let G={w:0,h:0,bh:0,by:0,hh:0,ratio:1},lastPaint='',nextBlink=2.9,blinkEnd=0;
function paint(mask=wear(),eyes=false){
 const pose=eyes?'blink':currentPose();const key=role+mask.map(Number).join('')+pose;
 if(key===lastPaint)return;lastPaint=key;
 pic.drawImage(assets.gown,0,0);
 for(let i of [0,4,1,2,3])if(mask[i]){
  pic.save();pic.clip(pieces[i]);pic.drawImage(assets.armor,0,0);pic.restore();
 }
 if(pose){pic.save();pic.clip(faceMask);const face=assets[pose];pic.drawImage(face,face.width===500?320:0,face.width===500?160:0);pic.restore()}
}
function size(){
 const w=game.clientWidth,h=game.clientHeight,dpr=Math.min(devicePixelRatio||1,2.25);
 const deck=$('orders').getBoundingClientRect().height;
 const hh=Math.round(Math.min(h*layout/100,h-deck-144));
 game.style.setProperty('--heroHeight',hh+'px');
 game.style.gridTemplateRows=hh+'px 1fr calc(var(--deck) + var(--safe))';
 const bh=$('battle').clientHeight;
 const pw=Math.max(hh*.8,Math.min(w,hh*.867)),ph=pw*1.25;G={w,h,bh,by:hh,hh,ratio:dpr,pw,ph,pad:(w-pw)*.5};
 $("portrait").style.cssText="width:"+pw+"px;height:"+ph+"px;left:"+G.pad+"px";$("hero").classList.toggle("narrow",pw<w-1);
 for(let [c,z] of [[board,bh],[fx,h]]){
  c.canvas.width=Math.round(w*dpr);c.canvas.height=Math.round(z*dpr);c.setTransform(dpr,0,0,dpr,0,0);
 }
 if(ready){drawBoard();drawFx(0);if(breaking)film.render(breaking)}
}
function soundIcon(){
 $('sound').innerHTML=icon(muted?'mute':'sound');
 $('sound').setAttribute('aria-label',muted?'打开音效':'关闭音效');
}
function audioOn(){
 if(muted)return;
 try{actx??=new (window.AudioContext||window.webkitAudioContext)();if(actx.state==='suspended')actx.resume().catch(()=>{})}catch{}
}
function sfx(kind){
 if(muted||!actx||actx.state!=='running')return;
 const a=actx,now=a.currentTime;
 const type={deploy:[530,145,.10,.06],hit:[220,64,.07,.038],snap:[930,178,.36,.075],select:[690,810,.063,.04],win:[170,51,.6,.09]}[kind];
 const [p,q,d,v]=type,osc=a.createOscillator(),g=a.createGain();
 osc.type=kind==='snap'?'triangle':'sine';osc.frequency.setValueAtTime(p,now);osc.frequency.exponentialRampToValueAtTime(q,now+d);
 g.gain.setValueAtTime(v,now);g.gain.exponentialRampToValueAtTime(.0001,now+d);
 osc.connect(g).connect(a.destination);osc.start();osc.stop(now+d);
 if(kind==='snap'||kind==='win'){
 const buf=a.createBuffer(1,Math.floor(a.sampleRate*.33),a.sampleRate);
 const ch=buf.getChannelData(0);for(let i=0;i<ch.length;i++)ch[i]=(Math.random()-.5)*Math.pow(1-i/ch.length,4);
 const n=a.createBufferSource(),v=a.createGain();n.buffer=buf;v.gain.value=.19;n.connect(v).connect(a.destination);n.start();
 }
}
function tell(text,d=980){clearTimeout(toastTimer);$('toast').textContent=text;if(text)toastTimer=setTimeout(()=>$('toast').textContent='',d)}
function menus(){
 $('stones').innerHTML='<i></i>'.repeat(5);
 $('roads').innerHTML=L.map((s,i)=>'<button class="road" id="road'+i+'" aria-label="'+s+'派兵"><span class="laneTitle"><b>'+s+'</b></span><span class="path">'+icon('go')+'</span></button>').join('');
 $('cards').innerHTML=jobs.map((u,i)=>'<button class="card" id="card'+i+'" style="--accent:'+u.color+'" aria-label="'+u.name+' '+u.cost+'魔力"><span class="art" id="art'+i+'"></span><span class="words">'+u.name+'<small><i class="mana"></i>'+u.cost+'</small></span></button>').join('');
 $('labels').innerHTML=specs.map(([name,lane,x],i)=>'<div class="mark" id="mark'+i+'" style="left:'+(x*100)+'%;bottom:'+((2-lane)*100/3+1.0)+'%"><div class="hp"><i id="hp'+i+'"></i></div><strong>'+name+'</strong></div>').join('');
 $$('.card').forEach((btn,i)=>btn.onclick=()=>choose(i));
 $$('.road').forEach((btn,i)=>{
  btn.onpointerdown=e=>{
   if(mode!=='play'||breaking||e.button!==0||hold)return;e.preventDefault();
   if(!front(i)){tell('这一路已攻破，换一路吧');return}
   audioOn();hold={i,id:e.pointerId,at:elapsedAll+.43};try{btn.setPointerCapture(e.pointerId)}catch{}
   deploy(i,true)
  };
  btn.onlostpointercapture=e=>{if(hold?.id===e.pointerId)hold=null};
  btn.onclick=e=>{if(e.detail===0&&mode==='play'){audioOn();deploy(i,true)}};
  btn.oncontextmenu=e=>e.preventDefault();
 });
 for(let k of ['pointerup','pointercancel'])addEventListener(k,e=>{if(hold?.id===e.pointerId)hold=null});
 $('pause').onclick=()=>{if(!breaking)menu()};
 $('inspect').onclick=()=>{if(!breaking)compare('preview')};
 $('close').onclick=()=>dismiss();
 $('sound').onclick=toggleSound;
 $('again').onclick=startBattle;$('history').onclick=()=>compare('history');
 document.addEventListener('visibilitychange',()=>{
   hold=null;if(!document.hidden)return;if(mode==='movie')$('player').pause();if(!breaking)stopVoice();
   if(breaking)film.pause(true);else if(mode==='play'&&started)menu();
 });
 addEventListener('blur',()=>hold=null);
 addEventListener('keydown',e=>{
 if(breaking){
  if(e.key==='Tab'){
   const buttons=Array.from($('cut').querySelectorAll('button')).filter(n=>getComputedStyle(n).visibility==='visible');
   const i=buttons.indexOf(document.activeElement);e.preventDefault();buttons[(i+(e.shiftKey?-1:1)+buttons.length)%buttons.length].focus();
  }else if(e.key==='Escape'||e.code==='Space'&&document.activeElement===$('filmPause')){
   e.preventDefault();if(!e.repeat)film.pause(!breaking.paused)
  }
  return
 }
 if(e.key==='Escape'){if(mode==='play')menu();else if(mode==='modal')dismiss();else if(mode==='movie')closeMovie();else if(mode==='album')home()}
 if(mode!=='play'||e.repeat)return;
 if(['1','2','3'].includes(e.key)){audioOn();deploy(+e.key-1,true)}
 });
 soundIcon();film.bind();
}
function choose(i){
 if(mode!=='play'||breaking||endingAt)return;
 audioOn();selected=i;react(1+i);update(true);sfx('select');
}
let hudMemo='';
function update(force=false){
 const gone=historyLog.length-1,clock=timeString(elapsed);
 let key=[selected,Math.floor(mana),clock,gone,focus,started,elapsed<powerUntil,army.map(u=>u.lane).join(''),towers.map(t=>t.hp)].join(':');
 if(!force&&hudMemo===key)return;
 hudMemo=key;
 $('count').textContent=gone+' / 5';
 $$('#stones i').forEach((i,j)=>i.classList.toggle('on',j<gone));
 $('mana').textContent=Math.floor(mana);$('fill').style.transform='scaleX('+mana/100+')';
 $('clock').textContent=clock;
 $('tip').hidden=started;
 const enemy=front(focus);
 $('feed').textContent=gone===5?'全线攻破':!started?'击破 5 座守塔':enemy&&army.some(u=>u.lane===focus)?'进攻 · '+enemy.name:'还剩 '+(5-gone)+' 座塔';
 if(!started)$('feed').textContent=jobs[selected].name+' · '+jobs[selected].desc;
 if(elapsed<powerUntil&&gone<5){$('feed').textContent='✦ '+person().power;$('feed').style.color=person().tint}else $('feed').style.color='';
 $$('.card').forEach((b,i)=>{b.setAttribute('aria-pressed',String(i===selected));b.classList.toggle('low',mana<jobs[i].cost)});
 for(let i=0;i<3;i++){
 const target=front(i),b=$('road'+i);
 b.classList.toggle('done',!target);b.classList.toggle('moving',army.some(u=>u.lane===i));b.classList.toggle('focus',focus===i&&!!target);
 b.setAttribute('aria-label',L[i]+(target?'派兵，目标'+target.name:'已攻破'))
 }
 towers.forEach(t=>{$('mark'+t.id).hidden=!alive(t);$('hp'+t.id).style.transform='scaleX('+Math.max(t.hp,0)/t.max+')';$('mark'+t.id).classList.toggle('hit',focus===t.lane&&front(focus)===t)})
}
function reset(){
 stopVoice();castReset();
 army=[];queue=[];boltsReset();selected=0;mana=100;elapsed=0;elapsedAll=0;focus=-1;highlight=-1;nextBlink=2.9;blinkEnd=0;nextDeploy=0;until=0;hold=null;started=false;orders=0;
 towers=specs.map(([name,lane,x,s,hp,color,line,spots],id)=>makeTower({id,name,lane,x,s,hp,max:hp,color,line,spots,last:-9,delay:.55}));
 historyLog=[{mask:wear(),name:'初始战甲'}];viewSet=null;breaking=null;endingAt=0;
 $('ending').hidden=true;$('modal').hidden=true;$('modal').className='';$('portrait').style.transform='';tell('');
 mode='play';size();update(true);paint();drawBoard();drawFx(0);
}
function boltsReset(){boltList=[];fxList=[]}
function deploy(i,manual=false){
 if(mode!=='play'||breaking||endingAt)return;
 const t=front(i);if(!t){if(manual)tell('这一路已攻破');return}
 if(!started){started=true;nextBlink=3.6;react(4)}
 const j=jobs[selected];
 if(manual){focus=i;highlight=t.id;until=elapsedAll+.62;update(true)}
 if(mana<j.cost){if(manual)react(5);if(manual)tell('魔力回复中，长按可自动出兵',780);return}
 if(elapsedAll<nextDeploy&&!manual)return;
 if(army.filter(u=>u.lane===i).length>=3){if(manual)tell('这一路已满员',580);return}
 focus=i;highlight=t.id;until=elapsedAll+.43;
 orders++;mana-=j.cost;nextDeploy=elapsedAll+.74;
 army.push({...j,kind:selected,lane:i,x:.087,delay:.06,swing:0,slow:0,no:orders,hit:0});
 sfx('deploy');update(true);
}
function strike(t,u){
 const dmg=u.dmg+(u.kind===1&&t.id===3?6:0);
 t.hp=Math.max(0,t.hp-dmg);if(t.hp>0)react(7);t.last=elapsedAll;
 highlight=t.id;until=elapsedAll+.22;
 const at=t.spots[Math.floor(Math.random()*t.spots.length)];
 burst(t.x,(t.lane+.44)/3,t.color,6,false);
 burst(at[0],at[1],t.color,4,true);
 fxList.push({type:'text',x:t.x-.08,y:(t.lane+.47)/3,life:.62,total:.62,color:'#ffda81',str:'−'+dmg});
 sfx('hit');
 if(!t.hp){
  burst(t.x,(t.lane+.52)/3,t.color,21,false);
  const after=wear();
  queue.push({t,before:historyLog[historyLog.length-1].mask.slice(),after});
  historyLog.push({name:t.name+'击破',mask:after,id:t.id});
  mana=Math.min(100,mana+12);
  if(!front(t.lane)){if(hold?.i===t.lane)hold=null;if(focus===t.lane)focus=-1}
 }
}
function sim(dt){
 elapsedAll+=dt;
 if(elapsedAll>=nextBlink){blinkEnd=elapsedAll+.135;nextBlink=elapsedAll+3.3+Math.random()*2}
 if(started&&!endingAt){
  if(towers.some(alive))elapsed+=dt;
  mana=Math.min(100,mana+dt*8);powerTick();
  if(hold&&elapsedAll>=hold.at){deploy(hold.i);if(hold)hold.at=elapsedAll+.12}
  for(let u of army){
   const t=front(u.lane);
   if(!t){u.x+=dt*2.2;continue}
   if(u.chill>0)u.chill-=dt;if(u.burn>0)u.burn-=dt;u.delay-=dt*(u.chill>0?.56:1);u.swing-=dt;u.hit-=dt;u.slow-=dt;
   const buddies=army.filter(v=>v!==u&&v.lane===u.lane&&v.no<u.no&&v.kind===u.kind&&v.hp>0).length;
   const stop=Math.max(.205,t.x-u.range-Math.min(2,buddies)*.087);
   if(u.x<stop)u.x=Math.min(stop,u.x+u.speed*dt*(u.slow>0?.58:1));
   else if(u.delay<=0){
    u.swing=.2;u.delay=u.rate;
    boltList.push({lane:u.lane,from:u.x+.045,to:t.x-.02,life:.17,total:.17,color:u.kind===1?'#e5abff':'#ffedb1',friend:true});
    strike(t,u)
   }
  }
  for(let i=0;i<3;i++){
   const t=front(i);if(!t)continue;
   const foes=army.filter(u=>u.lane===i&&u.hp>0&&u.x>.17).sort((a,b)=>b.x-a.x);
   if(!foes.length){t.delay=.36;continue}
   t.delay-=dt;
   if(t.delay<=0){
    t.delay=[.92,1,.86,.96,.97][t.id];
    for(let u of foes.slice(0,t.id===1?2:1)){
     u.hp-=[14,24,28,19,27][t.id];u.hit=.12;
     if(t.id===0)u.slow=Math.max(u.slow,.6);
     if(t.id===3)u.x=Math.max(.14,u.x-.05);
     boltList.push({lane:i,from:t.x-.02,to:u.x,life:.23,total:.23,color:t.color});
     if(u.hp<=0)burst(u.x,(i+.56)/3,'#a5d5ff',7,false)
    }
   }
  }
  army=army.filter(u=>u.hp>0&&u.x<1.09);
  if(!towers.some(alive)){army=[];hold=null;endingAt=elapsedAll+.36;}
  update();
 }
 if(queue.length){film.begin(queue.shift());return}
 paint(wear(),elapsedAll<blinkEnd);
 if(endingAt&&elapsedAll>=endingAt)end();
}

function burst(x,y,color,n,hero,shard=false){
 if(reduce)n=2;
 for(let i=0;i<n;i++){
  const a=Math.random()*6.2832,v=(shard?.39:.21)*(.26+Math.random()),life=(shard?.94:.48)*(.48+.52*Math.random());
  fxList.push({x,y,hero,color:i%4?color:'#fff9d2',vx:v*Math.cos(a),vy:v*Math.sin(a)-.078,life,total:life,r:Math.random()*1.8+1.3,a,shard:shard&&i%3!==1})
 }
}
function drawBoard(){
 const b=board,{w,bh}=G,r=bh/3;
 b.clearRect(0,0,w,bh);
 for(let t of towers){
  const x=w*t.x,y=(t.lane+.5)*r,live=alive(t);
  const h=live?Math.min(r*.735,w*.171):Math.min(r*.43,w*.1),sp=sprites[live?t.s:8],sw=h*sp.width/sp.height;
  const py=live?y-Math.min(11,r*.129):y+r*.17;
  b.save();b.fillStyle='#02031890';b.beginPath();b.ellipse(x,py+h*.43,sw*.46,h*.12,0,0,Math.PI*2);b.fill();
  if(live){
   const light=b.createRadialGradient(x,y,1,x,y,r*.57);
   light.addColorStop(0,t.color+'a3');light.addColorStop(1,t.color+'00');
   b.fillStyle=light;b.fillRect(x-r*.59,y-r*.6,r*1.18,r*1.2);
  }else b.globalAlpha=.52;
  const k=elapsedAll-t.last,hit=live&&k<.15&&!reduce;
  if(hit)b.globalAlpha=.66;
  b.drawImage(sp,x-sw/2+(hit?2:0),py-h/2,sw,h);
  b.restore()
 }
 for(let u of army){
  if(!front(u.lane))continue;
  const sp=sprites[u.kind],scale=Math.min(.548*r,w*.12);
  const x=w*u.x+(u.swing>0?Math.sin(5*Math.PI*u.swing)*4:0);
  const t=front(u.lane),moving=!t||u.x<t.x-u.range-.005, bob=reduce?0:moving?Math.abs(Math.sin(elapsedAll*13+u.no))*3:0;
  const y=r*(u.lane+.555)+((u.no%3)-1)*r*.068;
  b.save();b.fillStyle='#080617bb';b.beginPath();b.ellipse(x,y+scale*.43,scale*.4,scale*.108,0,0,Math.PI*2);b.fill();
  if(u.hit>0)b.globalAlpha=.64;
  const sw=scale*sp.width/sp.height;
  b.drawImage(sp,x-sw/2,y-scale*.55-bob,sw,scale);
  if(u.chill>0||u.burn>0){b.save();b.translate(x,y);b.strokeStyle=person().tint;b.shadowBlur=6;b.shadowColor=person().tint;b.lineWidth=1.7;b.globalAlpha=Math.min(1,(u.chill||u.burn)*2.6);b.beginPath();for(let a=0;a<6;a++){const th=a*Math.PI/3+elapsedAll*.68;b.lineTo(Math.sin(th)*scale*.58,Math.cos(th)*scale*.58)}b.closePath();b.stroke();b.restore()}
  b.fillStyle='#120a27';b.fillRect(x-scale*.28,y-scale*.655,scale*.56,4);
  b.fillStyle=u.slow>0?'#68e9ff':'#95eead';b.fillRect(x-scale*.28+1,y-scale*.655+1,(scale*.56-2)*u.hp/jobs[u.kind].hp,2);
  b.restore()
 }
}
function drawFx(dt){
 const b=fx,{w,h,hh,by,bh}=G;
 b.clearRect(0,0,w,h);
 for(let i=1;i<14&&!reduce;i++){
  const x=w*((i*2.047+.017*Math.sin(elapsedAll*.8+i))%1),y=hh*(1-((elapsedAll*.061+i*.159)%1));
  b.fillStyle='rgba(255,222,135,'+(.41+Math.sin(elapsedAll*2+i)*.3)+')';b.beginPath();b.arc(x,y,1+i%2*.65,0,Math.PI*2);b.fill()
 }
 b.save();b.beginPath();b.rect(0,0,w,hh);b.clip();
 b.translate(G.pad,0);b.scale(G.pw/1122,G.ph/1402);
 for(let t of towers){
  if(!alive(t))continue;
  const lit=highlight===t.id&&until>elapsedAll;
  if(lit){
   b.save();b.clip(pieces[t.id]);b.fillStyle=t.color+'2b';b.fillRect(0,0,1122,1402);b.restore()
  }
  if(t.hp===t.max&&!lit)continue;
  for(let [dx,dy] of t.spots){
   const x=dx*1122,y=dy*1402;
   b.save();b.translate(x,y);
   const radius=lit?145:44,gl=b.createRadialGradient(0,0,1,0,0,radius);gl.addColorStop(0,'#fffbc4ee');gl.addColorStop(.24,t.color+'90');gl.addColorStop(1,t.color+'00');
   b.fillStyle=gl;b.fillRect(-radius,-radius,radius*2,radius*2);
   if(lit){
    b.strokeStyle='#fff6be';b.lineWidth=3;b.beginPath();b.arc(0,0,36+20*Math.sin(elapsedAll*8)**2,0,Math.PI*2);b.stroke();
   }
   b.lineJoin='round';b.shadowBlur=3;b.shadowColor='#ffba59';
   for(let j=0;j<Math.floor(5*(1-t.hp/t.max));j++){
    b.rotate(1.72);b.beginPath();b.moveTo(0,0);b.lineTo(19,28);b.lineTo(12,47);b.lineTo(43,70);b.lineTo(37,88);b.lineTo(65,109);
    b.strokeStyle='#4c1207';b.lineWidth=7;b.stroke();b.strokeStyle='#ffe89a';b.lineWidth=3.5;b.stroke();
   }
   b.restore()
  }
 }
 b.restore();
 for(let o of boltList){
  o.life-=dt;if(o.life<=0)continue;
  const p=1-o.life/o.total,x=(o.from+(o.to-o.from)*p)*w,y=by+(o.lane+.48)*bh/3;
  b.save();b.strokeStyle=o.color;b.lineWidth=2.2;b.shadowColor=o.color;b.shadowBlur=6;b.beginPath();b.moveTo(x+(o.friend?-14:14),y+1.5);b.lineTo(x,y);b.stroke();
  b.fillStyle='white';b.beginPath();b.arc(x,y,2.7,0,Math.PI*2);b.fill();b.restore()
 }
 boltList=boltList.filter(o=>o.life>0);
 for(let p of fxList){
  p.life-=dt;if(p.life<=0)continue;
  const age=p.total-p.life,x=p.hero?G.pad+p.x*G.pw:p.x*w,y=p.hero?p.y*G.ph:by+p.y*bh;
  b.save();b.globalAlpha=Math.min(1,p.life/p.total*2.1);
  if(p.type==='text'){
    b.font='bold '+Math.round(w*.044)+'px Georgia';b.textAlign='center';b.lineWidth=3;b.strokeStyle='#371126';b.fillStyle=p.color;b.strokeText(p.str,x,y-41*age);b.fillText(p.str,x,y-41*age);
  }else{
    b.translate(x+w*p.vx*age,y+w*(p.vy*age+.29*age*age));
    b.fillStyle=p.color;
    if(p.shard){
     b.rotate(p.a+age*7);const s=p.r*w/180;b.beginPath();b.moveTo(-s,-s*1.7);b.lineTo(s,.4*s);b.lineTo(.2*s,1.7*s);b.closePath();b.fill();b.strokeStyle='#fff7bd';b.lineWidth=1;b.stroke();
    }else{b.beginPath();b.arc(0,0,p.r*.73,0,Math.PI*2);b.fill()}
  }
  b.restore()
 }
 fxList=fxList.filter(p=>p.life>0)
}
function frame(now){
 const dt=Math.min(.05,Math.max(0,(now-previousFrame)*.001));previousFrame=now;
 if(breaking){film.advance(dt)}
 else if(mode==='play'){sim(dt);drawBoard();drawFx(breaking?0:dt)}
 requestAnimationFrame(frame);
}
function end(demo=false){
 mode='won';hold=null;sfx('win');$('ending').hidden=false;
 const high=completeStage(demo);
 if(demo)return;
 $('record').textContent='用时 '+elapsed.toFixed(1)+' 秒　·　出兵 '+orders+' 次　·　最快 '+Math.min(elapsed,high||elapsed).toFixed(1)+' 秒';
}
const content=$('panelContent');
function openPanel(kind){
 if(mode!=='modal'){viewButton=document.activeElement;uiFrom=mode}
 stopVoice();mode='modal';hold=null;$('modal').hidden=false;$('modal').className=kind;tell('');
 $('panel').scrollTop=0;
}
function menu(){
 openPanel('menu');
 content.innerHTML='<h2 id="panelTitle">战斗暂停</h2><b>角色画面占比</b><div class="row">'+layouts.map((r,i)=>'<button class="pick" data-ratio="'+r+'" aria-pressed="'+(layout===r)+'">'+['战场优先','均衡','角色优先'][i]+'<small>'+r+'%</small></button>').join('')+'</div><hr><p><b>点击派兵，长按连续出兵。</b>每次破甲会短暂停战，特写结束后自动继续。</p><p>剑士快攻，游侠远射，盾卫扛伤。魔力每秒回复 8，破塔再回 12。</p><div class="row"><button class="alt" id="preview">战甲与特写</button><button class="alt" id="restart">'+icon('restart')+'重新开局</button></div><div class="row continueActions"><button class="primary" id="resume">继续战斗</button><button class="alt" id="pauseSkip">跳过本关 <svg><use href="#i-go"/></svg></button></div>';
 $$('[data-ratio]').forEach(b=>b.onclick=()=>{layout=Number(b.dataset.ratio);size();dismiss();tell('角色区 '+Math.round(G.hh/G.h*100)+'% · 战场 '+G.bh+' px',900)});
 content.insertAdjacentHTML('beforeend','<button class="leave" id="leave">退出本局，返回选角</button>');$('leave').onclick=home;
 $('pauseSkip').onclick=skipStage;
 $('preview').onclick=()=>compare('preview');$('restart').onclick=startBattle;$('resume').onclick=dismiss;
}
function compare(type){
 openPanel('compare');
 const playback=type==='history';
 viewIdx=playback?0:historyLog.length-1;
 viewSet=wear().slice();
 function render(){
  const entry=historyLog[viewIdx];
  const status=playback?(viewIdx+1)+' / '+historyLog.length+'　'+entry.name:'点选部件试穿，不改变战局';
  content.innerHTML='<h2 id="panelTitle">'+(playback?'破甲回放':'战甲预览')+'</h2>'+
  (playback?'<div class="strip"><button class="circle" id="previous" aria-label="上一帧">'+icon('left')+'</button><span class="readout">'+status+'</span><button class="circle" id="next" aria-label="下一帧">'+icon('left')+'</button></div>':
  '<div class="readout">'+status+'</div><div class="row">'+towers.map(t=>'<button class="pick" data-part="'+t.id+'" aria-pressed="'+viewSet[t.id]+'">'+t.name+'</button>').join('')+'</div>')+
  '<div class="row"><button class="alt" id="playCuts">'+(playback?'动态回放':'连看破甲')+'</button>'+(playback?'':'<button class="alt" id="all">'+(viewSet.some(Boolean)?'卸下全部':'穿戴全部')+'</button>')+'<button class="primary" id="return">'+(playback?'返回结算':'返回战斗')+'</button></div>';
  if(playback){
    $('previous').onclick=()=>{viewIdx=(viewIdx+historyLog.length-1)%historyLog.length;render()};
    $('next').onclick=()=>{viewIdx=(viewIdx+1)%historyLog.length;render()};
  }else{
    $$('[data-part]').forEach(b=>b.onclick=()=>{const i=+b.dataset.part;viewSet[i]=!viewSet[i];render()});
    $('all').onclick=()=>{viewSet.fill(!viewSet.some(Boolean));render()};
  }
  $('playCuts').onclick=()=>film.preview(playback);
  $('return').onclick=dismiss;$('portrait').style.transform='';
  paint(playback?entry.mask:viewSet);
 }
 render()
}
function dismiss(){
 $('modal').hidden=true;$('modal').className='';mode=uiFrom;viewSet=null;
 paint(wear(),false);
 if(viewButton&&viewButton.focus)viewButton.focus({preventScroll:true});
}
async function boot(){
 try{
  readChoice();Object.assign(URLS,rolePaths(role));
  await Promise.all(Object.entries(URLS).map(([k,url])=>new Promise((resolve,reject)=>{
   let i=assets[k]=new Image();i.onload=resolve;i.onerror=reject;i.src=media(url)
  })));
  await initCast();menus();cropSprites();ready=true;reset();$('loading').hidden=true;showEntry();
  addEventListener('resize',size);new ResizeObserver(size).observe(game);
  if(query.get('view')==='armor')compare('preview');
  if(query.get('view')==='layout')menu();
  if(query.get('view')==='break'){compare('preview');film.preview(false)}
  requestAnimationFrame(frame);
 }catch(err){console.error(err);$('loadNote').innerHTML='素材加载失败　<button onclick="location.reload()">点击重试</button>'}
}
boot();
