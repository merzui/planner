// Эффекты: стекло, уровень анимаций, «бульк» на главных кнопках, плавные окна
const calm=matchMedia('(prefers-reduced-motion: reduce)');
const motion=()=>calm.matches?'off':cfg.motion||'full';
const themeBase=applyTheme;
applyTheme=()=>{themeBase();const r=document.documentElement.dataset;r.glass=cfg.glass===false?'off':'on';r.motion=cfg.motion||'full'};

const choice=(key,cur,items)=>`<div class="seg glass">${items.map(([v,n])=>`<button class="${v===cur?'on':''}" data-act="fx" data-k="${key}" data-v="${v}" aria-pressed="${v===cur}">${n}</button>`).join('')}</div>`;
const fxCard=()=>card('Эффекты','<p class="muted gap">Стекло</p>'+choice('glass',cfg.glass===false?'off':'on',[['on','Включено'],['off','Выключено']])
  +'<p class="muted gap">Анимации</p>'+choice('motion',cfg.motion||'full',[['full','Все'],['less','Меньше'],['off','Нет']])
  +'<p class="muted">Если телефон тормозит, выключите стекло и уменьшите анимации.</p>');
const fxAct=act;
act=d=>{
  if(d.act!=='fx')return fxAct(d);
  cfg[d.k]=d.k==='glass'?d.v==='on':d.v;applyTheme();save();render();
};

// Карточки въезжают только при смене экрана, а не после каждой галочки
let screen='';
const renderBase=render;
render=(anim='')=>{
  const was=$('main .bar i')?.style.width,key=tab+(tab==='cal'?mode:''),fresh=key!==screen;
  renderBase(anim);
  screen=key;
  const bar=$('main .bar i');
  if(bar&&was&&!fresh&&motion()!=='off'){const to=bar.style.width;bar.style.width=was;bar.offsetWidth;bar.style.width=to}
  if(fresh&&!anim&&motion()!=='off'){
    view.classList.add('enter');
    [...view.children].forEach((el,i)=>el.style.setProperty('--i',Math.min(i,6)));
  }
};

// Бульк: после перерисовки находим ту же кнопку заново
const MAIN='#fab,nav button,.check,.dot,.oval,form .btn.on,[data-act=pick],[data-act=picksave],[data-act=move],[data-act=pin],.icons button';
const attrs=['tab','act','id','ds','s','v','color','p'];
function jelly(el){
  el.animate([{scale:'1'},{scale:'.82 .9',offset:.2},{scale:'1.16 1.08',offset:.45},{scale:'.95 .98',offset:.7},{scale:'1'}],{duration:480,easing:'ease-out'});
}
window.addEventListener('click',e=>{
  const b=e.target.closest?.(MAIN);
  if(!b||motion()!=='full')return;
  const sel=b.id?'#'+b.id:b.tagName.toLowerCase()+attrs.filter(a=>a in b.dataset).map(a=>`[data-${a}="${CSS.escape(b.dataset[a])}"]`).join('');
  setTimeout(()=>{
    const el=b.isConnected?b:$(sel);if(!el)return;
    jelly(el.matches('nav button')?el.querySelector('svg'):el);
    if(el.matches('.done .check'))el.animate([{backgroundSize:'4px'},{backgroundSize:'18px'}],{duration:350,easing:'cubic-bezier(.3,1.8,.5,1)'});
    if(el.matches('nav button'))$('#pill').animate([{scale:'1'},{scale:'.9 1',offset:.4},{scale:'1'}],{duration:420,easing:'ease-out'});
  },0);
},true);

// Окна уезжают так же плавно, как выезжают
for(const d of [dlg,picker]){
  const close=d.close.bind(d),show=d.showModal.bind(d);let run=null;
  const finish=()=>{if(!run)return;const a=run;run=null;a.cancel();d.style.pointerEvents='';close()};
  d.close=()=>{
    if(!d.open||run)return;
    if(motion()==='off')return close();
    d.style.pointerEvents='none';
    run=d.animate([{},{transform:'translateY(70px)',opacity:0}],{duration:200,easing:'ease-in',fill:'forwards'});
    run.onfinish=finish;
  };
  d.showModal=()=>{finish();show()};
  d.addEventListener('cancel',e=>{e.preventDefault();d.close()});
}
applyTheme();render();
