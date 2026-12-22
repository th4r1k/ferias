/* app.js — estado, telas e janelas. Os dados estão em brincadeiras.js e os desenhos em figuras.js. */
(() => {
'use strict';
const $ = id => document.getElementById(id), qa = (s, e = document) => [...e.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const APP = window.FERIAS_APP || null;   // só existe na versão instalada no celular (casca.js)
const POR = Object.assign(Object.create(null), Object.fromEntries(BRINCADEIRAS.map(b => [b.id, b])));
const tem = (b, t) => b.e.split(' ').includes(t);
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/* ---------- datas (sempre no fuso do aparelho) ---------- */
const z2 = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + z2(d.getMonth() + 1) + '-' + z2(d.getDate());
const data = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
const soma = (s, n) => { const d = data(s); d.setDate(d.getDate() + n); return iso(d); };
const dif = (a, b) => Math.round((data(b) - data(a)) / 864e5);
const diaDe = t => iso(new Date(t - 108e5));   // o dia da família vira às 3 da manhã, não à meia-noite
const hoje = () => diaDe(Date.now());
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const SEM = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const curta = s => { const d = data(s); return d.getDate() + '/' + (d.getMonth() + 1); };
const longa = s => { const d = data(s); return SEM[d.getDay()] + ', ' + d.getDate() + ' de ' + MES[d.getMonth()]; };
const hora = h => { const m = Math.round(((h % 24 + 24) % 24) * 60); return Math.floor(m / 60) + 'h' + (m % 60 ? z2(m % 60) : ''); };
const horaDe = t => { const d = new Date(t); return d.getHours() + 'h' + z2(d.getMinutes()); };

/* ---------- estado ----------
   R guarda cada resposta como { v: valor, u: quando mudou }. Vale a mais recente, então dois aparelhos podem marcar coisas
   diferentes sem um apagar o outro. Fica no aparelho e, quando possível, no banco do artefato, coleção "familia".
   Chaves: cfg:… ajustes, ck:… caixinhas, pl:data:0|1 troca no plano, fe:… brincadeira feita, pe:… penico, nc:data noite sem chupeta. */
const KEY = 'ferias-v2', ANTIGA = 'ferias-2-anos-e-meio';
const ls = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
const guardado = ls.get(KEY) || {};
let R = guardado.r || {}, sujo = new Set(guardado.s || []);
if (!guardado.r) {   // marcações da primeira versão desta página
  const v = ls.get(ANTIGA) || {};
  for (const k in v) if (v[k]) { const c = k.startsWith('f-') ? 'fe:antes-' + k.slice(2) : 'ck:' + k; R[c] = { v: k.startsWith('f-') ? { a: k.slice(2), d: '', r: '', n: '' } : 1, u: 1 }; sujo.add(c); }
}
/* o que chega do banco pode ter sido escrito por outra pessoa: só entra o que tem a forma esperada */
const DIA = /^\d{4}-\d\d-\d\d$/;
function valida(k, v) {
  if (v === null) return true; const tx = x => typeof x === 'string' && x.length <= 600;
  if (/^cfg:(nome|g|foco)$/.test(k)) return tx(v); if (/^cfg:(ini|volta)$/.test(k)) return DIA.test(v); if (k === 'cfg:acorda') return typeof v === 'number' && v >= 4 && v <= 12; if (k === 'cfg:ok' || /^ck:[\w-]+$/.test(k)) return v === 0 || v === 1;
  if (/^pl:\d{4}-\d\d-\d\d:[01]$/.test(k)) return !!POR[v]; if (/^nc:\d{4}-\d\d-\d\d$/.test(k)) return v === 0 || v === 1;
  if (/^fe:[\w-]+$/.test(k)) return !!v && !!POR[v.a] && (v.d === '' || DIA.test(v.d)) && ['', 'adorou', 'gostou', 'naoquis'].includes(v.r) && tx(v.n);
  return /^pe:\w+$/.test(k) && !!v && typeof v.t === 'number' && ['x', 'c', 'e'].includes(v.q);
}
const ler = (k, d) => R[k] && R[k].v !== null && R[k].v !== undefined ? R[k].v : d;
const grava = () => { ls.set(KEY, { r: R, s: [...sujo] }); if (APP) APP.gravou(R); };
function por(k, v) { R[k] = { v, u: Math.max(Date.now(), (R[k] ? R[k].u : 0) + 1) }; sujo.add(k); grava(); clearTimeout(tEnvia); tEnvia = setTimeout(envia, 1200); }
/* junta marcações vindas de fora (outra janela, segunda cópia, arquivo): vale a mais recente de cada chave.
   Com volta = true, se aqui não houver nada marcado, a cópia entra inteira, mesmo depois de um "apagar tudo". */
function junta(r, volta) {
  const nada = volta && !Object.keys(R).some(k => !k.startsWith('cfg:') && R[k].v !== null); let n = 0, mudou = false;
  for (const k of Object.keys(r || {})) {
    const x = r[k]; if (!x || typeof x.u !== 'number' || x.v === undefined || !valida(k, x.v)) continue;
    if (nada ? x.v === null : R[k] && x.u <= R[k].u) continue;
    R[k] = { v: x.v, u: nada ? Math.max(Date.now(), (R[k] ? R[k].u : 0) + 1) : Math.min(x.u, Date.now() + 864e5) }; sujo.add(k); mudou = true; if (x.v !== null) n++;
  }
  if (mudou) { grava(); mostraTudo(); clearTimeout(tEnvia); tEnvia = setTimeout(envia, 1200); }
  return n;
}
function mostraTudo() { conta(); genero(); for (const c of qa('input[data-k]')) c.checked = !!ler('ck:' + c.dataset.k, 0); if (!document.querySelector('dialog[open]') && !digitando()) desenha(); }
const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

let banco = null, pronto = false, enviando = false, tEnvia = 0, modo = 'aparelho'; const existe = new Set();
const docDe = k => /^(fe|pe):/.test(k) ? 'diario' + (parseInt(k.split(/[:-]/)[1], 36) > 1.7e12 ? '-' + iso(new Date(parseInt(k.slice(3, 11), 36))).slice(0, 7) : '') : 'geral';
async function envia() {
  if (!banco || !pronto || enviando || !sujo.size) return;
  enviando = true; const lote = {}; for (const k of sujo) (lote[docDe(k)] = lote[docDe(k)] || {})[k] = JSON.parse(JSON.stringify(R[k]));
  try {
    for (const d in lote) {
      const ref = banco.doc('familia/' + d), corpo = { r: lote[d] };
      if (existe.has(d)) await ref.update(corpo); else { await ref.set(corpo); existe.add(d); }
      for (const k in lote[d]) if (R[k].u === lote[d][k].u) sujo.delete(k);
    }
    modo = 'conta';
  } catch (e) { modo = 'aparelho'; if (e && (e.code === 'invalid_argument' || e.code === 'revoked' || e.code === 'not_granted')) banco = null; }
  enviando = false; grava(); pintaModo(); if (banco && sujo.size) { clearTimeout(tEnvia); tEnvia = setTimeout(envia, 9000); }
}
async function liga() {
  try {
    if (!window.claude || !window.claude.use) return; const db = await window.claude.use('db'); if (!db) return; banco = db;
    db.collection('familia').onSnapshot(q => {
      let mudou = false; const la = {};
      for (const s of q.docs) { existe.add(s.id); const r = (s.data() || {}).r || {}; for (const k in r) { if (!r[k] || typeof r[k].u !== 'number' || !valida(k, r[k].v)) continue; la[k] = r[k].u; if (!R[k] || r[k].u > R[k].u) { R[k] = JSON.parse(JSON.stringify(r[k])); sujo.delete(k); mudou = true; } } }
      if (!q.metadata.fromCache) { for (const k in R) if (!la[k] || la[k] < R[k].u) sujo.add(k); if (!pronto) { pronto = true; modo = 'conta'; pintaModo(); } if (sujo.size) { clearTimeout(tEnvia); tEnvia = setTimeout(envia, 600); } }
      if (mudou) { grava(); conta(); if (!document.querySelector('dialog[open]') && !digitando()) desenha(); }
    }, () => { banco = null; modo = 'aparelho'; pintaModo(); });
  } catch (e) { banco = null; }
}
const digitando = () => { const a = document.activeElement; return !!a && /^(TEXTAREA|INPUT)$/.test(a.tagName) && a.type !== 'checkbox'; };
const pintaModo = () => { for (const e of qa('.modo')) e.textContent = modo === 'conta' ? 'Salvo na sua conta. Aparece igual no celular e no computador, e para quem você convidar com permissão de editar.' : APP ? APP.onde() : 'Salvo só neste aparelho.'; };

/* ---------- ajustes da família ---------- */
const cfg = { get nome() { return ler('cfg:nome', ''); }, get g() { return ler('cfg:g', 'f'); }, get ini() { return ler('cfg:ini', '2026-12-21'); }, get volta() { return ler('cfg:volta', '2027-02-01'); }, get acorda() { return ler('cfg:acorda', 7); }, get foco() { return ler('cfg:foco', ''); } };
const MASC = { ela: 'ele', dela: 'dele', nela: 'nele', sozinha: 'sozinho', descalça: 'descalço', empurrada: 'empurrado', sentada: 'sentado', deitada: 'deitado', parada: 'parado', vestida: 'vestido', acordada: 'acordado', seca: 'seco', segura: 'seguro', exausta: 'exausto' };
const flexao = w => { if (cfg.g !== 'm') return w; const r = MASC[w.toLowerCase()] || w; return w[0] === w[0].toLowerCase() ? r : r[0].toUpperCase() + r.slice(1); };
const g = t => t.replace(/~(\p{L}+)/gu, (m, w) => flexao(w)).replace(/\{([^|{}]*)\|([^{}]*)\}/g, (m, f, h) => cfg.g === 'm' ? h : f);
const nomeOu = v => cfg.nome || v;

/* ---------- desenhos ---------- */
const borda = s => s.replace(/ fill="(?!none)[^"]*"/g, ' fill="#fff"').replace(/ stroke="[^"]*"/g, '').replace(/ stroke-width="([\d.]+)"/g, (m, w) => ` stroke-width="${+w + 8}"`);
const svg = (s, vb) => `<svg class="fig" viewBox="${vb}" aria-hidden="true"><g stroke-linecap="round" stroke-linejoin="round"><g stroke="#fff" stroke-width="8">${borda(s)}</g>${s}</g></svg>`;
const sombra = id => `<svg class="fig" viewBox="-4 -4 128 98" aria-hidden="true"><g stroke="var(--k)" stroke-width="8" stroke-linecap="round" stroke-linejoin="round">${borda(FIGURAS[id]).replace(/#fff/g, 'var(--k)')}</g></svg>`;   // figurinha que falta colar
const fig = id => svg(FIGURAS[id], '-4 -4 128 98'), icone = id => svg(ICONES[id], '-7 -7 110 110');
const ESTRELA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#f2a900" d="M12 1.8 15 8.6l7.4.7-5.6 4.9 1.7 7.3L12 17.6l-6.5 3.9 1.7-7.3L1.6 9.3 9 8.6Z"/></svg>';
const selo = id => vezes[id] ? `<span class="selo">${ESTRELA}</span>` : '';

/* ---------- plano ---------- */
let feitas = [], vezes = {}, gosto = {};
function conta() {
  feitas = Object.keys(R).filter(k => k.startsWith('fe:') && R[k].v && POR[R[k].v.a]).map(k => ({ k, ...R[k].v })).sort((a, b) => (b.d || '').localeCompare(a.d || '') || b.k.localeCompare(a.k));
  vezes = {}; gosto = {}; for (const f of feitas) { vezes[f.a] = (vezes[f.a] || 0) + 1; if (f.r && !gosto[f.a]) gosto[f.a] = f.r; }
}
const semente = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
function bis(d, n) {   // dias fora das seis semanas: primeiro as preferidas, depois um rodízio
  const p = BRINCADEIRAS.filter(b => gosto[b.id] !== 'naoquis' && (n ? tem(b, 'calma') : tem(b, 'energia'))), q = p.filter(b => gosto[b.id] === 'adorou'), l = q.length > 3 ? q : p;
  return l[(semente(d) + n * 13) % l.length].id;
}
function calendario() {
  const dias = Math.max(1, dif(cfg.ini, cfg.volta)), cheias = Math.floor(dias / 7), resto = dias % 7, com = resto >= 4 ? cheias + 1 : Math.max(1, cheias);
  return { dias, sem: Math.ceil(dias / 7), tema: w => w >= com ? -1 : w === com - 1 && com > 1 ? 5 : w < 5 ? w : -1 };
}
function par(d) {
  const c = calendario(), i = dif(cfg.ini, d), t = i >= 0 && i < c.dias ? c.tema(Math.floor(i / 7)) : -1, base = t >= 0 ? SEMANAS[t].d[i % 7] : [bis(d, 0), bis(d, 1)];
  return [0, 1].map(n => { const x = ler('pl:' + d + ':' + n, ''); return POR[x] ? x : base[n]; });
}
const feitaEm = (id, d) => feitas.some(f => f.a === id && f.d === d);

/* ---------- peças ---------- */
const lugar = b => tem(b, 'viagem') && !tem(b, 'dentro') ? 'no carro' : tem(b, 'dentro') && tem(b, 'fora') ? 'dentro ou fora' : tem(b, 'fora') ? 'ao ar livre' : 'dentro de casa';
const bagunca = b => tem(b, 'molha') ? 'molha' : tem(b, 'suja') ? 'suja um pouco' : 'sem bagunça';
const tile = b => `<button type="button" class="tile ${b.a}" data-f="${b.id}"><span class="q">${fig(b.id)}${selo(b.id)}</span><b>${esc(b.n)}</b><small>${b.t} min, ${lugar(b)}</small></button>`;
const mini = (id, sub = '', ex = '') => `<button type="button" class="mini ${POR[id].a}" data-f="${id}"${ex}><span class="q">${fig(id)}${selo(id)}</span><span>${esc(POR[id].n)}${sub ? `<small>${sub}</small>` : ''}</span></button>`;

/* ---------- tela Hoje ---------- */
const RUA = {
  alto: { vb: '0 0 360 548', w: 360, h: 548, d: 'M-60 100H296a62 62 0 0 1 0 124H64a65 65 0 0 0 0 130H296a65 65 0 0 1 0 130H-60', p: { cafe: [78, 108], manha: [246, 96], almoco: [256, 234], soneca: [112, 230], tarde: [112, 364], rua: [298, 364], banho: [270, 497], jantar: [164, 497], noite: [58, 497] },
    c: { cafe: [20, 100, 90], manha: [137, 100, 90], almoco: [320, 223, -90], soneca: [172, 224, -90], tarde: [230, 354, 90], rua: [238, 354, 90], banho: [331, 482, -90], jantar: [217, 484, -90], noite: [111, 484, -90] } },
  largo: { vb: '0 0 1000 384', w: 1000, h: 384, d: 'M-900 118H820a100 100 0 0 1 0 200H-900', p: { cafe: [110, 110], manha: [300, 118], almoco: [520, 110], soneca: [668, 110], tarde: [850, 216], rua: [606, 312], banho: [448, 312], jantar: [292, 312], noite: [130, 312] },
    c: { cafe: [34, 118, 90], manha: [456, 118, 90], almoco: [452, 118, 90], soneca: [594, 118, 90], tarde: [702, 318, -90], rua: [680, 318, -90], banho: [528, 318, -90], jantar: [370, 318, -90], noite: [212, 318, -90] } }
};
let foco = null, ctx = new Set(), fila = [], ideia = null;
const agoraH = () => { const d = new Date(), h = d.getHours() + d.getMinutes() / 60 - cfg.acorda; return h < -3 ? h + 24 : h; };
function momentoAgora() { const h = agoraH(); if (h < 0) return MOMENTOS[0]; let m = MOMENTOS[0]; for (const x of MOMENTOS) if (h >= x.h) m = x; return m; }
const dormindo = () => agoraH() >= 13.5;
function estrada() {
  const e = $('dia'), largo = e.parentElement.clientWidth >= 620, l = RUA[largo ? 'largo' : 'alto'], ag = momentoAgora(), h = hoje(), pr = par(h), pc = (v, t) => (v / t * 100).toFixed(2) + '%';
  e.dataset.l = largo ? 'largo' : 'alto'; const sel = foco || ag.id;
  let o = `<svg viewBox="${l.vb}" aria-hidden="true" preserveAspectRatio="none"><g fill="none"><path d="${l.d}" transform="translate(3 6)" stroke="var(--ys)" stroke-width="${largo ? 58 : 46}"/><path d="${l.d}" stroke="var(--road)" stroke-width="${largo ? 56 : 44}"/><path d="${l.d}" stroke="var(--dash)" stroke-width="${largo ? 4 : 3.2}" stroke-dasharray="${largo ? '17 14' : '13 11'}"/></g></svg>`;
  for (const m of MOMENTOS) {
    const [x, y] = l.p[m.id], st = `left:${pc(x, l.w)};top:${pc(y, l.h)}`, t = hora(cfg.acorda + m.h);
    if (m.g !== undefined) { const b = POR[pr[m.g]], ok = feitaEm(b.id, h); o += `<button type="button" class="parada ${b.a}${ag.id === m.id ? ' agora' : ''}" data-f="${b.id}" data-dia="${h}" data-n="${m.g}" style="${st}" aria-label="${t}, ${esc(b.n)}${ok ? ', feita' : ''}">${fig(b.id)}<b>${esc(b.n)}</b><i>${t}</i>${ok ? `<span class="selo">${ESTRELA}</span>` : ''}</button>`; }
    else o += `<button type="button" class="ponto" data-m="${m.id}" aria-pressed="${sel === m.id}" style="${st}">${icone(m.i)}<span>${m.n === 'Café da manhã' ? 'Café' : m.n === 'Hora de dormir' ? 'Dormir' : m.n}</span></button>`;
  }
  const [cx, cy, cr] = l.c[ag.id]; o += `<span class="carrinho" style="left:${pc(cx, l.w)};top:${pc(cy, l.h)};--r:${cr}deg">${svg(ICONES.carrinho, '-5 -3 58 82')}</span>`;
  e.innerHTML = o;
}
function cartaoMomento() {
  const ag = momentoAgora(), m = MOMENTOS.find(x => x.id === (foco || ag.id)), eh = m.id === ag.id && !dormindo(), e = $('momento'), h = hoje();
  const noite = dormindo() && !foco, pr = par(h), falta = pr.filter(x => !feitaEm(x, h));
  let ex = ''; if (m.pe && cfg.foco === 'penico') ex += ' É uma das horas de convidar para o penico.'; if (m.ch && cfg.foco === 'chupeta') ex += ' Enquanto ainda existir, a chupeta só aparece aqui.';
  if (noite) {
    e.innerHTML = `<div>${icone('noite')}<h2><small>${g('Depois que ~ela dormiu')}</small>Como foi hoje?</h2></div><p>${falta.length ? 'Fizeram alguma destas? Toque para colar a figurinha no álbum.' : 'As duas de hoje já estão no álbum. Que tal anotar a frase do dia?'}</p><div class="tres-mini">${pr.map(x => mini(x, feitaEm(x, h) ? 'feita hoje' : 'marcar', ` data-dia="${h}"`)).join('')}</div>`;
    return;
  }
  const s = (m.g !== undefined ? [pr[m.g], ...m.s] : m.s).filter((x, i, a) => a.indexOf(x) === i && gosto[x] !== 'naoquis'); const gira = semente(h) % Math.max(1, s.length - 2), tres = m.g !== undefined ? s.slice(0, 3) : [...s.slice(gira), ...s.slice(0, gira)].slice(0, 3);
  e.innerHTML = `<div>${icone(m.i)}<h2><small>${eh ? 'Agora, ' + horaDe(Date.now()) : 'Por volta das ' + hora(cfg.acorda + m.h)}</small>${m.n}</h2></div><p>${g(m.t + ex)}</p><div class="tres-mini">${tres.map(x => mini(x, POR[x].t + ' min', ` data-dia="${h}"`)).join('')}</div>`;
}
const CTX = [['chuva', 'Está chovendo', b => tem(b, 'dentro')], ['calor', 'Muito calor', b => tem(b, 'calor')], ['fora', 'Quintal ou rua', b => tem(b, 'fora')], ['energia', 'Energia sobrando', b => tem(b, 'energia')], ['calma', 'Hora de acalmar', b => tem(b, 'calma')], ['sofa', 'Adulto no sofá', b => tem(b, 'sofa')], ['cinco', 'Só 5 minutos', b => b.t <= 5], ['sem', 'Sem material', b => tem(b, 'sem')], ['viagem', 'No carro ou na fila', b => tem(b, 'viagem')], ['limpa', 'Sem bagunça', b => tem(b, 'limpa')], ['penico', 'Ajuda no penico', b => tem(b, 'penico')], ['chupeta', 'Ajuda na chupeta', b => tem(b, 'chupeta')]];
const passa = (b, s) => [...s].every(c => CTX.find(x => x[0] === c)[2](b));
function novaFila() {
  const h = agoraH(), pr = par(hoje()); let l = BRINCADEIRAS.filter(b => passa(b, ctx) && !b.v && gosto[b.id] !== 'naoquis' && !pr.includes(b.id));   // b.v precisa de preparo na véspera: não serve para agora
  if (!ctx.size) { const q = h >= 10.5 || h < 0 ? b => tem(b, 'calma') && (tem(b, 'noite') || tem(b, 'limpa')) && tem(b, 'dentro') : h < 4 ? b => tem(b, 'energia') || tem(b, 'fora') : h < 9 ? b => tem(b, 'dentro') : b => tem(b, 'fora') || tem(b, 'calor') || tem(b, 'energia'); l = l.filter(q); }
  if (!l.length) l = BRINCADEIRAS.filter(b => passa(b, ctx));
  fila = l.map(b => [Math.random() + (vezes[b.id] ? .5 : 0) - (gosto[b.id] === 'adorou' ? .45 : 0), b.id]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
}
function proxima() { if (!fila.length) novaFila(); return fila.shift() || ''; }
function pintaIdeia(nova) {
  if (nova || !ideia) ideia = proxima(); const e = $('ideia');
  if (!ideia) { e.innerHTML = '<p class="vazio">Nenhuma brincadeira junta tudo isso. Tire uma das opções acima e a ideia aparece.</p>'; return; }
  const b = POR[ideia]; e.innerHTML = `<button type="button" class="q ${b.a}" data-f="${b.id}" aria-label="Abrir ${esc(b.n)}">${fig(b.id)}</button><div><h3>${esc(b.n)}</h3><p>${ponto(g(b.r))}</p><p class="meta">${b.t} min, ${lugar(b)}, ${bagunca(b)}</p><div class="acoes" style="margin-top:14px"><button type="button" class="bt" data-f="${b.id}">Ver como faz</button><button type="button" class="bt dois" id="troca">Outra</button><button type="button" class="bt dois" id="escolhe">${g('~Ela escolhe')}</button></div></div>`;
}
const chipsDe = (l, s) => l.map(c => `<button type="button" data-c="${c[0]}" aria-pressed="${s.has(c[0])}">${c[1]}</button>`).join('');
const etapa = (p, n) => { let i = 0; while (i < n && ler('ck:' + p + '-' + (i + 1), 0)) i++; return i; };
function temaDe(d) { const c = calendario(), i = dif(cfg.ini, d); return i < 0 || i >= c.dias ? -1 : c.tema(Math.floor(i / 7)); }
function pintaFoco() {
  const e = $('foco'), f = cfg.foco, t = temaDe(hoje());
  if (!f) {
    e.innerHTML = g(`<h2>Penico ou chupeta: um de cada vez</h2><p>Escolha o que vocês vão trabalhar nestas férias. O plano e os lembretes se ajustam.</p><div class="escolhas"><button type="button" data-foco="penico">${icone('penico')}<span><b>Penico primeiro</b><small>~Ela já fica ~seca por 2 horas, avisa ou se interessa pelo banheiro.</small></span></button><button type="button" data-foco="chupeta">${icone('chupeta')}<span><b>Chupeta primeiro</b><small>Quase nenhum sinal de prontidão para o penico ainda.</small></span></button><button type="button" data-foco="nada">${icone('blocos')}<span><b>Só brincar, por enquanto</b><small>Irmão chegando, mudança, doença ou escola nova.</small></span></button></div><p>Em dúvida? <a href="#escolher">Veja como decidir</a>. A ordem é sugestão deste guia: as fontes não dizem qual vem primeiro.</p>`); return;
  }
  if (f === 'nada') { e.innerHTML = '<h2>Só brincar, por enquanto</h2><p>Durmam bem, brinquem e retomem penico ou chupeta quando a casa acalmar. Esperar algumas semanas não faz mal.</p><div class="acoes"><button type="button" class="bt tres" data-foco="">Mudar a escolha</button></div>'; return; }
  const pen = f === 'penico', n = pen ? 7 : 4, k = etapa(pen ? 'b' : 'c', n), cap = pen ? '#banheiro' : '#chupeta', pas = qa('#g-' + cap.slice(1) + ' .passos h4')[k];
  let o = `<h2>${pen ? 'Penico' : 'Chupeta'}: ${k < n ? 'etapa ' + (k + 1) + ' de ' + n : 'todas as etapas feitas'}</h2>`;
  if (k < n && pas) o += `<p><strong>${esc(pas.textContent)}.</strong> ${t >= 0 ? 'Nesta semana do plano: ' + g(SEMANAS[t][f])[0].toLowerCase() + g(SEMANAS[t][f]).slice(1) : ''} <a href="${cap}">Ver a etapa</a></p>`;
  if (pen) o += `<div class="trio" role="group" aria-label="Registrar no penico">${TRES_PE}</div><p class="meta">${convite()}</p>`;
  else { const on = soma(hoje(), -1), v = ler('nc:' + on, null); o += `<p>Como foi a noite de ${SEM[data(on).getDay()]} para hoje?</p><div class="acoes"><button type="button" class="bt${v === 1 ? '' : ' dois'}" data-nc="1">Dormiu sem chupeta</button><button type="button" class="bt${v === 0 ? '' : ' dois'}" data-nc="0">Usou</button></div><p class="meta">${seguidas()}</p>`; }
  e.innerHTML = o + `<div class="acoes"><a class="bt tres" href="${pen ? '#diario-penico' : '#diario-noites'}">Ver o registro</a><button type="button" class="bt tres" data-foco="">Mudar a escolha</button></div>`;
}
const TRES_PE = [['x', 'xixi', 'Xixi no penico'], ['c', 'coco', 'Cocô no penico'], ['e', 'escapou', 'Escapou']].map(p => `<button type="button" data-pe="${p[0]}">${icone(p[1])}${p[2]}</button>`).join('');
const penicos = () => Object.keys(R).filter(k => k.startsWith('pe:') && R[k].v && R[k].v.t).map(k => ({ k, ...R[k].v })).sort((a, b) => a.t - b.t);
function convite() {
  const l = penicos(), u = l[l.length - 1]; if (!u || diaDe(u.t) !== hoje()) return 'Toque quando acontecer. A hora fica guardada, e dá para corrigir no Diário.';
  const pr = u.t + 72e5, dorme = t => { const d = new Date(t); return ((d.getHours() + d.getMinutes() / 60 - cfg.acorda) % 24 + 24) % 24 >= 13; };
  if (dorme(Date.now()) || dorme(pr)) return `Último registro às ${horaDe(u.t)}. Próximo convite ao acordar, por volta das ${hora(cfg.acorda)}.`;
  return `Último registro às ${horaDe(u.t)}. ${pr > Date.now() ? 'Próximo convite por volta das ' + horaDe(pr) + '.' : 'Já faz mais de duas horas: bom momento para convidar.'}`;
}
function seguidas() { let n = 0, d = soma(hoje(), -1); while (ler('nc:' + d, null) === 1) { n++; d = soma(d, -1); } return n > 1 ? n + ' noites seguidas sem chupeta.' : n === 1 ? 'Uma noite sem chupeta. Repitam a mesma frase hoje.' : 'Toque na resposta de manhã. O calendário das noites fica no Diário.'; }
function telaHoje() {
  const h = hoje(), c = calendario(), i = dif(cfg.ini, h), t = temaDe(h), w = Math.floor(i / 7), falta = dif(h, cfg.volta);
  $('h-dia').textContent = mai(SEM[data(h).getDay()]) + ', ' + curta(h);
  $('h-sub').textContent = i < 0 ? `${i === -1 ? 'Falta 1 dia' : 'Faltam ' + -i + ' dias'} para as férias. Já dá para brincar.` : i >= c.dias ? 'As férias acabaram, a brincadeira não. Aqui vão as preferidas.' : `Dia ${i + 1} de ${c.dias}. Semana ${w + 1}: ${t >= 0 ? SEMANAS[t].n.toLowerCase() : 'bis das preferidas'}` + (falta <= 7 ? '. A escola volta em ' + falta + (falta === 1 ? ' dia.' : ' dias.') : '.');
  estrada(); cartaoMomento(); $('chips-hoje').innerHTML = chipsDe(CTX.slice(0, 10), ctx); if (!ideia) pintaIdeia(); else pintaIdeia(false);
  const am = soma(h, 1), pa = par(am), v = pa.map(x => POR[x].v).filter(Boolean);
  $('amanha').innerHTML = `<h2>Amanhã</h2>${v.length ? `<p class="aviso-v">${icone('relogio')}<span><strong>Deixe pronto hoje:</strong> ${g(v.join(' '))[0].toLowerCase() + g(v.join(' ')).slice(1)}</span></p>` : '<p>Nada para preparar de véspera.</p>'}<div class="dupla">${pa.map((x, n) => { const b = POR[x]; return `<button type="button" class="tile ${b.a}" data-f="${x}" data-dia="${am}" data-n="${n}"><span class="q">${fig(x)}${selo(x)}</span><b>${esc(b.n)}</b><small>${n ? 'À tarde' : 'De manhã'}, ${b.t} min</small></button>`; }).join('')}</div>`;
  pintaFoco(); $('dica').textContent = g(DICAS[((i % DICAS.length) + DICAS.length) % DICAS.length]); $('comeco').hidden = !!ler('cfg:ok', 0); $('wa-dia').href = 'https://wa.me/?text=' + encodeURIComponent(textoDia(h));
}

/* ---------- tela Brincar ---------- */
let area = '', fil = new Set(), busca = '';
const textoDe = Object.fromEntries(BRINCADEIRAS.map(b => [b.id, norm([b.n, b.r, b.m.join(' '), b.g, b.p.join(' ')].join(' ').replace(/~/g, ''))]));
function filtradas() { const q = norm(busca.trim()).split(/\s+/).filter(Boolean); return BRINCADEIRAS.filter(b => (!area || b.a === area) && passa(b, fil) && q.every(p => textoDe[b.id].includes(p))); }
function lista() {
  const l = filtradas(), n = l.length; $('conta').textContent = n === 1 ? '1 brincadeira' : n + ' brincadeiras'; $('sorteia').disabled = !n; $('limpa').hidden = !area && !fil.size && !busca.trim();
  $('lista-brincar').innerHTML = n ? Object.keys(AREAS).map(a => { const x = l.filter(b => b.a === a); return x.length ? `<section class="grupo ${a}"><h2><i></i>${AREAS[a].n}</h2><p>${g(AREAS[a].t)}</p><div class="grade">${x.map(tile).join('')}</div></section>` : ''; }).join('') : '<p class="vazio" style="margin-top:22px">Nada com essa combinação. Tire um filtro ou procure por um material, como “caixa” ou “água”.</p>';
}
function telaBrincar() {
  $('chips-area').innerHTML = Object.keys(AREAS).map(a => `<button type="button" class="${a}" data-a="${a}" aria-pressed="${area === a}"><i></i>${AREAS[a].n}</button>`).join('');
  $('chips-fil').innerHTML = chipsDe(CTX, fil); lista();
}

/* ---------- tela Plano ---------- */
let abertas = null;
const slug = s => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
function diasDa(w) { const c = calendario(); return Array.from({ length: 7 }, (_, k) => w * 7 + k).filter(i => i < c.dias).map(i => soma(cfg.ini, i)); }
const materiais = ds => [...new Set(ds.flatMap(d => par(d)).flatMap(x => POR[x].m))].map(g).sort((a, b) => norm(a).replace(/^[\d\s]+/, '').localeCompare(norm(b).replace(/^[\d\s]+/, '')));
function telaPlano() {
  const c = calendario(), h = hoje(), i = dif(cfg.ini, h), wa = Math.min(c.sem - 1, Math.max(0, Math.floor(i / 7))); if (!abertas) abertas = new Set([wa]);
  const todas = Array.from({ length: c.dias }, (_, k) => soma(cfg.ini, k)).flatMap(d => par(d)), unicas = new Set(todas), ok = [...unicas].filter(x => vezes[x]).length;
  $('p-sub').textContent = `De ${curta(cfg.ini)} a ${curta(soma(cfg.volta, -1))}: ${c.dias} dias, duas brincadeiras por dia. Uma por dia também está ótimo.`;
  $('p-barra').firstElementChild.style.width = (ok / unicas.size * 100) + '%'; $('p-conta').textContent = `${ok} de ${unicas.size} do plano já feitas`;
  $('semanas').innerHTML = Array.from({ length: c.sem }, (_, w) => {
    const t = c.tema(w), s = t >= 0 ? SEMANAS[t] : { n: 'Bis das preferidas', c: '#17359b', i: 'album' }, ds = diasDa(w), f = cfg.foco;
    const linhas = ds.map(d => { const x = data(d), p = par(d); return `<div class="ld${d === h ? ' hoje' : ''}"><span>${SEM[x.getDay()].slice(0, 3)}<b>${x.getDate()}</b></span>${p.map((a, n) => mini(a, '', ` data-dia="${d}" data-n="${n}"`)).join('')}</div>`; }).join('');
    const rota = t >= 0 && (f === 'penico' || f === 'chupeta') ? `<p class="rota">${icone(f)}<span><strong>${f === 'penico' ? 'Penico' : 'Chupeta'}:</strong> ${g(s[f])}</span></p>` : '';
    const vs = ds.flatMap(d => par(d).filter(x => POR[x].v).map(x => `<li><strong>${SEM[data(soma(d, -1)).getDay()]}:</strong> ${g(POR[x].v)[0].toLowerCase() + g(POR[x].v).slice(1)}</li>`)).join('');
    const ms = materiais(ds);
    return `<details class="sem" data-w="${w}" style="--cs:${s.c}"${abertas.has(w) ? ' open' : ''}><summary>${fig(s.i)}<div><h2>${s.n}</h2><p>Semana ${w + 1}, ${curta(ds[0])} a ${curta(ds[ds.length - 1])}</p></div></summary><div class="linhas">${linhas}</div><div class="semf">${rota}${vs ? `<div><h3>Preparar na véspera</h3><ul class="lista" style="margin-top:8px">${vs}</ul></div>` : ''}<details><summary>Material da semana</summary><div class="mats">${ms.map(m => `<label class="ck"><input type="checkbox" data-k="w${w}-${slug(m)}"${ler('ck:w' + w + '-' + slug(m), 0) ? ' checked' : ''}><span>${esc(m)}</span></label>`).join('')}</div></details><div class="acoes"><button type="button" class="bt dois" data-copia="${w}">Copiar a semana</button></div></div></details>`;
  }).join('');
}
function textoSemana(w) {
  const t = calendario().tema(w), ds = diasDa(w);
  return `*Semana ${w + 1}: ${t >= 0 ? SEMANAS[t].n : 'bis das preferidas'}*\n\n` + ds.map(d => { const p = par(d); return `${SEM[data(d).getDay()]} ${curta(d)}: ${POR[p[0]].n} / ${POR[p[1]].n}`; }).join('\n') + `\n\nMaterial: ${materiais(ds).join(', ')}.`;
}
function textoDia(d) {
  const p = par(d), fones = 'SAMU 192, Bombeiros 193, Disque-Intoxicação 0800 722 6001';
  let o = `*${longa(d)[0].toUpperCase() + longa(d).slice(1)}*${cfg.nome ? ' com ' + cfg.nome : ''}\n`;
  p.forEach((x, n) => { o += '\n' + textoFicha(POR[x], n ? 'À tarde' : 'De manhã') + '\n'; });
  if (cfg.foco === 'penico') o += '\nPenico: convidar ao acordar, depois das refeições, antes do banho e de dormir. Escapou? Trocar sem bronca.\n';
  if (cfg.foco === 'chupeta') o += '\nChupeta: só na cama, enquanto ainda existir. De dia, colo, água ou o bichinho.\n';
  return o + `\nSoneca por volta das ${hora(cfg.acorda + 5.5)}, dormir às ${hora(cfg.acorda + 13)}.\nEmergência: ${fones}.`;
}
function textoFicha(b, quando) { return `*${quando ? quando + ': ' : ''}${b.n}* (${b.t} min)\n${b.m.length ? 'Material: ' + b.m.map(g).join(', ') + '.\n' : ''}${b.p.map((x, i) => (i + 1) + '. ' + g(x)).join('\n')}${b.c ? '\nCuidado: ' + g(b.c) : ''}`; }

/* ---------- tela Guia ---------- */
const CAPS = qa('.cap').map(e => e.id.slice(2));
function historias() {
  const n = cfg.nome ? esc(cfg.nome) : ''; const troca = t => esc(t).replace(/@/g, (m, i, s) => n || (i === 0 || /[.!?”]\s*$/.test(s.slice(0, i)) ? 'Você' : 'você'));
  $('lista-historias').innerHTML = HISTORIAS.map(h => `<section class="hist"><h3>${h.n}</h3><p class="meta">${h.q}</p><blockquote>${troca(h.t)}</blockquote><button type="button" class="bt tres" data-f="${h.a}" style="padding-inline:0">Combina com ${esc(POR[h.a].n)}</button></section>`).join('');
  $('lista-versos').innerHTML = `<div class="versos">${VERSOS.map(v => `<section><h4>${v.n}</h4><p>${v.t.join('<br>')}</p></section>`).join('')}</div>`;
}
function modelo() { $('modelo-dia').innerHTML = '<ol class="mod">' + MODELO.map(m => `<li><b>${hora(cfg.acorda + m[0])}</b><span>${g(m[1])}</span>${m[2] ? `<i>${icone(m[2])}${m[2]}</i>` : ''}</li>`).join('') + '</ol><p class="av">Onde aparece o penico é hora de convidar. Onde aparece a chupeta são os dois únicos momentos dela, enquanto ainda existir.</p>'; }
function marcos() {
  $('lista-marcos').innerHTML = MARCOS.map(m => `<h3>${m.n}</h3>` + m.l.map(([k, t, s]) => `<div class="mc"><input type="checkbox" id="${k}" data-k="${k}"${ler('ck:' + k, 0) ? ' checked' : ''}><label for="${k}">${t}</label><p>Treina com ${s.split(' ').map(x => `<a href="#${x}">${esc(POR[x].n)}</a>`).join(' ou ')}</p></div>`).join('')).join(''); contaMarcos();
}
function contaMarcos() { const l = MARCOS.flatMap(m => m.l), n = l.filter(x => ler('ck:' + x[0], 0)).length; $('r-marcos').textContent = n === 0 ? 'Nenhum marcado ainda. Observe uns dias antes de responder.' : n === l.length ? 'Os 15 marcos estão aí.' : n + ' de ' + l.length + ' marcos. ' + (n >= 11 ? 'Repare nos que faltam durante as brincadeiras.' : 'Se depois de observar por uns dias vários continuarem sem marca, converse com o pediatra.'); }
let objAberto = '';
function mapaBncc() {
  $('mapa-bncc').innerHTML = [['corpo', 'CG'], ['arte', 'TS'], ['fala', 'EF'], ['desc', 'ET'], ['eu', 'EO']].map(([a, c]) => `<div class="obj ${a}"><h4><i></i>${AREAS[a].bncc}</h4>${Object.keys(OBJETIVOS).filter(o => o.startsWith(c)).map(o => { const l = BRINCADEIRAS.filter(b => b.b.split(' ').includes(o)); return `<button type="button" data-o="${o}" aria-expanded="${objAberto === o}"><code>${o}</code><span>${OBJETIVOS[o]}</span><em>${l.length}</em></button>${objAberto === o ? `<div class="tres-mini">${l.map(b => mini(b.id)).join('')}</div>` : ''}`; }).join('')}</div>`).join('');
}
function sinais() {
  const s = qa('#lista-sinais input'), falta = s.filter(c => c.dataset.falta && !c.checked).map(c => g(c.dataset.falta)), n = 5 - falta.length, junta = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1];
  $('resultado').textContent = !s.some(c => c.checked) ? 'Marque o que já acontece em casa.' : n === 5 ? 'Os cinco sinais principais estão aí. Escolham uma semana tranquila e comecem pela etapa 1.' : n > 2 ? n + ' dos 5 sinais principais. Ainda falta ' + junta(falta) + '. Apresente o penico sem cobrança e volte a esta lista em duas ou três semanas.' : n + ' dos 5 sinais principais até aqui. Se for só isso, ainda é cedo: deixe o penico à vista, brinquem de levar o boneco e voltem a esta lista no mês que vem.';
}
function telaGuia(cap) {
  $('g-capas').hidden = !!cap; $('g-cap').hidden = !cap; for (const c of CAPS) $('g-' + c).hidden = c !== cap;
  if (!cap) { $('capas').innerHTML = qa('.cap').map(e => `<a href="#${e.id.slice(2)}"><span class="ic f-${e.dataset.c}">${icone(e.dataset.i)}</span><span><b>${e.dataset.n}</b><small>${g(e.dataset.r)}</small></span></a>`).join(''); return; }
  const e = $('g-' + cap), f = $('g-faixa'); f.className = 'band eva f-' + e.dataset.c; $('g-tit').textContent = e.dataset.n; $('g-ic').innerHTML = icone(e.dataset.i);
  const i = CAPS.indexOf(cap), pr = CAPS[(i + 1) % CAPS.length]; $('g-prox').href = '#' + pr; $('g-prox').textContent = 'Próximo: ' + $('g-' + pr).dataset.n;
  if (cap === 'rotina') modelo(); if (cap === 'historias') historias(); if (cap === 'marcos') marcos(); if (cap === 'aprender') mapaBncc(); if (cap === 'banheiro') sinais();
}
function genero() { for (const e of qa('.g')) { if (!e.dataset.fem) e.dataset.fem = e.textContent; e.textContent = flexao(e.dataset.fem); } }

/* ---------- tela Diário ---------- */
let mais = 6;
function telaDiario() {
  const un = Object.keys(vezes).length, h = hoje(), pr = par(h); $('d-conta').textContent = un === 0 ? 'Nenhuma figurinha colada ainda. As duas de hoje estão com borda dourada.' : un === 84 ? 'Álbum completo: 84 figurinhas!' : `${un} de 84 figurinhas coladas.`;
  $('d-barra').firstElementChild.style.width = un / 84 * 100 + '%';
  $('album').innerHTML = BRINCADEIRAS.map((b, i) => `<button type="button" class="${b.a}${vezes[b.id] ? ' ok' : pr.includes(b.id) ? ' hoje' : ''}" data-f="${b.id}" style="--r:${(semente(b.id) % 7) - 3}deg" aria-label="${esc(b.n)}${vezes[b.id] ? ', colada' : ', falta colar'}">${vezes[b.id] ? fig(b.id) : sombra(b.id) + `<i>${i + 1}</i>`}</button>`).join('');
  $('ultimas').innerHTML = feitas.length ? feitas.slice(0, mais).map(f => { const b = POR[f.a]; return `<div class="ent"><button type="button" class="q ${b.a}" data-f="${b.id}" aria-label="Abrir ${esc(b.n)}">${fig(b.id)}</button><div><b>${esc(b.n)}</b><p class="meta">${f.d ? longa(f.d) : 'marcada na versão anterior'}${f.r ? ', ' + { adorou: 'adorou', gostou: 'gostou', naoquis: 'não quis' }[f.r] : ''}</p>${f.n ? `<p class="fala-c">“${esc(f.n)}”</p>` : ''}<button type="button" class="bt tres" data-ed="${f.k}">${f.n ? 'Editar' : 'Anotar uma frase'}</button><button type="button" class="bt tres" data-ap="${f.k}">Apagar</button></div></div>`; }).join('') + (feitas.length > mais ? `<div class="acoes"><button type="button" class="bt dois" id="mais">Mostrar mais ${Math.min(10, feitas.length - mais)}</button></div>` : '') : '<p class="vazio">Quando vocês brincarem, abra a ficha e toque em “Fizemos!”. A figurinha vem para cá, com a data e a frase que você quiser guardar.</p>';
  const tot = Object.keys(AREAS).map(a => [a, feitas.filter(f => POR[f.a].a === a).length]), mx = Math.max(1, ...tot.map(t => t[1])), menos = [...tot].sort((a, b) => a[1] - b[1])[0];
  $('equilibrio').innerHTML = `<div class="cinco">${tot.map(([a, n]) => `<div class="${a}"><span style="height:auto;background:none">${AREAS[a].n}</span><span><i style="width:${n / mx * 100}%"></i></span><b>${n}</b></div>`).join('')}</div><p class="meta" style="margin-top:10px">${feitas.length < 5 ? 'Depois de cinco brincadeiras dá para ver o que anda faltando.' : `O que menos apareceu foi ${AREAS[menos[0]].n.toLowerCase()}. Não precisa ser igual: é só para variar.`}</p>`;
  pintaPenico(); pintaNoites();
}
function pintaPenico() {
  const l = penicos(), h = hoje(), ds = Array.from({ length: 7 }, (_, i) => soma(h, -i)), NM = { x: 'xixi', c: 'cocô', e: 'escape' }, por_ = d => l.filter(p => diaDe(p.t) === d);
  $('pen-conv').textContent = convite(); const x = t => { const d = new Date(t), v = (d.getHours() < 3 ? 24 : 0) + d.getHours() + d.getMinutes() / 60; return Math.max(1.5, Math.min(98.5, (v - 6) / 16 * 100)); };
  $('pen-graf').innerHTML = l.length ? `<div class="pen">${ds.map(d => { const p = por_(d); return `<div><span>${d === h ? 'hoje' : SEM[data(d).getDay()].slice(0, 3) + ' ' + data(d).getDate()}</span><div class="tr" role="img" aria-label="${p.length ? p.map(o => NM[o.q] + ' às ' + horaDe(o.t)).join(', ') : 'nada registrado'}">${p.map(o => `<i class="${o.q}" style="left:${x(o.t)}%"></i>`).join('')}</div></div>`; }).join('')}<div aria-hidden="true"><span></span><div class="eixo">${[6, 10, 14, 18, 22].map(v => `<span style="left:${Math.min(96, Math.max(4, (v - 6) / 16 * 100))}%">${v}h</span>`).join('')}</div></div></div><p class="leg"><span><i></i>xixi no penico</span><span><i class="c"></i>cocô no penico</span><span><i class="e"></i>escape</span></p>` : '';
  const hj = por_(h); $('pen-hoje').innerHTML = hj.length ? '<h3>Corrigir os de hoje</h3>' + hj.map(p => `<div class="reg"><input type="time" value="${z2(new Date(p.t).getHours())}:${z2(new Date(p.t).getMinutes())}" data-hr="${p.k}" aria-label="Hora do registro"><span>${{ x: 'Xixi no penico', c: 'Cocô no penico', e: 'Escape' }[p.q]}</span><button type="button" data-ap="${p.k}">Apagar</button></div>`).join('') : '';
  $('pen-copia').hidden = !l.length; $('pen-bt').innerHTML = TRES_PE;
}
function pintaNoites() {
  const h = hoje(); $('noites').innerHTML = Array.from({ length: 14 }, (_, i) => soma(h, i - 14)).map(d => { const v = ler('nc:' + d, null), n = v === 1 ? 'sem chupeta' : v === 0 ? 'usou chupeta' : 'sem registro'; return `<button type="button" data-nd="${d}" data-v="${v === null ? '' : v}" aria-label="Noite de ${longa(d)}: ${n}">${v === 1 ? svg(ICONES.soneca, '-7 -7 110 110') : v === 0 ? svg(ICONES.chupeta, '-7 -7 110 110') : '<span class="nada"></span>'}${SEM[data(d).getDay()].slice(0, 3)} ${data(d).getDate()}</button>`; }).join(''); $('noites-n').textContent = seguidas();
}
function textoPenico() { const l = penicos(), dias = [...new Set(l.map(p => diaDe(p.t)))].slice(-7); return 'Registro do penico' + (cfg.nome ? ' de ' + cfg.nome : '') + '\n' + dias.map(d => `\n${longa(d)}: ` + l.filter(p => diaDe(p.t) === d).map(p => ({ x: 'xixi', c: 'cocô', e: 'escape' }[p.q]) + ' ' + horaDe(p.t)).join(', ')).join(''); }
function textoEscola() {
  const ad = [...new Set(feitas.filter(f => f.r === 'adorou').map(f => POR[f.a].n))].slice(0, 6), nq = [...new Set(feitas.filter(f => f.r === 'naoquis').map(f => POR[f.a].n))].slice(0, 3), fr = feitas.filter(f => f.n).slice(0, 4), b = etapa('b', 7), c = etapa('c', 4), H = qa('#g-banheiro .passos h4').map(e => e.textContent), l = penicos().filter(p => p.t > Date.now() - 6048e5);
  let o = `Resumo das férias${cfg.nome ? ' de ' + cfg.nome : ''} (${curta(cfg.ini)} a ${curta(soma(cfg.volta, -1))})\n\nBrincadeiras: ${Object.keys(vezes).length} diferentes em casa.`;
  if (ad.length) o += `\nAdorou: ${ad.join(', ')}.`; if (nq.length) o += `\nNão quis: ${nq.join(', ')}.`; if (fr.length) o += '\nFrases: ' + fr.map(f => `“${f.n}”`).join(' ');
  o += `\n\nPenico: ${b ? `fizemos ${b} de 7 etapas, até “${H[b - 1]}”.` : 'ainda não começamos.'}`; if (l.length) o += ` Nos últimos 7 dias, ${l.filter(p => p.q !== 'e').length} no penico e ${(k => k + (k === 1 ? ' escape' : ' escapes'))(l.filter(p => p.q === 'e').length)}.`;
  o += '\nPalavras que usamos: xixi, cocô, penico. Se escapar, trocamos sem bronca.'; o += `\nChupeta: ${c >= 3 ? 'já deu tchau.' : c === 2 ? 'só à noite.' : c === 1 ? 'só para dormir.' : 'ainda não começamos a tirar.'}`; return o;
}

/* ---------- ficha da brincadeira ---------- */
let atual = null;
function ficha(id, dia, n) {
  const b = POR[id]; if (!b) return; atual = { id, dia: dia || '', n: n === undefined ? '' : n, k: '' }; const d = $('ficha');
  $('ficha-c').className = b.a; $('ficha-c').innerHTML = `<div class="fx">${fig(id)}</div><div class="fc"><div><h2 id="ficha-t" tabindex="-1">${esc(b.n)}</h2><p>${ponto(g(b.r))}</p><p class="tags"><span>${b.t} min</span><span>${lugar(b)}</span><span>${bagunca(b)}</span>${tem(b, 'sofa') ? '<span>dá para fazer do sofá</span>' : ''}</p></div>
${b.c ? `<p class="cui"><b>Cuidado.</b> ${g(b.c)}</p>` : ''}${b.m.length ? `<div><h3>Separe</h3><p>${esc(mai(g(b.m.join(', '))))}.</p></div>` : '<p><strong>Não precisa de material.</strong></p>'}
<div><h3>Como brincar</h3><ol class="pp" style="margin-top:12px">${b.p.map(x => `<li><span>${g(x)}</span></li>`).join('')}</ol></div><p class="diga"><small>Para dizer durante a brincadeira</small>“${g(b.d)}”</p>
<div class="fd"><p><b>Mais fácil</b>${mai(g(b.f))}</p><p><b>Mais difícil</b>${mai(g(b.x))}</p></div><div class="painel" id="fiz"></div>
<div><h3>O que treina</h3><p>${mai(b.g)}.</p><p class="meta">Na BNCC: ${b.b.split(' ').map(o => OBJETIVOS[o].toLowerCase() + ' (EI02' + o + ')').join('; ')}.</p></div>
<div><h3>Levar daqui</h3><div class="acoes"><button type="button" class="bt dois" data-cp="ficha">Copiar</button><a class="bt dois" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(textoFicha(b))}">Mandar no WhatsApp</a></div><div class="acoes" id="f-plano"></div></div></div><div class="pe"><button type="button" class="bt" id="fizemos"></button></div>`;
  fiz(); noPlano(); abre(d); d.scrollTop = 0; olhaFiz.disconnect(); olhaFiz.observe($('fiz'));
}
const olhaFiz = new IntersectionObserver(([x]) => { const p = document.querySelector('#ficha .pe'); if (p) p.classList.toggle('some', x.isIntersecting || x.boundingClientRect.top < 0); }, { threshold: .35 });
const ponto = s => /[.!?…”]$/.test(s) ? s : s + '.';
const mai = s => s[0].toUpperCase() + s.slice(1);
function fiz(colou) {
  const e = $('fiz'), id = atual.id; let f = atual.k ? feitas.find(x => x.k === atual.k) : feitas.find(x => x.a === id && x.d === (atual.dia && atual.dia <= hoje() ? atual.dia : hoje())); if (f) atual.k = f.k; $('fizemos').textContent = f ? 'Figurinha colada: ver' : 'Fizemos!'; const ant = feitas.filter(x => x.a === id && (!f || x.k !== f.k));
  e.innerHTML = `<h3>${f ? 'Figurinha colada no álbum' : 'Fizeram? Como foi?'}</h3><div class="trio" style="margin-top:12px">${[['adorou', 'Adorou'], ['gostou', 'Gostou'], ['naoquis', 'Não quis']].map(r => `<button type="button" data-re="${r[0]}" aria-pressed="${!!f && f.r === r[0]}"><span class="${colou && f && f.r === r[0] ? 'colou' : ''}" style="width:46px">${icone(r[0])}</span>${r[1]}</button>`).join('')}</div>${f ? `<label class="campo" style="margin-top:14px"><span>${g('O que ~ela disse ou fez?')}</span><textarea id="nota" placeholder="Opcional. Vai para o Diário.">${esc(f.n || '')}</textarea></label><div class="acoes"><button type="button" class="bt tres" data-ap="${f.k}" style="padding-inline:0">Desfazer</button></div>` : ''}${ant.length ? `<p class="meta" style="margin-top:10px">Já fizeram ${ant.length === 1 ? 'uma vez' : ant.length + ' vezes'}${ant[0].d ? ', a última em ' + curta(ant[0].d) : ''}.</p>` : ''}`;
}
function noPlano() {
  const e = $('f-plano'); if (!e) return; const b = atual, c = calendario(), h = hoje();
  if (b.dia && b.n !== '') { e.innerHTML = `<button type="button" class="bt tres" id="trocar-dia" style="padding-inline:0">Trocar por outra em ${curta(b.dia)}</button>`; return; }
  const ds = Array.from({ length: c.dias }, (_, i) => soma(cfg.ini, i)).filter(d => d >= h).slice(0, 28); if (!ds.length) { e.innerHTML = ''; return; }
  e.innerHTML = `<label class="campo" style="flex:1;min-width:200px"><span>Pôr no plano</span><select id="f-dia"><option value="">Escolha o dia</option>${ds.map(d => [0, 1].map(n => `<option value="${d}:${n}">${SEM[data(d).getDay()].slice(0, 3)} ${curta(d)}, ${n ? 'à tarde' : 'de manhã'}</option>`).join('')).join('')}</select></label>`;
}
function abre(d) { if (!d.open) { d.showModal(); document.documentElement.classList.add('trava'); const t = d.querySelector('h2[tabindex]'); if (t) t.focus({ preventScroll: true }); } }
for (const d of qa('dialog')) { d.addEventListener('close', () => { if (!document.querySelector('dialog[open]')) document.documentElement.classList.remove('trava'); if (d.id !== 'escolha' || !$('ficha').open) desenha(); }); d.addEventListener('click', e => { if (e.target === d || e.target.closest('.fecha')) d.close(); }); }

/* ---------- a criança escolhe ---------- */
function escolha() {
  let a = proxima(), b = '', t = 0; do { b = proxima(); t++; } while (b && (b === a || POR[b].a === POR[a].a) && t < 12); if (b === a) b = BRINCADEIRAS.find(x => x.id !== a).id;
  $('ed').innerHTML = [a, b].filter(Boolean).map(x => `<button type="button" class="${POR[x].a}" data-e="${x}">${fig(x)}<b>${esc(POR[x].n)}</b></button>`).join(''); $('ec-t').textContent = nomeOu('') ? cfg.nome + ', qual você quer?' : 'Qual você quer?'; abre($('escolha'));
}

/* ---------- ajustes ---------- */
function ajustes() {
  $('a-nome').value = cfg.nome; $('a-ini').value = cfg.ini; $('a-volta').value = cfg.volta; $('a-acorda').textContent = hora(cfg.acorda);
  qa('[data-g]').forEach(b => b.setAttribute('aria-pressed', b.dataset.g === cfg.g)); qa('#a-foco button').forEach(b => b.setAttribute('aria-pressed', b.dataset.foco === cfg.foco)); $('zera').textContent = 'Apagar tudo e recomeçar'; por('cfg:ok', 1); pintaModo(); abre($('ajustes'));
}

/* ---------- avisos e cópia ---------- */
let tAviso = 0;
function aviso(t, acao, f) { const e = $('aviso'), alvo = document.querySelector('dialog[open]') || document.body; if (e.parentElement !== alvo) alvo.append(e); e.innerHTML = '<span></span>'; e.firstChild.textContent = t; if (acao) { const b = document.createElement('button'); b.type = 'button'; b.textContent = acao; b.addEventListener('click', () => { e.hidden = true; f(); }); e.append(b); } e.hidden = false; clearTimeout(tAviso); tAviso = setTimeout(() => { e.hidden = true; }, acao ? 6000 : 2800); }
async function copia(t) { try { await navigator.clipboard.writeText(t); aviso('Copiado. É só colar na conversa.'); } catch (e) { $('cola-t').value = t; abre($('cola')); $('cola-t').focus(); $('cola-t').select(); } }
function apaga(k) { const v = R[k].v; por(k, null); conta(); if (atual && atual.k === k) atual.k = ''; repinta(); aviso(k.startsWith('fe:') ? 'Figurinha retirada.' : 'Registro apagado.', 'Desfazer', () => { por(k, v); conta(); repinta(); }); }
function repinta() { if ($('ficha').open && atual) { fiz(); } else desenha(); }

/* ---------- rotas ---------- */
const VISTAS = ['hoje', 'brincar', 'plano', 'guia', 'diario'], TELA = { hoje: telaHoje, brincar: telaBrincar, plano: telaPlano, guia: () => telaGuia(cap), diario: telaDiario };
const DENTRO = { brincadeiras: ['brincar', ''], sinais: ['guia', 'banheiro'], engasgo: ['guia', 'seguranca'], 'diario-penico': ['diario', ''], 'diario-noites': ['diario', ''] };
let vista = 'hoje', cap = '';
function desenha() { TELA[vista](); }
function vai(primeira) {
  let h = ''; try { h = decodeURIComponent(location.hash.slice(1)); } catch (e) { } let v = 'hoje', c = '', alvo = '';
  if (VISTAS.includes(h)) v = h; else if (CAPS.includes(h)) { v = 'guia'; c = h; } else if (DENTRO[h]) { [v, c] = DENTRO[h]; alvo = h; } else if (/^fonte-\d+$/.test(h)) { v = 'guia'; c = 'fontes'; alvo = h; } else if (POR[h]) { ficha(h); if (!primeira) return; }
  vista = v; cap = c; for (const x of VISTAS) $('v-' + x).hidden = x !== v; qa('.abas a').forEach(a => { if (a.hash === '#' + v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  desenha(); const e = alvo && $(alvo); if (e) e.scrollIntoView({ block: 'start' }); else if (!primeira) window.scrollTo(0, 0);
}

/* ---------- toques ---------- */
document.addEventListener('click', e => {
  const t = e.target, q = s => t.closest(s); let x;
  if ((x = q('a[href^="#"]')) && POR[x.hash.slice(1)]) { e.preventDefault(); ficha(x.hash.slice(1)); return; }
  if (x && x.hash === location.hash) { e.preventDefault(); vai(); return; }
  if ((x = q('[data-f]'))) { ficha(x.dataset.f, x.dataset.dia, x.dataset.n === undefined ? undefined : +x.dataset.n); return; }
  if ((x = q('[data-m]'))) { foco = foco === x.dataset.m ? null : x.dataset.m; if (foco === momentoAgora().id) foco = null; estrada(); cartaoMomento(); $('momento').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); return; }
  if ((x = q('#chips-hoje [data-c]'))) { const c = x.dataset.c; if (ctx.has(c)) ctx.delete(c); else { ctx.add(c); const op = { energia: 'calma', calma: 'energia', chuva: 'fora', fora: 'chuva' }[c]; if (op) ctx.delete(op); } fila = []; qa('#chips-hoje button').forEach(b => b.setAttribute('aria-pressed', ctx.has(b.dataset.c))); pintaIdeia(true); return; }
  if (q('#troca')) { pintaIdeia(true); $('troca').focus({ preventScroll: true }); return; }
  if (q('#escolhe') || q('#outras')) { escolha(); return; }
  if ((x = q('[data-e]'))) { qa('#ed button').forEach(b => b.classList.add(b === x ? 'sim' : 'nao')); setTimeout(() => { ficha(x.dataset.e); $('escolha').close(); }, 650); return; }
  if ((x = q('[data-foco]'))) { por('cfg:foco', x.dataset.foco); if ($('ajustes').open) qa('#a-foco button').forEach(b => b.setAttribute('aria-pressed', b.dataset.foco === cfg.foco)); else { pintaFoco(); cartaoMomento(); } return; }
  if ((x = q('[data-pe]'))) { const k = 'pe:' + novoId(), n = { x: 'Xixi', c: 'Cocô', e: 'Escape' }[x.dataset.pe]; por(k, { t: Date.now(), q: x.dataset.pe }); if (vista === 'diario') pintaPenico(); else pintaFoco(); aviso(n + ' anotado às ' + horaDe(Date.now()) + '.', 'Desfazer', () => { por(k, null); desenha(); }); return; }
  if ((x = q('[data-nc]'))) { const k = 'nc:' + soma(hoje(), -1), v = +x.dataset.nc; por(k, ler(k, null) === v ? null : v); pintaFoco(); return; }
  if ((x = q('[data-nd]'))) { const k = 'nc:' + x.dataset.nd, v = ler(k, null); por(k, v === null ? 1 : v === 1 ? 0 : null); pintaNoites(); const n = document.querySelector(`[data-nd="${x.dataset.nd}"]`); if (n) n.focus({ preventScroll: true }); return; }
  if ((x = q('[data-a]'))) { area = area === x.dataset.a ? '' : x.dataset.a; telaBrincar(); return; }
  if ((x = q('#chips-fil [data-c]'))) { const c = x.dataset.c; if (fil.has(c)) fil.delete(c); else { fil.add(c); const op = { energia: 'calma', calma: 'energia', chuva: 'fora', fora: 'chuva' }[c]; if (op) fil.delete(op); } qa('#chips-fil button').forEach(b => b.setAttribute('aria-pressed', fil.has(b.dataset.c))); lista(); return; }
  if (q('#sorteia')) { const l = filtradas(), n = l.filter(b => !vezes[b.id]), p = n.length ? n : l; ficha(p[Math.floor(Math.random() * p.length)].id); return; }
  if (q('#limpa')) { area = ''; fil.clear(); busca = ''; $('busca').value = ''; telaBrincar(); return; }
  if ((x = q('[data-o]'))) { objAberto = objAberto === x.dataset.o ? '' : x.dataset.o; const o = x.dataset.o; mapaBncc(); const n = document.querySelector(`[data-o="${o}"]`); if (n) n.focus({ preventScroll: true }); return; }
  if ((x = q('[data-re]')) && atual) { const f = atual.k && feitas.find(z => z.k === atual.k); if (f) por(f.k, { a: f.a, d: f.d, r: x.dataset.re, n: f.n || '' }); else { atual.k = 'fe:' + novoId(); por(atual.k, { a: atual.id, d: atual.dia && atual.dia < hoje() ? atual.dia : hoje(), r: x.dataset.re, n: '' }); } conta(); fiz(true); return; }
  if ((x = q('[data-ap]'))) { apaga(x.dataset.ap); return; }
  if ((x = q('[data-ed]'))) { const f = feitas.find(z => z.k === x.dataset.ed); ficha(f.a, f.d); atual.k = f.k; fiz(); const n = $('nota'); if (n) { n.scrollIntoView({ block: 'center' }); n.focus(); } return; }
  if (q('#mais')) { mais += 10; telaDiario(); return; }
  if ((x = q('[data-copia]'))) { copia(textoSemana(+x.dataset.copia)); return; }
  if ((x = q('[data-cp]'))) { copia({ ficha: () => textoFicha(POR[atual.id]), dia: () => textoDia(hoje()), penico: textoPenico, escola: textoEscola }[x.dataset.cp]()); return; }
  if (q('#copia-marcos')) { copia('Marcos dos 30 meses' + (cfg.nome ? ', ' + cfg.nome : '') + ', em ' + curta(hoje()) + '\n' + MARCOS.map(m => '\n' + m.n + '\n' + m.l.map(l => (ler('ck:' + l[0], 0) ? '[x] ' : '[ ] ') + l[1]).join('\n')).join('\n')); return; }
  if (q('#fizemos')) { $('fiz').scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); return; }
  if (q('#trocar-dia')) { const { id, dia, n } = atual, us = new Set([id, ...Array.from({ length: 7 }, (_, i) => par(soma(dia, i - 3))).flat()]), l = BRINCADEIRAS.filter(b => !us.has(b.id) && !(b.v && dia <= hoje()) && gosto[b.id] !== 'naoquis' && (n ? tem(b, 'calma') : tem(b, 'energia') || tem(b, 'fora'))), nv = l.filter(b => !vezes[b.id]), p = nv.length ? nv : l; if (!p.length) { aviso('Nenhuma outra combina com esse dia.'); return; } const b = p[Math.floor(Math.random() * p.length)].id, k = 'pl:' + dia + ':' + n; por(k, b); ficha(b, dia, n); aviso('Trocada no plano.', 'Desfazer', () => { por(k, id); ficha(id, dia, n); }); return; }
  if (q('.abre-ajustes')) { ajustes(); return; }
  if (q('#comeco-nao')) { por('cfg:ok', 1); $('comeco').hidden = true; return; }
  if ((x = q('[data-g]'))) { por('cfg:g', x.dataset.g); qa('[data-g]').forEach(b => b.setAttribute('aria-pressed', b.dataset.g === cfg.g)); genero(); return; }
  if ((x = q('[data-ac]'))) { por('cfg:acorda', Math.max(5, Math.min(10.5, cfg.acorda + (+x.dataset.ac)))); $('a-acorda').textContent = hora(cfg.acorda); return; }
  if (q('#zera')) { const b = $('zera'); if (b.textContent !== 'Toque de novo para confirmar') { b.textContent = 'Toque de novo para confirmar'; return; } for (const k of Object.keys(R)) por(k, null); conta(); ideia = null; genero(); $('ajustes').close(); aviso('Tudo apagado.'); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.k) { por('ck:' + t.dataset.k, t.checked ? 1 : 0); if (t.closest('#lista-sinais')) sinais(); if (t.closest('#lista-marcos')) contaMarcos(); return; }
  if (t.dataset.hr) { const v = R[t.dataset.hr].v, [h, m] = t.value.split(':').map(Number); if (Number.isFinite(h)) { const d = data(diaDe(v.t)); d.setHours(h < 3 ? h + 24 : h, m, 0, 0); por(t.dataset.hr, { t: d.getTime(), q: v.q }); pintaPenico(); } return; }
  if (t.id === 'f-dia' && t.value) { const [d, n] = t.value.split(':'); por('pl:' + d + ':' + n, atual.id); aviso(`No plano: ${SEM[data(d).getDay()]}, ${curta(d)}, ${+n ? 'à tarde' : 'de manhã'}.`); return; }
  if (t.id === 'a-ini' && t.value) { por('cfg:ini', t.value); if (dif(cfg.ini, cfg.volta) < 1) { por('cfg:volta', soma(t.value, 7)); $('a-volta').value = cfg.volta; } abertas = null; return; }
  if (t.id === 'a-volta' && t.value) { if (dif(cfg.ini, t.value) < 1) { t.value = cfg.volta; aviso('A volta precisa ser depois do começo das férias.'); return; } por('cfg:volta', t.value); abertas = null; }
});
let tNota = 0;
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'busca') { busca = t.value; lista(); }
  if (t.id === 'a-nome') por('cfg:nome', t.value.trim().slice(0, 24));
  if (t.id === 'nota' && atual) { const k = atual.k, v = t.value; clearTimeout(tNota); tNota = setTimeout(() => { const f = feitas.find(z => z.k === k); if (f) { por(k, { a: f.a, d: f.d, r: f.r, n: v.trim().slice(0, 600) }); conta(); } }, 350); }
});
document.addEventListener('toggle', e => { const w = e.target.dataset && e.target.dataset.w; if (w !== undefined && abertas) { if (e.target.open) abertas.add(+w); else abertas.delete(+w); } }, true);
addEventListener('hashchange', () => vai());
let lg = 0; new ResizeObserver(() => { const w = $('dia').parentElement.clientWidth >= 620; if (w !== lg && vista === 'hoje' && $('dia').firstChild) { lg = w; estrada(); } }).observe(document.body);
let ultimo = hoje() + momentoAgora().id; const confereHora = () => { const n = hoje() + momentoAgora().id; if (n !== ultimo && vista === 'hoje' && !document.querySelector('dialog[open]')) { ultimo = n; foco = null; telaHoje(); } }; setInterval(confereHora, 60000);
addEventListener('claude:export', e => { if (e.detail && e.detail.setRows) e.detail.setRows('#lista-brincar', BRINCADEIRAS.map(b => ({ Brincadeira: b.n, 'Campo': AREAS[b.a].n, Minutos: b.t, Material: b.m.map(g).join(', '), 'Como brincar': b.p.map(g).join(' '), Cuidado: b.c ? g(b.c) : '', 'Mais fácil': g(b.f), 'Mais difícil': g(b.x), Treina: b.g, Feita: vezes[b.id] ? vezes[b.id] + 'x' : '' }))); });

/* ---------- começo ---------- */
function comeca(d) {
  if (d && d.R && !guardado.r) { for (const k in d.R) if (!R[k] || d.R[k].u > R[k].u) R[k] = d.R[k]; }
  conta(); genero(); for (const c of qa('input[data-k]')) c.checked = !!ler('ck:' + c.dataset.k, 0); vai(true); liga();
  if (APP) { pintaModo(); APP.comecou({ junta, aviso, confereHora, pintaModo, dados: () => R, guardado: () => (ls.get(KEY) || {}).r, dia: hoje, fecha: () => qa('dialog[open]').forEach(x => x.close()) }); }
}
const quente = window.claude && window.claude.hot; if (quente && quente.snapshot) quente.snapshot(() => ({ R })); if (quente && quente.ready) quente.ready(comeca); else comeca(quente && quente.data);
})();
