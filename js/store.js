/* ====== Núcleo: utilidades, armazenamento, modelo da campanha ====== */
window.LC = window.LC || {};
(function (LC) {
  LC.uid = (p = 'id') => p + Math.random().toString(36).slice(2, 9);
  LC.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  LC.nl2br = s => LC.esc(s).replace(/\n/g, '<br>');
  LC.$ = (s, r = document) => r.querySelector(s);
  LC.$$ = (s, r = document) => [...r.querySelectorAll(s)];
  LC.sleep = ms => new Promise(r => setTimeout(r, ms));
  LC.clone = o => JSON.parse(JSON.stringify(o));

  /* DOM helper */
  LC.h = function (tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === false || v == null) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'html') el.innerHTML = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(k));
    return el;
  };

  /* ---------- IndexedDB (campanhas com imagens são grandes demais pro localStorage) ---------- */
  const mem = new Map();
  let dbp;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    try {
      const r = indexedDB.open('limbus-campanha', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    } catch (e) { rej(e); }
  }));
  const tx = (mode, fn) => open().then(db => new Promise((res, rej) => {
    const t = db.transaction('kv', mode); const rq = fn(t.objectStore('kv'));
    t.oncomplete = () => res(rq && rq.result); t.onerror = () => rej(t.error);
  }));
  LC.db = {
    async get(k) { try { return await tx('readonly', s => s.get(k)); } catch { return mem.get(k); } },
    async set(k, v) { try { await tx('readwrite', s => s.put(v, k)); } catch { mem.set(k, v); } },
    async del(k) { try { await tx('readwrite', s => s.delete(k)); } catch { mem.delete(k); } },
    async keys() { try { return await tx('readonly', s => s.getAllKeys()); } catch { return [...mem.keys()]; } }
  };
  /* salvar campanha (mestre) na conta/nuvem, com pequeno atraso para juntar edições */
  let saveT;
  LC.syncState = 'ok';
  const setSync = v => { LC.syncState = v; const e = document.getElementById('syncbadge'); if (e) { e.dataset.s = v; e.textContent = v === 'saving' ? 'Salvando…' : v === 'err' ? 'Sem conexão: tentando de novo…' : 'Salvo'; } };
  /* Se a conexão falhar, a edição fica guardada neste navegador e é reenviada sozinha (a cada 8 s). */
  let retryT;
  const keepDraft = () => { try { LC.db.set('draft:' + LC.S.camp.id, { t: Date.now(), data: LC.S.camp }); } catch { } };
  LC.snapshots = async cid => (await LC.db.get('snaps:' + cid)) || [];
  const snap = async () => { /* ponto de restauração automático: no máximo 1 a cada 10 min, guarda os 3 últimos */
    try { const id = LC.S.camp.id, l = await LC.snapshots(id); if (l[0] && Date.now() - l[0].t < 600000) return; l.unshift({ t: Date.now(), data: JSON.parse(JSON.stringify(LC.S.camp)) }); l.length = Math.min(l.length, 3); await LC.db.set('snaps:' + id, l); } catch { }
  };
  LC.saveNow = async () => {
    clearTimeout(saveT); clearTimeout(retryT); if (LC.S.mode !== 'master' || !LC.S.camp) return;
    setSync('saving');
    try { await LC.net.saveCampaign(LC.S.camp); setSync('ok'); LC.db.del('draft:' + LC.S.camp.id); snap(); }
    catch (e) { console.error(e); keepDraft(); setSync('err'); retryT = setTimeout(LC.saveNow, 8000); }
  };
  LC.saveSoon = () => { clearTimeout(saveT); setSync('saving'); saveT = setTimeout(LC.saveNow, 900); };

  /* ---------- Imagens: dataURL -> blob URL (evita reprocessar MBs a cada render) ---------- */
  const blobCache = new Map();
  LC.url = v => {
    if (!v) return '';
    if (!v.startsWith('data:')) return v;
    if (blobCache.has(v)) return blobCache.get(v);
    try {
      const [meta, b64] = v.split(',');
      const mime = meta.match(/data:(.*?);/)[1];
      const bin = atob(b64); const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      const u = URL.createObjectURL(new Blob([arr], { type: mime }));
      blobCache.set(v, u); return u;
    } catch { return v; }
  };
  LC.bg = v => v ? `background-image:url('${LC.url(v)}')` : '';

  const KINDS = { banner: [1600, 'jpeg', .86], card: [900, 'jpeg', .86], bg: [1920, 'jpeg', .8], icon: [320, 'webp', .9], art: [900, 'webp', .88] };
  LC.fileToDataURL = (file, kind = 'art') => new Promise((res, rej) => {
    const [max, fmt, q] = KINDS[kind] || KINDS.art;
    const img = new Image(); const u = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
      let out = c.toDataURL('image/' + fmt, q), qq = q;
      if (!out.startsWith('data:image/' + fmt)) out = c.toDataURL('image/png');
      /* o banco aceita ~1 MB por documento: reduz a qualidade até caber */
      while (out.length > 780000 && qq > .35 && /jpeg|webp/.test(out.slice(0, 20))) { qq -= .1; out = c.toDataURL('image/' + fmt, qq); }
      if (out.length > 780000) { const k2 = Math.sqrt(780000 / out.length) * .9; c.width = Math.round(c.width * k2); c.height = Math.round(c.height * k2); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); out = c.toDataURL('image/jpeg', .7); }
      URL.revokeObjectURL(u); res(out);
    };
    img.onerror = () => { URL.revokeObjectURL(u); rej(new Error('imagem inválida')); };
    img.src = u;
  });

  /* ---------- Modelo da campanha ---------- */
  LC.CUR = ['lunacy', 'tickets', 'res2', 'enk', 'shard'];
  LC.newCampaign = (name = 'INFERNO') => {
    const u = LC.uid;
    return {
      v: 1, id: u('c'), name, logoText: '', logoImg: '',
      theme: { bgImage: '', bgColor: '#0d0807', frame: '#9a6630', accent: '#b01212', text: '#f2dcae', nav: '#6a0e0e' },
      labels: { window: 'Janela', sinners: 'Pecadores', drive: 'Drive', extract: 'Extração', dispense: 'Dispensa', news: 'Notícias', mail: 'Caixa de entrada', settings: 'Config', tickets: 'Caixa', res2: 'Módulo', enk: 'Enkephalin', lunacy: 'Lunacy', shard: 'Shards', level: 'LV' },
      icons: { lunacy: 'assets/icon-lunacy.webp', tickets: 'assets/ui/enk-box.webp', res2: 'assets/ui/enk-module.webp', enk: 'assets/ui/enk-bar.webp', shard: '', news: '', mail: '', settings: '', window: '', sinners: '', drive: '', extract: '', dispense: 'assets/ui/shop.webp' },
      enkMax: 150,
      start: { lunacy: 0, tickets: 0, res2: 0, enk: 0, shard: 0 },
      shards: { 1: 10, 2: 30, 3: 100 },
      home: {
        banner: '', art: { x: 50, y: 50, s: 100 }, caption: '',
        cards: [
          { id: u('k'), title: 'EXTRAÇÃO', sub: '', img: '', go: 'extract' },
          { id: u('k'), title: 'NOTÍCIAS', sub: '', img: '', go: 'news' }
        ]
      },
      players: Array.from({ length: 10 }, (_, i) => ({ id: u('p'), name: 'Jogador ' + (i + 1), symbol: '', banner: '', art: { x: 50, y: 50, s: 100 }, level: 1, sinners: [] })),
      sinners: Array.from({ length: 10 }, (_, i) => ({ id: u('s'), name: 'Pecador ' + String(i + 1).padStart(2, '0'), img: '', art: { x: 50, y: 50, s: 100 }, desc: '' })),
      news: [],
      mail: [],
      items: [], effects: [], currencies: [], banners: [], shop: [], drive: [], codes: []
    };
  };

  /* normaliza campanhas antigas/importadas */
  /* ficha completa de uma ID/EGO (campos novos têm padrão, então itens antigos continuam válidos) */
  LC.normItem = i => {
    if (i.active === undefined) i.active = true; if (i.secret === undefined) i.secret = false; i.order = +i.order || 0;
    i.icon = i.icon || ''; i.info = i.info || ''; i.art = Object.assign({ x: 50, y: 50, s: 100 }, i.art || {});
    i.sins = i.sins || []; i.attrs = i.attrs || []; i.resist = i.resist || []; i.effects = i.effects || [];
    i.skills = i.skills || []; i.passives = i.passives || []; i.extra = i.extra || []; return i;
  };
  LC.normalize = c => {
    const d = LC.newCampaign(c.name || 'CAMPANHA');
    const merge = (a, b) => { for (const k in b) if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) { a[k] = merge(a[k] || {}, b[k]); } else a[k] = b[k]; return a; };
    const out = merge(d, c); out.id = c.id || d.id; for (const k in d.icons) if (!out.icons[k] && d.icons[k]) out.icons[k] = d.icons[k]; out.sinners.forEach(x => { x.hp = x.hp || 0; x.speed = x.speed || 0; x.def = x.def || 0; x.sanity = x.sanity || 0; }); return out;
    const art = o => { o.art = Object.assign({ x: 50, y: 50, s: 100 }, o.art || {}); };
    art(out.home); out.players.forEach(art); out.sinners.forEach(art);
    out.items.forEach(LC.normItem);
    out.effects = out.effects || []; out.currencies = out.currencies || [];
  };

  /* ---------- Estado do jogador (por aparelho) ---------- */
  LC.stateKey = () => 'lcs:master:' + LC.S.camp.id;
  LC.newState = () => ({ playerId: null, wallet: { ...LC.S.camp.start }, inv: {}, read: {}, claimed: {}, bought: {}, pity: {}, codes: {}, hist: [], acct: String(Math.floor(1e9 + Math.random() * 9e9)), sound: true });
  /* mestre: estado de teste fica no aparelho. Jogador: o estado é da CONTA e vem do servidor (LC.enterPlayer) */
  LC.loadState = () => {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(LC.stateKey())); } catch { }
    LC.S.st = s || LC.newState(); return LC.S.st;
  };
  /* jogador: só "lido" e som vão ao servidor; saldo e itens NUNCA saem do aparelho para o servidor */
  let stT;
  LC.saveState = () => {
    if (LC.S.mode === 'player') { clearTimeout(stT); stT = setTimeout(LC.flushState, 500); return; }
    try { localStorage.setItem(LC.stateKey(), JSON.stringify(LC.S.st)); } catch { }
  };
  LC.flushState = async () => {
    clearTimeout(stT); if (LC.S.mode !== 'player' || !LC.S.camp || !LC.S.st) return;
    try { await LC.net.savePrefs(LC.S.camp.id, { read: LC.S.st.read, sound: LC.S.st.sound }); } catch (e) { console.error(e); }
  };
  window.addEventListener('pagehide', () => { if (LC.S.mode === 'player') LC.flushState(); });
  LC.S = { camp: null, mode: 'player', st: null, page: 'window', sub: null };

  /* ---------- Consultas ---------- */
  LC.item = id => LC.S.camp.items.find(i => i.id === id);
  LC.sinner = id => LC.S.camp.sinners.find(i => i.id === id);
  LC.player = () => LC.S.camp.players.find(p => p.id === LC.S.st.playerId);
  LC.owns = id => (LC.S.st.inv[id] || 0) > 0 || (!!LC.S.st.playerId && (LC.item(id) || {}).owner === LC.S.st.playerId);
  LC.RAR = { 1: { l: '0', c: '#d9bb86', n: 'Comum', img: 'assets/ui/rar-1.webp' }, 2: { l: '00', c: '#e8402f', n: 'Raro', img: 'assets/ui/rar-2.webp' }, 3: { l: '000', c: '#ffd426', n: 'Épico', img: 'assets/ui/rar-3.webp' } };
  LC.rarImg = (r, c = 'rarimg') => `<img class="${c}" src="${(LC.RAR[r] || LC.RAR[1]).img}" alt="${(LC.RAR[r] || LC.RAR[1]).l}">`;
  LC.SINS = [['wrath', 'Ira'], ['lust', 'Luxúria'], ['sloth', 'Preguiça'], ['gluttony', 'Gula'], ['gloom', 'Melancolia'], ['pride', 'Orgulho'], ['envy', 'Inveja']];
  LC.DMG = [['pierce', 'Perfurante'], ['slash', 'Cortante'], ['blunt', 'Contundente']];
  LC.STATS = [['hp', 'HP', 'stat-hp'], ['speed', 'Velocidade', 'stat-speed'], ['def', 'Defesa', 'stat-def'], ['sanity', 'Sanidade', 'stat-sanity']];
  LC.ui = n => `assets/ui/${n}.webp`;

  /* moedas: as 4 fixas + as que o mestre criar */
  LC.curs = () => [...LC.CUR.map(k => ({ id: k, name: LC.S.camp.labels[k], icon: LC.S.camp.icons[k], builtin: true })), ...(LC.S.camp.currencies || []).map(x => ({ id: x.id, name: x.name, icon: x.icon, builtin: false, desc: x.desc, cat: x.cat, rules: x.rules, value: x.value }))];
  LC.curIds = () => LC.curs().map(x => x.id);
  LC.curName = id => (LC.curs().find(x => x.id === id) || { name: id }).name;
  LC.giveList = r => { const out = []; for (const k of LC.curIds()) if (r && r[k]) out.push({ cur: k, n: r[k] }); for (const id of (r && r.items) || []) out.push({ item: id }); return out; };
  LC.give = (reward) => {
    const st = LC.S.st; const out = [];
    for (const k of LC.curIds()) if (reward[k]) { st.wallet[k] = (st.wallet[k] || 0) + reward[k]; out.push({ cur: k, n: reward[k] }); }
    for (const id of reward.items || []) { st.inv[id] = (st.inv[id] || 0) + 1; out.push({ item: id }); }
    LC.saveState(); return out;
  };
  LC.rewardText = r => {
    const t = [];
    for (const k of LC.curIds()) if (r && r[k]) t.push(`${r[k]} ${LC.curName(k)}`);
    for (const id of (r && r.items) || []) { const i = LC.item(id); if (i) t.push(i.name); }
    return t.join(' · ');
  };
})(window.LC);
