/* ====== Regras do jogo (sorteio, compra, caixa, códigos) ======
   Funções puras, sem DOM. Rodam:
   - no modo demonstração e na pré-visualização do mestre (neste navegador);
   - NO SERVIDOR, para os jogadores (supabase/schema.sql tem a mesma lógica em SQL).
   O jogador nunca altera saldo ou itens diretamente: ele só pede a ação. */
window.LC = window.LC || {};
(function (LC) {
  const BASE = ['lunacy', 'tickets', 'res2', 'enk', 'shard'];
  const curIds = camp => [...BASE, ...(camp.currencies || []).map(x => x.id)];
  const curName = (camp, id) => (camp.labels || {})[id] || ((camp.currencies || []).find(x => x.id === id) || {}).name || id;
  const E = LC.engine = {};
  const err = m => Object.assign(new Error(m), { user: true });
  const w = p => Math.max(0, +p.weight || 0);

  E.rates = (camp, b) => {
    const items = new Map((camp.items || []).filter(i => i.active !== false).map(i => [i.id, i]));
    const l = (b.pool || []).map(p => ({ p, it: items.get(p.itemId) })).filter(x => x.it && w(x.p) > 0);
    const tot = l.reduce((s, x) => s + w(x.p), 0) || 1;
    return l.map(x => ({ item: x.it, pct: w(x.p) / tot * 100, featured: !!x.p.featured, w: w(x.p) }));
  };
  const pick = list => {
    const tot = list.reduce((s, x) => s + x.w, 0); let r = Math.random() * tot;
    for (const x of list) { r -= x.w; if (r <= 0) return x.item; }
    return list[list.length - 1].item;
  };
  E.roll = (rt, b, n, pity0) => {
    const minR = +b.pityMin || 3, N = +b.pityN || 0; let pity = pity0 || 0; const res = [];
    for (let i = 0; i < n; i++) {
      pity++; let it; const hi = rt.filter(x => x.item.rarity >= minR);
      if (N > 0 && pity >= N && hi.length) it = pick(hi); else it = pick(rt);
      if (it.rarity >= minR) pity = 0;
      res.push(it);
    }
    const g = +b.guarantee10 || 0;
    if (n >= 10 && g && !res.some(i => i.rarity >= g)) {
      const hi = rt.filter(x => x.item.rarity >= g);
      if (hi.length) res[res.length - 1] = pick(hi);
      pity = pity0 || 0; for (const it of res) { pity++; if (it.rarity >= minR) pity = 0; }
    }
    return { res, pity };
  };

  E.norm = (st, camp) => {
    st = st || {};
    st.wallet = st.wallet || { ...(camp.start || {}) }; st.inv = st.inv || {}; st.read = st.read || {}; st.claimed = st.claimed || {};
    st.bought = st.bought || {}; st.pity = st.pity || {}; st.codes = st.codes || {}; st.hist = st.hist || [];
    return st;
  };
  E.give = (st, r, camp) => {
    r = r || {};
    for (const k of (camp ? curIds(camp) : Object.keys(r).filter(k => k !== 'items'))) if (+r[k]) st.wallet[k] = (st.wallet[k] || 0) + (+r[k]);
    for (const id of r.items || []) st.inv[id] = (st.inv[id] || 0) + 1;
    return st;
  };
  E.hasReward = m => !!m.reward && (Object.keys(m.reward).some(k => k !== 'items' && +m.reward[k]) || (m.reward.items || []).length > 0);
  E.mailsFor = (camp, slot) => (camp.mail || []).filter(m => !m.to || !slot || m.to === slot);

  E.extract = (camp, st, { bannerId, n, slot }) => {
    n = +n >= 10 ? 10 : 1; E.norm(st, camp);
    const b = (camp.banners || []).find(x => x.id === bannerId); if (!b) throw err('Extração não encontrada.');
    const rt = E.rates(camp, b); if (!rt.length) throw err('Esta extração ainda não tem itens.');
    const cost = n >= 10 ? +b.cost10 : +b.cost1, cur = b.currency || 'tickets';
    if (!(cost >= 0)) throw err('Custo inválido.');
    if ((st.wallet[cur] || 0) < cost) throw err(`${curName(camp, cur)} insuficiente.`);
    st.wallet[cur] -= cost;
    const { res, pity } = E.roll(rt, b, n, st.pity[b.id] || 0); st.pity[b.id] = pity;
    /* ID/EGO atribuída a OUTRO jogador não vai para ele nem para quem sorteou: vira shard de quem sorteou */
    const sv = r => +((camp.shards || {})[r]) >= 0 && (camp.shards || {})[r] !== undefined && (camp.shards || {})[r] !== '' ? +(camp.shards || {})[r] : ({ 3: 100, 2: 30 }[r] || 10);
    const shards = [], peek = {};
    for (const it of res) {
      if (it.owner && it.owner !== slot) { const v = sv(it.rarity); st.wallet.shard = (st.wallet.shard || 0) + v; shards.push(v); peek[it.id] = { id: it.id, type: it.type, rarity: it.rarity, name: it.name, sin: it.sin, dmg: it.dmg, tier: it.tier, img: '' }; }
      else { st.inv[it.id] = (st.inv[it.id] || 0) + 1; shards.push(0); }
    }
    st.hist.unshift({ t: Date.now(), b: b.name, ids: res.map(i => i.id) }); st.hist.length = Math.min(st.hist.length, 60);
    return { ids: res.map(i => i.id), shards, peek, state: st };
  };

  E.buy = (camp, st, { shopId }) => {
    E.norm(st, camp);
    const s = (camp.shop || []).find(x => x.id === shopId); if (!s) throw err('Item não encontrado.');
    const cur = s.currency || 'lunacy', lim = +s.stock || 0, bought = st.bought[shopId] || 0;
    if (lim && bought >= lim) throw err('Esgotado.');
    if (!(+s.price >= 0)) throw err('Preço inválido.');
    if ((st.wallet[cur] || 0) < +s.price) throw err(`${curName(camp, cur)} insuficiente.`);
    st.wallet[cur] -= +s.price; st.bought[shopId] = bought + 1; E.give(st, s.give || {}, camp);
    return { state: st };
  };

  E.claim = (camp, st, { ids, slot }) => {
    E.norm(st, camp); const got = [];
    for (const m of E.mailsFor(camp, slot)) if ((ids || []).includes(m.id) && E.hasReward(m) && !st.claimed[m.id]) { st.claimed[m.id] = 1; E.give(st, m.reward, camp); got.push(m.id); }
    return { state: st, ids: got };
  };

  E.redeem = (camp, st, { code }) => {
    E.norm(st, camp); code = String(code || '').trim().toUpperCase(); if (!code) throw err('Digite o código.');
    const cd = (camp.codes || []).find(x => String(x.code || '').toUpperCase() === code);
    if (!cd) throw err('Código inválido.');
    if (st.codes[code]) throw err('Código já usado.');
    st.codes[code] = 1; E.give(st, cd.reward || {}, camp);
    return { state: st, reward: cd.reward || {} };
  };

  /* O que um jogador pode ver da campanha (o servidor faz o mesmo em SQL).
     Pecadores que ele não tem, itens ainda não revelados, códigos e mensagens dos outros NÃO são enviados. */
  E.filterFor = (camp, st, slot) => {
    const c = JSON.parse(JSON.stringify(camp)); st = st || {};
    const me = (c.players || []).find(p => p.id === slot); const own = new Set(me ? me.sinners : []);
    c.codes = [];
    c.mail = E.mailsFor(c, slot);
    c.players.forEach(p => { if (p.id !== slot) p.sinners = []; });
    c.sinners = c.sinners.map(s => own.has(s.id) ? s : { id: s.id, name: '???', img: '', desc: '', hp: 0, speed: 0, def: 0, sanity: 0 });
    /* IDs/EGOs: 'owner' = atribuída pelo mestre a um personagem (só ele vê). Vazio = acervo geral.
       "Desativada" some para quem não tem; "secreta" vira "???" até o jogador obter */
    const owned = new Set([...Object.keys(st.inv || {}).filter(k => st.inv[k] > 0), ...c.items.filter(i => slot && i.owner === slot).map(i => i.id)]);
    c.items = c.items.filter(i => i.active !== false || owned.has(i.id)).map(i => (i.owner && i.owner !== slot && !owned.has(i.id)) ? { id: i.id, type: i.type, rarity: i.rarity, name: '???', secret: true, foreign: true, active: true, order: i.order, owner: '', sinner: '', sin: '', sins: [], dmg: '', tier: 0, img: '', desc: '', skills: [], passives: [], effects: [], resist: [], attrs: [], extra: [], info: '', icon: '' } : i).map(i => (i.secret && !i.foreign && !owned.has(i.id))
      ? { id: i.id, type: i.type, rarity: i.rarity, name: '???', secret: true, active: i.active, order: i.order, owner: '', sinner: '', sin: '', sins: [], dmg: '', tier: 0, img: '', desc: '', skills: [], passives: [], effects: [], resist: [], attrs: [], extra: [], info: '', icon: '' } : i);
    return c;
  };
})(window.LC);
