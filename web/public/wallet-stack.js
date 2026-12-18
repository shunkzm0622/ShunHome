/* Shun Home — interactive wallet card peek.
 * Motion uses the same closed-form oscillator / gesture constants as the
 * user-provided Stringers Wallet Stack Card Peek reference, adapted to web.
 * Real wallets stay selected; the reference's video-only autoplay is omitted.
 */
(function(){
'use strict'
const W=360,H=354,CW=328,CH=128,OPEN=97,SETTLE=3.2
const unit=x=>Math.min(1,Math.max(0,x)), mix=(a,b,t)=>a+(b-a)*t
const ramp=x=>{const t=unit(x);return t*t*(3-2*t)}
function spring(t,x=0,goal=1,v=0,w=18,z=.76){
 if(t<=0)return {value:x,velocity:v}
 if(t*w*z>=10)return {value:goal,velocity:0}
 const a=w*z,b=w*Math.sqrt(1-z*z),d=x-goal,c=Math.cos(b*t),s=Math.sin(b*t),e=Math.exp(-a*t)
 return {value:goal+e*(d*c+(v+a*d)/b*s),velocity:e*(v*c-(a*v+w*w*d)/b*s)}
}
function rest(i,selected,count){
 if(selected==null){const d=count-1-i;return {y:100+52*i,width:1-d*.029,light:.29+d*.115,lift:.24+.12*i,dim:d*.055,velocity:0,bank:0,push:0}}
 if(i===selected)return {y:OPEN,width:1,light:.71,lift:.72,dim:0,velocity:0,bank:0,push:0}
 const rank=i>selected?i-1:i
 return {y:321+rank*16,width:.912+rank*.048,light:-.23+rank*.18,lift:.09+rank*.1,dim:.37-.14*rank,velocity:0,bank:0,push:0}
}
function toward(p,q,t){return {y:mix(p.y,q.y,t),width:mix(p.width,q.width,t),light:mix(p.light,q.light,t),lift:mix(p.lift,q.lift,t),dim:mix(p.dim,q.dim,t),velocity:p.velocity*(1-t),bank:p.bank*(1-t),push:p.push*(1-t)}}
function settled(count,selected,time){return {poses:Array.from({length:count},(_,i)=>rest(i,selected,count)),selected,cue:{from:selected,to:selected,start:time-3}}}
function moveFrame(move,count,time){
 const auto=!move.captured,lead=auto?.18:0,t=time-move.start-lead,prep=auto?ramp((time-move.start)/lead):0
 const {from,to}=move
 const poses=Array.from({length:count},(_,i)=>{
  const p={...(move.captured?.poses[i]||rest(i,from,count))},end=rest(i,to,count);let delay=0
  if(auto){
   if(to==null){delay=i===from?0:.018+.046*i;p.y+=(i===from?-6:3)*prep}
   else if(i===to){p.y+=(from==null?10:-24)*prep;p.lift+=.35*prep;p.dim*=1-.72*prep;p.bank=(i===1?-.85:.85)*prep}
   else if(from==null){delay=.018+.036*(count-1-i);p.y-=2.5*prep}
   else if(i===from){delay=.073;p.y-=5*prep}else delay=.04
   if(i===(from??to)){p.push=prep;p.light+=.05*prep}
  }
  const u=t-delay,hero=i===to||(to==null&&i!==from)
  const travel=spring(u,p.y,end.y,p.velocity,hero?14.6:16.4,hero?.72:.79)
  const shape=spring(u,0,1,0,19,.78).value
  let q=toward(p,end,shape);q.y=Math.max(87,Math.min(345,travel.value));q.velocity=travel.velocity
  const reflection=spring(u,0,1,0,11.8,.82).value
  q.light=mix(p.light,end.light,reflection)
  if(auto&&i===to)q.light-=.54*reflection*(1-ramp((t-.10)/.91))
  if(auto&&to==null)q=toward(q,end,ramp((t-.50)/.14))
  return q
 })
 let cue={from,to,start:move.start+lead},prev=move.captured?.cue
 if(prev){if(prev.to===to)cue=prev;else{const next=Math.max(move.start,prev.start+.34);cue=time<next?prev:{from:prev.to,to,start:next}}}
 return {poses,selected:to,cue}
}
function destination(t){
 if(Math.abs(t.dy)<7&&Math.abs(t.dx)<7)return t.initial.selected===t.index?null:t.index
 const intent=t.dy+t.vy*.105
 if(intent< -24)return t.index
 if(intent>24&&t.initial.selected===t.index)return null
 return t.initial.selected
}
function touchFrame(t,count,time){
 const down=t.initial.selected===t.index,target=down?null:t.index,age=Math.max(0,time-t.start)
 const speed=t.vy*Math.exp(-24*Math.max(0,time-t.lastInput-.021)),press=spring(age,0,1,0,29,.72).value
 const origin=t.initial.poses[t.index],goal=rest(t.index,target,count),distance=Math.max(72,Math.abs(origin.y-goal.y))
 const progress=unit((down?t.dy:-t.dy)/distance)
 const poses=t.initial.poses.map((initial,i)=>{
  const p=toward(initial,rest(i,target,count),ramp(progress));p.velocity*=Math.exp(-20*age)
  if(i===t.index){
   const raw=origin.y+t.dy+(down?1.5:-9)*press*(1-progress),lo=Math.min(origin.y,OPEN),hi=Math.max(origin.y,Math.min(339,Math.max(origin.y,goal.y)+9))
   if(raw<lo){const room=Math.max(.01,lo-87);p.y=lo-room*Math.tanh((lo-raw)/room)}
   else if(raw>hi){const room=Math.max(.01,Math.min(8,345-hi));p.y=hi+room*Math.tanh((raw-hi)/room)}
   else p.y=raw
   p.bank=mix(p.bank,t.side*1.5+Math.tanh(t.dx/65)*1.9,press);p.push=mix(p.push,.65,press)
   p.light=Math.min(1.1,p.light+(.16+.25*Math.tanh(t.dx/70))*press)
   p.lift=mix(p.lift,1,unit(press));p.dim*=1-unit(press);p.velocity+=speed*.55
  }
  return p
 })
 return {...t.initial,poses}
}
function releaseTouch(t,count,time,cancelled=false){
 const from=t.initial.selected,to=cancelled?from:destination(t),captured=touchFrame(t,count,time)
 const delta=rest(t.index,to,count).y-captured.poses[t.index].y,limit=Math.min(1450,130+Math.abs(delta)*12)
 captured.poses[t.index].velocity=Math.max(-limit,Math.min(limit,t.vy))
 return {start:time,from,to,captured}
}
function clearance(poses,center){return poses.reduce((vis,p)=>Math.min(vis,Math.max(ramp((p.y-center-18)/13),ramp((center-18-p.y-CH*p.width)/5))),1)}
function printArea(poses,i){const p=poses[i];let gap=H-p.y;for(let j=i+1;j<poses.length;j++){const next=poses[j].y;gap=Math.min(gap,next>p.y?next-p.y:Math.max(0,p.y-next-105))}return gap/p.width*(1-ramp((p.y-222)/61))}
if(typeof module!=='undefined'&&module.exports)module.exports={spring,ramp,rest,settled,moveFrame,destination,touchFrame,releaseTouch,clearance,printArea}
if(typeof customElements==='undefined'||customElements.get('shun-wallet-stack'))return

const palette=[['#1654d8','#397eeb'],['#6945b7','#9b78d9'],['#137b73','#39a89a'],['#a13d69','#d682a2'],['#9a5e27','#d4914d']]
const el=(tag,cls='',text='')=>{const node=document.createElement(tag);node.className=cls;if(text)node.textContent=text;return node}
const button=(cls,text,fn)=>{const b=el('button',cls,text);b.type='button';b.addEventListener('click',fn);return b}
const style=`
:host{display:block;color:#14294a;font-family:inherit;contain:layout;min-width:0}
*{box-sizing:border-box}
.wallet-shell{display:grid;gap:8px;width:100%;max-width:440px;margin-inline:auto;min-width:0}
.wallet-stage{position:relative;width:100%;max-width:440px;margin:0 auto;aspect-ratio:360/354;overflow:hidden;border-radius:28px;background:linear-gradient(145deg,#f4f8ff,#e8effb);border:1px solid #fff;box-shadow:inset 0 1px 1px #fff,0 8px 22px #25448512}
.wallet-plane{position:absolute;left:50%;top:50%;width:360px;height:354px;transform-origin:50% 50%}
.peek-heading{position:absolute;top:17px;left:21px;right:21px;display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:13.3px;font-weight:650;color:#344e72}
.peek-heading strong{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.peek-dots{display:flex;gap:4px;align-items:center;flex:none}
.peek-dot{height:5px;border-radius:999px;background:#526b962e}
.peek-balance{position:absolute;left:21px;right:21px;top:38px;height:47px;display:flex;align-items:center;justify-content:flex-start;color:#14294a;font-weight:750;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;line-height:1}
.peek-char{display:inline-flex;align-items:center;justify-content:center;height:47px;flex:none;white-space:pre;transform-origin:center}
.peek-card{position:absolute;left:50%;top:0;width:328px;height:128px;display:block;overflow:hidden;border:1px solid #ffffff64;border-radius:20px;background:linear-gradient(119deg,var(--tint),var(--tint2));color:#fff;transform-origin:50% 0;touch-action:none;cursor:grab;user-select:none;-webkit-user-select:none;will-change:transform;box-shadow:0 3px 12px #132c5935, inset 0 1px 1px #ffffff40}
.peek-card:active{cursor:grabbing}
.card-name{position:absolute;top:17px;left:16px;right:16px;display:flex;align-items:center;gap:10px;font-size:17px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.card-name>span:last-child{min-width:0;overflow:hidden;text-overflow:ellipsis}
.card-symbol{font-size:18px;line-height:1;flex:none}
.card-amount{position:absolute;left:16px;right:16px;bottom:17px;font-size:24px;font-variant-numeric:tabular-nums;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.card-shine,.card-dim{position:absolute;inset:0;pointer-events:none}
.card-shine{background:linear-gradient(115deg,transparent calc(var(--glint)*100% - 33%),#fff5 calc(var(--glint)*100%),transparent calc(var(--glint)*100% + 33%))}
.card-dim{background:#000}
.peek-row{position:absolute;top:0;left:21px;right:21px;height:36px;display:flex;align-items:center;gap:9px;pointer-events:none;color:#173052;font-size:14px}
.entry-symbol{width:30px;height:30px;flex:none;border-radius:9px;display:grid;place-items:center;background:#dbe9fc;color:#2359ac;font-weight:bold}
.entry-description{min-width:0;flex:1;display:grid;gap:2px}
.entry-description b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:650}
.entry-description small{color:#4c6585;font-size:11px;white-space:nowrap}
.entry-money{font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap;font-size:13px}
.peek-controls{display:grid;grid-template-columns:repeat(var(--count),minmax(0,1fr));gap:8px;align-items:stretch}
.peek-controls button,.peek-actions button,.peek-pager button{display:grid;place-items:center;min-width:0;min-height:48px;line-height:1.25;text-align:center;border-radius:13px;border:1px solid #d7e1f0;background:#fff9;color:#173052;font:inherit;font-size:14px;font-weight:650;padding:8px;cursor:pointer;overflow-wrap:anywhere}
.peek-controls button[aria-pressed=true]{background:#dceaff;border-color:#7ba7ed;color:#1749a5}
.peek-controls button:focus-visible,.peek-actions button:focus-visible,.peek-pager button:focus-visible{outline:3px solid #2065d6;outline-offset:2px}
.peek-controls button:disabled,.peek-actions button:disabled,.peek-pager button:disabled{opacity:.55;cursor:default}
.peek-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:stretch}
.peek-pager{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:8px;align-items:center;text-align:center}
.peek-instruction,.peek-pager span,.peek-empty{font-size:13px;color:#49617d;line-height:1.4}
.peek-instruction{text-align:center}
.sr-only{position:absolute!important;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
@media(max-width:850px){.wallet-stage{max-height:40dvh}}
@media(prefers-reduced-motion:reduce){.peek-card{will-change:auto}}
`
class ShunWalletStack extends HTMLElement{
 connectedCallback(){
  if(this.shadowRoot)return
  let data
  try{data=JSON.parse(this.getAttribute('data-snapshot'));if(!Array.isArray(data.accounts)||typeof data.total!=='string')return}catch{return}
  this.data=data;this.page=0;this.selected=null;this.motion=null;this.touch=null;this.raf=0
  this.reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
  this.root=this.attachShadow({mode:'open'});const css=el('style');css.textContent=style;this.root.append(css)
  this.shell=el('div','wallet-shell');this.root.append(this.shell)
  this.setup()
 }
 disconnectedCallback(){if(this.raf)cancelAnimationFrame(this.raf);this.raf=0;this.resize?.disconnect()}
 setup(){
  if(this.raf)cancelAnimationFrame(this.raf);this.raf=0;this.resize?.disconnect()
  this.shell.replaceChildren();this.cards=[];this.tabs=[];this.selected=null;this.motion=null;this.touch=null
  this.accounts=this.data.accounts.slice(this.page*3,this.page*3+3)
  if(!this.accounts.length){this.shell.append(el('p','peek-empty','Chưa có ví. Hãy thêm ví để quản lý số dư.'));return}
  this.stage=el('div','wallet-stage');this.plane=el('div','wallet-plane');this.plane.setAttribute('aria-hidden','true')
  this.stage.append(this.plane);this.shell.append(this.stage)
  this.header=el('div','peek-heading');this.caption=el('strong');this.dots=el('span','peek-dots');this.header.append(this.caption,this.dots)
  this.balance=el('div','peek-balance');this.plane.append(this.header,this.balance)
  this.rows=Array.from({length:2},()=>{const r=el('div','peek-row');r.append(el('span','entry-symbol'),el('span','entry-description'),el('span','entry-money'));r.children[1].append(el('b'),el('small'));this.plane.append(r);return r})
  this.accounts.forEach((a,i)=>{
   const c=el('div','peek-card');c.dataset.index=String(i)
   const colors=palette[Math.max(0,Number(a.color)||0)%palette.length]||palette[0];c.style.setProperty('--tint',colors[0]);c.style.setProperty('--tint2',colors[1])
   const name=el('div','card-name');name.append(el('span','card-symbol','▰'),el('span','',a.name))
   const amt=el('div','card-amount',a.amount),shine=el('div','card-shine'),dim=el('div','card-dim')
   c.append(shine,name,amt,dim);this.plane.append(c);this.cards.push({c,name,amt,shine,dim});this.dots.append(el('span','peek-dot'))
  })
  const tabs=el('div','peek-controls');tabs.style.setProperty('--count',this.accounts.length)
  this.accounts.forEach((a,i)=>{const b=button('',a.name,()=>this.select(this.selected===i?null:i));b.setAttribute('aria-label',a.name+', '+a.amount);b.setAttribute('aria-pressed','false');tabs.append(b);this.tabs.push(b)})
  this.shell.append(el('div','peek-instruction','Chạm hoặc kéo thẻ lên để xem ví · Kéo xuống để thu gọn'),tabs)
  this.announce=el('div','sr-only');this.announce.setAttribute('role','status');this.announce.setAttribute('aria-live','polite');this.shell.append(this.announce);this.accessibleEntries=el('div','sr-only');this.accessibleEntries.setAttribute('aria-label','Giao dịch gần đây của ví');this.shell.append(this.accessibleEntries)
  const actions=el('div','peek-actions')
  this.edit=button('','Chỉnh sửa ví',()=>{if(this.selected!=null&&typeof window.editWallet==='function')window.editWallet(this.accounts[this.selected].id)})
  this.edit.disabled=true;this.mask=button('',this.data.masked?'Hiện số tiền':'Ẩn số tiền',()=>window.toggleWalletPeekMask?.())
  actions.append(this.edit,this.mask);this.shell.append(actions)
  if(this.data.accounts.length>3){
   const pager=el('div','peek-pager'),pages=Math.ceil(this.data.accounts.length/3)
   const back=button('','Trước',()=>{if(this.page>0){this.page--;this.setup()}}),next=button('','Tiếp',()=>{if(this.page+1<pages){this.page++;this.setup()}})
   back.disabled=this.page===0;next.disabled=this.page+1>=pages;pager.append(back,el('span','',`Nhóm ${this.page+1}/${pages}`),next);this.shell.append(pager)
  }
  this.stage.addEventListener('pointerdown',e=>this.begin(e));this.stage.addEventListener('pointermove',e=>this.drag(e));this.stage.addEventListener('pointerup',e=>this.end(e));this.stage.addEventListener('pointercancel',e=>this.end(e,true));this.stage.addEventListener('lostpointercapture',e=>this.end(e,true))
  const resize=()=>{const scale=Math.min(this.stage.clientWidth/W,this.stage.clientHeight/H);this.plane.style.transform=`translate(-50%,-50%) scale(${scale||1})`}
  this.resize=new ResizeObserver(resize);this.resize.observe(this.stage);resize()
  this.apply(settled(this.accounts.length,null,this.now()),this.now());this.updateSelection()
 }
 viewState(){return {page:this.page,id:this.accounts?.[this.selected]?.id}}
 restoreViewState(state){
  if(!state)return
  const page=Math.max(0,Math.min(Math.ceil(this.data.accounts.length/3)-1,state.page||0))
  if(this.page!==page){this.page=page;this.setup()}
  const i=this.accounts.findIndex(a=>a.id===state.id)
  if(i>=0){this.selected=i;const t=this.now();this.apply(settled(this.accounts.length,i,t),t);this.updateSelection()}
  this.mask?.focus({preventScroll:true})
 }
 now(){return performance.now()/1000}
 frame(t){return this.touch&&!this.reduce?touchFrame(this.touch,this.accounts.length,t):this.motion?moveFrame(this.motion,this.accounts.length,t):settled(this.accounts.length,this.selected,t)}
 updateSelection(){
  this.tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===this.selected)))
  this.edit.disabled=this.selected==null
  this.edit.textContent=this.selected==null?'Chọn ví để sửa':'Chỉnh sửa ví'
  const a=this.accounts[this.selected];this.announce.textContent=a?a.name+', '+a.amount:'Tổng số dư các ví, '+this.data.total
  this.accessibleEntries.replaceChildren();if(a){const list=el('ul');for(const entry of a.entries)list.append(el('li','',entry.title+' · '+entry.detail+' · '+entry.amount));this.accessibleEntries.append(list)}
 }
 select(to){
  const time=this.now();if(to===this.selected)return
  const from=this.selected,captured=this.motion||this.touch?this.frame(time):null
  this.touch=null;this.selected=to;this.motion=this.reduce?null:{start:time,from,to,captured};this.updateSelection();this.schedule()
 }
 begin(e){
  if(e.button!==0||this.touch||!e.isPrimary)return
  const card=e.target.closest?.('.peek-card');if(!card)return
  const index=Number(card.dataset.index),time=this.now(),r=this.plane.getBoundingClientRect(),scale=r.width/W
  if(!Number.isFinite(scale)||scale<=0)return
  e.preventDefault();this.touch={id:e.pointerId,index,initial:this.frame(time),start:time,lastInput:time,side:((e.clientX-r.left)/scale-W/2)/164,x:e.clientX,y:e.clientY,scale,dx:0,dy:0,vy:0}
  this.motion=null;try{this.stage.setPointerCapture(e.pointerId)}catch{}this.schedule()
 }
 drag(e){
  const t=this.touch;if(!t||e.pointerId!==t.id)return
  const now=this.now(),dy=(e.clientY-t.y)/t.scale,dx=(e.clientX-t.x)/t.scale,dt=now-t.lastInput
  if(dt>.001&&dy!==t.dy)t.vy=Math.max(-1700,Math.min(1700,(dy-t.dy)/dt))
  if(dy!==t.dy||dx!==t.dx)t.lastInput=now
  t.dy=dy;t.dx=dx;this.schedule()
 }
 end(e,cancelled=false){
  const t=this.touch;if(!t||e.pointerId!==t.id)return
  if(!cancelled)this.drag(e)
  const time=this.now();const m=releaseTouch(t,this.accounts.length,time,cancelled)
  this.touch=null;this.selected=m.to;this.motion=this.reduce?null:m;this.updateSelection();this.schedule()
 }
 schedule(){
  if(this.raf)return
  this.raf=requestAnimationFrame(()=>{this.raf=0;if(!this.isConnected)return
   const t=this.now()
   if(this.motion&&t-this.motion.start>=SETTLE)this.motion=null
   this.apply(this.frame(t),t)
   if((this.touch&&!this.reduce)||this.motion)this.schedule()
  })
 }
 apply(frame,t){
  const c=frame.cue,age=t-c.start,titlePhase=ramp((age+.01)/.214),outgoing=titlePhase<.5,offset=outgoing?-titlePhase:1-titlePhase,dir=c.to==null?-1:1
  const current=outgoing?c.from:c.to,caption=i=>i==null?'Tổng số dư các ví':this.accounts[i].name,amount=i=>i==null?this.data.total:this.accounts[i].amount
  this.caption.textContent=caption(current);this.caption.style.opacity=String(unit(1-2*Math.abs(offset)));this.caption.style.transform=`translateY(${offset*14*dir}px)`
  const old=amount(c.from),next=amount(c.to),count=Math.max(1,old.length,next.length),a=old.padStart(count),b=next.padStart(count),width=Math.min(24,318/count)
  if(this.balance.children.length!==count){this.balance.replaceChildren(...Array.from({length:count},()=>el('span','peek-char')))}
  const slide=ramp((age-(b[0]===' '?.085:0))/.185),inset=mix(a[0]===' '?-24:0,b[0]===' '?-24:0,slide)
  this.balance.style.fontSize=`${Math.min(39.5,width*1.55)}px`
  this.balance.style.transform=`translateX(${inset}px)`
  Array.from(this.balance.children).forEach((n,i)=>{const lag=i===0&&a[0]===' '?.105:i*.011,p=ramp((age-lag)/.218),d=a[i]===b[i]?0:p<.5?-p:1-p,fold=Math.abs(d)*2
   n.textContent=p<.5?a[i]:b[i];n.style.width=`${width}px`;n.style.transform=`translateY(${25*d*dir}px) scaleY(${1-.82*fold})`;n.style.opacity=String((1-ramp((fold-.52)/.48))*(i===0?ramp(1+inset/9):1))
  })
  const phase=spring(age,0,1,0,20,.72).value
  Array.from(this.dots.children).forEach((d,i)=>{const active=unit(mix(c.from===i?1:0,c.to===i?1:0,phase));d.style.width=`${5+12*active}px`;d.style.background=active>.5?palette[Math.max(0,Number(this.accounts[i].color)||0)%5][0]:'#526b963a'})
  frame.poses.forEach((p,i)=>{
   const card=this.cards[i],v=Math.tanh(p.velocity/1210),h=unit(p.lift+.56*Math.abs(v)),sway=i===1?-1:1
   const w=p.width*(1-.022*Math.abs(v)-.018*p.push),y=p.width*(1+.046*Math.abs(v)-.036*p.push),tilt=p.bank-sway*1.85*v,glint=p.light-.1*v+p.bank*.036
   card.c.style.transform=`translate3d(calc(-50% + ${tilt*1.6}px),${p.y}px,0) scale(${w},${y}) perspective(900px) rotateX(${-v*12+3.6*p.push}deg) rotate(${tilt}deg)`
   card.c.style.filter=`blur(${.62*unit((p.dim-.14)/.22)+1.15*Math.max(0,v)}px)`;card.c.style.boxShadow=`${-tilt*.85}px ${1+h*8}px ${3+h*11}px rgba(14,36,74,${.22+.15*h})`
   card.c.style.setProperty('--glint',glint);card.shine.style.opacity=String(.065+.19*h+.13*Math.abs(v));card.dim.style.opacity=String(unit(p.dim))
   const area=printArea(frame.poses,i);card.name.style.opacity=String(ramp((area-36)/13));card.amt.style.opacity=String(.94*ramp((area-115)/14))
  })
  this.rows.forEach((row,i)=>{
   const center=248+42*i,departure=ramp((age+.027-i*.018)/.118),u=age-.246-i*.064
   let source=null,alpha=0,y=center-18,blur=0
   if(c.from!=null&&departure<1){source=c.from;alpha=1-departure;y-=7*departure}
   else if(c.to!=null&&u>0){source=c.to;const arrive=spring(u,0,1,0,22,.81).value;alpha=unit(arrive*1.15);y+=14*(1-arrive);blur=Math.max(0,1-arrive)*1.65}
   const a=source==null?null:this.accounts[source],entry=a?.entries?.[i]
   row.style.opacity=String(alpha*clearance(frame.poses,center));row.style.transform=`translateY(${y}px)`;row.style.filter=`blur(${blur}px)`;row.style.visibility=entry||i===0&&a?'visible':'hidden'
   row.children[0].textContent=entry?.symbol||'·';row.children[1].children[0].textContent=entry?.title||(a?'Chưa có giao dịch':'');row.children[1].children[1].textContent=entry?.detail||'';row.children[2].textContent=entry?.amount||''
  })
 }
}
customElements.define('shun-wallet-stack',ShunWalletStack)
})()
