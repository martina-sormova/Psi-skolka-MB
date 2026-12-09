import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import worker from './worker.mjs';
const db=new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
const env={ADMIN_PASSWORD:'test-only',WEB_ORIGIN:'https://example.test',DB:{prepare(sql){
 const s=db.prepare(sql);return {all:()=>({results:s.all()}),bind(...v){return {run:()=>s.run(...v),first:()=>s.get(...v)}}};
}}};
const day=new Date(); day.setUTCDate(day.getUTCDate()+12);
while(day.getUTCDay()!==1)day.setUTCDate(day.getUTCDate()+1);
const arrival=day.toISOString().slice(0,10);
day.setUTCDate(day.getUTCDate()+5);
const sat=day.toISOString().slice(0,10);
const payload={service:'daycare',arrival,dog:'Fido',phone:'+420 123 456 789',dogSize:'medium',dayArrival:'08:15',dayDeparture:'17:45',owner:'Test',email:'test@example.test',lang:'en',id:crypto.randomUUID()};
const post=(p,origin=env.WEB_ORIGIN)=>worker.fetch(new Request('https://worker.test/requests',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(p)}),env);
assert.equal((await post(payload)).status,200);
assert.equal((await post(payload)).status,200);
assert.equal(db.prepare('SELECT count(*) n FROM bookings').get().n,1);
assert.equal((await post({...payload,dog:'Other'})).status,409);
assert.equal((await post({...payload,arrival:sat})).status,400);
assert.equal((await post(payload,'https://other.test')).status,403);
const hotel={...payload,service:'hotel',id:crypto.randomUUID(),departure:sat,arrivalSlot:'09:00–10:00',departureSlot:'17:00–18:00'};
assert.equal((await post({...hotel,departure:arrival})).status,400);
assert.equal((await post(hotel)).status,200);
for (const patch of [{phone:'abcd'},{dogSize:'unknown'},{dayDeparture:'07:00'},{dayArrival:'09:45'}]) {
 assert.equal((await post({...payload,...patch})).status,400);
}
assert.deepEqual([...Object.values(db.prepare('SELECT arrivalSlot,departureSlot,phone,dogSize FROM bookings WHERE id=?').get(payload.id))],['08:15','17:45',payload.phone,'medium']);
const admin='https://worker.test/admin';
assert.equal((await worker.fetch(new Request(admin),env)).status,401);
const headers={Authorization:'Basic '+btoa('admin:test-only'),Origin:'https://worker.test'};
assert.match(await (await worker.fetch(new Request(admin,{headers}),env)).text(),/test@example.test/);
const view=await (await worker.fetch(new Request(admin,{headers}),env)).text();
for(const label of ['tel:+420123456789','Medium','08:15','17:45']) assert.ok(view.includes(label));
for (const [before,status] of [['pending','confirmed'],['confirmed','cancelled']]) {
 const body=new URLSearchParams({id:hotel.id,before,status});
 assert.equal((await worker.fetch(new Request(admin,{method:'POST',body,headers}),env)).status,303);
 assert.equal(db.prepare('SELECT status FROM bookings WHERE id=?').get(hotel.id).status,status);
}
console.log('Passed both booking types, repeat submissions, date validation, origin checks, staff access, confirmation and cancellation.');
