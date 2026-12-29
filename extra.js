// Этап 4: привычки, отсчёт, фокус, настроение, статистика, экспорт и импорт
const extraDef=()=>({habits:[],counts:[],moods:{},focus:{},timer:null});
Object.assign(data,extraDef());
let more='habits',period=7,focusMin=25,focusMsg='';
const MOODS={1:['Плохо','M8 17q4-4 8 0'],2:['Так себе','M8 16.500q4-2 8 0'],3:['Нормально','M8 15.500h8'],4:['Хорошо','M8 14.500q4 3 8 0'],5:['Отлично','M7.500 13.500q4.500 7 9 0z']};
const dayNum=ds=>Math.round((new Date(ds+'T00:00')-today())/864e5);

function moodCard(d){
  if(d>today())return '';
  const ds=iso(d),cur=data.moods[ds];
  return card('Настроение',`<div class="moods">${Object.entries(MOODS).map(([v,[n,p]])=>`<button class="${+v===cur?'on':''}" data-act="mood" data-ds="${ds}" data-v="${v}" aria-label="${n}" aria-pressed="${+v===cur}"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M9 9.500v.01M15 9.500v.01${p}"/></svg></button>`).join('')}</div><p class="muted">${cur?MOODS[cur][0]:'Не отмечено'}</p>`);
}

// Привычки
function streak(h){
  let d=today(),n=0;
  if(!h.done[iso(d)])d=add(d,-1);
  while(h.done[iso(d)]){n++;d=add(d,-1)}
  return n;
}
const habitsView=()=>data.habits.map(h=>`<section class="card glass"><button class="body rem" data-act="hedit" data-id="${h.id}"><b>${esc(h.title)}</b><small>Дней подряд: ${streak(h)}</small></button><div class="week7">${[6,5,4,3,2,1,0].map(i=>{
  const d=add(today(),-i),ds=iso(d),on=!!h.done[ds];
  return `<div><small>${fmt(d,{weekday:'short'})}</small><button class="${on?'on':''}" data-act="hab" data-id="${h.id}" data-ds="${ds}" aria-pressed="${on}">${d.getDate()}</button></div>`}).join('')}</div></section>`).join('')||'<p class="muted">Привычек пока нет. Нажмите «+».</p>';

// Обратный отсчёт
const countsView=()=>[...data.counts].sort((a,b)=>{const x=dayNum(a.date),y=dayNum(b.date);return (x<0)-(y<0)||(x<0?y-x:x-y)}).map(c=>{
  const n=dayNum(c.date);
  return `<button class="row glass" data-act="cedit" data-id="${c.id}"><b>${n?Math.abs(n):''}</b><span class="body"><b class="ct">${esc(c.title)}</b><small>${n>0?'дней осталось':n<0?'дней прошло':'Сегодня'}, ${fmt(new Date(c.date+'T00:00'),{day:'numeric',month:'long',year:'numeric'})}</small></span></button>`}).join('')||'<p class="muted">Дат пока нет. Нажмите «+».</p>';

function extraEditor(key,id){
  const old=data[key].find(i=>i.id===id),t=old||{title:'',date:iso(today())};
  dlg.innerHTML=`<form>${field(key==='habits'?'Привычка':'Событие',`<input name="title" value="${esc(t.title)}" required autocomplete="off">`)}${key==='counts'?field('Дата',`<input type="date" name="date" value="${t.date}" required>`):''}<div class="two"><button type="button" class="btn" data-act="close">Отмена</button><button class="btn on">Сохранить</button></div>${old?`<button type="button" class="btn" data-act="xdel" data-key="${key}" data-id="${id}">Удалить</button>`:''}</form>`;
  dlg.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    const f=Object.fromEntries(new FormData(e.target));
    f.title=f.title.trim();if(!f.title)return;
    old?Object.assign(old,f):data[key].push({id:uid(),...(key==='habits'?{done:{},since:iso(today())}:{}),...f});
    dlg.close();commit();
  };
  dlg.showModal();
}

// Фокус: храним время окончания, поэтому свёрнутое приложение не сбивает счёт
const timeLeft=()=>{const t=data.timer;return t?(t.end?Math.max(0,t.end-Date.now()):t.left):focusMin*6e4};
const clock=ms=>{const s=Math.ceil(ms/1000);return String(s/60|0).padStart(2,'0')+':'+String(s%60).padStart(2,'0')};
const logFocus=(min,ts)=>{const ds=iso(new Date(ts));if(min)data.focus[ds]=(data.focus[ds]||0)+min};
function focusView(){
  const t=data.timer;
  return `<section class="card glass focus"><div id="clock">${clock(timeLeft())}</div>`
  +(t?`<div class="two"><button class="btn on" data-act="${t.end?'fpause':'fstart'}">${t.end?'Пауза':'Продолжить'}</button><button class="btn" data-act="fstop">Завершить</button></div>`
    :seg([[5,'5'],[15,'15'],[25,'25'],[45,'45'],[60,'60']],focusMin,'min')+'<button class="btn on" data-act="fstart">Начать</button>')
  +`<p class="muted">${focusMsg||'Сегодня в фокусе: '+(data.focus[iso(today())]||0)+' мин'}</p></section>`;
}
function focusTick(){
  const t=data.timer;if(!t?.end)return;
  if(Date.now()<t.end){const el=$('#clock');if(el)el.textContent=clock(timeLeft());return}
  logFocus(t.min,t.end);data.timer=null;focusMsg='Готово! Отдохните пару минут.';
  navigator.vibrate?.([300,150,300]);commit();
}
setInterval(focusTick,500);

// Статистика
const bars=(vals,max)=>`<div class="bars">${vals.map(v=>`<i style="height:${v?Math.max(6,v/max*100):2}%"></i>`).join('')}</div>`;
function statsView(){
  const days=Array.from({length:period},(_,i)=>add(today(),i-period+1)),keys=days.map(iso);
  let all=0;
  const done=days.map((d,i)=>{const a=tasksOn(d);all+=a.length;return a.filter(t=>t.done[doneKey(t,keys[i])]).length});
  const sum=a=>a.reduce((s,v)=>s+v,0),focus=keys.map(k=>data.focus[k]||0),mood=keys.map(k=>data.moods[k]||0),marked=mood.filter(Boolean);
  const habits=data.habits.map(h=>{
    const start=[h.since,...Object.keys(h.done)].sort()[0],own=keys.filter(k=>k>=start),n=own.filter(k=>h.done[k]).length,p=own.length?Math.round(n/own.length*100):0;
    return `<p>${esc(h.title)}: ${n} из ${own.length}</p><div class="bar"><i style="width:${p}%"></i></div>`}).join('');
  return seg([[7,'7 дней'],[30,'30 дней']],period,'period')
  +card('Дела',`<p class="muted">Выполнено ${sum(done)} из ${all}</p>${bars(done,Math.max(1,...done))}`)
  +card('Привычки',habits||'<p class="muted">Привычек пока нет.</p>')
  +card('Фокус',`<p class="muted">Всего ${sum(focus)} мин</p>${bars(focus,Math.max(1,...focus))}`)
  +card('Настроение',`<p class="muted">${marked.length?'В среднем: '+MOODS[Math.round(sum(marked)/marked.length)][0].toLowerCase():'Отметок пока нет.'}</p>${bars(mood,5)}`);
}

const moreView=()=>seg([['habits','Привычки'],['counts','Отсчёт'],['focus','Фокус'],['stats','Итоги']],more,'more')+{habits:habitsView,counts:countsView,focus:focusView,stats:statsView}[more]();

// Экспорт и импорт
const dataCard=()=>card('Мои данные','<div class="stack"><button class="btn" data-act="export">Сохранить в файл</button><label class="btn">Загрузить из файла<input type="file" id="imp" accept=".json,application/json" hidden></label></div>');
function exportData(){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'planner',theme:cfg.theme,accent:cfg.accent,data})],{type:'application/json'}));
  a.download='planner-'+iso(today())+'.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
async function importData(file){
  let f,d;
  try{
    f=JSON.parse(await file.text());d=f.data;
    if(f.app!=='planner'||!d.tasks.every(t=>t.done&&Array.isArray(t.subs))||!d.notes.every(n=>Array.isArray(n.list)))throw 0;
  }catch(e){alert('Это не файл планировщика или он повреждён. Ваши данные не изменены.');return}
  if(!confirm('Заменить все текущие данные данными из файла?'))return;
  data={tasks:[],notes:[],days:{},reminders:[],...extraDef(),...d,timer:null};
  backup=null;
  if(['system','light','dark'].includes(f.theme))cfg.theme=f.theme;
  if(Object.values(COLORS).includes(f.accent))cfg.accent=f.accent;
  applyTheme();save();commit();
}
document.addEventListener('change',e=>{if(e.target.id==='imp'&&e.target.files[0])importData(e.target.files[0])});

const prevAct=act;
act=d=>{
  const mine={
    add:tab==='more'?()=>extraEditor(more,null):null,
    mood:()=>{data.moods[d.ds]===+d.v?delete data.moods[d.ds]:data.moods[d.ds]=+d.v;commit()},
    hab:()=>{const h=data.habits.find(i=>i.id===d.id);h.done[d.ds]?delete h.done[d.ds]:h.done[d.ds]=1;commit()},
    hedit:()=>extraEditor('habits',d.id),
    cedit:()=>extraEditor('counts',d.id),
    xdel:()=>{const i=data[d.key].findIndex(x=>x.id===d.id);backup={key:d.key,i,item:data[d.key].splice(i,1)[0]};dlg.close();commit();toast()},
    fstart:()=>{const left=timeLeft(),min=data.timer?.min||focusMin;data.timer={min,end:Date.now()+left};focusMsg='';commit()},
    fpause:()=>{data.timer={min:data.timer.min,left:timeLeft()};commit()},
    fstop:()=>{const min=Math.floor((data.timer.min*6e4-timeLeft())/6e4);logFocus(min,Date.now());data.timer=null;focusMsg=min?'Засчитано минут: '+min:'';commit()},
    export:exportData
  };
  mine[d.act]?mine[d.act]():prevAct(d);
};
