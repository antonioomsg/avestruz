{
const URL_SB = 'https://dpmfvzshhdwyahbyjcoq.supabase.co';
// Clave pública (anon): por sí sola no lee nada; cada tabla exige el usuario de Antonio (RLS).
const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRwbWZ2enNoaGR3eWFoYnlqY29xIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYyNDkxNzAsImV4cCI6MjExMTgyNTE3MH0.NiIwc4p9qwRdHrNT_lY1r3JXAJJzRFc8J2ZOk2TBUoI';
const sb = window.supabase.createClient(URL_SB, ANON, {auth:{persistSession:true, autoRefreshToken:true}});

const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const eur = v => (v<0?'−':'') + Math.abs(Math.round(+v||0)).toLocaleString('es-ES') + ' €';
const fd = s => { const [, m, d] = String(s).split('-'); return d + '/' + m; };
const hoy = new Date(); hoy.setHours(0,0,0,0);
const dias = s => Math.round((new Date(s + 'T00:00:00') - hoy) / 864e5);
const cuando = n => n < 0 ? 'hace ' + (-n) + ' d' : n === 0 ? 'hoy' : n === 1 ? 'mañana' : 'en ' + n + ' días';
const tick = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3"><path d="M5 12l5 5 9-10"/></svg>';
const AVE = $('tpl-ave').innerHTML;
$('splash-ave').innerHTML = AVE;
$('busy').innerHTML = AVE;

let D = null;            // datos de la base
let marcas = new Set();  // claves marcadas como hechas
let pendientes = 0;
const ocupado = on => { pendientes += on ? 1 : -1; $('busy').classList.toggle('on', pendientes > 0); };
const toast = t => { const e = $('toast'); e.textContent = t; e.classList.add('on'); setTimeout(() => e.classList.remove('on'), 2200); };
const splashOff = () => $('splash').classList.add('off');

async function carga(){
  ocupado(true);
  try{
    const [datos, pasos, alertas, mk, saldos, movs] = await Promise.all([
      sb.from('app_datos').select('clave,valor'),
      sb.from('plan_pasos').select('fecha,quien,paso,importe').order('fecha'),
      sb.from('alertas').select('alerta,anio,detalle,gravedad'),
      sb.from('app_marcas').select('clave,hecho'),
      sb.from('banco_saldos').select('cuenta,saldo,actualizado,valid_until'),
      sb.from('banco_movimientos').select('cuenta,fecha,importe,concepto,contraparte,estado').order('fecha',{ascending:false}).limit(40)
    ]);
    for (const r of [datos, pasos, alertas, mk]) if (r.error) throw r.error;
    D = Object.fromEntries(datos.data.map(r => [r.clave, r.valor]));
    D.pasos = pasos.data; D.alertas = alertas.data; D.saldos = saldos.data || []; D.movs = movs.data || [];
    marcas = new Set(mk.data.filter(r => r.hecho).map(r => r.clave));
    try{ localStorage.setItem('avestruz', JSON.stringify({D, marcas:[...marcas], t:Date.now()})); }catch(e){}
    $('sub').textContent = 'Actualizado ' + new Date().toLocaleString('es-ES', {day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit'});
  }catch(e){
    const c = JSON.parse(localStorage.getItem('avestruz') || 'null');
    if (c){ D = c.D; marcas = new Set(c.marcas); $('sub').textContent = 'Sin conexión · datos del ' + new Date(c.t).toLocaleDateString('es-ES'); }
    else throw e;
  }finally{ ocupado(false); }
  render();
}

function ostrich(p){
  const hx = 300 - p*40, hy = 178 - p*128, cy1 = 112 - p*40;
  const head = p > 0.08 ? `<ellipse cx="${hx}" cy="${hy}" rx="15" ry="12" fill="#C99A7A"/><circle cx="${hx+5}" cy="${hy-3}" r="3" fill="#1F2A44"/><path d="M${hx+13} ${hy+1} l14 3 -14 4z" fill="#D8A24A"/>` : '';
  $('ost').innerHTML = `<rect x="0" y="170" width="400" height="40" fill="#E2BD78"/><ellipse cx="190" cy="176" rx="70" ry="6" fill="#C9A061" opacity=".6"/>
  <path d="M170 128 L162 172 M195 130 L204 172" stroke="#B5734A" stroke-width="7" stroke-linecap="round"/><path d="M162 172 l-12 4 M204 172 l12 3" stroke="#B5734A" stroke-width="6" stroke-linecap="round"/>
  <path d="M215 112 C250 ${cy1} ${hx-10} ${hy+30} ${hx} ${hy}" stroke="#C99A7A" stroke-width="12" stroke-linecap="round" fill="none"/>
  <ellipse cx="182" cy="110" rx="50" ry="33" fill="#1F2A44"/><path d="M168 104 C185 92 210 96 218 112 C200 116 182 118 168 104Z" fill="#33415F"/>
  <path d="M136 102 C114 88 106 108 118 116 C106 122 114 138 132 126 C124 140 144 144 146 126Z" fill="#F6F1E7" stroke="#1F2A44" stroke-width="3"/>
  ${p <= 0.08 ? '<path d="M272 172 Q300 148 330 172Z" fill="#D4A85A"/>' : ''}${head}`;
}

const kPaso = x => 'paso:' + x.fecha + '|' + x.paso;
const kPapel = r => 'papel:' + r[0];

function render(){
  const P = D.pasos || [], n = P.length, hechos = P.filter(x => marcas.has(kPaso(x))).length;
  ostrich(n ? hechos / n : 0);
  $('proglab').textContent = hechos === 0 ? 'Cabeza bajo tierra: 0 de ' + n + ' pasos' : hechos === n ? '¡Fuera! ' + n + ' de ' + n + ' pasos' : 'Saliendo: ' + hechos + ' de ' + n + ' pasos';
  const pend = P.filter(x => !marcas.has(kPaso(x)));
  if (pend.length){ const x = pend[0], d = dias(x.fecha);
    $('next').innerHTML = `<span class="mut">Próximo paso · ${fd(x.fecha)}, ${cuando(d)}</span><p style="font-size:19px;font-weight:800;margin:6px 0 4px">${esc(x.paso)}</p><span class="mut">${x.quien === 'Antonio' ? 'Te toca a ti' : 'Le toca a ' + esc(x.quien)}${x.importe ? ' · ' + eur(x.importe) : ''}</span>`;
  } else $('next').innerHTML = '<p style="font-size:19px;font-weight:800;margin:0">Plan completo.</p>';
  if (D.banco_link){ const a = document.createElement('a'); a.href = D.banco_link.url; a.className = 'btn'; a.style.cssText = 'display:grid;place-items:center;text-decoration:none;margin:0 0 12px';
    a.textContent = 'Autorizar ' + D.banco_link.banco; if (/^https:\/\/[a-z.]*enablebanking\.com\//.test(D.banco_link.url)) $('next').after(a); }
  const K = D.kpis || {}, SAL = D.saldos || [];
  const total = SAL.length ? SAL.reduce((a, x) => a + (+x.saldo || 0), 0) : K.hoy;
  const nota = SAL.length ? SAL.map(x => x.cuenta.split(' ')[0] + ' ' + eur(x.saldo)).join(' · ') : K.hoy_nota;
  $('kpis').innerHTML = [['Tienes ahora', total, nota], ['Puedes gastar al mes en 2027', K.gasto_mes_2027, 'sin tocar lo de Hacienda'], ['Te debe SES', K.debe_ses, 'facturas emitidas y noviembre'], ['Falta apartar a 31/12', -K.falta_apartar, 'desde febrero ya llegas']]
    .map(([t, v, s]) => `<div class="card"><span class="mut">${t}</span><b class="n ${v < 0 ? 'neg' : ''}">${eur(Math.abs(v))}</b><span class="mut">${esc(s)}</span></div>`).join('');
  const fila = x => { const h = marcas.has(kPaso(x)), d = dias(x.fecha), k = esc(kPaso(x));
    return `<div class="step${h ? ' done' : ''}${!h && d < 0 ? ' late' : ''}"><div class="d">${fd(x.fecha)}<small>${h ? 'hecho' : cuando(d)}</small></div><div class="t"><span class="who ${esc(x.quien)}">${x.quien === 'Antonio' ? 'Tú' : esc(x.quien)}</span>${esc(x.paso)}${x.importe ? ` <b class="n">${eur(x.importe)}</b>` : ''}</div><button class="chk" data-k="${k}" aria-label="Marcar hecho" aria-pressed="${h}">${tick}</button></div>`; };
  $('pasos').innerHTML = P.map(fila).join('');
  const sem = pend.filter(x => dias(x.fecha) <= 7);
  $('semana').innerHTML = sem.length ? sem.map(fila).join('') : '<p class="mut">Nada con fecha en los próximos 7 días.</p>';
  const caduca = (D.saldos || []).map(x => [x.cuenta, dias(String(x.valid_until).slice(0,10))]).filter(([, d]) => d <= 15);
  $('movs').innerHTML = (caduca.length ? `<p class="neg">${caduca.map(([c, d]) => esc(c) + ': el permiso del banco caduca ' + cuando(d)).join('<br>')}</p>` : '') +
    ((D.movs || []).length ? D.movs.map(m => `<div class="row" style="grid-template-columns:52px minmax(0,1fr) auto"><span class="mut">${fd(m.fecha)}</span><span>${esc(m.contraparte || m.concepto || '')}<br><span class="mut">${esc(m.cuenta.split(' ')[0])}${m.estado === 'PDNG' ? ' · pendiente' : ''}</span></span><b class="n ${m.importe < 0 ? '' : 'pos'}">${m.importe > 0 ? '+' : ''}${eur(m.importe)}</b></div>`).join('') : '<p class="mut">Sin movimientos todavía.</p>');
  const C = D.caja || [], mx = Math.max(1, ...C.map(r => Math.max(r[1], r[2])));
  $('caja').innerHTML = C.map(r => `<div class="row"><span>${esc(r[0])}</span><div class="bar"><i style="width:${r[1]/mx*100}%"></i><u style="left:${r[2]/mx*100}%"></u></div><span class="n ${r[1] < r[2] ? 'neg' : ''}">${eur(r[1])}</span></div>`).join('');
  $('esc').innerHTML = (D.escenarios || []).map(r => `<tr><td>${esc(r[0])}</td><td class="num n ${r[1] < 0 ? 'neg' : ''}">${eur(r[1])}</td><td class="n">${esc(r[2])}</td></tr>`).join('');
  $('anios').innerHTML = (D.anios || []).map(r => `<tr><td><b>${esc(r[0])}</b></td><td class="num n ${r[1] > 0 ? 'pos' : r[1] < 0 ? 'neg' : ''}">${r[1] > 0 ? '+' : ''}${eur(r[1])}</td><td>${esc(r[2])}</td></tr>`).join('');
  $('d26').innerHTML = (D.deducciones_2026 || []).map(r => `<tr><td>${esc(r[0])}</td><td class="num n pos">+${eur(r[1])}</td></tr>`).join('');
  $('nota-caja').textContent = D.nota_caja || ''; $('nota-favor').textContent = D.nota_favor || '';
  const AL = (D.alertas || []).filter(a => !/no aplica/i.test(a.gravedad || ''));
  $('alertas').innerHTML = AL.length ? AL.map(a => `<div class="al"><b>${esc(a.alerta)} · ${esc(a.anio)}</b><span class="mut">${esc(a.detalle)}</span></div>`).join('') : '<p class="mut">Sin alertas abiertas.</p>';
  $('docs').innerHTML = (D.papeles || []).map(r => { const h = marcas.has(kPapel(r));
    return `<div class="step${h ? ' done' : ''}" style="grid-template-columns:minmax(0,1fr) 44px"><div class="t"><b>${esc(r[0])}</b><br><span class="mut">${esc(r[1])}</span></div><button class="chk" data-k="${esc(kPapel(r))}" aria-label="Lo tengo" aria-pressed="${h}">${tick}</button></div>`; }).join('');
}

async function marca(k){
  const h = !marcas.has(k);
  h ? marcas.add(k) : marcas.delete(k);
  render(); ocupado(true);
  const r = h ? await sb.from('app_marcas').upsert({clave:k, hecho:true, actualizado:new Date().toISOString()})
              : await sb.from('app_marcas').delete().eq('clave', k);
  ocupado(false);
  if (r.error){ h ? marcas.delete(k) : marcas.add(k); render(); toast('No se ha podido guardar. ¿Hay conexión?'); }
  else toast(h ? 'Guardado' : 'Desmarcado');
}

document.addEventListener('click', e => {
  const b = e.target.closest('.chk'); if (b){ marca(b.dataset.k); return; }
  const t = e.target.closest('.tab');
  if (t){ document.querySelectorAll('.tab').forEach(x => x.setAttribute('aria-selected', x === t));
    document.querySelectorAll('section').forEach(s => s.classList.toggle('on', s.id === t.dataset.v)); window.scrollTo(0, 0); }
});
async function bancos(){
  ocupado(true);
  try{ const {data, error} = await sb.functions.invoke('banco', {method:'POST'});
    if (error) throw error;
    const err = Object.entries(data || {}).filter(([, v]) => v.error).map(([k]) => k);
    if (err.length) toast('No ha respondido: ' + err.join(', '));
  }catch(e){ toast('Los bancos no responden ahora'); }
  finally{ ocupado(false); }
}
$('refrescar').addEventListener('click', async () => { if (!D) return; await bancos(); carga().catch(() => toast('Sin conexión')); });

async function subeCompartidos(){
  if (!('caches' in window)) return;
  const c = await caches.open('compartidos'), ks = await c.keys();
  if (!ks.length) return;
  ocupado(true); let ok = 0;
  for (const k of ks){
    const partes = new URL(k.url).pathname.split('/'), nombre = decodeURIComponent(partes.pop()), ts = partes.pop();
    const r = await c.match(k), blob = await r.blob();
    const ruta = 'nuevos/' + new Date(+ts).toISOString().slice(0,19).replace(/[:T]/g,'-') + '_' + nombre.replace(/[^\w.\-]+/g,'_');
    const {error} = await sb.storage.from('extractos').upload(ruta, blob, {contentType: blob.type || 'application/octet-stream', upsert: true});
    if (!error){ await c.delete(k); ok++; }
  }
  ocupado(false);
  if (history.state === null && location.search) history.replaceState(null, '', location.pathname);
  toast(ok ? (ok === 1 ? 'Extracto recibido: tu Mac lo añadirá en unos minutos' : ok + ' extractos recibidos') : 'No se ha podido subir el extracto');
}
function muestraApp(){ $('login').classList.remove('on'); $('app').hidden = false; $('nav').hidden = false; }
function muestraLogin(){ $('login').classList.add('on'); $('app').hidden = true; $('nav').hidden = true; splashOff(); }

$('f-login').addEventListener('submit', async e => {
  e.preventDefault(); $('err').textContent = ''; ocupado(true);
  const {error} = await sb.auth.signInWithPassword({email:$('email').value.trim(), password:$('pass').value});
  ocupado(false);
  if (error){ $('err').textContent = 'Correo o contraseña incorrectos.'; return; }
  muestraApp(); carga().catch(() => toast('No se han podido leer los datos'));
});

(async () => {
  const minimo = new Promise(r => setTimeout(r, 1800));   // una vuelta entera del avestruz
  const {data} = await sb.auth.getSession();
  if (!data.session && !localStorage.getItem('avestruz')){ await minimo; muestraLogin(); return; }
  if (!data.session){ muestraLogin(); return; }
  muestraApp();
  // Vuelta de autorizar un banco: guarda el código para que el Mac abra la sesión con el banco.
  const qs = new URLSearchParams(location.search);
  if (qs.get('code') && qs.get('state')){
    const r = await sb.from('banco_codigos').upsert({state:qs.get('state'), code:qs.get('code')});
    history.replaceState(null, '', location.pathname);
    toast(r.error ? 'No se ha podido guardar la autorización del banco' : 'Banco autorizado. Ya puedes volver');
  }
  await subeCompartidos();
  try{ await carga(); }catch(e){ toast('No se han podido leer los datos'); }
  await minimo; splashOff();
})();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
