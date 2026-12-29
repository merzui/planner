// Расчёт времени напоминаний (общий для страницы и sw.js)
function nextTime(ts,rep,day){
  const d=new Date(ts);
  if(rep==='day')d.setDate(d.getDate()+1);
  else if(rep==='week')d.setDate(d.getDate()+7);
  else{const m=d.getMonth()+(rep==='month'?1:12);d.setDate(1);d.setMonth(m);d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()))}
  return d.getTime();
}
function schedule(r,from,count){
  const out=r.snooze>from?[r.snooze]:[];
  let t=r.at;
  for(let i=0;i<4000&&out.length<count;i++){
    if(t>from)out.push(t);
    if(!r.repeat)break;
    t=nextTime(t,r.repeat,r.day);
  }
  return out;
}
