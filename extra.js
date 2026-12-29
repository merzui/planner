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
async function importData(file){
  try{
    const j=JSON.parse(await file.text()),d=j.data;
    if(j.app!=='planner'||!Array.isArray(d?.tasks)||!Array.isArray(d.notes))throw 0;
    if(!confirm('Заменить все текущие данные данными из файла?'))return;
    data={tasks:[],notes:[],days:{},...d};
    if(j.theme)cfg.theme=j.theme;
    if(j.accent)cfg.accent=j.accent;
    backup=null;fileMsg='Данные загружены.';
    applyTheme();save();commit();
  }catch(e){fileMsg='Не получилось: это не файл планировщика или он повреждён.';render()}
}
document.addEventListener('change',e=>{if(e.target.id==='file'&&e.target.files[0])importData(e.target.files[0])});

const prevAct=act;
act=d=>d.act==='export'?exportData():d.act==='import'?$('#file').click():prevAct(d);
