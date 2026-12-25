
// Device expiring email: 2 days before, 1 day before, and expiry day.
// Twice a day 06:00 and 18:00 local time, then stops after expiry day 23:59.
// Uses expiring_device template from ChannelsPage (localStorage templates).
// NOTE: runs while an admin is logged in with the system open; for guaranteed
// sending when no browser is open this schedule must also run on the backend.
const SENT_KEY='tl-expiry-email-sent-v1';
const sent=()=>{try{return JSON.parse(localStorage.getItem(SENT_KEY)||'{}')}catch{return{}}};
const mark=(k)=>{const s=sent();s[k]=Date.now();try{localStorage.setItem(SENT_KEY,JSON.stringify(s))}catch{}};
const template=()=>{try{const list=JSON.parse(localStorage.getItem('tracklink_email_templates_v5')||'[]');return list.find(t=>t.id==='expiring_device')}catch{return null}};
const fill=(text,device,date)=>String(text||'')
 .replaceAll('[device.name]',device.name||'').replaceAll('[device_name]',device.name||'')
 .replaceAll('[device.expiration_date]',date).replaceAll('[expiration_date]',date)
 .replaceAll('[device.expiry_date]',date);
async function run(){
 const now=new Date(); const slot=now.getHours()===6?'06':now.getHours()===18?'18':null;
 if(!slot) return;
 const tpl=template(); if(!tpl) return;
 const [devices,users]=await Promise.all([
  fetch('/api/devices',{credentials:'include'}).then(r=>r.ok?r.json():[]).catch(()=>[]),
  fetch('/api/users',{credentials:'include'}).then(r=>r.ok?r.json():[]).catch(()=>[]),
 ]);
 const today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
 for(const device of (Array.isArray(devices)?devices:[])){
  if(!device.expirationTime) continue;
  const exp=new Date(device.expirationTime);
  const expDay=new Date(exp.getFullYear(),exp.getMonth(),exp.getDate());
  const days=Math.round((expDay-today)/86400000);
  if(days<0||days>2) continue;
  const key=`${device.id}:${expDay.toISOString().slice(0,10)}:${today.toISOString().slice(0,10)}:${slot}`;
  if(sent()[key]) continue;
  const linked=await fetch(`/api/users?deviceId=${device.id}`,{credentials:'include'}).then(r=>r.ok?r.json():[]).catch(()=>[]);
  const emails=[...new Set((Array.isArray(linked)?linked:[]).map(u=>u.email).filter(Boolean))];
  if(!emails.length) continue;
  const date=exp.toLocaleDateString('en-GB');
  const subject=fill(tpl.subject||'Device expiration',device,date);
  const body=fill(tpl.content||'',device,date);
  let ok=false;
  for(const to of emails){
   const res=await fetch('/api/mail/send',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({to,subject,body})}).catch(()=>null);
   if(res?.ok) ok=true;
  }
  if(ok) mark(key);
 }
}
export function startDeviceExpiryEmails(){
 run(); const id=setInterval(run,60000); return ()=>clearInterval(id);
}
