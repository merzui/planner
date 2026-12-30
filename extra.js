// Экспорт и импорт всех данных
let fileMsg='';
const fileCard=()=>card('Мои данные',`<div class="two"><button class="btn on" data-act="export">Экспорт</button><button class="btn" data-act="import">Импорт</button></div><input type="file" id="file" accept=".json,application/json" hidden><p class="muted top">${fileMsg||'Экспорт сохраняет всё в файл. Импорт заменяет текущие данные.'}</p>`);
function exportData(){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'planner',data,theme:cfg.theme,accent:cfg.accent})],{type:'application/json'}));
  a.download='planner-'+iso(today())+'.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  fileMsg='Файл сохранён в «Загрузки».';render();
}
const cleanPlace=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Math.abs(p.lat)<=90&&Math.abs(p.lng)<=180?{lat:p.lat,lng:p.lng,name:typeof p.name==='string'?p.name:'',icon:Object.keys(ICONS).includes(p.icon)?p.icon:'pin',color:Object.values(COLORS).includes(p.color)?p.color:''}:null;
// приводим всё из файла к нужным типам, чтобы кривой файл не ломал приложение
function clean(d){
  const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{},arr=x=>Array.isArray(x)?x:[];
  const str=x=>typeof x==='string'?x:'',ok=(x,re,def)=>re.test(str(x))?x:def,id=x=>ok(x,/^\w+$/,uid());
  const date=x=>ok(x,/^\d{4}-\d\d-\d\d$/,iso(today()));
  return{
    ...obj(d),
    tasks:arr(d.tasks).map(obj).filter(t=>str(t.title)).map(t=>({id:id(t.id),title:t.title,desc:str(t.desc),date:date(t.date),
      time:ok(t.time,/^\d\d:\d\d$/,''),dur:+t.dur||'',repeat:Object.keys(REPEAT).includes(t.repeat)?t.repeat:'',cat:str(t.cat),
      color:ok(t.color,/^#[0-9a-f]{6}$/i,cfg.accent),prio:[1,2].includes(+t.prio)?+t.prio:0,subs:arr(t.subs).filter(str),place:cleanPlace(t.place),done:obj(t.done)})),
    notes:arr(d.notes).map(obj).map(n=>({id:id(n.id),title:str(n.title),text:str(n.text),pin:!!n.pin,upd:+n.upd||0,
      list:arr(n.list).map(obj).map(i=>({t:str(i.t),d:!!i.d}))})),
    days:Object.fromEntries(Object.entries(obj(d.days)).filter(([k,v])=>/^\d{4}-\d\d-\d\d$/.test(k)&&str(v)))
  };
}
async function importData(file){
  try{
    const j=JSON.parse(await file.text()),d=j.data;
    if(j.app!=='planner'||!Array.isArray(d?.tasks)||!Array.isArray(d.notes))throw 0;
    if(!confirm('Заменить все текущие данные данными из файла?'))return;
    data=clean(d);
    if(['auto','light','dark','system',cfg.theme].includes(j.theme))cfg.theme=j.theme;
    if(Object.values(COLORS).includes(j.accent))cfg.accent=j.accent;
    backup=null;fileMsg='Данные загружены.';
    applyTheme();save();commit();
  }catch(e){fileMsg='Не получилось: это не файл планировщика или он повреждён.';render()}
}
document.addEventListener('change',e=>{if(e.target.id==='file'&&e.target.files[0])importData(e.target.files[0])});

const prevAct=act;
act=d=>d.act==='export'?exportData():d.act==='import'?$('#file').click():prevAct(d);
