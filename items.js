// Дела и заметки
let data={tasks:[],notes:[],days:{}},query='',undoTimer,backup;
const iso=d=>d.toLocaleDateString('sv');
const esc=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const REPEAT={'':'Не повторять',day:'Каждый день',week:'Каждую неделю',month:'Каждый месяц',year:'Каждый год'};
const PRIO=['Обычный','Важный','Срочный'];
const doneKey=(t,ds)=>t.repeat?ds:'x';
const commit=()=>{put('data',data);render()};

function occurs(t,ds){
  if(!t.repeat)return t.date===ds;
  if(ds<t.date)return false;
  const a=new Date(t.date+'T00:00'),b=new Date(ds+'T00:00');
  const clamp=Math.min(a.getDate(),new Date(b.getFullYear(),b.getMonth()+1,0).getDate());
  return t.repeat==='day'||(t.repeat==='week'&&a.getDay()===b.getDay())||(b.getDate()===clamp&&(t.repeat==='month'||a.getMonth()===b.getMonth()));
}
// одинаковые строки получают номер, переименованные сохраняют отметку
const uniq=a=>a.map((x,i)=>{const n=a.slice(0,i).filter(y=>y===x).length;return n?x+' ('+(n+1)+')':x});
const renamed=(a,b)=>a.length===b.length?a.map((o,i)=>[o,b[i]]).filter(([o,n])=>!b.includes(o)&&!a.includes(n)):[];
const tasksOn=d=>data.tasks.filter(t=>occurs(t,iso(d))).sort((a,b)=>(a.time||'').localeCompare(b.time||'')||b.prio-a.prio);

function row(t,ds){
  const k=doneKey(t,ds);
  let time=t.time;
  if(time&&t.dur){const[h,m]=time.split(':').map(Number),e=(h*60+m+ +t.dur)%1440;time+='–'+String(e/60|0).padStart(2,'0')+':'+String(e%60).padStart(2,'0')}
  const meta=[time,esc(t.cat),t.prio?PRIO[t.prio]:'',t.repeat?REPEAT[t.repeat]:''].filter(Boolean).join(', ');
  return `<div class="task${t.done[k]?' done':''}" style="--c:${t.color}"><button class="check" data-act="check" data-id="${t.id}" data-ds="${ds}" aria-label="Выполнено" aria-pressed="${!!t.done[k]}"></button><button class="body" data-act="edit" data-id="${t.id}"><b>${esc(t.title)}</b><small>${meta}</small>${t.desc?`<small class="desc">${esc(t.desc)}</small>`:''}</button>${t.place?`<button class="chip" style="--c:${tint(t.place)}" data-act="show" data-id="${t.id}" aria-label="На карте: ${esc(t.place.name)}"><i>${svg(t.place.icon)}</i></button>`:''}</div>`
  +t.subs.map((s,i)=>`<div class="task sub${t.done[k+'#'+s]?' done':''}" style="--c:${t.color}"><button class="check" data-act="sub" data-id="${t.id}" data-ds="${ds}" data-s="${i}" aria-label="Подзадача" aria-pressed="${!!t.done[k+'#'+s]}"></button><span>${esc(s)}</span></div>`).join('');
}
const list=(d,arr=tasksOn(d))=>arr.map(t=>row(t,iso(d))).join('')||'<p class="muted">Дел нет. Нажмите «+», чтобы добавить.</p>';
const dayNote=d=>card('Заметка дня',`<textarea data-daynote="${iso(d)}" rows="3" placeholder="Что запомнить об этом дне">${esc(data.days[iso(d)])}</textarea>`);
const dayBlock=d=>card(cap(fmt(d,{day:'numeric',month:'long'})),list(d))+dayNote(d);

function dayView(){
  const all=tasksOn(sel),h=new Date().getHours(),now=same(sel,today());
  const free=all.filter(t=>!t.time);
  return (free.length?card('Без времени',list(sel,free)):'')+`<div class="card glass">${Array.from({length:24},(_,i)=>{
    const p=String(i).padStart(2,'0');
    return `<div class="hour${now&&i===h?' cur':''}">${p}:00<div>${all.filter(t=>t.time&&t.time.startsWith(p)).map(t=>row(t,iso(sel))).join('')}</div></div>`}).join('')}</div>`+dayNote(sel);
}

const overdue=()=>data.tasks.filter(t=>!t.repeat&&t.date<iso(today())&&!t.done.x);
function todayView(){
  const d=today(),all=tasksOn(d),n=all.filter(t=>t.done[doneKey(t,iso(d))]).length,old=overdue().length;
  return card('Прогресс дня',`<div class="bar"><i style="width:${all.length?n/all.length*100:0}%"></i></div><p class="muted">${all.length&&n===all.length?'Всё сделано, можно выдыхать!':`Выполнено ${n} из ${all.length}`}</p>`)
  +(old?card('Невыполненное: '+old,overdue().map(t=>row(t,t.date)).join('')+'<button class="btn" data-act="move">Перенести на сегодня</button>'):'')
  +card('Планы на день',list(d))+dayNote(d);
}

function noteList(){
  const q=query.toLowerCase(),hit=s=>s.toLowerCase().includes(q);
  const notes=data.notes.filter(n=>hit([n.title,n.text,...n.list.map(i=>i.t)].join(' '))).sort((a,b)=>b.pin-a.pin||b.upd-a.upd);
  let h=notes.map(n=>`<section class="card glass"><div class="nh"><button class="body" data-act="note" data-id="${n.id}"><b>${esc(n.title||'Без названия')}</b><small>${esc(n.text)}</small></button><button class="btn${n.pin?' on':''}" data-act="pin" data-id="${n.id}">${n.pin?'Открепить':'Закрепить'}</button></div>${n.list.map((i,x)=>`<div class="task sub${i.d?' done':''}"><button class="check" data-act="ni" data-id="${n.id}" data-s="${x}" aria-label="Пункт" aria-pressed="${!!i.d}"></button><span>${esc(i.t)}</span></div>`).join('')}</section>`).join('');
  if(q)h+=Object.entries(data.days).filter(([,t])=>hit(t)).map(([ds,t])=>`<button class="row glass" data-day="${+new Date(ds+'T00:00')}" data-act="goday"><span><b>${fmt(new Date(ds+'T00:00'),{day:'numeric',month:'long'})}</b><br>${esc(t)}</span></button>`).join('');
  return h||`<p class="muted">${q?'Ничего не найдено.':'Заметок пока нет. Нажмите «+».'}</p>`;
}
const notesView=()=>`<input id="q" type="search" placeholder="Поиск по заметкам" value="${esc(query)}"><div id="list">${noteList()}</div>`;

const dlg=document.body.appendChild(document.createElement('dialog'));
const field=(label,html)=>`<label>${label}${html}</label>`;
const options=(o,cur)=>Object.entries(o).map(([v,n])=>`<option value="${v}"${String(cur)===v?' selected':''}>${n}</option>`).join('');

function editor(isNote,id){
  const arr=isNote?data.notes:data.tasks,old=arr.find(i=>i.id===id);
  const t=old||(isNote?{title:'',text:'',list:[],pin:false}:{title:'',desc:'',date:iso(tab==='cal'?sel:today()),time:'',dur:'',repeat:'',cat:'',color:cfg.accent,prio:0,subs:[],done:{}});
  const title=field('Название',`<input name="title" value="${esc(t.title)}" ${isNote?'':'required'} autocomplete="off">`);
  const body=isNote
    ?field('Текст',`<textarea name="text" rows="5">${esc(t.text)}</textarea>`)+field('Чек-лист, по пункту на строке',`<textarea name="list" rows="4">${esc(t.list.map(i=>i.t).join('\n'))}</textarea>`)
    :field('Описание',`<textarea name="desc" rows="3" placeholder="Место встречи, что взять, уточнения">${esc(t.desc)}</textarea>`)+placeField(t)+field('Дата',`<input type="date" name="date" value="${t.date}" required>`)
    +`<div class="two">${field('Время',`<input type="time" name="time" value="${t.time}">`)}${field('Длительность',`<select name="dur">${options({'':'Не указана',15:'15 мин',30:'30 мин',60:'1 час',90:'1,5 часа',120:'2 часа',180:'3 часа'},t.dur)}</select>`)}${field('Повтор',`<select name="repeat">${options(REPEAT,t.repeat)}</select>`)}${field('Приоритет',`<select name="prio">${options(PRIO,t.prio)}</select>`)}</div>`
    +field('Категория',`<input name="cat" list="cats" value="${esc(t.cat)}" placeholder="Учёба, дом, спорт"><datalist id="cats">${[...new Set(data.tasks.map(i=>i.cat).filter(Boolean))].map(c=>`<option value="${esc(c)}">`).join('')}</datalist>`)
    +`<div class="colors">${Object.entries(COLORS).map(([n,c])=>`<input type="radio" name="color" value="${c}" class="dot" style="--c:${c}" aria-label="${n}"${c===t.color?' checked':''}>`).join('')}</div>`
    +field('Подзадачи, по одной на строке',`<textarea name="subs" rows="3">${esc(t.subs.join('\n'))}</textarea>`);
  dlg.innerHTML=`<form>${title}${body}<div class="two"><button type="button" class="btn" data-act="close">Отмена</button><button class="btn on">Сохранить</button></div>${old?`<button type="button" class="btn" data-act="del" data-id="${id}" data-note="${isNote?1:''}">${t.repeat?'Удалить всю серию':'Удалить'}</button>`:''}</form>`;
  dlg.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    const f=Object.fromEntries(new FormData(e.target)),lines=s=>s.split('\n').map(x=>x.trim()).filter(Boolean);
    f.title=f.title.trim();if(!isNote){f.desc=f.desc.trim();f.place=f.place?JSON.parse(f.place):null}
    if(isNote){const names=uniq(lines(f.list)),was=new Map(renamed(t.list.map(i=>i.t),names).map(([o,n])=>[n,o]));f.list=names.map(x=>({t:x,d:!!t.list.find(i=>i.t===(was.get(x)??x))?.d}));f.upd=Date.now()}
    else{f.subs=uniq(lines(f.subs));f.prio=+f.prio;if(!f.title)return}
    if(isNote&&!old&&!f.title&&!f.text.trim()&&!f.list.length){dlg.close();return}
    if(old){
      // при смене повтора историю не стираем, а отметку текущей даты переносим
      if(!isNote&&!old.repeat!==!f.repeat){
        const from=old.repeat?f.date:'x',to=f.repeat?f.date:'x',is=(k,p)=>k===p||k.startsWith(p+'#');
        for(const k of Object.keys(old.done))if(is(k,to))delete old.done[k];
        for(const k of Object.keys(old.done))if(is(k,from))old.done[to+k.slice(from.length)]=1;
      }
      if(!isNote)for(const[o,n]of renamed(old.subs,f.subs))for(const k of Object.keys(old.done)){const p=k.indexOf('#');if(p>0&&k.slice(p+1)===o){old.done[k.slice(0,p+1)+n]=1;delete old.done[k]}}
      Object.assign(old,f);
    }else arr.push({...t,...f,id:uid()});
    dlg.close();commit();
  };
  dlg.showModal();
}

// тап по затемнению закрывает только тексты, а не редактор с набранным
dlg.addEventListener('click',e=>{
  const r=dlg.getBoundingClientRect();
  if(e.target===dlg&&!dlg.querySelector('form')&&(e.clientY<r.top||e.clientX<r.left||e.clientX>r.right))dlg.close();
});

function toast(){
  let el=$('#toast');
  if(!el){el=document.body.appendChild(document.createElement('div'));el.id='toast';el.className='glass'}
  el.innerHTML='Удалено<button class="btn" data-act="undo">Отменить</button>';el.hidden=false;
  clearTimeout(undoTimer);undoTimer=setTimeout(()=>el.hidden=true,6000);
}

function act(d){
  const t=data.tasks.find(i=>i.id===d.id),n=data.notes.find(i=>i.id===d.id);
  const flip=k=>{t.done[k]?delete t.done[k]:t.done[k]=1;commit()};
  ({
    add:()=>editor(tab==='notes'),
    edit:()=>editor(false,d.id),
    note:()=>editor(true,d.id),
    close:()=>dlg.close(),
    check:()=>flip(doneKey(t,d.ds)),
    sub:()=>flip(doneKey(t,d.ds)+'#'+t.subs[d.s]),
    ni:()=>{n.list[d.s].d=!n.list[d.s].d;commit()},
    pin:()=>{n.pin=!n.pin;commit()},
    move:()=>{overdue().forEach(i=>i.date=iso(today()));commit()},
    goday:()=>{sel=new Date(+d.day);tab='cal';mode='day';render();scrollTo(0,0)},
    del:()=>{const key=d.note?'notes':'tasks',i=data[key].findIndex(x=>x.id===d.id);backup={key,i,item:data[key].splice(i,1)[0]};dlg.close();commit();toast()},
    undo:()=>{if(backup){data[backup.key].splice(backup.i,0,backup.item);backup=null;$('#toast').hidden=true;commit()}}
  })[d.act]();
}
document.addEventListener('input',e=>{
  const ds=e.target.dataset.daynote;
  if(ds){e.target.value.trim()?data.days[ds]=e.target.value:delete data.days[ds];put('data',data)}
  if(e.target.id==='q'){query=e.target.value;$('#list').innerHTML=noteList()}
});
