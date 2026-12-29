'use strict';
// The scene clock advances independently of all simulation clocks. Coordinates
// for shot planning, light, fragments and fracture geometry use the source art.
const film=(()=>{
 const W=1122,H=1402,HIT=.55,DURATION=1.68;
 const shots=[
  // gem / focus; lens magnification relative to the width of the game
  {x:124,y:936,z:2.24,ax:.29,ay:.58,hue:'#ff8379',name:'披风',shape:'M0 782L62 719 127 730 78 880 163 826 85 983 0 1076Z'},
  {x:916,y:729,z:2.13,ax:.64,ay:.51,hue:'#ffbe6c',name:'肩甲',shape:'M894 625L1042 521 1010 612 1041 607 1022 637 1080 613 1110 579 1092 669 1073 704 1114 715 1057 742 1090 781 1044 761 1094 887 1010 820 1034 865 970 821 968 840 929 800 928 816 894 778 872 737Z'},
  {x:540,y:103,z:1.94,ax:.5,ay:.18,hue:'#ffe490',name:'王冠',shape:'M317 148L371 185 322 44 390 104 432 147 412 58 419 12 453 56 466 108 504 62 505 0 579 0 621 88 654 0 675 41 666 123 746 11 721 144 771 101 738 207 672 164 603 130 569 137 551 162 531 142 460 158 364 228Z'},
  {x:632,y:1188,z:1.86,ax:.5,ay:.61,hue:'#ffe59e',name:'腰甲',shape:'M293 1269L354 1173 410 1134 418 1095 487 1070 584 1117 616 1105 643 1058 683 1110 764 1072 763 1125 803 1175 850 1264 893 1390 826 1294 771 1251 742 1243 716 1298 716 1253 659 1307 637 1395 617 1312 541 1269 470 1254 340 1379 384 1286 498 1234 438 1210Z'},
  {x:658,y:851,z:1.71,ax:.52,ay:.54,hue:'#ff926f',name:'胸甲',shape:'M370 766L410 676 429 702Q556 670 645 805L665 763 682 807Q736 703 853 731L873 764 889 832 847 915 807 1009 784 975 744 999 748 951 685 975 649 1032 626 983 548 945 540 994 504 969 470 971 435 1011 400 918Z'}
 ];
 const mix=(a,b,u)=>a+(b-a)*u,clamp=(v,l=0,h=1)=>Math.max(l,Math.min(v,h));
 const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
 let ctx,strip,standby=null,screenLocked=[];
 const rnd=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 // A clipped Voronoi tessellation lets the original metal, gem or fabric texture
 // fall apart along the actual luminous seams. Cells are prepared once per cut.
 function facets(s,random){
  let centers=[[s.x,s.y]];
  for(let [ring,count] of [[45,6],[129,10],[242,13],[385,13]]){
   const phase=random()*Math.PI*2;
   for(let i=0;i<count;i++){
    const a=phase+(i+random()*.35)/count*2*Math.PI,r=ring*(.73+.44*random());
    centers.push([s.x+r*Math.cos(a),s.y+r*Math.sin(a)])
   }
  }
  const boundary=new Path2D(s.shape),tiles=[];
  for(const [x,y] of centers){
   let poly=[[0,0],[W,0],[W,H],[0,H]];
   for(let [u,v] of centers){
    if(x===u&&y===v)continue;
    const side=([a,b])=>(a-(u+x)/2)*(u-x)+(b-(v+y)/2)*(v-y);
    const next=[];
    poly.forEach((p,i)=>{
     const q=poly[(i+1)%poly.length],a=side(p),b=side(q);
     if(a<=0)next.push(p);
     if((a>0)!==(b>0))next.push([mix(p[0],q[0],a/(a-b)),mix(p[1],q[1],a/(a-b))]);
    });
    poly=next;if(!poly.length)break;
   }
   if(poly.length<3)continue;
   const path=new Path2D();poly.forEach(([a,b])=>path.lineTo(a,b));path.closePath();
   const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]),left=Math.floor(Math.min(...xs)),top=Math.floor(Math.min(...ys));
   const tile=document.createElement('canvas');tile.width=Math.ceil(Math.max(...xs))-left;tile.height=Math.ceil(Math.max(...ys))-top;
   if(!tile.width||!tile.height)continue;
   const c=tile.getContext('2d');c.translate(-left,-top);c.clip(boundary);c.clip(path);
   c.drawImage(assets.armor,0,0);c.strokeStyle='#ffe9af';c.lineWidth=3;c.stroke(path);
   const a=Math.atan2(y-s.y,x-s.x)+(random()-.5)*.64,speed=250+random()*570;
   tiles.push({tile,path,x,y,left,top,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-230,spin:random()*10-5,roll:1+random()*5,ttl:.36+random()*.35});
  }
  return {tiles,boundary}
 }
 function bind(){
  ctx=$('lens').getContext('2d');strip=$('filmTrack').firstElementChild;
  $('filmSkip').onclick=()=>{audioOn();finish(false)};
  $('filmPause').onclick=()=>{audioOn();pause(!breaking.paused)};
  $('filmExit').onclick=()=>{if(standby)finish(true);else skipStage()};
 }
 function pause(value){
  if(!breaking)return;
  breaking.paused=value;holdVoice(value);
  $('filmPause').innerHTML=icon(value?'play':'pause');
  $('filmPause').setAttribute('aria-label',value?'继续特写':'暂停特写');
  $('filmState').textContent=value?'特写已暂停':standby?'破甲回放':'战场暂停';
 }
 function begin(event){
  const {t,before,after}=event,shot=shots[t.id],random=rnd(1553+t.id);
  const bits=Array.from({length:88},()=>{
   const a=random()*Math.PI*2,v=130+random()*940;
   return {x:Math.cos(a)*v,y:Math.sin(a)*v-128,r:random()*3+1,life:random()*.47+.2}
  });
  const material=reduce?{tiles:[],boundary:new Path2D(shot.shape)}:facets(shot,random);
  breaking={t,before,after,shot,bits,...material,age:0,hit:false,paused:false};
  tell('');game.classList.add('filming');$('cut').hidden=false;
  if(!screenLocked.length){
   $('filmPause').focus({preventScroll:true});
   screenLocked=['hero','battle','orders','ending','modal'].map($);
   for(const el of screenLocked)el.setAttribute('aria-hidden','true');
   // Keep the captured pointer on its original lane until the hand is lifted.
  }
  $('filmExit').textContent=standby?'退出预览':'跳过本关';
  $('filmIndex').textContent=L[t.lane]+'   ·   '+String(after.filter(v=>!v).length).padStart(2,'0')+' / 05';
  $('filmTitle').textContent=t.name+'锁定';
  $('filmLine').textContent='“'+t.line+'”';
  react(8+t.id);
  pause(false);
  if(document.hidden)pause(true);
  render(breaking)
 }
 function preview(history){
  if(breaking||mode!=='modal')return;
  const events=[];
  if(history){
   historyLog.slice(1).forEach((entry,i)=>events.push({t:towers[entry.id],before:historyLog[i].mask,after:entry.mask}));
  }else{
   let m=specs.map(()=>true);
   for(let i of [0,1,3,4,2]){
    const before=m.slice();m[i]=false;
    events.push({t:towers[i],before,after:m.slice()});
   }
  }
  if(!events.length)return;
  standby={events,restore:(history?historyLog[viewIdx].mask:viewSet).slice()};
  game.classList.add('rehearsal');begin(events.shift());
 }
 function finish(abort){
  if(!breaking)return;
  const next=standby?standby.events:queue;
  if(!abort&&next.length){begin(next.shift());return}
  if(abort||breaking.age<1.58||standby)stopVoice();
  const saved=standby;
  $('cut').hidden=true;game.classList.remove('filming','rehearsal');
  breaking=null;standby=null;
  for(const el of screenLocked)el.removeAttribute('aria-hidden');
  screenLocked=[];
  if(saved){
   paint(saved.restore);$('playCuts').focus({preventScroll:true});return
  }
  blinkEnd=0;nextBlink=elapsedAll+2.5;highlight=-1;until=0;
  paint(wear());drawBoard();drawFx(0);update(true)
 }
 function advance(dt){
  const c=breaking;if(c.paused)return;
  c.age+=dt;
  if(!c.hit&&c.age>=HIT){
   c.hit=true;$('filmTitle').textContent=c.t.name+'击破';sfx('snap');
  }
  if(c.age>=DURATION){finish(false);return}
  render(c)
 }
 function light(b,x,y,r,color,alpha=1){
  const g=b.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,'#fffad8');g.addColorStop(.24,color);g.addColorStop(1,color+'00');
  b.save();b.globalCompositeOperation='lighter';b.globalAlpha=clamp(alpha);b.fillStyle=g;
  b.fillRect(x-r,y-r,r*2,r*2);b.restore()
 }
 function impact(b,c,t){
  const {shot:s,bits,tiles}=c;
  if(t<0){
   const load=ease((t+.4)/.39);
   b.save();b.clip(c.boundary);
   b.fillStyle=s.hue;b.globalAlpha=load*.23;b.fillRect(0,0,W,H);
   b.globalAlpha=.98;
   b.beginPath();b.arc(s.x,s.y,load*380,0,Math.PI*2);b.clip();
   b.lineWidth=3;b.strokeStyle='#fff8d1';b.shadowBlur=8;b.shadowColor='#ff9a35';
   tiles.forEach(p=>b.stroke(p.path));b.restore();
   if(!reduce){
    light(b,s.x,s.y,32+load*122,s.hue,.05+.34*load);
    b.save();b.translate(s.x,s.y);b.rotate(t*.92);b.lineWidth=2;b.strokeStyle='#ffebbf';b.globalAlpha=.84*load;
    for(let i=0;i<16;i++){
     b.rotate(Math.PI/8);b.beginPath();b.moveTo(64+115*(1-load),0);b.lineTo(105+135*(1-load)+30*(i%2),0);b.stroke()
    }
    b.restore()
   }
   return
  }
  if(reduce)return;
  for(let p of tiles){
   const q=clamp(t/p.ttl);if(q===1)continue;
   b.save();b.translate(p.x+p.vx*t,p.y+p.vy*t+915*t*t);
   b.rotate(p.spin*t);b.scale(Math.cos(p.roll*t)*(1-.56*q),1-.47*q);
   b.globalAlpha=1-ease((q-.26)/.74);
   b.drawImage(p.tile,p.left-p.x,p.top-p.y);b.restore()
  }
  if(t<.36){
   b.save();b.translate(s.x,s.y);b.globalCompositeOperation='lighter';
   const q=t/.36;
   b.globalAlpha=.7*(1-q);b.strokeStyle='#ffde95';b.lineWidth=5-4*q;b.beginPath();
   b.arc(0,0,31+344*(1-(1-q)**2),0,Math.PI*2);b.stroke();
   b.restore();
   light(b,s.x,s.y,200+t*360,s.hue,.83*(1-q)**3)
  }
  b.save();b.fillStyle='#ffe5ab';b.lineWidth=2.4;
  for(let p of bits){
   if(t>=p.life)continue;
   const life=1-t/p.life,x=s.x+p.x*t,y=s.y+p.y*t+400*t*t;
   b.globalAlpha=life;
   if(p.r>3){
    b.strokeStyle='#fff4cc';b.beginPath();b.moveTo(x,y);b.lineTo(x-p.x*.045*life,y-p.y*.045*life);b.stroke();
   }else{b.beginPath();b.arc(x,y,p.r*life+.66,0,Math.PI*2);b.fill()}
  }
  b.restore()
 }
 function trail(b,c,x,y,scale){
  if(standby||reduce||c.age>.38)return;
  const p=ease(c.age/.33),{w,bh,by}=G;
  const x0=c.t.x*w,y0=by+(c.t.lane+.42)*bh/3;
  const x1=x+c.shot.x*scale,y1=y+c.shot.y*scale;
  const point=k=>[mix(x0,x1,k)+Math.sin(k*Math.PI)*.078*w,mix(y0,y1,k)];
  b.save();b.globalCompositeOperation='lighter';b.lineCap='round';
  for(let i=0;i<16;i++){
   const k=p-.024*i;if(k<=0)break;
   b.beginPath();b.moveTo(...point(k));b.lineTo(...point(Math.max(0,k-.025)));
   b.globalAlpha=(1-i/16)*(1-ease((c.age-.29)/.09));
   b.lineWidth=3.8-.19*i;b.strokeStyle='#ffda91';b.shadowColor=c.t.color;b.shadowBlur=10;b.stroke()
  }
  b.restore();const [px,py]=point(p);light(b,px,py,20,c.t.color,.85*(1-ease((c.age-.3)/.08)))
 }
 function render(c){
  const b=ctx,{w,h,hh,pw,pad,ratio}=G,s=c.shot,t=c.age,rel=t-HIT;
  const iw=Math.round(w*ratio),ih=Math.round(h*ratio);
  if(b.canvas.width!==iw||b.canvas.height!==ih){b.canvas.width=iw;b.canvas.height=ih}
  b.setTransform(ratio,0,0,ratio,0,0);b.clearRect(0,0,w,h);
  const flow=ease(t/.34)*(1-ease((t-1.32)/.36));
  const dark=ease(t/.19)*(1-ease((t-1.42)/.26));
  const zoom=reduce?0:flow, height=mix(hh,.766*h,zoom);
  const lensScale=s.z*w/W,scale=mix(pw/W,lensScale,zoom);
  const tx=clamp(w*s.ax-s.x*lensScale,w-lensScale*W,0);
  const ty=c.t.id===2 ? .06*h : clamp(.766*h*s.ay-s.y*lensScale,.766*h-lensScale*H,0);
  const shake=!reduce&&rel>0&&rel<.14?(1-rel/.14)*3:0;
  const x=mix(pad,tx,zoom)+Math.sin(141*rel)*shake,y=ty*zoom+Math.sin(102*rel)*shake;
  paint(c.hit?c.after:c.before,c.hit&&rel<.38);
  b.fillStyle='rgba(13,7,21,'+(.935*dark)+')';b.fillRect(0,0,w,h);
  b.save();b.beginPath();b.rect(0,0,w,height);b.clip();
  b.save();b.translate(x,y);b.scale(scale,scale);
  b.drawImage($('picture'),0,0,W,H);
  impact(b,c,rel);b.restore();
  if(y>2){const cover=b.createLinearGradient(0,y,0,y+32);cover.addColorStop(0,"#160d22");cover.addColorStop(1,"#160d2200");b.fillStyle=cover;b.fillRect(0,0,w,y+32)}
  const vignette=b.createRadialGradient(x+s.x*scale,y+s.y*scale,.22*w,x+s.x*scale,y+s.y*scale,Math.max(.86*w,height*.85));
  vignette.addColorStop(0,'rgba(24,7,18,0)');vignette.addColorStop(1,'rgba(21,5,18,'+dark*.67+')');
  b.fillStyle=vignette;b.fillRect(0,0,w,height);
  b.restore();
  const g=b.createLinearGradient(0,height*.83,0,height+.02*h);
  g.addColorStop(0,'#170d2400');g.addColorStop(.9,'#160d22');g.addColorStop(1,'#160d2200');
  b.save();b.globalAlpha=dark;b.fillStyle=g;b.fillRect(0,height*.83,w,.17*height+.021*h);b.restore();
  trail(b,c,x,y,scale);
  $('caption').style.opacity=String(dark);
  $('filmLine').style.opacity=String(ease((t-.48)/.19));
  $('filmTitle').style.transform=reduce?'none':'scale('+(1+(rel>=0 ? .15*(1-ease(rel/.24)):0))+')';
  strip.style.transform='scaleX('+clamp(t/DURATION)+')';
 }
 return {bind,begin,render,preview,pause,advance,stopLive(){if(!standby)finish(true)}};
})();
