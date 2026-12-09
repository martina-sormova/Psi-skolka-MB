const slots = ['09:00–10:00','17:00–18:00'];
const html = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function dateOK(s) {
  if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const date=new Date(s+'T12:00:00Z');
  return Number.isFinite(date.valueOf()) && date.toISOString().startsWith(s);
}
export function normalize(data,today) {
  if(!data || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(data.id)||!['cs','en'].includes(data.lang)) return;
  for(const [key,max] of [['dog',80],['owner',100],['email',200],['phone',32]]) {
    if(typeof data[key]!=='string'||!data[key].trim()||data[key].length>max) return;
    data[key]=data[key].trim();
  }
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)||!dateOK(data.arrival)||data.arrival<today) return;
  const digits=data.phone.replace(/[^0-9]/g,'');
  if(!/^\+?[0-9 ()-]+$/.test(data.phone)||digits.length<7||digits.length>15||!['small','medium','large'].includes(data.dogSize)) return;
  if(data.service==='daycare') {
    if([0,6].includes(new Date(data.arrival+'T12:00:00Z').getUTCDay())) return;
    if(![data.dayArrival,data.dayDeparture].every(t=>typeof t==='string' && /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(t))) return;
    if(data.dayArrival<'07:00'||data.dayArrival>'09:00'||data.dayDeparture<=data.dayArrival||data.dayDeparture>'19:00') return;
    return {...data,departure:data.arrival,arrivalSlot:data.dayArrival,departureSlot:data.dayDeparture};
  }
  if(data.service==='hotel'&&dateOK(data.departure)&&data.departure>data.arrival&&slots.includes(data.arrivalSlot)&&slots.includes(data.departureSlot)) return data;
}
const fields=['id','service','arrival','departure','arrivalSlot','departureSlot','dog','owner','email','lang','phone','dogSize'];
const states={pending:'Čeká / Pending',confirmed:'Potvrzeno / Confirmed',declined:'Odmítnuto / Declined',cancelled:'Zrušeno / Cancelled'};
function dashboard(rows) {
  const cards=rows.map(b=>{
    const ref=b.id.slice(0,8).toUpperCase();
    const size={small:'Malý / Small',medium:'Střední / Medium',large:'Velký / Large'}[b.dogSize] || '—';
    const contact=b.phone ? '<a href="tel:'+html(b.phone.replace(/[^0-9+]/g,''))+'">'+html(b.phone)+'</a>' : '—';
    const actions=Object.entries(states).filter(([k])=>b.status==='pending'?['confirmed','declined'].includes(k):b.status==='confirmed'&&k==='cancelled').map(([k,label])=>'<button name="status" value="'+k+'">'+label+'</button>').join(' ');
    return '<article><h2>'+html(b.dog)+' · '+(b.service==='hotel'?'Hotel':'Školka / Daycare')+'</h2><p>Velikost / Size · '+html(size)+'</p><p>Telefon / Phone · '+contact+'</p><p>Příjezd / Arrival · '+html(b.arrival+' '+b.arrivalSlot+' · Odjezd / Departure · '+b.departure+' '+b.departureSlot)+'</p><p>'+html(b.owner)+' · <a href="mailto:'+encodeURIComponent(b.email)+'">'+html(b.email)+'</a> · '+html(b.lang.toUpperCase())+'</p><p>'+html(states[b.status])+' · '+ref+'</p><form method="post"><input type="hidden" name="id" value="'+html(b.id)+'"><input type="hidden" name="before" value="'+html(b.status)+'">'+actions+'</form></article>';
  });
  return '<!doctype html><html lang="cs"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Rezervace · Reservations</title><style>body{background:#f7f6ec;color:#193f34;font:17px/1.5 system-ui;max-width:65rem;margin:auto;padding:2rem}article{padding:1rem 1.5rem;background:white;border-bottom:1px solid #ccc}button{padding:.5rem;cursor:pointer}a{color:inherit}</style><h1>Rezervace / Reservations</h1><p>Před potvrzením ověřte dostupnost a odpovězte klientovi e-mailem. / Check availability and email the customer your decision.</p>'+ (cards.join('')||'<p>Žádné žádosti / No requests yet.</p>')+'</html>';
}
export default {async fetch(r,env) {
 const u=new URL(r.url);
 if(u.pathname==='/requests'){
   const origin=r.headers.get('Origin');
   if(!env.WEB_ORIGIN||origin!==env.WEB_ORIGIN) return new Response(null,{status:403});
   const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin','Cache-Control':'no-store'};
   if(r.method==='OPTIONS')return new Response(null,{status:204,headers});
   if(r.method!=='POST')return new Response(null,{status:405,headers});
   if(!r.headers.get('Content-Type')?.startsWith('application/json'))return new Response(null,{status:415,headers});
   const raw=await r.text();
   if(raw.length>4096)return new Response(null,{status:413,headers});
   let b;
   try{b=normalize(JSON.parse(raw),new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Prague'}).format(new Date()))}catch{}
   if(!b)return new Response(null,{status:400,headers});
   await env.DB.prepare('INSERT INTO bookings ('+fields.join(',')+') VALUES ('+fields.map(()=>'?').join(',')+') ON CONFLICT(id) DO NOTHING').bind(...fields.map(k=>b[k])).run();
   const saved=await env.DB.prepare('SELECT * FROM bookings WHERE id=?').bind(b.id).first();
   if(!saved||fields.some(k=>saved[k]!==b[k]))return new Response(null,{status:409,headers});
   return Response.json({reference:b.id.slice(0,8).toUpperCase()},{headers});
 }
 if(u.pathname!=='/admin')return new Response(null,{status:404});
 if(!env.ADMIN_PASSWORD || r.headers.get('Authorization')!=='Basic '+btoa('admin:'+env.ADMIN_PASSWORD))return new Response(null,{status:401,headers:{'WWW-Authenticate':'Basic realm="Reservations"','Cache-Control':'no-store'}});
 if(r.method==='POST'){
   if(r.headers.get('Origin')!==u.origin)return new Response(null,{status:403});
   const f=await r.formData(), before=f.get('before'), after=f.get('status');
   if(!(before==='pending'&&['confirmed','declined'].includes(after)||before==='confirmed'&&after==='cancelled'))return new Response(null,{status:400});
   await env.DB.prepare('UPDATE bookings SET status=? WHERE id=? AND status=?').bind(after,f.get('id'),before).run();
   return new Response(null,{status:303,headers:{Location:'/admin'}});
 }
 if(r.method!=='GET')return new Response(null,{status:405});
 const {results}=await env.DB.prepare('SELECT * FROM bookings ORDER BY arrival DESC,created DESC').all();
 return new Response(dashboard(results),{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"}});
}};
