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
    const [datos, pasos, alertas, mk, saldos, movs, prevs] = await Promise.all([
      sb.from('app_datos').select('clave,valor'),
      sb.from('plan_pasos').select('fecha,quien,paso,importe').order('fecha'),
      sb.from('alertas').select('alerta,anio,detalle,gravedad'),
      sb.from('app_marcas').select('clave,hecho'),
      sb.from('banco_saldos').select('cuenta,saldo,actualizado,valid_until'),
      sb.from('banco_movimientos').select('cuenta,fecha,importe,concepto,contraparte,estado').order('fecha',{ascending:false}).limit(40),
      sb.from('caja_previsiones').select('id,concepto,importe,desde,hasta').order('desde')
    ]);
    for (const r of [datos, pasos, alertas, mk]) if (r.error) throw r.error;
    D = Object.fromEntries(datos.data.map(r => [r.clave, r.valor]));
    D.pasos = pasos.data; D.alertas = alertas.data; D.saldos = saldos.data || []; D.movs = movs.data || []; D.prevs = prevs.data || [];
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
  cajaRender();
  $('esc').innerHTML = (D.escenarios || []).map(r => `<tr><td>${esc(r[0])}</td><td class="num n ${r[1] < 0 ? 'neg' : ''}">${eur(r[1])}</td><td class="n">${esc(r[2])}</td></tr>`).join('');
  $('anios').innerHTML = (D.anios || []).map(r => `<tr><td><b>${esc(r[0])}</b></td><td class="num n ${r[1] > 0 ? 'pos' : r[1] < 0 ? 'neg' : ''}">${r[1] > 0 ? '+' : ''}${eur(r[1])}</td><td>${esc(r[2])}</td></tr>`).join('');
  $('d26').innerHTML = (D.deducciones_2026 || []).map(r => `<tr><td>${esc(r[0])}</td><td class="num n pos">+${eur(r[1])}</td></tr>`).join('');
  $('nota-caja').textContent = D.nota_caja || ''; $('nota-favor').textContent = D.nota_favor || '';
  const AL = (D.alertas || []).filter(a => !/no aplica/i.test(a.gravedad || ''));
  $('alertas').innerHTML = AL.length ? AL.map(a => `<div class="al"><b>${esc(a.alerta)} · ${esc(a.anio)}</b><span class="mut">${esc(a.detalle)}</span></div>`).join('') : '<p class="mut">Sin alertas abiertas.</p>';
  $('docs').innerHTML = (D.papeles || []).map(r => { const h = marcas.has(kPapel(r));
    return `<div class="step${h ? ' done' : ''}" style="grid-template-columns:minmax(0,1fr) 44px"><div class="t"><b>${esc(r[0])}</b><br><span class="mut">${esc(r[1])}</span></div><button class="chk" data-k="${esc(kPapel(r))}" aria-label="Lo tengo" aria-pressed="${h}">${tick}</button></div>`; }).join('');
}

// ---- Caja estimada: saldo de hoy + ingresos estimados + cobros de SES − gasto medio − pagos del plan
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
const MC = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const nomMes = ym => { const [y, m] = ym.split('-'); return MC[m - 1] + ' ' + y.slice(2); };
function cajaRender(){
  const SAL = D.saldos || [], inicio = SAL.reduce((a, x) => a + (+x.saldo || 0), 0);
  const gm = (D.gasto_medio || {}).media || 0, hoyYM = ymd(hoy);
  const meses = []; for (let i = 0; i < 12; i++) meses.push(ymd(new Date(hoy.getFullYear(), hoy.getMonth() + i, 1)));
  const lineas = Object.fromEntries(meses.map(m => [m, []]));
  const mete = (ym, txt, imp) => { const m = ym < hoyYM ? hoyYM : ym; if (lineas[m]) lineas[m].push([txt, imp]); };
  const finMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).getDate();
  meses.forEach((m, i) => { if (gm) lineas[m].push(['Gasto de vida (media de 6 meses)', -(i ? gm : Math.round(gm * (finMes - hoy.getDate() + 1) / finMes))]); });
  for (const x of D.pasos || []) {
    if (!x.importe || marcas.has(kPaso(x))) continue;
    if (x.quien === 'SES' && /^Pagar/.test(x.paso)) mete(x.fecha.slice(0, 7), 'Cobro de SES: ' + x.paso.replace(/^Pagar /, ''), +x.importe);
    else if (x.quien === 'Antonio') mete(x.fecha.slice(0, 7), x.paso.split(/ \(|: /)[0], -x.importe);
  }
  for (const p of D.prevs || []) {
    const d = String(p.desde).slice(0, 7), h = p.hasta ? String(p.hasta).slice(0, 7) : d;
    for (const m of meses) if (m >= d && m <= h) lineas[m].push([p.concepto, +p.importe]);
  }
  let saldo = inicio; const filas = meses.map(m => { const L = lineas[m], ent = L.filter(l => l[1] > 0).reduce((a, l) => a + l[1], 0), sal = L.filter(l => l[1] < 0).reduce((a, l) => a + l[1], 0); saldo += ent + sal; return {m, L, ent, sal, saldo}; });
  const mx = Math.max(1, ...filas.map(f => Math.abs(f.saldo))), peor = filas.reduce((a, f) => f.saldo < a.saldo ? f : a, filas[0]);
  $('caja-tit').textContent = peor.saldo < 0 ? 'Te quedas en negativo en ' + nomMes(peor.m) + ' (' + eur(peor.saldo) + ')' : 'La caja aguanta los próximos 12 meses';
  $('caja').innerHTML = `<div class="row" style="font-weight:700"><span>Hoy</span><span></span><span class="n">${eur(inicio)}</span></div>` + filas.map(f => `<details class="mes"><summary class="row"><span>${nomMes(f.m)}</span><div class="bar"><i class="${f.saldo < 0 ? 'neg' : ''}" style="width:${Math.abs(f.saldo) / mx * 100}%"></i></div><span class="n ${f.saldo < 0 ? 'neg' : ''}">${eur(f.saldo)}</span></summary><div class="det">${f.L.map(l => `<div><span>${esc(l[0])}</span><b class="n ${l[1] > 0 ? 'pos' : ''}">${l[1] > 0 ? '+' : ''}${eur(l[1])}</b></div>`).join('')}<div class="mut"><span>Entra ${eur(f.ent)} · sale ${eur(-f.sal)}</span></div></div></details>`).join('');
  $('prevs').innerHTML = (D.prevs || []).length ? D.prevs.map(p => { const d = String(p.desde).slice(0, 7), h = p.hasta ? String(p.hasta).slice(0, 7) : null;
    return `<div class="pv"><span>${esc(p.concepto)}<br><span class="mut">${h && h !== d ? 'De ' + nomMes(d) + ' a ' + nomMes(h) : nomMes(d)}</span></span><b class="n ${+p.importe > 0 ? 'pos' : ''}">${+p.importe > 0 ? '+' : ''}${eur(p.importe)}</b><button class="del" data-id="${esc(p.id)}" aria-label="Quitar">×</button></div>`; }).join('')
    : '<p class="mut" style="margin:0">Aún no has metido ninguna estimación. Añade arriba lo que esperas cobrar o pagar.</p>';
}
$('pv-desde').value = ymd(hoy);
$('pv-cada').addEventListener('change', e => { if (e.target.checked && !$('pv-hasta').value) $('pv-hasta').value = ymd(new Date(hoy.getFullYear(), hoy.getMonth() + 11, 1)); });
$('f-prev').addEventListener('submit', async e => {
  e.preventDefault();
  const imp = Math.abs(parseFloat(String($('pv-importe').value).replace(',', '.'))) * +$('pv-tipo').value;
  const d = $('pv-desde').value, cada = $('pv-cada').checked, h = cada ? ($('pv-hasta').value || ymd(new Date(hoy.getFullYear(), hoy.getMonth() + 11, 1))) : d;
  if (!d || !isFinite(imp) || !imp) { toast('Falta el importe o el mes'); return; }
  if (h < d) { toast('«Hasta» va antes que el mes'); return; }
  ocupado(true);
  const r = await sb.from('caja_previsiones').insert({concepto: $('pv-concepto').value.trim(), importe: imp, desde: d + '-01', hasta: h + '-01'}).select('id,concepto,importe,desde,hasta');
  ocupado(false);
  if (r.error) { toast('No se ha podido guardar. ¿Hay conexión?'); return; }
  D.prevs = [...(D.prevs || []), ...r.data].sort((a, b) => String(a.desde).localeCompare(String(b.desde)));
  $('pv-concepto').value = ''; $('pv-importe').value = ''; $('pv-cada').checked = false; $('pv-hasta').value = '';
  cajaRender(); toast('Añadido a la caja');
});
$('prevs').addEventListener('click', async e => {
  const b = e.target.closest('.del'); if (!b) return;
  ocupado(true); const r = await sb.from('caja_previsiones').delete().eq('id', b.dataset.id); ocupado(false);
  if (r.error) { toast('No se ha podido quitar'); return; }
  D.prevs = D.prevs.filter(p => p.id !== b.dataset.id); cajaRender(); toast('Quitado');
});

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
$('refrescar').addEventListener('click', async () => { if (!D) return; await bancos(); carga().then(avisoFactura).catch(() => toast('Sin conexión')); });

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
  try{ await carga(); avisoFactura().catch(() => {}); }catch(e){ toast('No se han podido leer los datos'); }
  await minimo; splashOff();
})();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

// ---------- Generar factura (datos editables; PDF en el móvil, copia en Supabase) ----------
const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
// Los datos de la factura (emisor, cliente, textos e importe) son privados: vienen de Supabase, app_datos.factura_def.
const fxDef = () => ({base: '', iva: 21, irpf: 7, emisor: '', cliente: '', concepto: '', desc: '', ...((D && D.factura_def) || {})});
const conMes = (t, m) => String(t).replaceAll('{mes}', m);
const eur2 = v => (+v || 0).toLocaleString('es-ES', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const r2 = v => Math.round((+v || 0) * 100) / 100;
const nombreMes = ym => { const [a, m] = ym.split('-'); return MESES[+m - 1] + ' de ' + a; };
const fx = () => ({ num: $('fx-num').value.trim(), fecha: $('fx-fecha').value, mes: $('fx-mes').value,
  base: r2($('fx-base').value), iva: +$('fx-iva').value, irpf: +$('fx-irpf').value,
  emisor: $('fx-emisor').value, cliente: $('fx-cliente').value, concepto: $('fx-concepto').value, desc: $('fx-desc').value });
const cuentas = f => { const iva = r2(f.base * f.iva / 100), irpf = r2(f.base * f.irpf / 100); return {iva, irpf, total: r2(f.base + iva - irpf)}; };
let fxHechas = [];

async function siguienteNumero(){
  const a = new Date().getFullYear(), nums = [];
  const [e, p] = await Promise.all([sb.from('facturas_emitidas').select('numero'), sb.from('app_facturas').select('numero,datos,creada').order('creada', {ascending: false})]);
  fxHechas = p.data || [];
  for (const r of [...(e.data || []), ...fxHechas]) { const m = /^(\d{4})-(\d{3})$/.exec(r.numero); if (m && +m[1] === a) nums.push(+m[2]); }
  return a + '-' + String((nums.length ? Math.max(...nums) : 0) + 1).padStart(3, '0');
}
function fxTotales(){
  const f = fx(), c = cuentas(f);
  $('fx-tot').innerHTML = `<div><span>Base</span><span>${eur2(f.base)} €</span></div><div><span>IVA ${esc(f.iva)} %</span><span>${eur2(c.iva)} €</span></div>
    <div><span>IRPF ${esc(f.irpf)} %</span><span>−${eur2(c.irpf)} €</span></div><div><b>Total a cobrar</b><b>${eur2(c.total)} €</b></div>`;
}
function fxLista(){
  $('fx-lista').innerHTML = fxHechas.length ? fxHechas.map(r => `<div class="card"><b>${esc(r.numero)}</b> · ${esc(nombreMes(r.datos.mes))} · ${eur2(cuentas(r.datos).total)} €</div>`).join('')
    : '<p class="mut">Todavía ninguna.</p>';
}
async function fxRellena(){
  const h = new Date(), ym = mesAFacturar() || ymDe(new Date(h.getFullYear(), h.getMonth() - 1, 1));
  $('fx-fecha').value = h.toISOString().slice(0, 10); $('fx-mes').value = ym;
  const F = fxDef(), m = nombreMes(ym);
  $('fx-base').value = F.base; $('fx-iva').value = F.iva; $('fx-irpf').value = F.irpf;
  $('fx-emisor').value = F.emisor; $('fx-cliente').value = F.cliente;
  $('fx-concepto').value = conMes(F.concepto, m); $('fx-desc').value = conMes(F.desc, m);
  if (!F.emisor) toast('Faltan tus datos de factura. Pulsa actualizar');
  try{ $('fx-num').value = await siguienteNumero(); }catch(e){}
  fxTotales(); fxLista();
}
$('fx-mes').addEventListener('change', () => { const m = nombreMes($('fx-mes').value);
  const F = fxDef(); $('fx-concepto').value = conMes(F.concepto, m); $('fx-desc').value = conMes(F.desc, m); });
$('f-fac').addEventListener('input', fxTotales);
$('fx-reset').addEventListener('click', fxRellena);
document.querySelector('.tab[data-v="facturas"]').addEventListener('click', () => { if (!$('fx-num').value) fxRellena(); });

function fxPdf(f){
  const {jsPDF} = window.jspdf, d = new jsPDF({unit: 'pt', format: 'a4'}), W = 595.28, c = cuentas(f);
  const [a, m] = f.mes.split('-'), ult = new Date(+a, +m, 0).getDate(), fe = f.fecha.split('-');
  let y = 60;
  d.setFont('helvetica', 'bold'); d.setFontSize(18); d.text('FACTURA', W / 2, y, {align: 'center'}); y += 30;
  d.setFont('helvetica', 'normal'); d.setFontSize(10);
  for (const t of [`Factura Nº: ${f.num}`, `Fecha de emisión: ${fe[2]}/${fe[1]}/${fe[0]}`, `Periodo facturado: 1 – ${ult} ${MESES[+m - 1]} ${a}`]){ d.text(t, 50, y); y += 14; }
  y += 16; d.setFont('helvetica', 'bold'); d.text('EMISOR', 50, y); d.text('CLIENTE', 320, y); y += 14; d.setFont('helvetica', 'normal');
  const em = f.emisor.split('\n'), cl = f.cliente.split('\n');
  for (let i = 0; i < Math.max(em.length, cl.length); i++){ d.text(em[i] || '', 50, y); d.text(cl[i] || '', 320, y); y += 13; }
  y += 24; d.setFont('helvetica', 'bold'); d.text('CONCEPTO', 50, y); y += 14; d.setFont('helvetica', 'normal');
  for (const l of f.concepto.split('\n')) for (const s of d.splitTextToSize(l, W - 100)){ d.text(s, 50, y); y += 13; }
  y += 17; d.setFont('helvetica', 'bold'); d.text('Descripción', 55, y); d.text('Importe (€)', W - 55, y, {align: 'right'});
  d.line(50, y + 4, W - 50, y + 4); y += 22; d.setFont('helvetica', 'normal');
  d.text(d.splitTextToSize(f.desc, 380)[0] || '', 55, y); d.text(eur2(f.base), W - 55, y, {align: 'right'}); y += 36;
  for (const [l, v, b] of [['Base imponible', f.base], [`IVA ${f.iva}%`, c.iva], [`IRPF ${f.irpf}%`, -c.irpf], ['TOTAL FACTURA', c.total, 1]]){
    d.setFont('helvetica', b ? 'bold' : 'normal'); d.text(l, 320, y); d.text(eur2(v), W - 55, y, {align: 'right'}); y += 15; }
  y += 30; d.setFont('helvetica', 'normal'); d.setFontSize(8);
  d.text(`Factura emitida conforme al régimen general del IVA y con retención de IRPF del ${f.irpf}%, según lo establecido en la normativa`, 50, y);
  d.text('fiscal vigente para profesionales autónomos (art. 95.1 RIRPF, inicio de actividad 2025).', 50, y + 11);
  return d.output('blob');
}

// Aviso en «Hoy»: del día 28 a fin de mes (y hasta el 10 del siguiente) recuerda generar la factura del mes.
const ymDe = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
function mesAFacturar(){
  const h = new Date(), d = h.getDate();
  if (d >= 28) return ymDe(h);
  if (d <= 10) return ymDe(new Date(h.getFullYear(), h.getMonth() - 1, 1));
  return null;
}
async function avisoFactura(){
  document.getElementById('aviso-fac')?.remove();
  const ym = mesAFacturar(); if (!ym) return;
  const [e, p] = await Promise.all([sb.from('facturas_emitidas').select('numero,devengo'), sb.from('app_facturas').select('numero,datos')]);
  const hecha = (e.data || []).some(r => String(r.devengo || '').startsWith(ym)) || (p.data || []).some(r => r.datos?.mes === ym);
  if (hecha) return;
  const b = document.createElement('button'); b.id = 'aviso-fac'; b.className = 'btn'; b.style.margin = '0 0 12px';
  b.textContent = 'Toca generar la factura de ' + nombreMes(ym);
  b.onclick = () => { document.querySelector('.tab[data-v="facturas"]').click(); fxRellena().then(() => { $('fx-mes').value = ym; $('fx-mes').dispatchEvent(new Event('change')); }); };
  $('next').before(b);
}

$('f-fac').addEventListener('submit', async e => {
  e.preventDefault();
  const f = fx();
  if (!f.emisor.trim() || !f.cliente.trim() || !(f.base > 0)) { toast('Faltan emisor, cliente o importe'); return; }
  if (!/^\d{4}-\d{3}$/.test(f.num)) { toast('El número debe ser tipo 2026-016'); return; }
  if (fxHechas.some(r => r.numero === f.num) && !confirm(`La ${f.num} ya existe. ¿Sustituirla? Si ya la enviaste, haz mejor una rectificativa.`)) return;
  ocupado(true);
  try{
    const blob = fxPdf(f), nombre = `Factura_${f.num}.pdf`;
    const [a, b] = await Promise.all([
      sb.from('app_facturas').upsert({numero: f.num, datos: f}),
      sb.storage.from('extractos').upload('facturas/' + nombre, blob, {contentType: 'application/pdf', upsert: true})]);
    if (a.error || b.error) throw (a.error || b.error);
    const file = new File([blob], nombre, {type: 'application/pdf'});
    if (navigator.canShare && navigator.canShare({files: [file]})) await navigator.share({files: [file], title: nombre}).catch(() => {});
    else { const u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = nombre; l.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
    toast(`${f.num} generada. Tu Mac la archiva`);
    $('fx-num').value = await siguienteNumero(); fxLista(); avisoFactura().catch(() => {});
  }catch(err){ toast('No se ha podido guardar la factura'); }
  finally{ ocupado(false); }
});

}
