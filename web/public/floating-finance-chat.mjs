// Shun Home: floating chat shell + family bill intent adapter.
// Integration: mount the existing persistent chat panel once; call applyFamilySplitIntent after recognition and before rendering the draft controls. Do not save from this module.
export function familySplitIntent(text) {
  const s=String(text??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
  const phrase='(?:chia\\s+bill|chi\\s+chung|chia\\s+(?:cho\\s+)?gia\\s+dinh)';
  const negative=new RegExp('\\b(?:khong|ko|k|chua|dung)\\s+(?:can\\s+|muon\\s+|phai\\s+)?'+phrase+'\\b');
  if(negative.test(s)) return {family:false,defer:false};
  const family=new RegExp('\\b'+phrase+'\\b').test(s);
  const defer=family&&/\b(?:cuoi thang|thang nay moi chia|de cuoi thang)\b/.test(s)&&!/\b(?:khong|ko|k) (?:de |chia )?cuoi thang\b/.test(s);
  return {family,defer};
}

export function applyFamilySplitIntent(text, draft, setSplitMode) {
  const intent=familySplitIntent(text);
  if(intent.family && draft?.kind==='Chi') setSplitMode(intent.defer?'month-end':'family');
  return intent;
}

export function mountFloatingFinanceChat({panel, navSelector='nav', title='Shun AI', composerSelector='textarea, input[type="text"]'}={}) {
  if(!(panel instanceof HTMLElement)) throw new TypeError('Existing chat panel required');
  if(panel.closest('.shun-fc-popup')) throw new Error('Chat already mounted');
  const anchor=document.createComment('shun finance chat original location');
  panel.before(anchor);
  const host=document.createElement('div'); host.className='shun-fc-host';
  const toggle=document.createElement('button'); toggle.type='button'; toggle.className='shun-fc-toggle'; toggle.setAttribute('aria-label','Mở trợ lý thu chi'); toggle.setAttribute('aria-expanded','false'); toggle.textContent='💬';
  const popup=document.createElement('section'); popup.className='shun-fc-popup'; popup.id='shun-finance-chat-popup'; popup.hidden=true; popup.setAttribute('role','region'); popup.setAttribute('aria-label','Trợ lý thu chi'); toggle.setAttribute('aria-controls',popup.id);
  const head=document.createElement('header'); head.className='shun-fc-head';
  const label=document.createElement('div'); label.textContent=title+' · Trợ lý thu chi';
  const close=document.createElement('button'); close.type='button'; close.className='shun-fc-close'; close.textContent='−'; close.setAttribute('aria-label','Thu nhỏ trợ lý thu chi');
  head.append(label,close);
  const body=document.createElement('div'); body.className='shun-fc-body'; body.append(panel); popup.append(head,body); host.append(popup,toggle); document.body.append(host);
  const style=document.createElement('style'); style.textContent=`
.shun-fc-host{position:fixed;right:max(14px,env(safe-area-inset-right));bottom:calc(var(--shun-fc-nav,64px) + 12px + var(--shun-fc-keyboard,0px));z-index:900;display:flex;flex-direction:column;align-items:flex-end;gap:10px;max-width:calc(100vw - 28px);font-family:inherit}
.shun-fc-toggle,.shun-fc-close{border:0;cursor:pointer;display:grid;place-items:center;color:white;background:#16866a;font-size:24px;line-height:1}
.shun-fc-toggle{width:56px;height:56px;border-radius:50%;box-shadow:0 5px 18px #0003;flex:none}
.shun-fc-popup[hidden]{display:none!important}
.shun-fc-popup{width:min(370px,calc(100vw - 28px));max-height:min(580px,calc(var(--shun-fc-height,100dvh) - var(--shun-fc-nav,64px) - 90px));background:var(--chat-surface,Canvas);color:CanvasText;border:1px solid #8884;border-radius:20px;box-shadow:0 10px 32px #0003;display:flex;flex-direction:column;overflow:hidden}
.shun-fc-head{background:#16866a;color:white;display:flex;align-items:center;justify-content:space-between;padding:10px 14px;font-weight:650;flex:none}
.shun-fc-close{width:38px;height:38px;border-radius:50%;background:#ffffff22}
.shun-fc-body{min-height:0;overflow:auto;overscroll-behavior:contain;padding:10px;touch-action:pan-y}
.shun-fc-body input,.shun-fc-body textarea,.shun-fc-body select{font-size:16px}
@media(max-width:380px){.shun-fc-host{right:8px;max-width:calc(100vw - 16px)}.shun-fc-popup{width:calc(100vw - 16px)}}
`; document.head.append(style);
  function layout(){const vp=window.visualViewport;const h=vp?.height??window.innerHeight;const nav=document.querySelector(navSelector);const r=nav?.getBoundingClientRect();const navHeight=r&&r.height>0&&r.bottom>=window.innerHeight-24?Math.max(0,window.innerHeight-r.top):0;host.style.setProperty('--shun-fc-nav',Math.max(navHeight,Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--shun-fc-min-nav'))||0)+'px');host.style.setProperty('--shun-fc-height',h+'px');host.style.setProperty('--shun-fc-keyboard',Math.max(0,window.innerHeight-h-(vp?.offsetTop??0))+'px');}
  function setOpen(open){popup.hidden=!open;toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Thu nhỏ trợ lý thu chi':'Mở trợ lý thu chi');toggle.textContent=open?'×':'💬';if(open){layout();close.focus({preventScroll:true});}else toggle.focus({preventScroll:true});}
  const click=()=>setOpen(popup.hidden);const collapse=()=>setOpen(false);const escape=e=>{if(e.key==='Escape'&&!popup.hidden&&!e.defaultPrevented){e.preventDefault();collapse();}};
  toggle.addEventListener('click',click);close.addEventListener('click',collapse);document.addEventListener('keydown',escape);window.addEventListener('resize',layout);window.visualViewport?.addEventListener('resize',layout);window.visualViewport?.addEventListener('scroll',layout);layout();
  return {open:()=>setOpen(true),close:collapse,focusComposer:()=>body.querySelector(composerSelector)?.focus(),destroy(){window.removeEventListener('resize',layout);window.visualViewport?.removeEventListener('resize',layout);window.visualViewport?.removeEventListener('scroll',layout);document.removeEventListener('keydown',escape);anchor.replaceWith(panel);host.remove();style.remove();}};
}
