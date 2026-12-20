/* ====== Contas, campanhas na nuvem e ações do jogo ======
   Dois "motores" com a mesma interface:
   - supabase: contas e dados reais; as regras do jogo rodam NO SERVIDOR (supabase/schema.sql)
   - local:    modo demonstração (tudo só neste navegador), usado enquanto config.js estiver vazio
*/
window.LC = window.LC || {};
(function (LC) {
  const CFG = window.LC_SUPABASE || {};
  const useSb = !!(CFG.url && CFG.anonKey);
  const N = LC.net = { mode: useSb ? 'supabase' : 'local', demo: !useSb, user: null };

  /* ---------- utilidades comuns ---------- */
  const hash = s => { let a = 0x811c9dc5, b = 5381; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a ^= c; a = Math.imul(a, 16777619); b = ((b << 5) + b + c) | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36) + s.length.toString(36); };
  const AL = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const mkCode = () => Array.from({ length: 6 }, () => AL[crypto.getRandomValues(new Uint8Array(1))[0] % AL.length]).join('');
  const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join('');
  const cleanName = n => String(n || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
  const toEmail = n => cleanName(n) + '@campanha-limbus.com';
  const fail = m => { const e = new Error(m); e.user = true; throw e; };
  N.cleanName = cleanName;

  /* imagens ficam em linhas separadas (uma por hash) para a campanha ficar leve */
  const pack = camp => {
    const assets = {};
    const text = JSON.stringify(camp, (k, v) => { if (typeof v === 'string' && v.startsWith('data:')) { const h = hash(v); assets[h] = v; return 'asset:' + h; } return v; });
    return { text, assets };
  };
  const unpack = async (text, cid, fetchAssets) => {
    const ids = [...new Set([...text.matchAll(/"asset:([a-z0-9]+)"/g)].map(m => m[1]))];
    const got = {}, miss = [];
    await Promise.all(ids.map(async id => { const d = await LC.db.get('asset:' + cid + ':' + id); if (d) got[id] = d; else miss.push(id); }));
    for (let i = 0; i < miss.length; i += 6) {
      const part = miss.slice(i, i + 6), res = await fetchAssets(part);
      for (const id of part) { got[id] = res[id] || ''; if (res[id]) await LC.db.set('asset:' + cid + ':' + id, res[id]); }
    }
    return JSON.parse(text, (k, v) => (typeof v === 'string' && v.startsWith('asset:')) ? (got[v.slice(6)] || '') : v);
  };
  const chain = () => { let p = Promise.resolve(); return fn => (p = p.then(fn, fn)); };
  const checkPass = pw => { if (String(pw).length < 8) fail('A senha precisa de pelo menos 8 caracteres.'); };
  const checkName = n => { if (cleanName(n).length < 3) fail('Use um nome de usuário com pelo menos 3 letras ou números.'); };

  /* =====================================================================
     MOTOR LOCAL (demonstração)
     ===================================================================== */
  const sess = { get: k => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch { } } };
  const kv = { get: async (k, d) => (await LC.db.get('net:' + k)) ?? d, set: (k, v) => LC.db.set('net:' + k, v) };
  const lq = chain();
  const E = () => LC.engine;

  const local = {
    async init() { const u = sess.get('net:user'); N.user = u ? JSON.parse(u) : null; return N.user; },
    async signUp(name, pw) {
      checkName(name); checkPass(pw);
      const users = await kv.get('users', {}), k = cleanName(name); if (users[k]) fail('Esse usuário já existe.');
      users[k] = { uid: 'u' + rid(), name: name.trim(), pw }; await kv.set('users', users);
      N.user = { uid: users[k].uid, name: users[k].name }; sess.set('net:user', JSON.stringify(N.user)); return N.user;
    },
    async signIn(name, pw) {
      const u = (await kv.get('users', {}))[cleanName(name)]; if (!u || u.pw !== pw) fail('Usuário ou senha incorretos.');
      N.user = { uid: u.uid, name: u.name }; sess.set('net:user', JSON.stringify(N.user)); return N.user;
    },
    async signOut() { N.user = null; sess.set('net:user', null); },
    async listMine() {
      const camps = await kv.get('camps', {}), out = [];
      for (const [id, c] of Object.entries(camps)) {
        if (c.owner === N.user.uid) out.push({ id, name: c.name, role: 'master', code: c.code, updated: c.updated });
        else if ((await kv.get('members:' + id, {}))[N.user.uid]) out.push({ id, name: c.name, role: 'player', updated: c.updated });
      }
      return out.sort((a, b) => (b.updated || 0) - (a.updated || 0));
    },
    createCampaign: camp => lq(async () => {
      camp.id = 'c' + rid(); const camps = await kv.get('camps', {});
      let code; do { code = mkCode(); } while (Object.values(camps).some(c => c.code === code));
      camps[camp.id] = { owner: N.user.uid, name: camp.name, code, data: LC.clone(camp), updated: Date.now() }; await kv.set('camps', camps); return camp.id;
    }),
    joinByCode: code => lq(async () => {
      code = String(code || '').trim().toUpperCase(); const camps = await kv.get('camps', {});
      const id = Object.keys(camps).find(i => camps[i].code === code); if (!id) fail('Código inválido.');
      const m = await kv.get('members:' + id, {});
      if (!m[N.user.uid] && camps[id].owner !== N.user.uid) { m[N.user.uid] = { name: N.user.name, slot: null, state: E().norm({}, camps[id].data) }; await kv.set('members:' + id, m); }
      const me = m[N.user.uid]; if (me && !me.slot) { const used = new Set(Object.values(m).map(x => x.slot).filter(Boolean)); const p = (camps[id].data.players || []).find(x => !used.has(x.id)); if (p) { me.slot = p.id; await kv.set('members:' + id, m); } }
      return id;
    }),
    async loadCampaign(id) {
      const c = (await kv.get('camps', {}))[id]; if (!c) fail('Campanha não encontrada.');
      if (c.owner === N.user.uid) return { camp: LC.clone(c.data), role: 'master', code: c.code };
      const me = (await kv.get('members:' + id, {}))[N.user.uid]; if (!me) fail('Campanha não encontrada.');
      return { camp: E().filterFor(c.data, me.state, me.slot), role: 'player', slot: me.slot };
    },
    async getVersion(id) { const c = (await kv.get('camps', {}))[id]; const me = (await kv.get('members:' + id, {}))[N.user.uid]; return c ? c.updated + ':' + ((me && me.slot) || '') : null; },
    saveCampaign: camp => lq(async () => {
      const camps = await kv.get('camps', {}); const c = camps[camp.id]; if (!c || c.owner !== N.user.uid) return;
      c.data = LC.clone(camp); c.name = camp.name; c.updated = Date.now(); await kv.set('camps', camps);
    }),
    async loadMe(id) {
      const c = (await kv.get('camps', {}))[id], me = (await kv.get('members:' + id, {}))[N.user.uid]; if (!me) fail('Você não está nesta campanha.');
      return { slot: me.slot, state: E().norm(me.state, c.data) };
    },
    savePrefs: (id, p) => lq(async () => {
      const all = await kv.get('members:' + id, {}), me = all[N.user.uid]; if (!me) return;
      for (const k of Object.keys(p.read || {})) if (/^[a-z]+:[A-Za-z0-9_-]{1,40}$/.test(k)) me.state.read[k] = 1;
      if (typeof p.sound === 'boolean') me.state.sound = p.sound; await kv.set('members:' + id, all);
    }),
    act: (id, kind, args) => lq(async () => {
      const camps = await kv.get('camps', {}), all = await kv.get('members:' + id, {}), me = all[N.user.uid], c = camps[id];
      if (!me || !c) fail('Você não está nesta campanha.'); if (!me.slot) fail('Escolha um personagem primeiro.');
      const r = E()[kind](c.data, me.state, { ...args, slot: me.slot }); await kv.set('members:' + id, all); return r;
    }),
    ensureSlot: id => lq(async () => {
      const camps = await kv.get('camps', {}), all = await kv.get('members:' + id, {}), me = all[N.user.uid]; if (!me) fail('Você não está nesta campanha.');
      if (me.slot) return me.slot; const used = new Set(Object.values(all).map(m => m.slot).filter(Boolean));
      const p = (camps[id].data.players || []).find(x => !used.has(x.id)); if (!p) return null;
      me.slot = p.id; await kv.set('members:' + id, all); return p.id;
    }),
    setSlot: (id, uid, slot) => lq(async () => {
      const all = await kv.get('members:' + id, {}); if (!all[uid]) return;
      if (slot && Object.entries(all).some(([u, m]) => u !== uid && m.slot === slot)) fail('Esse personagem já está com outra conta.');
      all[uid].slot = slot || null; await kv.set('members:' + id, all);
    }),
    async members(id) { const all = await kv.get('members:' + id, {}); return Object.entries(all).map(([uid, m]) => ({ uid, name: m.name, slot: m.slot, st: m.state })); },
    removeMember: (id, uid) => lq(async () => { const all = await kv.get('members:' + id, {}); delete all[uid]; await kv.set('members:' + id, all); }),
    newCode: id => lq(async () => { const camps = await kv.get('camps', {}); let code; do { code = mkCode(); } while (Object.values(camps).some(c => c.code === code)); camps[id].code = code; await kv.set('camps', camps); return code; })
  };

  /* =====================================================================
     MOTOR SUPABASE (contas e dados reais; regras no servidor)
     ===================================================================== */
  let sb;
  const loadScript = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Não consegui carregar a biblioteca do Supabase (sem internet?).')); document.head.append(s); });
  const sbq = chain();
  const known = new Set();
  const rpc = async (fn, args) => {
    const { data, error } = await sb.rpc(fn, args || {});
    if (error) fail(/fetch|network/i.test(error.message) ? 'Sem conexão com o servidor.' : error.message);
    if (data && typeof data === 'object' && !Array.isArray(data) && data.error) fail(data.error);
    return data;
  };
  const ok = ({ error }) => { if (error) fail(error.message); };
  const authErr = e => {
    const m = String((e && e.message) || '');
    if (/already registered|already been registered/i.test(m)) return 'Esse usuário já existe.';
    if (/invalid login/i.test(m)) return 'Usuário ou senha incorretos.';
    if (/password/i.test(m) && /(least|short|weak)/i.test(m)) return 'A senha precisa de pelo menos 8 caracteres.';
    if (/rate limit|too many/i.test(m)) return 'Muitas tentativas. Espere um pouco.';
    if (/email.*(confirm|not confirmed)/i.test(m)) return 'A confirmação de e-mail precisa estar DESLIGADA no Supabase (veja o README).';
    if (/fetch|network/i.test(m)) return 'Sem conexão com o servidor.';
    return m || 'Erro ao entrar.';
  };
  const uploadAssets = async (cid, assets) => {
    const rows = Object.entries(assets).filter(([h]) => !known.has(cid + ':' + h)).map(([h, d]) => ({ campaign_id: cid, id: h, data: d }));
    for (let i = 0; i < rows.length; i += 3) {
      ok(await sb.from('assets').upsert(rows.slice(i, i + 3), { onConflict: 'campaign_id,id', ignoreDuplicates: true }));
      rows.slice(i, i + 3).forEach(r => known.add(cid + ':' + r.id));
    }
  };
  const fetchAssets = cid => async ids => { const r = await rpc('get_assets', { p_cid: cid, p_ids: ids }); const o = {}; (r || []).forEach(x => { o[x.id] = x.data; }); return o; };
  const setUser = u => { N.user = u ? { uid: u.id, name: (u.user_metadata && u.user_metadata.name) || (u.email || '').split('@')[0] } : null; };

  const supa = {
    async init() {
      await loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js');
      sb = window.supabase.createClient(CFG.url, CFG.anonKey, { auth: { persistSession: true, autoRefreshToken: true } });
      const { data } = await sb.auth.getSession(); setUser(data.session && data.session.user); return N.user;
    },
    async signUp(name, pw) {
      checkName(name); checkPass(pw);
      const { data, error } = await sb.auth.signUp({ email: toEmail(name), password: pw, options: { data: { name: name.trim() } } });
      if (error) fail(authErr(error));
      if (!data.session) fail('A confirmação de e-mail precisa estar DESLIGADA no Supabase (veja o README).');
      setUser(data.session.user); return N.user;
    },
    async signIn(name, pw) {
      const { data, error } = await sb.auth.signInWithPassword({ email: toEmail(name), password: pw });
      if (error) fail(authErr(error)); setUser(data.user); return N.user;
    },
    async signOut() { await sb.auth.signOut(); N.user = null; },
    async listMine() { return ((await rpc('my_campaigns')) || []).map(c => ({ ...c, role: c.role === 'owner' ? 'master' : 'player', updated: Date.parse(c.updated) })); },
    createCampaign: camp => sbq(async () => {
      const { text, assets } = pack(camp);
      const { data, error } = await sb.from('campaigns').insert({ owner: N.user.uid, name: camp.name, data: JSON.parse(text) }).select('id').single();
      if (error) fail(error.message); camp.id = data.id;
      await uploadAssets(camp.id, assets); await rpc('new_code', { p_cid: camp.id }); return camp.id;
    }),
    async joinByCode(code) { const r = await rpc('join_campaign', { p_code: code }); return r.id; },
    async loadCampaign(id) {
      const r = await rpc('get_campaign', { p_cid: id });
      return { camp: await unpack(JSON.stringify(r.data), id, fetchAssets(id)), role: r.role === 'owner' ? 'master' : 'player', code: r.code, slot: r.slot };
    },
    getVersion: id => rpc('get_version', { p_cid: id }),
    saveCampaign: camp => sbq(async () => {
      const { text, assets } = pack(camp); await uploadAssets(camp.id, assets);
      ok(await sb.from('campaigns').update({ name: camp.name, data: JSON.parse(text) }).eq('id', camp.id));
    }),
    loadMe: id => rpc('get_me', { p_cid: id }),
    savePrefs: (id, p) => rpc('save_prefs', { p_cid: id, p_read: p.read || {}, p_sound: typeof p.sound === 'boolean' ? p.sound : null }),
    async act(id, kind, a) {
      if (kind === 'extract') return rpc('act_extract', { p_cid: id, p_banner: a.bannerId, p_n: a.n });
      if (kind === 'buy') return rpc('act_buy', { p_cid: id, p_shop: a.shopId });
      if (kind === 'claim') return rpc('act_claim', { p_cid: id, p_ids: a.ids });
      if (kind === 'redeem') return rpc('act_redeem', { p_cid: id, p_code: a.code });
      fail('Ação desconhecida.');
    },
    async members(id) {
      const { data, error } = await sb.from('members').select('user_id,name,slot,state').eq('campaign_id', id); if (error) fail(error.message);
      return data.map(m => ({ uid: m.user_id, name: m.name, slot: m.slot, st: m.state }));
    },
    async setSlot(id, uid, slot) { const { error } = await sb.from('members').update({ slot: slot || null }).eq('campaign_id', id).eq('user_id', uid); if (error) fail(/duplicate|unique/i.test(error.message) ? 'Esse personagem já está com outra conta.' : error.message); },
    ensureSlot: id => rpc('ensure_slot', { p_cid: id }),
    async removeMember(id, uid) { ok(await sb.from('members').delete().eq('campaign_id', id).eq('user_id', uid)); },
    newCode: id => rpc('new_code', { p_cid: id })
  };

  Object.assign(N, useSb ? supa : local);
})(window.LC);
