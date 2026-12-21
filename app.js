{
const URL_SB = 'https://dpmfvzshhdwyahbyjcoq.supabase.co';
// Clave pública (anon): por sí sola no lee nada; cada tabla exige el usuario de Antonio (RLS).
const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRwbWZ2enNoaGR3eWFoYnlqY29xIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYyNDkxNzAsImV4cCI6MjExMTgyNTE3MH0.NiIwc4p9qwRdHrNT_lY1r3JXAJJzRFc8J2ZOk2TBUoI';
const sb = window.supabase.createClient(URL_SB, ANON, {auth:{persistSession:true, autoRefreshToken:true}});

const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const eur = v => (v<0?'−':'') + Math.abs(Math.round(+v||0)).toLocaleString('es-ES', {useGrouping: 'always'}) + ' €';
const fd = s => { const [, m, d] = String(s).split('-'); return d + '/' + m; };
const hoy = new Date(); hoy.setHours(0,0,0,0);
const dias = s => Math.round((new Date(s + 'T00:00:00') - hoy) / 864e5);
const cuando = n => n < 0 ? 'hace ' + (-n) + ' d' : n === 0 ? 'hoy' : n === 1 ? 'mañana' : 'en ' + n + ' días';
const tick = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3"><path d="M5 12l5 5 9-10"/></svg>';
const AVE = $('tpl-ave').innerHTML;
$('splash-ave').innerHTML = AVE;
$('busy').innerHTML = AVE;

const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const nombreMes = ym => { const [a, m] = ym.split('-'); return MESES[+m - 1] + ' de ' + a; };
let D = null;            // datos de la base
let marcas = new Map();  // clave → hecho, lo que Antonio ha marcado o desmarcado
let pendientes = 0;
const ocupado = on => { pendientes += on ? 1 : -1; $('busy').classList.toggle('on', pendientes > 0); };
const toast = t => { const e = $('toast'); e.textContent = t; e.classList.add('on'); setTimeout(() => e.classList.remove('on'), 2200); };
const splashOff = () => $('splash').classList.add('off');

async function carga(){
  ocupado(true);
  try{
    const [datos, pasos, alertas, mk, saldos, movs, prevs, fac] = await Promise.all([
      sb.from('app_datos').select('clave,valor'),
      sb.from('plan_pasos').select('id,fecha,quien,paso,importe,hecho,detalle,grupo,tipo').order('fecha'),
      sb.from('alertas').select('alerta,anio,detalle,gravedad'),
      sb.from('app_marcas').select('clave,hecho'),
      sb.from('banco_saldos').select('cuenta,saldo,actualizado,valid_until'),
      sb.from('banco_movimientos').select('cuenta,fecha,importe,concepto,contraparte,estado').order('fecha',{ascending:false}).limit(40),
      sb.from('caja_previsiones').select('id,concepto,importe,desde,hasta').order('desde'),
      sb.from('facturas_emitidas').select('numero,fecha_emision,neto,cobrada')
    ]);
    for (const r of [datos, pasos, alertas, mk, saldos, prevs, fac]) if (r.error) throw r.error;
    D = Object.fromEntries(datos.data.map(r => [r.clave, r.valor]));
    D.pasos = pasos.data; D.alertas = alertas.data; D.saldos = saldos.data || []; D.movs = movs.data || []; D.prevs = prevs.data || []; D.facturas = fac.data;
    marcas = new Map(mk.data.map(r => [r.clave, r.hecho]));
    try{ localStorage.setItem('avestruz2', JSON.stringify({D, marcas:[...marcas], t:Date.now()})); }catch(e){}
    $('sub').textContent = 'Actualizado ' + new Date().toLocaleString('es-ES', {day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit'});
  }catch(e){
    const c = JSON.parse(localStorage.getItem('avestruz2') || 'null');
    if (c){ D = c.D; marcas = new Map(c.marcas); $('sub').textContent = 'Sin conexión · datos del ' + new Date(c.t).toLocaleDateString('es-ES'); }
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

const kPaso = x => 'paso:' + (x.id || x.fecha + '|' + x.paso);
const kPapel = r => 'papel:' + r[0];
// Lo que marca Antonio manda; si no ha tocado el paso, vale la fecha de «hecho» del plan.
const hecho = x => marcas.has(kPaso(x)) ? marcas.get(kPaso(x)) : !!x.hecho;
const QUIEN = {Antonio: 'Tú', Gmail: 'Sale solo'};
const nQuien = q => QUIEN[q] || q;
const signo = v => (v > 0 ? '+' : '') + eur(v);
// Importe tal y como afecta a Antonio: lo suyo sale, lo de SES entra, lo de Hacienda ya trae su signo.
const impacto = x => x.importe ? (x.quien === 'Antonio' ? -x.importe : +x.importe) : 0;

function filaPaso(x){
  const h = hecho(x), d = dias(x.fecha), imp = impacto(x);
  const tuyo = x.quien === 'Antonio' || x.quien === 'SES';
  const chip = x.quien === 'Antonio' ? '' : `<span class="who ${esc(x.quien.replace(/\W/g, ''))}">${esc(nQuien(x.quien))}</span>`;
  const tit = `${chip}<span class="tt">${esc(x.paso)}</span>${imp ? ` <b class="n ${imp > 0 ? 'pos' : ''}">${signo(imp)}</b>` : ''}`;
  return `<div class="step${h ? ' done' : ''}${!h && d < 0 && x.tipo !== 'espera' ? ' late' : ''}">
    <div class="d">${fd(h && x.hecho ? x.hecho : x.fecha)}<small>${h ? 'hecho' : cuando(d)}</small></div>
    <div class="t">${x.detalle ? `<details class="mas"><summary><span>${tit}</span></summary><p>${esc(x.detalle)}</p></details>` : tit}</div>
    ${tuyo || h ? `<button class="chk" data-k="${esc(kPaso(x))}" aria-label="Marcar hecho: ${esc(x.paso)}" aria-pressed="${h}">${tick}</button>` : '<span></span>'}</div>`;
}
const porMeses = L => { const g = {}; L.forEach(x => (g[x.fecha.slice(0, 7)] ||= []).push(x));
  return Object.entries(g).map(([m, A]) => `<h3 class="mesp">${nombreMes(m)}</h3><div class="grp">${A.map(filaPaso).join('')}</div>`).join(''); };
// Nombres llanos para los avisos de la base.
const AVISO = {'Alquiler sin deducción': 'Alquiler que aún no te deduces', 'Inversión sin certificado/165': 'Certificado de tu inversión en SES', 'Ingreso sin identificar >200 €': 'Ingresos sin explicar', 'PayPal sin detalle': 'Compras de PayPal sin detalle', 'Art. 70 patrimonio': 'Saldos a final de año que faltan', 'Domicilio incoherente': 'Papeles con el domicilio de Córdoba', 'Vivienda sin papeles': 'Piso sin contrato ni fianza', 'Factura sin cobrar': 'Facturas sin cobrar', 'RETA no deducido': 'Cuota de autónomo sin restar', 'IVA devengado sin 303': 'IVA sin presentar', 'Descuadre de saldo': 'Saldos que no cuadran'};

function render(){
  const T = D.pasos || [], P = T.filter(x => x.tipo !== 'guardado'), G = T.filter(x => x.tipo === 'guardado');
  const H = P.filter(hecho), pend = P.filter(x => !hecho(x)), n = P.length;
  const vistos = new Set(), lista = pend.filter(x => !x.grupo || !vistos.has(x.grupo) && vistos.add(x.grupo));  // de los plazos, solo el siguiente
  ostrich(n ? H.length / n : 0);
  $('proglab').textContent = H.length === 0 ? 'Cabeza bajo tierra: 0 de ' + n + ' pasos' : H.length === n ? '¡Fuera! ' + n + ' de ' + n + ' pasos' : 'Saliendo: ' + H.length + ' de ' + n + ' pasos';
  const x0 = pend.find(x => x.quien === 'Antonio');
  if (x0) { const d0 = dias(x0.fecha);
  $('next').className = 'card next' + (d0 < 0 ? ' late' : '');
  $('next').innerHTML = `<span class="eyebrow">Lo próximo · ${fd(x0.fecha)}, ${cuando(d0)}</span><p class="hero">${esc(x0.paso)}</p>${x0.detalle ? `<p class="sub">${esc(x0.detalle)}</p>` : ''}<button class="chk cta" data-k="${esc(kPaso(x0))}" aria-pressed="false">Ya está hecho</button>`; }
  else $('next').innerHTML = '<p class="hero" style="margin:0">No te toca nada.</p>';
  $('banco-link')?.remove();
  if (D.banco_link){ const a = document.createElement('a'); a.id = 'banco-link'; a.href = D.banco_link.url; a.className = 'btn'; a.style.cssText = 'display:grid;place-items:center;text-decoration:none;margin:0 0 12px';
    a.textContent = 'Autorizar ' + D.banco_link.banco; if (/^https:\/\/[a-z.]*enablebanking\.com\//.test(D.banco_link.url)) $('next').after(a); }
  const SAL = D.saldos || [], total = SAL.reduce((a, x) => a + (+x.saldo || 0), 0);
  const deuda = (D.facturas || []).filter(f => !f.cobrada && dias(f.fecha_emision) <= 0);
  const lim = new Date(hoy.getFullYear(), hoy.getMonth() + 3, 1), prox = pend.filter(x => impacto(x) < 0 && new Date(x.fecha + 'T00:00:00') < lim);
  const cj = calculaCaja(), malCj = cj.filas.find(f => f.saldo < 0);
$('kpis').innerHTML = `<div class="top"><div class="big"><span class="mut">Tienes ahora</span><b class="n">${eur(total)}</b><span class="sm">en ${SAL.length} cuentas</span></div>
  <div class="big"><span class="mut">Te debe SES</span><b class="n">${eur(deuda.reduce((a, f) => a + (+f.neto || 0), 0))}</b><span class="sm">${deuda.length} facturas sin cobrar</span></div></div>`;
  $('kpis2').innerHTML = SAL.map(x => `<div class="lin"><span>${esc(x.cuenta.split(' ')[0])}</span><b class="n">${eur(x.saldo)}</b></div>`).join('') + `
  <div class="lin"><span>Para Hacienda hasta ${MESES[new Date(lim - 1).getMonth()]}</span><b class="n">${eur(-prox.reduce((a, x) => a + impacto(x), 0))}</b></div>
  <div class="lin"><span>Gastas al mes, sin la Visa</span><b class="n">${eur((D.gasto_medio || {}).media || 0)}</b></div>
  <div class="lin"><span>Tu caja, si SES te paga cada mes</span><b class="${malCj ? 'neg' : 'pos'}">${malCj ? 'En rojo en ' + nomMes(malCj.m) : 'Aguanta'}</b></div>`;
  $('viene').innerHTML = lista.filter(x => x !== x0).slice(0, 4).map(filaPaso).join('');
  $('pasos').innerHTML = porMeses(lista);
  $('hechos-n').textContent = 'Hecho (' + H.length + ')';
  $('hechos').innerHTML = H.slice().reverse().map(filaPaso).join('');
  $('caja-guardado').hidden = !G.length;
  $('guardado').innerHTML = G.map(x => `<details class="al"><summary><span>${esc(x.paso)}</span></summary><p class="mut">${esc(x.detalle)}</p></details>`).join('');
  const viejo = D.al_dia ? Math.floor((Date.now() - new Date(D.al_dia)) / 864e5) : 0;
  $('aviso-dia').hidden = viejo < 3; $('aviso-dia').textContent = 'El plan no se actualiza desde hace ' + viejo + ' días. Tu Mac lo hace cada mañana si está encendido.';
  const caduca = SAL.map(x => [x.cuenta, dias(String(x.valid_until).slice(0,10))]).filter(([, d]) => d <= 15);
  $('movs').innerHTML = (caduca.length ? `<p class="neg">${caduca.map(([c, d]) => esc(c) + ': el permiso del banco caduca ' + cuando(d)).join('<br>')}</p>` : '') +
    ((D.movs || []).length ? D.movs.map(m => `<div class="row" style="grid-template-columns:52px minmax(0,1fr) auto"><span class="mut">${fd(m.fecha)}</span><span>${esc(m.contraparte || m.concepto || '')}<br><span class="mut">${esc(m.cuenta.split(' ')[0])}${m.estado === 'PDNG' ? ' · pendiente' : ''}</span></span><b class="n ${m.importe < 0 ? '' : 'pos'}">${signo(m.importe)}</b></div>`).join('') : '<p class="mut">Sin movimientos todavía.</p>');
  cajaRender();
  $('anios').innerHTML = (D.anios || []).map(r => `<div class="yr"><b>${esc(r[0])}</b><b class="n ${r[1] > 0 ? 'pos' : r[1] < 0 ? 'neg' : ''}">${signo(r[1])}</b><p>${esc(r[2])}</p></div>`).join('');
  $('d26').innerHTML = (D.deducciones_2026 || []).map(r => `<div class="yr2"><span>${esc(r[0])}</span><b class="n pos">+${eur(r[1])}</b></div>`).join('');
  $('nota-caja').textContent = D.nota_caja || ''; $('nota-favor').textContent = D.nota_favor || '';
  const AL = {}; for (const a of D.alertas || []) if (!/no aplica/i.test(a.gravedad || '')) (AL[a.alerta] ||= []).push(a);
  $('alertas').innerHTML = Object.entries(AL).map(([k, L]) => `<details class="al"><summary><span>${esc(AVISO[k] || k)}</span><span class="cnt">${L.length}</span></summary>${L.map(a => `<p class="mut">${esc(a.anio)} · ${esc(a.detalle)}</p>`).join('')}</details>`).join('') || '<p class="mut" style="padding:12px 0;margin:0">Sin avisos abiertos.</p>';
  $('docs').innerHTML = (D.papeles || []).map(r => { const h = !!marcas.get(kPapel(r));
    return `<div class="step${h ? ' done' : ''}" style="grid-template-columns:minmax(0,1fr) 44px"><div class="t"><b class="tt">${esc(r[0])}</b><br><span class="mut">${esc(r[1])}</span></div><button class="chk" data-k="${esc(kPapel(r))}" aria-label="Lo tengo: ${esc(r[0])}" aria-pressed="${h}">${tick}</button></div>`; }).join('');
}

// ---- Caja estimada: saldo de hoy + ingresos estimados + cobros de SES − gasto medio − pagos del plan.
// Lo que puede devolver Hacienda no se cuenta.
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
const MC = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const nomMes = ym => { const [y, m] = ym.split('-'); return MC[m - 1] + ' ' + y.slice(2); };
const masMeses = (ym, k) => { const [y, m] = ym.split('-').map(Number); return ymd(new Date(y, m - 1 + k, 1)); };
function calculaCaja({tarde = 0, visa = 0} = {}){
  const inicio = (D.saldos || []).reduce((a, x) => a + (+x.saldo || 0), 0), gm = (D.gasto_medio || {}).media || 0, hoyYM = ymd(hoy);
  const meses = Array.from({length: 13}, (_, i) => masMeses(hoyYM, i)), lineas = Object.fromEntries(meses.map(m => [m, []]));
  const mete = (ym, txt, imp) => { const m = ym < hoyYM ? hoyYM : ym; if (lineas[m]) lineas[m].push([txt, imp]); };
  const finMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).getDate(), resto = (finMes - hoy.getDate() + 1) / finMes;
  meses.forEach((m, i) => { const f = i ? 1 : resto;
    if (gm) mete(m, 'Gasto de vida (media de 6 meses)', -Math.round(gm * f));
    if (visa) mete(m, 'Visa', -Math.round(visa * f)); });
  for (const x of D.pasos || []) {
    const imp = impacto(x);
    if (!imp || hecho(x) || x.tipo === 'guardado' || (imp > 0 && x.quien !== 'SES')) continue;
    mete(masMeses(x.fecha.slice(0, 7), imp > 0 ? tarde : 0), (imp > 0 ? 'SES: ' : '') + x.paso, imp);
  }
  for (const p of D.prevs || []) {
    const d = String(p.desde).slice(0, 7), h = p.hasta ? String(p.hasta).slice(0, 7) : d, k = +p.importe > 0 && /\bSES\b/.test(p.concepto) ? tarde : 0;
    for (const m of meses) { const o = masMeses(m, -k); if (o >= d && o <= h) lineas[m].push([p.concepto, +p.importe]); }
  }
  let saldo = inicio;
  const filas = meses.map(m => { const L = lineas[m], ent = L.filter(l => l[1] > 0).reduce((a, l) => a + l[1], 0), sal = L.filter(l => l[1] < 0).reduce((a, l) => a + l[1], 0); saldo += ent + sal; return {m, L, ent, sal, saldo}; });
  return {inicio, filas, peor: filas.reduce((a, f) => f.saldo < a.saldo ? f : a, filas[0])};
}
function cajaRender(){
  const {inicio, filas, peor} = calculaCaja(), mx = Math.max(1, ...filas.map(f => Math.abs(f.saldo)));
  const mal = filas.find(f => f.saldo < 0);
  $('caja-tit').textContent = mal ? 'Te quedas en negativo en ' + nomMes(mal.m) + (mal === peor ? ' (' + eur(mal.saldo) + ')' : '; lo peor, ' + nomMes(peor.m) + ' (' + eur(peor.saldo) + ')') : 'La caja aguanta los próximos 12 meses';
  $('caja').innerHTML = `<div class="row" style="font-weight:700"><span>Hoy</span><span></span><span class="n">${eur(inicio)}</span></div>` + filas.map(f => `<details class="mes"><summary class="row"><span>${nomMes(f.m)}</span><div class="bar"><i class="${f.saldo < 0 ? 'neg' : ''}" style="width:${Math.abs(f.saldo) / mx * 100}%"></i></div><span class="n ${f.saldo < 0 ? 'neg' : ''}">${eur(f.saldo)}</span></summary><div class="det">${f.L.map(l => `<div><span>${esc(l[0])}</span><b class="n ${l[1] > 0 ? 'pos' : ''}">${signo(l[1])}</b></div>`).join('')}<div class="mut"><span>Entra ${eur(f.ent)} · sale ${eur(-f.sal)}</span></div></div></details>`).join('');
  const visa = D.visa_mes || 0;
  $('esc').innerHTML = [['SES paga a tiempo', {}], ['SES paga 3 meses tarde', {tarde: 3}], ['Pagas tú la Visa', {visa}]]
    .map(([t, o]) => { const p = calculaCaja(o).peor; return `<tr><td>${t}</td><td class="num n ${p.saldo < 0 ? 'neg' : ''}">${eur(p.saldo)}</td><td class="n">${nomMes(p.m)}</td></tr>`; }).join('');
  $('prevs').innerHTML = (D.prevs || []).length ? D.prevs.map(p => { const d = String(p.desde).slice(0, 7), h = p.hasta ? String(p.hasta).slice(0, 7) : null;
    return `<div class="pv"><span>${esc(p.concepto)}<br><span class="mut">${h && h !== d ? 'De ' + nomMes(d) + ' a ' + nomMes(h) : nomMes(d)}</span></span><b class="n ${+p.importe > 0 ? 'pos' : ''}">${signo(p.importe)}</b><button class="del" data-id="${esc(p.id)}" aria-label="Quitar">×</button></div>`; }).join('')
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
  const x = (D.pasos || []).find(p => kPaso(p) === k), tenia = marcas.has(k), antes = marcas.get(k), h = !(x ? hecho(x) : antes);
  marcas.set(k, h); render(); ocupado(true);
  const r = await sb.from('app_marcas').upsert({clave:k, hecho:h, actualizado:new Date().toISOString()});
  ocupado(false);
  if (r.error){ tenia ? marcas.set(k, antes) : marcas.delete(k); render(); toast('No se ha podido guardar. ¿Hay conexión?'); }
  else toast(h ? 'Guardado' : 'Desmarcado');
}

document.addEventListener('click', e => {
  const b = e.target.closest('.chk'); if (b){ marca(b.dataset.k); return; }
  if (e.target.closest('#ver-plan')){ document.querySelector('.tab[data-v="plan"]').click(); return; }
  const t = e.target.closest('.tab');
  if (t){ document.querySelectorAll('.tab').forEach(x => x.setAttribute('aria-selected', x === t));
    document.querySelectorAll('section').forEach(s => s.classList.toggle('on', s.id === t.dataset.v)); window.scrollTo(0, 0); }
});
document.addEventListener('click', e => {
  const s = e.target.closest('.sg'); if (!s) return;
  const sec = s.closest('section');
  sec.querySelectorAll('.sg').forEach(x => x.setAttribute('aria-selected', x === s));
  sec.querySelectorAll('.pane').forEach(p => { p.hidden = p.dataset.p !== s.dataset.p; });
  window.scrollTo(0, 0);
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
  if (!data.session && !localStorage.getItem('avestruz2')){ await minimo; muestraLogin(); return; }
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
// Los datos de la factura (emisor, cliente, textos e importe) son privados: vienen de Supabase, app_datos.factura_def.
const fxDef = () => ({base: '', iva: 21, irpf: 7, emisor: '', cliente: '', concepto: '', desc: '', ...((D && D.factura_def) || {})});
const conMes = (t, m) => String(t).replaceAll('{mes}', m);
const eur2 = v => (+v || 0).toLocaleString('es-ES', {minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always'});
const r2 = v => Math.round((+v || 0) * 100) / 100;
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
document.querySelector('.sg[data-p="facturas"]').addEventListener('click', () => { if (!$('fx-num').value) fxRellena(); });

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
  b.onclick = () => { document.querySelector('.tab[data-v="papeles"]').click(); document.querySelector('.sg[data-p="facturas"]').click(); fxRellena().then(() => { $('fx-mes').value = ym; $('fx-mes').dispatchEvent(new Event('change')); }); };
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
