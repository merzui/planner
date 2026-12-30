// Новогоднее настроение: работает с 1 декабря по 14 января, потом само выключается
const nySeason=()=>{const d=new Date();return d.getMonth()===11||(d.getMonth()===0&&d.getDate()<=14)};
const nyOn=()=>nySeason()&&cfg.ny!==false;
const nyYear=()=>{const d=new Date();return d.getMonth()===11?d.getFullYear()+1:d.getFullYear()};
const BULBS=['#d9534f','#e6b34a','#4fa37a','#5b8fd1'];
const WISHES=['Пусть дедлайны в новом году сдвигаются только в вашу пользу.','Пусть все галочки ставятся вовремя.','Желаем года, в котором «потом сделаю» наступает.','Пусть в планах будет больше приятного, чем срочного.','Пусть понедельники ведут себя прилично.','Желаем крепкого сна и коротких списков дел.','Пусть мандарины не кончаются до самого марта.'];
let wish='';
function nyText(){
  const d=new Date(),y=nyYear();
  if(d.getMonth()===0)return[`С Новым ${y} годом!`,'Чистый календарь, новые планы. Поехали!'];
  const n=31-d.getDate();
  return[`С наступающим ${y}!`,n===0?'Уже сегодня ночью. Дела подождут, оливье — нет.':`До Нового года: ${n+1} дн.`];
}
const nyCard=()=>{const[h,t]=nyText();return `<button class="row glass ny-card" data-act="ny"><span class="body"><b>${h}</b><small>${wish||t}</small><small>Нажмите за пожеланием</small></span></button>`};

// Гирлянда вокруг кнопки и панели
function lights(svgEl,points){
  svgEl.innerHTML+=points.map((p,i)=>`<circle cx="${p.x}" cy="${p.y}" r="3.2" fill="${BULBS[i%4]}" style="--d:${(i%4)*.35}s"/>`).join('');
}
function wrap(el){
  el.querySelector(':scope>.lights')?.remove();
  const w=el.offsetWidth+8,h=el.offsetHeight+8;if(!nyOn()||w<=8)return;
  el.insertAdjacentHTML('beforeend',`<svg class="lights" width="${w}" height="${h}"><rect x="3" y="3" width="${w-6}" height="${h-6}" rx="${(h-6)/2}"/></svg>`);
  const s=el.lastElementChild,path=s.firstElementChild,len=path.getTotalLength(),n=Math.round(len/30);
  lights(s,Array.from({length:n},(_,i)=>path.getPointAtLength(len*i/n)));
}
function topGarland(){
  $('#garland')?.remove();if(!nyOn())return;
  const w=document.documentElement.clientWidth,n=4,sw=w/n;
  document.body.insertAdjacentHTML('beforeend',`<svg id="garland" class="lights" width="${w}" height="22"><path d="M0 2${` q${sw/2} 18 ${sw} 0`.repeat(n)}"/></svg>`);
  lights($('#garland'),Array.from({length:n*3},(_,i)=>{const t=(i%3+1)/4;return{x:(Math.floor(i/3)+t)*sw,y:2+36*t*(1-t)+3}}));
}
const dress=()=>{topGarland();wrap($('nav'));wrap($('#fab'))};
addEventListener('resize',dress);

// Снег позади карточек
const sky=document.body.appendChild(document.createElement('canvas'));sky.id='snow';
let flakes=[],frame=0;
function snow(){
  const ctx=sky.getContext('2d'),w=sky.width=innerWidth,h=sky.height=innerHeight;
  ctx.fillStyle=document.documentElement.dataset.theme==='dark'?'rgba(255,255,255,.75)':'rgba(125,160,200,.65)';
  for(const f of flakes){
    f.y+=f.r*.28;f.x+=Math.sin((f.y+f.p)/40)*.4;
    if(f.y>h+5){f.y=-5;f.x=Math.random()*w}
    ctx.beginPath();ctx.arc(f.x,f.y,f.r,0,7);ctx.fill();
  }
  frame=requestAnimationFrame(snow);
}
function weather(){
  cancelAnimationFrame(frame);
  sky.hidden=!(nyOn()&&motion()==='full');
  if(sky.hidden)return;
  if(!flakes.length)flakes=Array.from({length:55},()=>({x:Math.random()*innerWidth,y:Math.random()*innerHeight,r:1+Math.random()*2.6,p:Math.random()*99}));
  snow();
}

function salute(){
  if(!nyOn()||motion()!=='full')return;
  for(let b=0;b<3;b++)setTimeout(()=>{
    const x=innerWidth*(.2+Math.random()*.6),y=innerHeight*(.18+Math.random()*.3);
    for(let i=0;i<22;i++){
      const s=document.body.appendChild(document.createElement('i'));s.className='spark';
      s.style.cssText=`left:${x}px;top:${y}px;background:${BULBS[(b+i%2)%4]}`;
      const a=i/22*6.283,r=50+Math.random()*60;
      s.animate([{transform:'none',opacity:1},{transform:`translate(${Math.cos(a)*r}px,${Math.sin(a)*r+35}px) scale(.3)`,opacity:0}],{duration:1100,easing:'cubic-bezier(.1,.7,.4,1)'}).onfinish=()=>s.remove();
    }
  },b*280);
}

const allDone=()=>{const d=today(),a=tasksOn(d);return a.length>0&&a.every(t=>t.done[doneKey(t,iso(d))])};
const nyAct=act;
act=d=>{
  if(d.act==='ny'){wish=WISHES.filter(w=>w!==wish)[Math.random()*(WISHES.length-1)|0];render();salute();return}
  if(d.act==='nyset'){cfg.ny=d.v==='on';save();applyTheme();render();return}
  const before=allDone();nyAct(d);
  if(d.act==='check'&&!before&&allDone())salute();
};
const nyTheme=applyTheme;
applyTheme=()=>{nyTheme();document.documentElement.dataset.ny=nyOn()?'on':'off';weather();dress()};
const nyRender=render;
render=(anim='')=>{
  nyRender(anim);
  if(tab==='today'&&nyOn())view.insertAdjacentHTML('afterbegin',nyCard());
  if(tab==='set'&&nySeason())view.querySelector('.sign').insertAdjacentHTML('beforebegin',card('Новогоднее настроение',choice('ny',cfg.ny===false?'off':'on',[['on','Включено'],['off','Выключено']]).replaceAll('data-act="fx"','data-act="nyset"')));
  if(nyOn()&&tab==='set')view.querySelector('.sign').textContent+=`. С ${nyYear()}-м!`;
  dress();
};
calm.addEventListener('change',weather);
applyTheme();render();
