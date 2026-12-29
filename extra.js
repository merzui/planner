// Этап 4: вкладка «Ещё» (привычки, отсчёт, фокус, статистика), настроение, экспорт/импорт
const extraDefaults=()=>({habits:[],counts:[],mood:{},focus:{},timer:null});
Object.assign(data,extraDefaults());
let page='habits',fileMsg='';
const MOODS=['Ужасно','Плохо','Норм','Хорошо','Отлично'];
const lastDays=n=>Array.from({length:n},(_,i)=>add(today(),i-n+1));
const plural=(n,a,b,c)=>n%10===1&&n%100!==11?a:n%10>=2&&n%10<=4&&(n%100<10||n%100>20)?b:c;
const daysWord=n=>n+' '+plural(n,'день','дня','дней');

// Настроение
const moodCard=()=>card('Настроение за день',`<div class="moods">${MOODS.map((n,i)=>`<button class="btn${data.mood[iso(today())]===i+1?' on':''}" data-act="mood" data-v="${i+1}" aria-pressed="${data.mood[iso(today())]===i+1}">${n}</button>`).join('')}</div>`);

// Привычки
function streak(h){
  let d=today(),n=0;
  if(!h.days[iso(d)])d=add(d,-1); // сегодня ещё не отмечено — серия не прервана
  while(h.days[iso(d)]){n++;d=add(d,-1)}
  return n;
}
const habitsView=()=>data.habits.map(h=>card(esc(h.name),`<p class="muted">Серия: ${daysWord(streak(h))}</p><div class="week">${lastDays(7).map(d=>`<button class="${h.days[iso(d)]?'on':''}" data-act="habit" data-id="${h.id}" data-ds="${iso(d)}" aria-pressed="${!!h.days[iso(d)]}"><small>${fmt(d,{weekday:'short'})}</small>${d.getDate()}</button>`).join('')}</div><button class="btn small" data-act="hedit" data-id="${h.id}">Изменить</button>`)).join('')
  +(data.habits.length?'':'<p class="muted gap">Привычек пока нет.</p>')+'<button class="btn" data-act="hedit">Новая привычка</button>';

// Обратный отсчёт
function countsView(){
  const left=c=>Math.round((new Date(c.date+'T00:00')-today())/864e5);
  // сначала будущие по близости, потом прошедшие
  const arr=[...data.counts].sort((a,b)=>(left(a)<0)-(left(b)<0)||Math.abs(left(a))-Math.abs(left(b)));
  return arr.map(c=>{const n=left(c);return `<button class="row glass" data-act="cedit" data-id="${c.id}"><span class="body"><b>${esc(c.title)}</b><small>${fmt(new Date(c.date+'T00:00'),{day:'numeric',month:'long',year:'numeric'})}</small></span><span class="n">${n>0?'через '+daysWord(n):n?daysWord(-n)+' назад':'сегодня'}</span></button>`}).join('')
    +(arr.length?'':'<p class="muted gap">Дат пока нет.</p>')+'<button class="btn" data-act="cedit">Добавить дату</button>';
}

// Окно для привычки и даты
function simpleEditor(key,id){
  const habit=key==='habits',old=data[key].find(i=>i.id===id);
  dlg.innerHTML=`<form>${field(habit?'Привычка':'Что ждём',`<input name="title" value="${esc(old?(habit?old.name:old.title):'')}" required autocomplete="off">`)}${habit?'':field('Дата',`<input type="date" name="date" value="${old?old.date:iso(today())}" required>`)}<div class="two"><button type="button" class="btn" data-act="close">Отмена</button><button class="btn on">Сохранить</button></div>${old?`<button type="button" class="btn" data-act="xdel" data-key="${key}" data-id="${id}">Удалить</button>`:''}</form>`;
  dlg.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    const f=Object.fromEntries(new FormData(e.target)),title=f.title.trim();
    if(!title)return;
    const v=habit?{name:title}:{title,date:f.date};
    old?Object.assign(old,v):data[key].push({id:uid(),...v,...(habit?{days:{}}:{})});
    dlg.close();commit();
  };
  dlg.showModal();
}

// Таймер: хранится время окончания, поэтому не сбивается при свёрнутом приложении
const msLeft=()=>data.timer.end?Math.max(0,data.timer.end-Date.now()):data.timer.left;
const clock=ms=>{const s=Math.ceil(ms/1000);return String(s/60|0).padStart(2,'0')+':'+String(s%60).padStart(2,'0')};
function focusView(){
  const t=data.timer,done=data.focus[iso(today())]||0;
  return card('Фокус',(t
    ?`<p id="clock">${clock(msLeft())}</p><div class="two"><button class="btn on" data-act="${t.end?'tpause':'tresume'}">${t.end?'Пауза':'Продолжить'}</button><button class="btn" data-act="tstop">Сбросить</button></div>`
    :`<div class="two">${[15,25,45,60].map(m=>`<button class="btn" data-act="tstart" data-m="${m}">${m} мин</button>`).join('')}</div>`)
    +`<p class="muted top">Сегодня в фокусе: ${done} мин. Сигнала при закрытом приложении нет.</p>`);
}
function timerTick(){
  const t=data.timer;if(!t||!t.end)return;
  if(Date.now()>=t.end){
    const ds=iso(new Date(t.end));
    data.focus[ds]=(data.focus[ds]||0)+t.min;data.timer=null;put('data',data);
    navigator.vibrate?.(400);
    if(tab==='more')render();
  }else{const el=$('#clock');if(el)el.textContent=clock(msLeft())}
}
setInterval(timerTick,500);

// Статистика
const bars=(days,val,max,label)=>`<div class="chart">${days.map(d=>`<div><small>${label(val(d))}</small><span><i style="height:${max?val(d)/max*100:0}%"></i></span><small>${fmt(d,{weekday:'short'})}</small></div>`).join('')}</div>`;
function statsView(){
  const week=lastDays(7),month=lastDays(30).map(iso);
  const tasks=d=>tasksOn(d).filter(t=>t.done[doneKey(t,iso(d))]).length;
  const focus=d=>data.focus[iso(d)]||0,mood=d=>data.mood[iso(d)]||0;
  const sum=f=>week.reduce((s,d)=>s+f(d),0),marked=week.filter(mood).length;
  return card('Дела за 7 дней',`<p class="muted">Выполнено: ${sum(tasks)}</p>`+bars(week,tasks,Math.max(...week.map(tasks)),v=>v))
  +card('Фокус за 7 дней',`<p class="muted">Всего: ${sum(focus)} мин</p>`+bars(week,focus,Math.max(...week.map(focus)),v=>v))
  +card('Настроение за 7 дней',`<p class="muted">${marked?'В среднем: '+MOODS[Math.round(sum(mood)/marked)-1].toLowerCase():'Отметок пока нет.'}</p>`+bars(week,mood,5,v=>v||''))
  +card('Привычки за 30 дней',data.habits.map(h=>{const n=month.filter(ds=>h.days[ds]).length;return `<p class="top">${esc(h.name)}: ${n} из 30</p><div class="bar"><i style="width:${n/30*100}%"></i></div>`}).join('')||'<p class="muted">Привычек пока нет.</p>');
}

const moreView=()=>seg([['habits','Привычки'],['counts','Отсчёт'],['focus','Фокус'],['stats','Итоги']],page,'page')+{habits:habitsView,counts:countsView,focus:focusView,stats:statsView}[page]();

// Экспорт и импорт (настройки push и код доступа не сохраняются в файл)
const fileCard=()=>card('Мои данные',`<div class="two"><button class="btn on" data-act="export">Экспорт</button><button class="btn" data-act="import">Импорт</button></div><input type="file" id="file" accept=".json,application/json" hidden><p class="muted top">${fileMsg||'Экспорт сохраняет всё в файл. Импорт заменяет текущие данные.'}</p>`);
function exportData(){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'planner',data,theme:cfg.theme,accent:cfg.accent})],{type:'application/json'}));
  a.download='planner-'+iso(today())+'.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  fileMsg='Файл сохранён в «Загрузки».';render();
}
async function importData(file){
  try{
    const j=JSON.parse(await file.text()),d=j.data;
    if(j.app!=='planner'||!Array.isArray(d?.tasks)||!Array.isArray(d.notes))throw 0;
    if(!confirm('Заменить все текущие данные данными из файла?'))return;
    data={tasks:[],notes:[],days:{},reminders:[],...extraDefaults(),...d};
    if(j.theme)cfg.theme=j.theme;
    if(j.accent)cfg.accent=j.accent;
    backup=null;shown=null;fileMsg='Данные загружены.';
    applyTheme();save();commit();
  }catch(e){fileMsg='Не получилось: это не файл планировщика или он повреждён.';render()}
}
document.addEventListener('change',e=>{if(e.target.id==='file'&&e.target.files[0])importData(e.target.files[0])});

const prevAct=act;
act=d=>{
  const h=data.habits.find(i=>i.id===d.id),t=data.timer;
  const mine={
    mood:()=>{const k=iso(today());data.mood[k]===+d.v?delete data.mood[k]:data.mood[k]=+d.v;commit()},
    habit:()=>{h.days[d.ds]?delete h.days[d.ds]:h.days[d.ds]=1;commit()},
    hedit:()=>simpleEditor('habits',d.id),
    cedit:()=>simpleEditor('counts',d.id),
    xdel:()=>{const i=data[d.key].findIndex(x=>x.id===d.id);backup={key:d.key,i,item:data[d.key].splice(i,1)[0]};dlg.close();commit();toast()},
    tstart:()=>{data.timer={min:+d.m,end:Date.now()+d.m*6e4};commit()},
    tpause:()=>{t.left=msLeft();t.end=0;commit()},
    tresume:()=>{t.end=Date.now()+t.left;commit()},
    tstop:()=>{data.timer=null;commit()},
    export:exportData,
    import:()=>$('#file').click()
  };
  mine[d.act]?mine[d.act]():prevAct(d);
};
