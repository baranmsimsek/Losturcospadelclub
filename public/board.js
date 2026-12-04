const el=id=>document.getElementById(id), tabs=['Katılım','Kortlar','Sonuçlar','Puanlar','Ödemeler'];
let board,active=tabs[0],busy=false,notice='';
function node(tag,text,parent,cls){const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;parent.append(n);return n}
const dayLabel=d=>new Date(d+'T12:00:00').toLocaleDateString('tr-TR',{weekday:'long',day:'numeric',month:'long'});
async function send(body){
 busy=true;notice='';render();
 try{const r=await fetch('/api/club',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const v=await r.json().catch(()=>({}));
  if(r.ok){board=v;fillDates()}else{notice=v.error||'Kaydedilemedi. Sayfayı yenile.';await reload()}
 }catch{notice='Bağlantı hatası. Tekrar dene.'}
 busy=false;render();
}
function attendance(view){
 const u=board.upcoming,p=node('article','',view,'panel');
 const head=node('div','',p,'roster-head');
 node('h2',dayLabel(u.date)+', kimler geliyor?',head);
 if(u.finished){node('p','Bu hafta tamamlandı',p);return}
 const count=node('div','',head,'count');node('b',String(u.selected.length),count);node('span','kişi geliyor',count);
 node('p',u.locked?'Kortlar dağıtıldı, katılım kilitli. Değişiklik için yöneticiye yaz.':'Geleceksen isminin yanındaki kutuyu işaretle, gelemeyeceksen işareti kaldır.',p);
 if(notice)node('p',notice,p,'notice').setAttribute('role','alert');
 const list=node('div','',p,'roster');list.setAttribute('aria-busy',String(busy));
 board.players.slice().sort((a,b)=>a.name.localeCompare(b.name,'tr')).forEach(v=>{
  const row=node('label','',list,'person'),box=document.createElement('input');
  box.type='checkbox';box.checked=u.selected.includes(v.id);box.disabled=busy||u.locked;
  box.onchange=()=>send({action:box.checked?'join':'leave',id:v.id});
  row.append(box);node('span',v.name,row,'name');node('span',v.rating.toFixed(2),row,'rating');
 });
 if(u.locked)return;
 const f=node('form','',view,'panel');node('h2','Listede yok musun?',f);
 node('p','İsmini ve kendi tahmin ettiğin seviyeyi yaz (1 başlangıç, 7 en iyi). Bu hafta katılanlara otomatik eklenirsin. Seviyeni sonra yönetici ayarlar.',f);
 const row=node('div','',f,'row'),name=document.createElement('input'),rate=document.createElement('select'),btn=node('button','',row,'primary');
 name.required=true;name.maxLength=40;name.placeholder='Adın Soyadın';row.prepend(name,rate);
 for(let r=1;r<=7;r+=.5)node('option',r.toFixed(1),rate).value=r;rate.value='3.5';
 btn.textContent='Ekle ve katıl';btn.disabled=busy;
 f.onsubmit=e=>{e.preventDefault();send({action:'register',name:name.value,rating:+rate.value})};
}
function render(){const view=el('view');view.replaceChildren();
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.textContent===active));
 el('weekPicker').hidden=active==='Katılım'||active==='Puanlar';
 if(active==='Katılım'){attendance(view);return}
 const week=board.weeks[el('date').value];
 const panel=title=>{const p=node('article','',view,'panel');node('h2',title,p);return p};
 if(active==='Puanlar'){const p=panel('Oyuncu sıralaması');board.players.slice().sort((a,b)=>b.rating-a.rating).forEach((v,i)=>{const r=node('div','',p,'person');node('span',String(i+1),r,'rank');node('span',v.name,r,'name');node('span',v.rating.toFixed(2),r,'rating')});return}
 if(!week?.courts.length){panel('Bu hafta için henüz kort dağılımı yok');return}
 week.courts.forEach((c,i)=>{const p=panel('Seviye '+(i+1)+', pist '+c.pist);p.classList.add('court');
 if(active==='Ödemeler'){{const r=node('div','',p,'person');node('span',c.payer||'Ödeyen belirtilmedi',r,'name');node('span',c.cents==null?'Ücret girilmedi':(c.cents/100).toFixed(2)+' €',r,'rating')};return}
 const m=node('div','',p,'match'),scored=active==='Sonuçlar'&&c.a!==''&&c.b!=='';
 node('span',c.teams.slice(0,2).join(' + '),m,'team');if(scored)node('span',String(c.a),m,'score');
 node('span',c.teams.slice(2).join(' + '),m,'team');if(scored)node('span',String(c.b),m,'score');
 if(active==='Sonuçlar'){if(!scored)node('p','Skor girilmedi',p);c.teams.forEach((n,j)=>{const r=node('div','',p,'person');node('span',n,r,'name');node('small','Bitiş seviyesi '+(c.finish[j]||'—'),r)})}});
 if(active==='Ödemeler'){const p=panel('Kim kime ödeyecek?');if(!week.complete)node('p','Ödeme planı henüz tamamlanmadı',p);else if(!week.transfers.length)node('p','Hesaplar dengede',p);week.transfers.map((t,i)=>({t,i})).sort((a,b)=>a.t.to.localeCompare(b.t.to,'tr')||a.i-b.i).map(x=>x.t).forEach(t=>{const r=node('div','',p,'person');node('span',t.from+' → '+t.to,r,'name');node('span',(t.cents/100).toFixed(2)+' €',r,'rating');node('small',t.done?'Ödendi':'Bekliyor',r)})}}
function fillDates(){const s=el('date'),cur=s.value;s.replaceChildren();Object.keys(board.weeks).sort().reverse().forEach(d=>node('option',new Date(d+'T12:00:00').toLocaleDateString('tr-TR',{day:'numeric',month:'long',year:'numeric'}),s).value=d);if(board.weeks[cur])s.value=cur}
async function reload(){const r=await fetch('/api/club');if(!r.ok)throw Error();board=await r.json();fillDates()}
async function start(){await reload();el('date').onchange=render;tabs.forEach(t=>node('button',t,document.querySelector('nav')).onclick=()=>{active=t;notice='';render()});render()}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&board&&!busy)reload().then(render).catch(()=>{})});
el('login').onclick=()=>{const d=document.createElement('dialog');d.innerHTML='<form><h2>Yönetici girişi</h2><label>Yönetici parolası <input type="password" required autocomplete="current-password"></label><p></p><button>Giriş yap</button> <button type="button">Vazgeç</button></form>';document.body.append(d);d.showModal();d.querySelector('[type=button]').onclick=()=>d.remove();d.querySelector('form').onsubmit=async e=>{e.preventDefault();const k=d.querySelector('input').value;const r=await fetch('/api/club',{headers:{Authorization:'Bearer '+k}});if(r.ok){sessionStorage.setItem('clubAccess',k);location.assign('/admin.html')}else d.querySelector('p').textContent='Giriş yapılamadı.'}};
start().catch(()=>el('view').textContent='Arşiv yüklenemedi. Sayfayı yenileyin.');
