import {neon} from '@neondatabase/serverless';
import {createHash,timingSafeEqual,randomUUID} from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest();

// Next Saturday (today if it is Saturday) in Barcelona time, as YYYY-MM-DD
export function upcomingSaturday(now=new Date()){
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid'}).format(now);
 const d=new Date(today+'T12:00:00Z');
 d.setUTCDate(d.getUTCDate()+(6-d.getUTCDay()+7)%7);
 return d.toISOString().slice(0,10);
}

// Saturday the players sign up for: the upcoming Saturday, or the one after as soon as its results are finalized.
export function attendanceDate(weeks,now){
 let date=upcomingSaturday(now);
 while(weeks[date]?.finished){const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+7);date=d.toISOString().slice(0,10)}
 return date;
}

export function paymentPlan(w){
 const ids=[...new Set(w.matches.flatMap(m=>m.ids))].sort();
 if(!ids.length)return {error:true};
 const costs=w.matches.map((m,i)=>w.payments?.[i]);
 if(costs.some(c=>!c||!ids.includes(c.payer)||!Number.isInteger(c.cents)||c.cents<0))return {error:true};
 const total=costs.reduce((a,c)=>a+c.cents,0),base=Math.floor(total/ids.length),remainder=total%ids.length;
 const balances=ids.map((id,i)=>({id,share:base+(i<remainder?1:0),paid:costs.filter(c=>c.payer===id).reduce((a,c)=>a+c.cents,0)}));
 const fingerprint=JSON.stringify([ids,costs]);
 const settled=(w.paymentFingerprint===fingerprint?w.settled:[])||[];
 // The admin can replace the computed transfers with their own list (who pays whom, how much).
 if(Array.isArray(w.manualTransfers))return {manual:true,transfers:w.manualTransfers.filter(t=>t&&t.from&&t.to&&t.from!==t.to&&Number.isInteger(t.cents)&&t.cents>0).map(t=>({from:t.from,to:t.to,cents:t.cents,done:Boolean(t.done)}))};
 const creditors=balances.map(b=>({id:b.id,n:b.paid-b.share})).filter(b=>b.n>0),debtors=balances.map(b=>({id:b.id,n:b.share-b.paid})).filter(b=>b.n>0),transfers=[];
 let j=0;
 for(const d of debtors)while(d.n>0){const c=creditors[j],n=Math.min(d.n,c.n);const key=d.id+'|'+c.id+'|'+n;transfers.push({from:d.id,to:c.id,cents:n,done:settled.includes(key)});d.n-=n;c.n-=n;if(!c.n)j++}
 return {transfers};
}

export function publicView(data,now){
 const {players,weeks}=data;
 const name=id=>players.find(p=>p.id===id)?.name||'—';
 const date=attendanceDate(weeks,now),u=weeks[date];
 return {
  players:players.filter(p=>!p.archived).map(({id,name,rating})=>({id,name,rating})),
  upcoming:{date,selected:u?.selected||[],locked:Boolean(u?.matches?.length),finished:Boolean(u?.finished)},
  weeks:Object.fromEntries(Object.entries(weeks).map(([d,w])=>{
   const courts=w.matches.map((m,i)=>({pist:w.pists?.[i]||i+1,teams:m.ids.map(name),a:m.a??'',b:m.b??'',finish:m.ids.map(id=>m.finish?.[id]||null),payer:w.payments?.[i]?.payer?name(w.payments[i].payer):null,cents:w.payments?.[i]?.cents??null}));
   const plan=paymentPlan(w);
   return [d,{courts,finished:Boolean(w.finished),complete:!plan.error,transfers:plan.error?[]:plan.transfers.map(t=>({from:name(t.from),to:name(t.to),cents:t.cents,done:t.done}))}];
  }))
 };
}

// Player self-service: join / leave the upcoming Saturday, or register a new name.
// Returns {data} with the changed archive, or {status,error}.
export function applyPlayerAction(data,body,now){
 const date=attendanceDate(data.weeks,now);
 const w=data.weeks[date]||(data.weeks[date]={selected:[],courts:5,matches:[],finished:false});
 if(w.finished)return {status:409,error:'Bu hafta tamamlandı.'};
 if(w.matches.length)return {status:409,error:'Kortlar dağıtıldı, katılım kilitli. Değişiklik için yöneticiye yaz.'};
 const active=data.players.filter(p=>!p.archived);
 let id;
 if(body?.action==='register'){
  const n=String(body.name??'').replace(/\s+/g,' ').trim();
  const r=Number(body.rating);
  if(n.length<2||n.length>40)return {status:400,error:'İsim 2–40 karakter olmalı.'};
  if(!Number.isFinite(r)||r<1||r>7)return {status:400,error:'Seviye 1 ile 7 arasında olmalı.'};
  if(active.some(p=>p.name.toLocaleLowerCase('tr')===n.toLocaleLowerCase('tr')))return {status:409,error:'Bu isim zaten listede. Listeden kendi isminin yanını işaretle.'};
  if(data.players.length>=500)return {status:409,error:'Oyuncu listesi dolu. Yöneticiye yaz.'};
  id=randomUUID();
  const rating=Math.round(r*100)/100;
  // Marked so the admin screen can list self-registered players for review. Never sent to the public board.
  data.players.push({id,name:n,rating,selfRegistered:true,selfRating:rating,registeredAt:new Date(now??Date.now()).toISOString()});
 }else if(body?.action==='join'||body?.action==='leave'){
  id=body.id;
  if(!active.some(p=>p.id===id))return {status:404,error:'Oyuncu bulunamadı. Sayfayı yenile.'};
  if(body.action==='leave'){w.selected=w.selected.filter(x=>x!==id);return {data}}
 }else return {status:400,error:'Geçersiz istek.'};
 if(!w.selected.includes(id))w.selected.push(id);
 return {data};
}

export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');
 const secret=process.env.CLUB_ADMIN_PASSWORD;
 const isAdmin=Boolean(secret && timingSafeEqual(hash(req.headers.authorization||''),hash('Bearer '+secret)));
 if(req.headers.authorization && !isAdmin)return res.status(401).end();
 const sql=neon(process.env.DATABASE_URL);
 if(req.method==='POST'){
  for(let attempt=0;attempt<5;attempt++){
   const [row]=await sql`SELECT data, revision FROM losturcos_archive WHERE id=1`;
   const out=applyPlayerAction(row.data,req.body);
   if(!out.data)return res.status(out.status).json({error:out.error});
   const rows=await sql`UPDATE losturcos_archive SET data=${JSON.stringify(out.data)}::jsonb,revision=revision+1 WHERE id=1 AND revision=${row.revision} RETURNING revision`;
   if(rows.length)return res.json(publicView(out.data));
  }
  return res.status(503).json({error:'Şu an kaydedilemedi, tekrar dene.'});
 }
 if(req.method!=='GET'&&!isAdmin)return res.status(403).end();
 if(req.method==='PUT'){
  const {data,revision}=req.body;
  if(!Array.isArray(data?.players)||!data.weeks||!Number.isInteger(revision))return res.status(400).end();
  const rows=await sql`UPDATE losturcos_archive SET data=${JSON.stringify(data)}::jsonb,revision=revision+1 WHERE id=1 AND revision=${revision} RETURNING revision`;
  return rows.length?res.json(rows[0]):res.status(409).end();
 }
 if(req.method!=='GET')return res.status(405).end();
 const [row]=await sql`SELECT data, revision FROM losturcos_archive WHERE id=1`;
 if(isAdmin)return res.json({...row,isAdmin});
 return res.json(publicView(row.data));
}
