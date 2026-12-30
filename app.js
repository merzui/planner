const $=s=>document.querySelector(s);
const view=$('#view');
const COLORS={'Хвоя':'#3f6b57','Мох':'#6b7a3f','Песок':'#8f7750','Бронза':'#8d6239','Графит':'#56606a','Синий':'#365f91','Голубой':'#44809e','Лазурь':'#2673a8','Бирюза':'#2b7d78','Ночь':'#3d4f80','Горчица':'#8f7420','Терракота':'#a35a3e','Кирпич':'#94463c','Кофе':'#6e5143'};
const today=()=>{const d=new Date();d.setHours(0,0,0,0);return d};
let tab='today',mode='month',sel=today();
let cfg={theme:'system',accent:'#3f6b57'};

// Хранилище IndexedDB
const dbp=new Promise((ok,no)=>{const r=indexedDB.open('planner',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const load=async k=>{const db=await dbp;return new Promise(ok=>{const r=db.transaction('kv').objectStore('kv').get(k);r.onsuccess=()=>ok(r.result);r.onerror=()=>ok()})};
const put=async(k,v)=>{const db=await dbp;db.transaction('kv','readwrite').objectStore('kv').put(v,k)};
const save=()=>put('cfg',cfg);

const dark=matchMedia('(prefers-color-scheme: dark)');
function applyTheme(){
  const t=cfg.theme==='system'?(dark.matches?'dark':'light'):cfg.theme;
  document.documentElement.dataset.theme=t;
  document.documentElement.style.setProperty('--accent',cfg.accent);
  $('meta[name=theme-color]').content=t==='dark'?'#0a0a0b':'#f7f8f8';
}
dark.addEventListener('change',applyTheme);

const fmt=(d,o)=>d.toLocaleDateString('ru-RU',o);
const cap=s=>s[0].toUpperCase()+s.slice(1);
const same=(a,b)=>a.toDateString()===b.toDateString();
const add=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);
const monday=d=>add(d,-((d.getDay()+6)%7));
const cls=d=>(same(d,sel)?' on':'')+(same(d,today())?' now':'');
const seg=(items,cur,attr)=>`<div class="seg glass">${items.map(([k,n])=>`<button data-${attr}="${k}" class="${k===cur?'on':''}">${n}</button>`).join('')}</div>`;
const card=(h,body)=>`<section class="card glass"><h2>${h}</h2>${body}</section>`;

function month(){
  const first=new Date(sel.getFullYear(),sel.getMonth(),1),start=monday(first);
  let h=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(n=>`<small>${n}</small>`).join('');
  for(let i=0;i<42;i++){const d=add(start,i);h+=`<button data-day="${+d}" class="${d.getMonth()!==sel.getMonth()?'out':''}${cls(d)}">${d.getDate()}${tasksOn(d).length?'<i></i>':''}</button>`}
  return `<div class="card glass grid">${h}</div>`+dayBlock(sel);
}
function week(){
  return [0,1,2,3,4,5,6].map(i=>{const d=add(monday(sel),i);return `<button class="row glass${cls(d)}" data-day="${+d}" data-open><b>${d.getDate()}</b>${cap(fmt(d,{weekday:'long'}))}<span class="n">${tasksOn(d).length||''}</span></button>`}).join('');
}
function settings(){
  return card('Тема',seg([['system','Как в системе'],['light','Светлая'],['dark','Тёмная']],cfg.theme,'theme'))
  +card('Акцентный цвет',`<div class="colors">${Object.entries(COLORS).map(([n,c])=>`<button class="dot${c===cfg.accent?' sel':''}" style="--c:${c}" data-color="${c}" aria-label="${n}" title="${n}"></button>`).join('')}</div>`)
  +fxCard()+fileCard()+aboutCard()+`<p class="sign">by merzui, v${LOG[0][0]}</p>`;
}

function render(anim=''){
  dropMap();
  let title=tab==='notes'?'Заметки':tab==='map'?'Карта':'Настройки',sub='';
  if(tab==='today'){title='Сегодня';sub=cap(fmt(today(),{weekday:'long',day:'numeric',month:'long'}))}
  if(tab==='cal'){
    if(mode==='month'){title=cap(fmt(sel,{month:'long'}));sub=String(sel.getFullYear())}
    else if(mode==='week'){const a=monday(sel);title='Неделя';sub=fmt(a,{day:'numeric',month:'short'})+' – '+fmt(add(a,6),{day:'numeric',month:'short'})}
    else{title=fmt(sel,{day:'numeric',month:'long'});sub=cap(fmt(sel,{weekday:'long'}))}
  }
  $('#title').textContent=title;$('#sub').textContent=sub;
  $('#todayBtn').hidden=tab!=='cal';
  view.className=anim;
  view.innerHTML=tab==='set'?settings():tab==='map'?mapView():tab==='cal'
    ?seg([['month','Месяц'],['week','Неделя'],['day','День']],mode,'mode')+{month,week,day:dayView}[mode]()
    :tab==='notes'?notesView():todayView();
  $('#fab').hidden=tab==='set'||tab==='map';
  if(tab==='map')initMap();
  $('#pill').style.transform=`translateX(${['today','cal','notes','map','set'].indexOf(tab)*100}%)`;
}
function shift(n){
  if(mode==='month'){const y=sel.getFullYear(),m=sel.getMonth()+n;sel=new Date(y,m,Math.min(sel.getDate(),new Date(y,m+1,0).getDate()))}
  else sel=add(sel,n*(mode==='week'?7:1));
  render(n>0?'next':'prev');
}

document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  const d=b.dataset;
  if(d.act){act(d);return}
  if(d.tab){tab=d.tab;scrollTo(0,0)}
  else if(d.mode)mode=d.mode;
  else if(d.day){sel=new Date(+d.day);if('open' in d)mode='day'}
  else if(d.theme){cfg.theme=d.theme;applyTheme();save()}
  else if(d.color){cfg.accent=d.color;applyTheme();save()}
  else if(b.id==='todayBtn')sel=today();
  render();
});
let x=0,y=0;
document.addEventListener('touchstart',e=>{x=e.touches[0].clientX;y=e.touches[0].clientY},{passive:true});
document.addEventListener('touchend',e=>{
  if(tab!=='cal'||e.target.closest('nav,header,.seg,input,textarea,dialog'))return;
  const dx=e.changedTouches[0].clientX-x,dy=e.changedTouches[0].clientY-y;
  if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.5)shift(dx<0?1:-1);
},{passive:true});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!document.activeElement?.matches('main input,main textarea'))render()});

applyTheme();render();
Promise.all([load('cfg'),load('data')]).then(([c,d])=>{if(c)cfg={...cfg,...c};if(d)data={...data,...d};applyTheme();render()});
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
