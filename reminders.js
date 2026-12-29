// Напоминания и push
data.reminders=[];
let shown='',lastSent='',pushMsg='';
const due=r=>r.snooze||r.at;
const when=ts=>new Date(ts).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});

const remindersCard=()=>card('Напоминания',([...data.reminders].sort((a,b)=>due(a)-due(b)).map(r=>`<button class="body rem" data-act="rem" data-id="${r.id}"><b>${esc(r.title)}</b><small>${when(due(r))}${r.repeat?', '+REPEAT[r.repeat].toLowerCase():''}</small></button>`).join('')||'<p class="muted">Напоминаний нет.</p>')+'<button class="btn" data-act="rem">Новое напоминание</button>');

const alerts=document.body.appendChild(document.createElement('div'));
alerts.id='alerts';
function tick(){
  const list=data.reminders.filter(r=>due(r)<=Date.now());
  const key=list.map(r=>r.id+r.title+due(r)).join();
  if(key===shown)return;shown=key;
  alerts.innerHTML=list.map(r=>`<section class="card glass"><h2>${esc(r.title)}</h2><p class="muted">${when(due(r))}</p><div class="acts"><button class="btn on" data-act="ok" data-id="${r.id}">Готово</button>${[[10,'10 мин'],[60,'1 час'],[1440,'Завтра']].map(([m,n])=>`<button class="btn" data-act="snooze" data-m="${m}" data-id="${r.id}">${n}</button>`).join('')}</div></section>`).join('');
}
const closeNote=async id=>{const reg=await navigator.serviceWorker?.ready;(await reg?.getNotifications({tag:id}))?.forEach(n=>n.close())};

function remEditor(id){
  const old=data.reminders.find(r=>r.id===id),r=old||{title:'',at:Math.ceil((Date.now()+36e5)/3e5)*3e5,repeat:''};
  const d=new Date(due(r));
  dlg.innerHTML=`<form>${field('О чём напомнить',`<input name="title" value="${esc(r.title)}" required autocomplete="off">`)}<div class="two">${field('Дата',`<input type="date" name="date" value="${iso(d)}" required>`)}${field('Время',`<input type="time" name="time" value="${d.toTimeString().slice(0,5)}" required>`)}</div>${field('Повтор',`<select name="repeat">${options(REPEAT,r.repeat)}</select>`)}<div class="two"><button type="button" class="btn" data-act="close">Отмена</button><button class="btn on">Сохранить</button></div>${old?`<button type="button" class="btn" data-act="remdel" data-id="${id}">Удалить</button>`:''}</form>`;
  dlg.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    const f=Object.fromEntries(new FormData(e.target)),at=new Date(f.date+'T'+f.time).getTime();
    const v={title:f.title.trim(),at,day:new Date(at).getDate(),repeat:f.repeat,snooze:null};
    if(!v.title)return;
    old?Object.assign(old,v):data.reminders.push({id:uid(),...v});
    dlg.close();commit();
  };
  dlg.showModal();
}

async function api(path,body){
  const r=await fetch(cfg.url.trim().replace(/\/+$/,'')+'/'+path,{method:body?'POST':'GET',headers:{Authorization:cfg.code.trim()},body});
  if(!r.ok)throw new Error(r.status===401?'Неверный код доступа.':'Сервер ответил ошибкой '+r.status);
  return r.text();
}
const subscription=async()=>(await navigator.serviceWorker.ready).pushManager.getSubscription();
async function sync(){
  if(!cfg.pushOn)return;
  const times=[...new Set(data.reminders.flatMap(r=>schedule(r,Date.now(),60)))].sort((a,b)=>a-b).slice(0,500);
  const key=JSON.stringify(times);if(key===lastSent)return;
  try{
    const sub=await subscription();if(!sub)return;
    await api('sync',JSON.stringify({sub,times,origin:location.origin}));lastSent=key;
  }catch(e){pushMsg='Не удалось связаться с сервером. Повторю при следующем запуске.'}
}
async function push(test){
  try{
    if(!('PushManager' in window))throw new Error('Push здесь недоступен. На iPhone добавьте приложение на экран «Домой» и откройте его оттуда.');
    if(!cfg.url||!cfg.code)throw new Error('Заполните адрес и код.');
    if(test){
      const sub=await subscription();if(!sub)throw new Error('Сначала нажмите «Включить».');
      await api('test',JSON.stringify({sub,origin:location.origin}));pushMsg='Отправлено. Уведомление придёт через несколько секунд.';
    }else{
      if(await Notification.requestPermission()!=='granted')throw new Error('Нет разрешения. Включите уведомления в настройках телефона.');
      const key=await api('key');
      const reg=await navigator.serviceWorker.ready;
      await (await reg.pushManager.getSubscription())?.unsubscribe();
      await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
      cfg.pushOn=true;save();lastSent='';pushMsg='Уведомления включены.';await sync();
    }
  }catch(e){pushMsg=e.message}
  if(tab==='set')render();
}
const pushCard=()=>card('Уведомления',`<div class="stack">${field('Адрес сервера',`<input data-cfg="url" type="url" value="${esc(cfg.url)}" placeholder="https://….workers.dev">`)}${field('Код доступа',`<input data-cfg="code" value="${esc(cfg.code)}" autocapitalize="off" autocomplete="off">`)}<div class="two"><button class="btn on" data-act="pushon">Включить</button><button class="btn" data-act="pushtest">Проверить</button></div><p class="muted">${esc(pushMsg||(cfg.pushOn?'Уведомления включены.':'Уведомления выключены.'))}</p></div>`);

const itemAct=act;
act=d=>{
  const i=data.reminders.findIndex(r=>r.id===d.id),r=data.reminders[i];
  const mine={
    rem:()=>remEditor(d.id),
    ok:()=>{
      if(r.repeat){while(r.at<=Date.now())r.at=nextTime(r.at,r.repeat,r.day);r.snooze=null}
      else data.reminders.splice(i,1);
      closeNote(d.id);commit();
    },
    snooze:()=>{r.snooze=Math.floor(Date.now()/6e4+ +d.m)*6e4;closeNote(d.id);commit()},
    remdel:()=>{backup={key:'reminders',i,item:data.reminders.splice(i,1)[0]};dlg.close();commit();toast()},
    pushon:()=>push(),
    pushtest:()=>push(true)
  };
  mine[d.act]?mine[d.act]():itemAct(d);
};
document.addEventListener('input',e=>{const k=e.target.dataset.cfg;if(k){cfg[k]=e.target.value;save()}});
addEventListener('online',()=>sync());
setInterval(tick,3000);
