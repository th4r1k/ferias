/* casca.js — o que transforma a página em app de celular: instalação, uso sem internet, segunda cópia dos dados
   e arquivo de segurança. Carrega antes do app.js, que chama os métodos de FERIAS_APP. */
(() => {
'use strict';
const $ = id => document.getElementById(id), ua = navigator.userAgent;
const iphone = /iPhone|iPod/.test(ua), ios = iphone || /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const instalado = document.documentElement.classList.contains('inst');
const nome = iphone ? 'iPhone' : ios ? 'iPad' : 'celular';
const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } } };
const guarda = ls.set('ferias-teste', '1');
let api = null;

/* ---------- segunda cópia, no IndexedDB ----------
   O app grava no localStorage na hora do toque. Esta cópia serve para recuperar tudo se ele se perder. */
const bd = new Promise(ok => {
  try {
    const p = indexedDB.open('ferias', 1);
    p.onupgradeneeded = () => p.result.createObjectStore('copia');
    p.onsuccess = () => ok(p.result); p.onerror = () => ok(null); p.onblocked = () => ok(null);
  } catch (e) { ok(null); }
});
let lida = false, tEspelho = 0;
async function espelha() {
  clearTimeout(tEspelho); const b = await bd; if (!b || !lida || !api) return;
  try { b.transaction('copia', 'readwrite').objectStore('copia').put(JSON.stringify(api.dados()), 'R'); } catch (e) { }
}
async function espelhada() {
  const b = await bd; if (!b) return null;
  return new Promise(ok => { try { const p = b.transaction('copia').objectStore('copia').get('R'); p.onsuccess = () => { try { ok(JSON.parse(p.result || 'null')); } catch (e) { ok(null); } }; p.onerror = () => ok(null); } catch (e) { ok(null); } });
}

/* ---------- arquivo de segurança ---------- */
async function guardaArquivo() {
  const nomeArq = 'ferias-copia-' + api.dia() + '.json';
  const f = new File([JSON.stringify({ app: 'ferias', versao: 2, quando: new Date().toISOString(), r: api.dados() })], nomeArq, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [f] })) {
    try { await navigator.share({ files: [f] }); copiou(); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = nomeArq; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); copiou();
}
function copiou() { ls.set('ferias-copia', String(Date.now())); pintaCopia(); api.aviso('Cópia guardada.'); }
async function trazArquivo(f) {
  let d = null; try { if (f.size < 8e6) d = JSON.parse(await f.text()); } catch (e) { }
  if (!d || d.app !== 'ferias' || !d.r || typeof d.r !== 'object') { api.aviso('Esse arquivo não é uma cópia deste app.'); return; }
  const n = api.junta(d.r, true); api.fecha(); api.aviso(n ? n + (n === 1 ? ' item entrou.' : ' itens entraram.') : 'Tudo que está na cópia já estava aqui.');
}
function pintaCopia() {
  const t = +ls.get('ferias-copia') || 0, d = Math.floor((Date.now() - t) / 864e5);
  for (const e of document.querySelectorAll('.quando-copia')) e.textContent = !t ? 'Nenhuma cópia ainda.' : 'Última cópia: ' + (d < 1 ? 'hoje.' : d === 1 ? 'ontem.' : 'há ' + d + ' dias.');
}

/* ---------- instalação ---------- */
let convite = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); convite = e; pintaInstala(); });
function pintaInstala() {
  const e = $('instala'); if (instalado || (!ios && !convite)) { e.hidden = true; return; }
  e.hidden = false; $('passos-ios').hidden = !ios; $('bt-instala').hidden = !convite; $('instala-t').textContent = ios ? 'Instale no ' + nome : 'Instale no celular';
}

/* ---------- sem internet e versão nova ---------- */
function fora() {
  if (!('serviceWorker' in navigator)) return;
  const tinha = !!navigator.serviceWorker.controller; let trocou = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (tinha && !trocou) { trocou = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    const oferece = w => { if (w && navigator.serviceWorker.controller) api.aviso('Chegou uma versão nova.', 'Atualizar', () => w.postMessage('troca')); };
    oferece(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed') oferece(w); }); });
    let vez = Date.now(); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - vez > 36e5) { vez = Date.now(); reg.update().catch(() => { }); } });
  }).catch(() => { });
}

/* ---------- a ilha deste app, na página principal ----------
   Se a página das ilhas ficou aberta antes desta, o barco volta para ela como estava, sem carregar de novo. */
document.addEventListener('click', e => {
  const a = e.target.closest('.barco,#ilhas a'); if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  try { const n = navigation, v = n.entries().slice(0, n.currentEntry.index).reverse().find(x => x.url === a.href); if (v) { e.preventDefault(); n.traverseTo(v.key); } } catch (x) { }
});

/* a barra do relógio do iPhone pega a cor da faixa de cada tela */
function cor() { const m = $('tema'), t = $('teto'); if (m && t) m.content = getComputedStyle(t).backgroundColor; }

window.FERIAS_APP = {
  onde: () => !guarda ? 'Este navegador não está deixando salvar. Saia da navegação privada.' : instalado ? `Salvo neste ${nome}, mesmo sem internet. Nada é enviado para a internet.` : 'Salvo só neste navegador. O app instalado guarda em separado.',
  gravou: () => { clearTimeout(tEspelho); tEspelho = setTimeout(espelha, 200); },
  async comecou(a) {
    api = a; pintaCopia(); pintaInstala(); cor(); fora();
    addEventListener('hashchange', () => setTimeout(cor)); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => setTimeout(cor, 60));
    document.addEventListener('click', e => {
      if (e.target.closest('[data-copia-app]')) guardaArquivo();
      if (e.target.closest('#bt-instala') && convite) { const c = convite; convite = null; c.prompt(); pintaInstala(); }
      if (e.target.closest('#bt-endereco')) { const u = location.href.split('#')[0]; navigator.clipboard.writeText(u).then(() => api.aviso('Endereço copiado. Cole no Safari.'), () => api.aviso(u)); }
    });
    for (const i of document.querySelectorAll('input[data-traz]')) i.addEventListener('change', () => { const f = i.files[0]; if (f) trazArquivo(f); i.value = ''; });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') espelha(); else { api.junta(api.guardado()); api.confereHora(); pintaCopia(); } });
    addEventListener('storage', e => { if (e.key === 'ferias-v2') api.junta(api.guardado()); });
    addEventListener('pagehide', espelha);
    const r = await espelhada(); lida = true; if (r) api.junta(r); espelha();
    if (instalado && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
  }
};
})();
