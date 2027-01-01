(function(){
'use strict';
const $=id=>document.getElementById(id);
const theme=document.documentElement.dataset.theme;
const colors=matchMedia('(prefers-color-scheme: dark)');
const wide=matchMedia('(min-width:960px) and (orientation:landscape)');
function appearance(){
  const dark=theme==='dark'||(theme!=='light'&&colors.matches);
  document.documentElement.dataset.theme=dark?'dark':'light';
  $('themeColor').content=dark?'#101722':'#f4f7fb';
}
function observe(query,fn){
  fn();
  if(query.addEventListener)query.addEventListener('change',fn);
  else query.addListener(fn);
}
observe(colors,appearance);
observe(wide,()=>{$('details').open=wide.matches;});

const key='sr_invoice_payload',retKey='sr_invoice_return';
const requestId=new URLSearchParams(location.search).get('print');
function read(key){
  try{return JSON.parse(sessionStorage.getItem(key))}catch(e){return null}
}
function valid(d){return !!(requestId&&d&&d.requestId===requestId)}
function back(action,field){
  const r=read(retKey);
  if(valid(r)){
    r.action=action||'';
    r.field=field||'';
    try{sessionStorage.setItem(retKey,JSON.stringify(r))}catch(e){}
  }
  location.replace('./#games');
}
$('close').onclick=()=>back();
$('edit').onclick=()=>back('edit');
const paper=$('paper');
function zoom(){
  const large=$('preview').classList.toggle('zoom');
  paper.setAttribute('aria-pressed',String(large));
  paper.setAttribute('aria-label',large?'Rechnung verkleinern':'DEB-Rechnung vergrößern');
  if(!large)$('preview').scrollLeft=0;
}
paper.onclick=zoom;
paper.onkeydown=e=>{
  if(e.key==='Enter'||e.key===' '){e.preventDefault();zoom()}
};
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if($('preview').classList.contains('zoom'))zoom();
    else back();
  }
});
const actions=['pdfBtn','share','print'];
function fail(message){
  actions.forEach(k=>$(k).disabled=true);
  $('notice').hidden=$('preview').hidden=true;
  $('meta').textContent='';
  $('reason').textContent=message;
  $('error').hidden=false;
  paper.getContext('2d')?.clearRect(0,0,paper.width,paper.height);
}
const expired='Öffne die Rechnung bitte erneut über die Spieleliste.';
const d=read(key);
if(!valid(d)){fail(expired);return}
window.addEventListener('pageshow',e=>{
  if(e.persisted&&!valid(read(key)))fail(expired);
});
const money=n=>Number(n||0).toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2});
const assoc=d.assoc==='BEV'?'BEV':'DEB';
const amounts=['fee','travel','hotel','other','total'];
const join=items=>items.filter(Boolean).join(' · ');
$('meta').textContent=join([assoc,d.gameDate,d.place]);
const teams=[d.home,d.away].filter(Boolean);
if(!teams.length)teams.push('Spiel');
for(const name of teams){
  const line=document.createElement('span');
  line.textContent=name;
  $('teams').append(line);
}
$('teams').setAttribute('aria-label',teams.join(' gegen '));
$('league').textContent=join([d.league,d.role,d.system&&(/^\d+$/.test(d.system)?d.system+'-Mann':d.system)]);
$('status').textContent=d.status?.label||'';
$('status').dataset.status=d.status?.key||'';
$('details').dataset.status=$('status').dataset.status;
amounts.forEach(k=>{
  const value=$(k);
  value.textContent=money(d[k])+' €';
  if(k!=='fee' && k!=='total')value.parentElement.hidden=Math.abs(Number(d[k]||0))<0.005;
});
$('summaryTotal').textContent=$('total').textContent;

const missing=[];
function mark(node,ok,label){
  node.classList.add(ok?'good':'warn');
  node.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/>'+
    (ok?'<path d="m8 12 3 3 5-6"/>':'<path d="M12 7v6m0 3v.2"/>')+'</svg>';
  node.append(document.createTextNode(label));
}
function check(label,fields,personal){
  const row=document.createElement('div'),line=document.createElement('div');
  const absent=fields.filter(([k])=>!String(d[k]??'').trim());
  line.className='check';
  mark(line,!absent.length,label+(absent.length?' unvollständig':' vorhanden'));
  row.append(line);
  if(absent.length){
    const labels=absent.map(x=>x[1]);
    missing.push(...labels);
    row.className='issue';
    const p=document.createElement('p'),btn=document.createElement('button');
    p.textContent=labels.join(', ')+(labels.length===1?' fehlt.':' fehlen.');
    btn.textContent=personal?'Persönliche Daten ergänzen':'Spieldaten ergänzen';
    btn.onclick=()=>back(personal?'personal':'edit',absent[0][2]);
    row.append(p,btn);
  }
  $('checks').append(row);
}
check('Spieldaten',[['home','Heimteam'],['away','Gastteam'],['place','Spielort'],['gameDate','Spieldatum']]);
check('Name und Anschrift',[['name','Name','pName'],['street','Straße','pStreet'],['cityFull','PLZ und Ort','pCity']],true);
check('Bankdaten',[['iban','IBAN','pIban'],['bic','BIC','pBic']],true);
mark($('summary'),!missing.length,!missing.length?'Angaben vollständig':missing.length===1?'1 Angabe fehlt':missing.length+' Angaben fehlen');
function ready(){
  if(!valid(read(key))){fail(expired);return false}
  if(!missing.length)return true;
  if(confirm('Die Rechnung ist unvollständig. Es fehlen folgende Angaben\n\n'+missing.join(', ')+'\n\nTrotzdem fortfahren?'))return true;
  if($('preview').classList.contains('zoom'))zoom();
  $('details').open=true;
  $('checks').querySelector('button')?.focus();
  return false;
}
function b64bytes(b64){const bin=atob(b64),a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return a}
function pdfFromJpeg(jb,w,h){const enc=new TextEncoder(),parts=[],off=[0];let pos=0;const add=x=>{const b=typeof x==='string'?enc.encode(x):x;parts.push(b);pos+=b.length};const obj=(n,b)=>{off[n]=pos;add(n+' 0 obj\n'+b+'\nendobj\n')};add('%PDF-1.4\n%PDFGEN\n');obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');obj(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');off[4]=pos;add('4 0 obj\n<< /Type /XObject /Subtype /Image /Width '+w+' /Height '+h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jb.length+' >>\nstream\n');add(jb);add('\nendstream\nendobj\n');const stream='q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ\n';obj(5,'<< /Length '+enc.encode(stream).length+' >>\nstream\n'+stream+'endstream');const xref=pos;add('xref\n0 6\n0000000000 65535 f \n');for(let i=1;i<=5;i++)add(String(off[i]).padStart(10,'0')+' 00000 n \n');add('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF');return new Blob(parts,{type:'application/pdf'})}

// Both associations use the same unmodified DEB form. All positions are in mm.
function paint(img){
  const x=paper.getContext('2d'),sx=paper.width/210,sy=paper.height/297;
  x.drawImage(img,0,0,paper.width,paper.height);
  x.fillStyle='#111';
  // Unterkanten der Linien auf der DEB-Vorlage in mm ab Blattoberkante.
  // Ein fester Abstand zur Schriftgrundlinie lässt Platz für Unterlängen.
  x.textBaseline='alphabetic';
  x.textAlign='left';
  const gap=1.5;
  const font=Math.round(4.55*sy)+'px Arial';
  x.font=font;
  const draw=(text,left,lineY,width)=>x.fillText(String(text??''),left*sx,(lineY-gap)*sy,width*sx);
  draw(d.name,54,59.3,94);
  draw(d.street,54,69.96,94);
  draw(d.cityFull,54,80.63,94);
  draw(d.iban,28,92.31,110);
  draw(d.bic,152,92.31,39);
  draw(d.home,14,122.79,81.5);
  draw(d.away,112.5,122.79,81);
  draw(d.place,34,136.63,61);
  draw(d.gameDate,119,135.74,59);
  x.textAlign='center';
  draw(Number(d.invKm||0).toLocaleString('de-DE',{maximumFractionDigits:1}),63.7,179.29,13);
  x.textAlign='left';
  draw(d.city,14,265.76,41.5);
  draw(d.gameDate,68.5,265.76,24);
  x.textAlign='right';
  const value=(k,lineY)=>draw(money(d[k]),190.8,lineY,24);
  value('fee',150.85);
  value('travel',165.07);
  value('travel',179.29);
  value('hotel',193.39);
  value('other',207.1);
  x.font='bold '+font;
  value('total',221.19);
}
let noticeTimer;
function notify(msg){
  $('toast').textContent=msg;
  $('toast').hidden=false;
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>$('toast').hidden=true,4800);
}
function connectExport(blob){
  const date=String(d.gameDate||'Spiel').replace(/[^0-9A-Za-z.-]+/g,'-');
  const filename=assoc+'-Rechnung-'+date+'-'+requestId+'.pdf';
  // Prepare the file ahead of the tap so sharing keeps the user gesture on iPad.
  const file=typeof File==='function'?new File([blob],filename,{type:'application/pdf'}):null;
  function savePDF(){
    const a=document.createElement('a');
    const url=URL.createObjectURL(blob);
    a.download=filename;
    a.href=url;
    a.target='_blank';
    a.rel='noopener';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),90000);
  }
  $('pdfBtn').onclick=()=>{if(ready())savePDF()};
  $('print').onclick=()=>{if(ready())window.print()};
  $('share').onclick=async()=>{
    if(!ready())return;
    try{
      const data={files:[file]};
      if(file&&navigator.share&&(!navigator.canShare||navigator.canShare(data))){
        await navigator.share(data);
      }else if(confirm('Dieser Browser unterstützt das Teilen von PDF-Dateien nicht. Möchtest du die PDF stattdessen sichern?'))savePDF();
    }catch(e){
      if(e.name!=='AbortError')notify('Teilen ist hier nicht möglich. Über „PDF sichern“ kannst du die Rechnung speichern.');
    }
  };
  actions.forEach(k=>$(k).disabled=false);
}
const img=new Image();
img.onload=()=>{
  try{
    if(!valid(read(key)))return fail(expired);
    paint(img);
    const bytes=b64bytes(paper.toDataURL('image/jpeg',0.97).split(',')[1]);
    connectExport(pdfFromJpeg(bytes,paper.width,paper.height));
    $('notice').hidden=true;
    $('preview').hidden=false;
  }catch(e){fail('Die Rechnung konnte nicht erstellt werden. Bitte öffne das Spiel erneut.')}
};
img.onerror=()=>fail('Die DEB-Vorlage fehlt. Bitte lade die App einmal mit Internetverbindung neu.');
img.src='./deb-rechnung-vorlage.png';
})();
