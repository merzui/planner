// Метки на карте OSM (Leaflet). Место дела: {lat,lng,name,icon,color}; color '' значит «цвет темы».
const ICONS={
  pin:['Точка','<circle cx="12" cy="12" r="4"/>'],
  home:['Дом','<path d="M4 11l8-7 8 7M6 10v10h12V10M10 20v-5h4v5"/>'],
  study:['Учёба','<path d="M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5M22 9v6"/>'],
  work:['Работа','<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M9 8V5h6v3M3 13h18"/>'],
  shop:['Магазин','<path d="M5 8h14l-1 12H6zM9 10V7a3 3 0 0 1 6 0v3"/>'],
  cafe:['Кафе','<path d="M5 9h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 11h1a2.5 2.5 0 0 1 0 5h-1M9 3v3M13 3v3"/>'],
  sport:['Спорт','<path d="M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12"/>'],
  health:['Здоровье','<path d="M12 5v14M5 12h14"/>'],
  park:['Парк','<path d="M12 3l6 9h-3l4 5H5l4-5H6zM12 17v4"/>'],
  heart:['Любимое','<path d="M12 20s-8-5-8-11a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z"/>'],
  star:['Важное','<path d="M12 3l3 6 6 1-4.5 4 1 6-5.5-3-5.5 3 1-6L3 10l6-1z"/>']
};
const svg=k=>`<svg viewBox="0 0 24 24">${(ICONS[k]||ICONS.pin)[1]}</svg>`;
const tint=p=>p.color||'var(--accent)';
const marker=p=>L.marker([p.lat,p.lng],{title:p.name,icon:L.divIcon({className:'mk',html:`<span style="--c:${tint(p)}">${svg(p.icon)}</span>`,iconSize:[36,44],iconAnchor:[18,43],popupAnchor:[0,-38]})});

function makeMap(el,center,zoom){
  const m=L.map(el,{zoomControl:false}).setView(center,zoom);
  m.attributionControl.setPrefix(false);
  const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,referrerPolicy:'strict-origin-when-cross-origin',attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'}).addTo(m);
  tiles.once('tileerror',()=>el.classList.add('nonet'));
  tiles.on('tileload',()=>el.classList.remove('nonet'));
  const timer=setTimeout(()=>m.invalidateSize(),350); // после анимации появления
  m.on('unload',()=>clearTimeout(timer));
  return m;
}
const locate=m=>{
  m.once('locationerror',()=>alert('Не удалось определить местоположение. Проверьте разрешение в браузере.'));
  m.locate({setView:true,maxZoom:16});
};
const lastView=()=>cfg.map||{c:[54,30],z:4};

// Окно выбора точки (поверх редактора дела)
const picker=document.body.appendChild(document.createElement('dialog'));
picker.className='picker';
let pickMap,pickMark,draft;
const placeHtml=p=>`<input type="hidden" name="place" value="${esc(p?JSON.stringify(p):'')}">`
  +(p?`<div class="chip" style="--c:${tint(p)}"><i>${svg(p.icon)}</i>${esc(p.name||ICONS[p.icon][0])}</div>`:'')
  +`<div class="${p?'two':'one'}"><button type="button" class="btn" data-act="pick">${p?'Изменить метку':'Создать метку'}</button>${p?'<button type="button" class="btn" data-act="unpick">Убрать</button>':''}</div>`;
const placeField=t=>`<div id="place">${placeHtml(t.place)}</div>`;

function openPicker(){
  const raw=dlg.querySelector('[name=place]').value,old=raw?JSON.parse(raw):null;
  draft=old?{...old}:{lat:null,lng:null,name:'',icon:'pin',color:''};
  picker.innerHTML=`<div class="dhead"><h2>Метка</h2><button type="button" class="btn" data-act="pickclose">Отмена</button></div>
    <div id="pickmap" class="map"></div><p class="muted" id="hint">Тапните по карте, чтобы поставить точку.</p>
    <button type="button" class="btn" data-act="pickme">Моё местоположение</button>
    ${field('Название места',`<input id="pname" value="${esc(draft.name)}" placeholder="Парк, главный вход" autocomplete="off">`)}
    <div class="icons">${Object.entries(ICONS).map(([k,[n]])=>`<button type="button" data-act="picon" data-v="${k}" aria-label="${n}" title="${n}">${svg(k)}</button>`).join('')}</div>
    <div class="colors">${[['Цвет темы',''],...Object.entries(COLORS)].map(([n,c])=>`<button type="button" class="dot${c?'':' auto'}" data-act="pcolor" data-v="${c}" style="--c:${c||'var(--accent)'}" aria-label="${n}" title="${n}">${c?'':'А'}</button>`).join('')}</div>
    <button type="button" class="btn on" data-act="picksave">Готово</button>`;
  picker.showModal();picker.scrollTop=0;
  const v=lastView();
  pickMap=makeMap($('#pickmap'),old?[old.lat,old.lng]:v.c,old?16:v.z);
  pickMark=null;
  pickMap.on('click',e=>{const p=e.latlng.wrap();draft.lat=+p.lat.toFixed(6);draft.lng=+p.lng.toFixed(6);paint()});
  paint();
}
function paint(){
  picker.querySelectorAll('[data-act=picon]').forEach(b=>b.classList.toggle('on',b.dataset.v===draft.icon));
  picker.querySelectorAll('[data-act=pcolor]').forEach(b=>b.classList.toggle('sel',b.dataset.v===draft.color));
  if(draft.lat===null)return;
  pickMark?.remove();pickMark=marker(draft).addTo(pickMap);
  $('#hint').textContent='Точка поставлена. Тапните в другом месте, чтобы переместить.';
}
picker.addEventListener('close',()=>{pickMap?.remove();pickMap=null});

// Вкладка «Карта»
let tabMap,focusId=null,mapAt=null;
const placed=()=>data.tasks.filter(t=>t.place&&(t.id===focusId||t.repeat||!t.done.x)).sort((a,b)=>a.date.localeCompare(b.date));
const when=t=>t.repeat?REPEAT[t.repeat]:fmt(new Date(t.date+'T00:00'),{day:'numeric',month:'long'})+(t.time?', '+t.time:'');
const mapView=()=>`<div id="bigmap" class="map glass"></div><button class="btn wide" data-act="me">Моё местоположение</button>`
  +(placed().map(t=>`<button class="row glass" data-act="focus" data-id="${t.id}"><span class="chip" style="--c:${tint(t.place)}"><i>${svg(t.place.icon)}</i></span><span class="body"><b>${esc(t.title)}</b><small>${esc([t.place.name,when(t)].filter(Boolean).join(', '))}</small></span></button>`).join('')
  ||'<p class="muted">Меток пока нет. Создайте дело и нажмите «Создать метку».</p>');
function dropMap(){
  if(!tabMap)return;
  mapAt={c:tabMap.getCenter(),z:tabMap.getZoom()};tabMap.remove();tabMap=null;
}
function initMap(){
  const arr=placed(),target=arr.find(t=>t.id===focusId),v=mapAt||lastView();
  tabMap=makeMap($('#bigmap'),v.c,v.z);
  const marks={};
  for(const t of arr){
    const box=document.createElement('button');
    box.className='pop';box.innerHTML=`<b>${esc(t.title)}</b><br>${esc(when(t))}<br><u>Открыть дело</u>`;
    box.onclick=e=>{e.stopPropagation();editor(false,t.id)};
    marks[t.id]=marker(t.place).addTo(tabMap).bindPopup(box);
  }
  if(target){tabMap.setView([target.place.lat,target.place.lng],16,{animate:false});marks[target.id].openPopup()}
  else if(!mapAt&&arr.length)tabMap.fitBounds(arr.map(t=>[t.place.lat,t.place.lng]),{padding:[40,40],maxZoom:15,animate:false});
  focusId=null;
}

const mapAct=act;
act=d=>{
  const mine={
    pick:openPicker,
    unpick:()=>$('#place').innerHTML=placeHtml(null),
    pickclose:()=>picker.close(),
    pickme:()=>locate(pickMap),
    picon:()=>{draft.icon=d.v;paint()},
    pcolor:()=>{draft.color=d.v;paint()},
    picksave:()=>{
      if(draft.lat===null){$('#hint').textContent='Сначала тапните по карте.';return}
      draft.name=$('#pname').value.trim();
      cfg.map={c:[draft.lat,draft.lng],z:pickMap.getZoom()};save();
      $('#place').innerHTML=placeHtml(draft);picker.close();
    },
    me:()=>locate(tabMap),
    focus:()=>{focusId=d.id;scrollTo(0,0);render()},
    show:()=>{focusId=d.id;tab='map';scrollTo(0,0);render()}
  };
  mine[d.act]?mine[d.act]():mapAct(d);
};
