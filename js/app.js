/* ====== Interface do jogo: telas, páginas e navegação ====== */
(function (LC) {
  const { $, $$, esc, h } = LC;
  const W = 1800, H = 810;

  LC.icons = {
    megaphone: '<svg viewBox="0 0 48 48"><path d="M8 20v8h6l14 8V12L14 20z" fill="currentColor"/><path d="M33 18c3 2 3 10 0 12M37 14c6 4 6 16 0 20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M12 28l3 10h5l-2-8" fill="currentColor"/></svg>',
    mail: '<svg viewBox="0 0 48 48"><rect x="6" y="11" width="36" height="26" rx="3" fill="currentColor"/><path d="M8 14l16 13 16-13" fill="none" stroke="#2b160a" stroke-width="3"/></svg>',
    gear: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="16.500" fill="none" stroke="currentColor" stroke-width="7" stroke-dasharray="6.500 6.480"/><circle cx="24" cy="24" r="14" fill="currentColor"/><circle cx="24" cy="24" r="6.500" fill="#2b160a"/></svg>',
    ticket: '<svg viewBox="0 0 32 32"><path d="M3 9h26v5a2.500 2.500 0 000 5v5H3v-5a2.500 2.500 0 000-5z" fill="currentColor"/><path d="M11 10v12" stroke="#1c2c14" stroke-dasharray="2 2" stroke-width="1.500"/></svg>',
    module: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="currentColor"/><circle cx="16" cy="16" r="6" fill="#16301f"/><circle cx="16" cy="16" r="2.500" fill="currentColor"/></svg>',
    rose: '<svg viewBox="0 0 32 32"><circle cx="16" cy="13" r="8" fill="currentColor"/><path d="M16 6c-5 2-7 7-4 11M16 6c4 1 7 5 5 10M13 12c2-3 6-2 6 1s-5 4-5 1" fill="none" stroke="#3a0505" stroke-width="1.500"/><path d="M16 21v10M16 26l5-3M16 28l-5-2" stroke="#4a9a4a" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
    back: '<svg viewBox="0 0 32 32"><path d="M20 6L9 16l11 10" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 10V7a4 4 0 018 0v3" stroke="currentColor" stroke-width="2.500" fill="none"/></svg>'
  };
  LC.nav = {
    window: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"><rect x="6" y="13" width="36" height="26" rx="4"/><rect x="12" y="19" width="24" height="14" rx="1"/><path d="M17 8l7 5 7-5"/></svg>',
    sinners: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"><circle cx="17" cy="15" r="6"/><path d="M6 38c0-9 5-14 11-14s11 5 11 14z"/><circle cx="33" cy="17" r="5"/><path d="M30 25c6-1 12 3 12 13H32"/></svg>',
    drive: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"><circle cx="24" cy="24" r="17"/><circle cx="24" cy="24" r="5"/><path d="M24 29v12M19 22L8 19M29 22l11-3"/></svg>',
    extract: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"><path d="M24 5l16 9v20l-16 9-16-9V14z"/><circle cx="24" cy="24" r="7"/><path d="M24 17v-6M24 37v-6M17 24h-6M37 24h-6"/></svg>',
    dispense: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"><rect x="8" y="6" width="32" height="38" rx="3"/><rect x="13" y="11" width="22" height="14"/><path d="M13 31h22M17 38h14M19 17h10"/></svg>'
  };
  const CURICON = { lunacy: 'rose', tickets: 'ticket', res2: 'module', enk: 'module', shard: 'module' };
  const ico = k => { const cc = (LC.S.camp.currencies || []).find(x => x.id === k); const u = cc ? cc.icon : (LC.S.camp.icons || {})[k]; return `<i class="ci c-${esc(k)}">${u ? `<img src="${LC.url(u)}" alt="">` : LC.icons[CURICON[k] || 'ticket']}</i>`; };
  /* imagem enquadrada pelo mestre: posição (x,y em %) e escala (s em %) */
  LC.artImg = (src, a, cls = '') => { a = a || {}; return `<div class="art ${cls}"><img src="${LC.url(src)}" alt="" draggable="false" style="--ax:${Number.isFinite(+a.x) && a.x !== '' && a.x != null ? +a.x : 50}%;--ay:${Number.isFinite(+a.y) && a.y !== '' && a.y != null ? +a.y : 50}%;--as:${(+a.s || 100) / 100}"></div>`; };
  const uic = (k, fallback) => { const u = (LC.S.camp.icons || {})[k]; return u ? `<img class="uic" src="${LC.url(u)}" alt="">` : fallback; };

  /* ---------- Ajuste de escala do palco ---------- */
  LC.fit = () => {
    const vp = $('#viewport'), st = $('#stage');
    const pw = document.body.classList.contains('panel-open') ? 560 : 0;
    const vw = innerWidth - pw, vh = innerHeight;
    const s = Math.min(vw / W, vh / H);
    st.style.transform = `scale(${s})`;
    st.style.left = Math.max(0, (vw - W * s) / 2) + 'px'; st.style.top = Math.max(0, (vh - H * s) / 2) + 'px';
    document.body.classList.toggle('portrait', innerHeight > innerWidth && innerWidth < 800);
  };
  addEventListener('resize', LC.fit);

  LC.toast = msg => {
    const inStage = $('#stage').classList.contains('on'); const t = h('div', { class: 'toast', style: inStage ? null : { position: 'fixed' } }, msg); (inStage ? $('#stage') : document.body).append(t); setTimeout(() => t.classList.add('out'), 1800); setTimeout(() => t.remove(), 2300);
  };
  LC.modal = (html, cls = '') => {
    const m = h('div', { class: 'modal ' + cls, html: `<div class="modal-box">${html}<button class="modal-x" aria-label="Fechar">✕</button></div>` });
    m.addEventListener('click', e => { if (e.target === m || e.target.closest('.modal-x')) { m.remove(); LC.sfx.back(); } });
    $('#stage').append(m); return m;
  };

  /* ---------- Tema ---------- */
  LC.applyTheme = () => {
    const t = LC.S.camp.theme, r = document.documentElement.style;
    r.setProperty('--frame', t.frame); r.setProperty('--accent', t.accent); r.setProperty('--text', t.text); r.setProperty('--nav', t.nav); r.setProperty('--bgc', t.bgColor);
    document.title = LC.S.camp.name + ' · Campanha';
  };

  /* ---------- Contagens ---------- */
  const mails = () => LC.S.camp.mail.filter(m => !m.to || !LC.S.st.playerId || m.to === LC.S.st.playerId);
  const unread = kind => (kind === 'mail' ? mails() : LC.S.camp[kind]).filter(x => !LC.S.st.read[kind + ':' + x.id] || (kind === 'mail' && x.reward && hasReward(x) && !LC.S.st.claimed[x.id])).length;
  const hasReward = m => !!m.reward && (Object.keys(m.reward).some(k => k !== 'items' && +m.reward[k]) || (m.reward.items || []).length > 0);
  const mailPending = () => mails().filter(m => hasReward(m) && !LC.S.st.claimed[m.id]);
  const owned = pid => { const p = LC.S.camp.players.find(x => x.id === pid); return p ? p.sinners : null; };
  const visibleSinner = id => { const o = owned(LC.S.st.playerId); return !o || o.includes(id); };

  /* ---------- Render principal ---------- */
  LC.render = () => {
    if (LC.busy || !LC.S.camp) return;
    const S = LC.S, c = S.camp, L = c.labels, st = S.st;
    LC.applyTheme();
    const stage = $('#stage');
    const keepScroll = $$('.scroll', stage).map(e => e.scrollTop);
    stage.classList.toggle('edit-on', !!LC.editMode && S.mode === 'master');
    const t = c.theme;
    const page = S.page;
    let area = '';
    if (page === 'window') area = windowHTML();
    else area = `<div class="page ${page === 'mail' ? 'mailp' : ''}">${pageHTML()}</div>`;
    const lv = String(((LC.player() || {}).level) || 1).padStart(3, '0');
    const dots = { news: unread('news'), mail: unread('mail') };
    const navs = [['window', L.window], ['sinners', L.sinners], ['drive', L.drive], ['extract', L.extract], ['dispense', L.dispense]];
    stage.innerHTML = `
      <div class="stage-bg" style="${LC.bg(t.bgImage)}" data-edit="campaign"></div>
      <div class="stage-noise"></div>
      ${area}
      <div class="hud" data-edit="campaign">
        <div class="hud-lv"><small>NO. ${esc(((LC.player() || {}).name || 'MESTRE').toUpperCase())}</small><span>${esc(L.level)}</span><b>${lv}</b></div><i class="redbar"></i>
        <div class="hud-logo">${c.logoImg ? `<img src="${LC.url(c.logoImg)}" alt="">` : `<span>${esc(c.logoText || c.name)}</span>`}</div>
        <div class="hud-res">
          <div class="hud-res-top"><span class="pill" title="${esc(L.tickets)}">${ico('tickets')}<b>${st.wallet.tickets || 0}</b></span><span class="pill" title="${esc(L.res2)}">${ico('res2')}<b>${st.wallet.res2 || 0}</b></span></div>
          <div class="enk" title="${esc(L.enk)}"><i style="width:${Math.min(100, (st.wallet.enk || 0) / (c.enkMax || 1) * 100)}%"></i><em>${st.wallet.enk || 0}/${c.enkMax}</em></div>
        </div>
        <div class="hud-lun">${ico('lunacy')}<div><small>${esc(L.lunacy)}</small><b>${st.wallet.lunacy || 0}</b></div></div>
      </div>
      <div class="nav">${navs.map(([k, l]) => `<button class="navb ${page === k ? 'on' : ''}" data-go="${k}" data-edit="campaign"><i>${uic(k, LC.nav[k])}</i><span>${esc(l)}</span></button>`).join('')}</div>
      ${S.mode === 'master' ? '<div class="master-tag">MODO MESTRE · PRÉ-VISUALIZAÇÃO</div>' : ''}`;
    $$('.scroll', stage).forEach((e, i) => { if (keepScroll[i]) e.scrollTop = keepScroll[i]; });
    // pontos vermelhos
    void dots;
  };

  /* TV da Janela: banner da campanha ou, ao clicar no símbolo de um jogador, o banner dele */
  function tvInner() {
    const S = LC.S, c = S.camp, p = S.focusP && c.players.find(x => x.id === S.focusP);
    const img = p && p.banner ? p.banner : c.home.banner, art = p && p.banner ? p.art : c.home.art;
    const cap = p ? `<span class="tv-who"><b>${esc(p.name)}</b><small>${esc(c.labels.level)} ${p.level}</small></span>${(S.mode === 'master' || p.id === S.st.playerId) && p.sinners.length ? `<span class="tv-sin">${p.sinners.map(id => LC.sinner(id)).filter(Boolean).map(x => esc(x.name)).join(' · ')}</span>` : ''}` : LC.nl2br(c.home.caption);
    return `<div class="tv-screen swap ${img ? '' : 'noimg'}">${img ? LC.artImg(img, art, 'tv-art') : ''}
      <div class="tv-scan"></div><div class="tv-vig"></div>${img ? '' : `<div class="tv-ph">${esc(p ? p.name : c.name)}</div>`}
      <div class="tv-cap ${p ? 'who' : ''}">${cap}</div></div>`;
  }
  function updateTV() {
    const tv = $('.tv', $('#stage')); if (!tv) return LC.render();
    tv.innerHTML = tvInner(); tv.dataset.edit = LC.S.focusP ? 'players:' + LC.S.focusP : 'home';
    $$('.slot', $('#stage')).forEach(b => b.classList.toggle('sel', b.dataset.slot === LC.S.focusP));
  }
  function windowHTML() {
    const S = LC.S, c = S.camp, L = c.labels, st = S.st;
    const n = c.players.length, nl = Math.ceil(n / 2);
    const slot = p => `<button class="slot ${p.id === st.playerId ? 'me' : ''} ${p.id === S.focusP ? 'sel' : ''}" data-slot="${p.id}" data-edit="players:${p.id}" title="${esc(p.name)}">
        <span class="slot-in ${p.symbol ? '' : 'q'}" style="${LC.bg(p.symbol)}">${p.symbol ? '' : '?'}</span></button>`;
    const cards = c.home.cards.map(k => `
      <div class="cardb" data-go="${esc(k.go)}" data-edit="home:${k.id}">
        <div class="cardb-img ${k.img ? '' : 'noimg'}" style="${LC.bg(k.img)}"></div>
        <div class="cardb-txt"><small>${esc(k.sub)}</small><b>${esc(k.title)}</b></div></div>`).join('');
    const nNews = unread('news'), nMail = unread('mail');
    return `
      <div class="rail l">${c.players.slice(0, nl).map(slot).join('')}</div>
      <div class="tv" data-edit="${S.focusP ? 'players:' + S.focusP : 'home'}">${tvInner()}</div>
      <div class="rail r">${c.players.slice(nl).map(slot).join('')}</div>
      <div class="side">
        <div class="round-row">
          <button class="round" data-go="news" title="${esc(L.news)}">${uic('news', LC.icons.megaphone)}${nNews ? `<i class="dot">!</i>` : ''}</button>
          <button class="round" data-go="mail" title="${esc(L.mail)}">${uic('mail', LC.icons.mail)}${nMail ? `<i class="dot">!</i>` : ''}</button>
          <button class="round" data-act="settings" title="${esc(L.settings)}">${uic('settings', LC.icons.gear)}</button>
        </div>
        ${cards}
      </div>`;
  }

  function shell(left, inner, cls = '') {
    return `<div class="pl scroll">${left}</div><div class="ptv ${cls}"><div class="ptv-in">${inner}</div><button class="pclose" data-go="window" title="Fechar">✕</button></div>`;
  }
  const chipsOf = r => {
    const L = LC.S.camp.labels; let o = '';
    for (const k of LC.CUR) if (r && r[k]) o += `<span class="rch" title="${esc(L[k])}">${ico(k)}<b>${r[k]}</b></span>`;
    for (const id of (r && r.items) || []) { const i = LC.item(id); if (i) o += `<span class="rch it" style="--rc:${LC.RAR[i.rarity].c}" title="${esc(i.name)}"><i style="${LC.bg(i.img)}">${i.img ? '' : '?'}</i></span>`; }
    return o;
  };

  function pageHTML() {
    const S = LC.S, L = S.camp.labels;
    switch (S.page) {
      case 'sinners': return sinnersPage();
      case 'news': return docsPage('news', S.camp.news);
      case 'drive': return docsPage('drive', S.camp.drive);
      case 'mail': return mailPage();
      case 'extract': return extractPage();
      case 'dispense': return dispensePage();
    }
    return '';
  }

  /* ---------- Pecadores / Acervo ---------- */
  /* ---------- Pecadores / Acervo / Recursos ---------- */
  const DMGN = Object.fromEntries(LC.DMG), SINN = Object.fromEntries(LC.SINS);
  const RES_LV = [['fatal', 'Fatal'], ['weak', 'Fraca'], ['normal', 'Normal'], ['resist', 'Resistente'], ['immune', 'Imune']];
  LC.RES_LV = RES_LV; LC.SKILL_KINDS = [['s1', 'Habilidade 1'], ['s2', 'Habilidade 2'], ['s3', 'Habilidade 3'], ['def', 'Defesa'], ['ctr', 'Contra-ataque'], ['oth', 'Outra']];
  LC.EFF_KINDS = [['buff', 'Benéfico'], ['debuff', 'Prejudicial'], ['neutral', 'Neutro']];
  const effOf = id => (LC.S.camp.effects || []).find(x => x.id === id);
  const effChip = (id, extra = '', fallback = '') => { const e = effOf(id); if (!e) return fallback ? `<span class="eff neutral">${esc(fallback)}${extra}</span>` : ''; return `<span class="eff ${esc(e.kind || 'neutral')}" title="${esc(e.desc || e.name)}">${e.icon ? `<img src="${LC.url(e.icon)}" alt="">` : '<i></i>'}<b>${esc(e.name)}</b>${extra}</span>`; };
  const effList = l => (l || []).map(x => effChip(x.eff, [x.val ? ` <em>${esc(x.val)}</em>` : '', x.turns ? ` <small>${esc(x.turns)}t</small>` : ''].join(''), x.text || '')).filter(Boolean).join('') + (l || []).filter(x => !x.eff && x.text && false).join('');

  /* ficha completa de uma ID/EGO (usada no acervo, no modal e na prévia do mestre) */
  LC.fichaHTML = (it, o = {}) => {
    const c = LC.S.camp, R = LC.RAR[it.rarity] || LC.RAR[1], sn = LC.sinner(it.sinner), mine = LC.owns(it.id), n = LC.S.st.inv[it.id] || (mine ? 1 : 0);
    const mask = it.secret && it.name === '???';
    let i = 0; const sec = (cls, html) => html ? `<section class="f-sec ${cls}" style="--i:${i++}">${html}</section>` : '';
    const sins = [...new Set([it.sin, ...(it.sins || [])].filter(Boolean))];
    const attrs = (it.attrs || []).filter(a => a.k);
    const res = (it.resist || []).filter(r => r.dmg);
    const effs = (it.effects || []).map(id => effChip(id)).join('');
    const sk = (it.skills || []).map((k, ix) => `<div class="sk" style="--i:${ix}">
        <div class="sk-h"><span class="sk-k">${esc((LC.SKILL_KINDS.find(x => x[0] === k.kind) || ['', 'Habilidade'])[1])}</span><b>${esc(k.name || 'Sem nome')}</b>
          <span class="sk-m">${k.sin ? `<img src="${LC.ui('sin-' + k.sin)}" title="${esc(SINN[k.sin] || '')}" alt="">` : ''}${k.dmg ? `<img src="${LC.ui('dmg-' + k.dmg)}" title="${esc(DMGN[k.dmg] || '')}" alt="">` : ''}</span></div>
        <div class="sk-n">${k.power ? `<span>Poder <b>${esc(k.power)}</b></span>` : ''}${k.coin ? `<span>Moeda <b>${esc(k.coin)}</b></span>` : ''}${k.coins ? `<span>Moedas <b>×${esc(k.coins)}</b></span>` : ''}${k.cost ? `<span>Custo <b>${esc(k.cost)}</b></span>` : ''}</div>
        ${k.cond ? `<div class="sk-c"><i>CONDIÇÃO</i> ${esc(k.cond)}</div>` : ''}${k.desc ? `<p>${LC.nl2br(k.desc)}</p>` : ''}
        ${(k.effects || []).length ? `<div class="effs">${effList(k.effects)}</div>` : ''}</div>`).join('');
    const ps = (it.passives || []).map((k, ix) => `<div class="sk pas" style="--i:${ix}"><div class="sk-h"><span class="sk-k">Passiva</span><b>${esc(k.name || 'Sem nome')}</b></div>
        ${k.cond ? `<div class="sk-c"><i>CONDIÇÃO</i> ${esc(k.cond)}</div>` : ''}${k.desc ? `<p>${LC.nl2br(k.desc)}</p>` : ''}${(k.effects || []).length ? `<div class="effs">${effList(k.effects)}</div>` : ''}</div>`).join('');
    return `<div class="ficha ${o.cls || ''} ${mask ? 'masked' : ''}" style="--rc:${R.c}">
      <div class="f-art ${it.img ? '' : 'noimg'}">${it.img && !mask ? LC.artImg(it.img, it.art, 'f-artimg') : `<div class="f-q">?</div>`}<i class="f-shade"></i>
        <div class="f-badges">${LC.rarImg(it.rarity)}${it.tier ? `<img src="${LC.ui('tier-' + it.tier)}" title="Tier ${it.tier}" alt="">` : ''}</div>
        ${it.icon && !mask ? `<img class="f-icon" src="${LC.url(it.icon)}" alt="">` : ''}</div>
      <div class="f-main">
        ${o.back ? `<button class="fbk" data-back>‹ ${esc(o.back)}</button>` : ''}
        <div class="f-head" style="--i:0"><small>${esc(it.type)}${sn && !mask ? ' · ' + esc(sn.name) : ''}${it.owner ? ' · EXCLUSIVA' : ''}</small><h2>${mask ? '???' : esc(it.name)}</h2>
          <div class="f-tags">${sins.map(k => `<span class="bdg"><img src="${LC.ui('sin-' + k)}" alt="">${esc(SINN[k] || k)}</span>`).join('')}${it.dmg ? `<span class="bdg"><img src="${LC.ui('dmg-' + it.dmg)}" alt="">${esc(DMGN[it.dmg] || '')}</span>` : ''}</div>
          <div class="f-own ${mine ? 'yes' : ''}">${mine ? `Você possui${n > 1 ? ' ×' + n : ''}` : 'Você ainda não possui'}</div></div>
        ${mask ? `<section class="f-sec" style="--i:1"><p class="f-desc">Este conteúdo é secreto até você obtê-lo.</p></section>` : [
      sec('f-d', it.desc ? `<p class="f-desc">${LC.nl2br(it.desc)}</p>` : ''),
      sec('f-a', attrs.length ? `<h5>ATRIBUTOS</h5><div class="f-attrs">${attrs.map(a => `<div><small>${esc(a.k)}</small><b>${esc(a.v)}</b></div>`).join('')}</div>` : ''),
      sec('f-r', res.length ? `<h5>RESISTÊNCIAS</h5><div class="f-res">${res.map(r => `<span class="rs ${esc(r.level || 'normal')}"><img src="${LC.ui('dmg-' + r.dmg)}" alt=""><b>${esc(DMGN[r.dmg] || '')}</b><em>${esc((RES_LV.find(x => x[0] === r.level) || ['', 'Normal'])[1])}${r.mult ? ' · ' + esc(r.mult) : ''}</em></span>`).join('')}</div>` : ''),
      sec('f-e', effs ? `<h5>EFEITOS</h5><div class="effs">${effs}</div>` : ''),
      sec('f-s', sk ? `<h5>HABILIDADES</h5>${sk}` : ''),
      sec('f-p', ps ? `<h5>PASSIVAS</h5>${ps}` : ''),
      sec('f-x', (it.extra || []).filter(x => x.k).length || it.info ? `<h5>INFORMAÇÕES</h5>${it.info ? `<p class="f-desc">${LC.nl2br(it.info)}</p>` : ''}${(it.extra || []).filter(x => x.k).map(x => `<div class="kv"><small>${esc(x.k)}</small><span>${esc(x.v)}</span></div>`).join('')}` : '')].join('')}
      </div></div>`;
  };

  const sinStage = id => {
    const c = LC.S.camp, s = LC.sinner(id), idx = c.sinners.findIndex(x => x.id === id) + 1; if (!s) return '';
    const ok = visibleSinner(id), its = c.items.filter(i => i.sinner === id && !(i.secret && i.name === '???')).sort((a, b) => (a.order || 0) - (b.order || 0));
    return `<div class="sstage-in ${ok ? '' : 'lock'}" data-edit="sinners:${s.id}">
      <div class="sst-art ${s.img && ok ? '' : 'noimg'}">${s.img && ok ? LC.artImg(s.img, s.art, 'sst-img') : '<div class="f-q">?</div>'}<i class="sst-shade"></i></div>
      <div class="sst-info"><small>LCB · ${String(idx).padStart(2, '0')}/${String(c.sinners.length).padStart(2, '0')}</small><h2>${ok ? esc(s.name) : '???'}</h2>
        ${ok ? `<div class="stats">${LC.STATS.map(([k, n, ic]) => `<div class="stat" title="${n}"><img src="${LC.ui(ic)}" alt=""><b>${s[k] || 0}</b><small>${n}</small></div>`).join('')}</div>` : ''}
        <p>${ok ? LC.nl2br(s.desc || 'Sem descrição.') : 'Você ainda não possui este pecador.'}</p>
        ${ok && its.length ? `<h5>IDs / EGOs</h5><div class="sdet-i">${its.map(i => `<div class="mini ${LC.owns(i.id) ? '' : 'lock'}" style="--rc:${LC.RAR[i.rarity].c}" data-ficha="${i.id}"><span class="${i.img ? '' : 'noimg'}" style="${LC.bg(i.img)}">${i.img ? '' : '?'}</span><b>${esc(i.name)}</b></div>`).join('')}</div>` : ''}</div></div>`;
  };
  function updateSinStage() {
    const S = LC.S, st = $('#sstage', $('#stage')); if (!st) return LC.render();
    st.innerHTML = sinStage(S.selSin);
    $$('.sc', $('#stage')).forEach(b => b.classList.toggle('on', b.dataset.sinner === S.selSin));
  }

  const itemSort = (a, b) => (a.order || 0) - (b.order || 0) || b.rarity - a.rarity || String(a.name).localeCompare(b.name);
  const acvCards = () => {
    const S = LC.S, c = S.camp, f = S.filter || 'ALL', q = (S.q || '').trim().toLowerCase();
    const list = c.items.filter(i => !i.foreign && (f === 'ALL' || (f === 'MINE' ? LC.owns(i.id) : i.type === f)) && (!q || (i.name + ' ' + (i.desc || '')).toLowerCase().includes(q))).sort(itemSort);
    return list.length ? list.map(i => {
      const o = LC.owns(i.id), R = LC.RAR[i.rarity] || LC.RAR[1], mk = i.secret && i.name === '???';
      return `<div class="ac ${o ? '' : 'lock'}" style="--rc:${R.c}" data-ficha="${i.id}" data-edit="items:${i.id}">
          <div class="ac-art ${i.img && !mk ? '' : 'noimg'}">${i.img && !mk ? LC.artImg(i.img, i.art) : '?'}</div>
          <div class="ac-r">${LC.rarImg(i.rarity)}</div>${!mk && i.tier ? `<img class="ac-tier" src="${LC.ui('tier-' + i.tier)}" alt="">` : ''}${!mk && i.sin ? `<img class="ac-sin" src="${LC.ui('sin-' + i.sin)}" alt="">` : ''}${o ? `<div class="ac-n">×${LC.S.st.inv[i.id] || 1}</div>` : ''}
          <div class="ac-t">${mk ? '' : esc(i.type)}${i.owner ? ' · SEU' : ''}</div><div class="ac-name">${mk ? '???' : esc(i.name)}</div></div>`;
    }).join('') : `<p class="empty">${c.items.length ? 'Nada encontrado com esse filtro.' : 'O mestre ainda não publicou IDs ou EGOs.'}</p>`;
  };
  const drawAcv = () => { const e = $('.acv', $('#stage')); if (e) e.innerHTML = acvCards(); };

  function recursosView() {
    const c = LC.S.camp, st = LC.S.st;
    const cur = LC.curs().map(x => `<div class="rc"><div class="rc-i">${ico(x.id)}</div><div class="rc-b"><h4>${esc(x.name)}</h4><small>${x.builtin ? 'MOEDA DA CAMPANHA' : esc((x.cat || 'MOEDA').toUpperCase())}</small>
        <div class="rc-q">Você tem <b>${st.wallet[x.id] || 0}</b>${x.value ? ` · valor ${esc(x.value)}` : ''}</div>${x.desc ? `<p>${LC.nl2br(x.desc)}</p>` : ''}${x.rules ? `<div class="sk-c"><i>REGRAS</i> ${esc(x.rules)}</div>` : ''}</div></div>`).join('');
    const eff = (c.effects || []).map(e => `<div class="rc"><div class="rc-i eff-i">${e.icon ? `<img src="${LC.url(e.icon)}" alt="">` : '<i></i>'}</div><div class="rc-b"><h4>${esc(e.name)}</h4>
        <small class="k-${esc(e.kind || 'neutral')}">${esc((LC.EFF_KINDS.find(k => k[0] === e.kind) || ['', 'Neutro'])[1]).toUpperCase()}${e.duration ? ' · ' + esc(e.duration) : ''}${e.max ? ' · máx. ' + esc(e.max) : ''}</small>
        ${e.desc ? `<p>${LC.nl2br(e.desc)}</p>` : ''}${e.cond ? `<div class="sk-c"><i>CONDIÇÃO</i> ${esc(e.cond)}</div>` : ''}</div></div>`).join('');
    return `<div class="scroll recs"><h5>MOEDAS E RECURSOS</h5><div class="rc-g">${cur}</div><h5>EFEITOS</h5><div class="rc-g">${eff || '<p class="empty">O mestre ainda não criou efeitos.</p>'}</div></div>`;
  }

  function sinnersPage() {
    const S = LC.S, c = S.camp, tab = ['acervo', 'recursos'].includes(S.sub) ? S.sub : 'sinners', p = LC.player();
    const left = `<div class="pmini"><div class="pmini-h">${esc(c.labels.players || 'JOGADOR')}</div><div class="pmini-b"><span class="${p && p.symbol ? '' : 'q'}" style="${LC.bg(p && p.symbol)}">${p && p.symbol ? '' : '?'}</span><b>${esc(p ? p.name : 'Mestre')}</b></div></div>
      <button class="ptab ${tab === 'sinners' ? 'on' : ''}" data-tab="sinners"><b>${esc(c.labels.sinners)}</b></button>
      <button class="ptab ${tab === 'acervo' ? 'on' : ''}" data-tab="acervo"><b>ACERVO</b><small>IDs e EGOs</small></button>
      <button class="ptab ${tab === 'recursos' ? 'on' : ''}" data-tab="recursos"><b>RECURSOS</b><small>Moedas e efeitos</small></button>`;
    let body = '';
    if (tab === 'sinners') {
      if (!S.selSin || !LC.sinner(S.selSin)) S.selSin = (c.sinners.find(s => visibleSinner(s.id)) || c.sinners[0] || {}).id;
      const affHTML = `<div class="aff"><h6>AFINIDADES</h6><div class="aff-g">${LC.SINS.map(([k, n]) => { const all = c.items.filter(i => i.sin === k && !i.foreign), got = all.filter(i => LC.owns(i.id)).length; return `<div class="aff-r" title="${n}"><img src="${LC.ui('sin-' + k)}" alt=""><b>x${got}/${all.length}</b></div>`; }).join('')}</div></div>`;
      body = `<div class="sin-wrap"><div class="sstage" id="sstage">${sinStage(S.selSin)}</div><div class="sin-side"><div class="sroster">${c.sinners.map(s => {
        const ok = visibleSinner(s.id);
        return `<button class="sc ${ok ? '' : 'lock'} ${s.id === S.selSin ? 'on' : ''}" data-sinner="${s.id}" title="${ok ? esc(s.name) : '???'}">
          <span class="sc-art ${s.img && ok ? '' : 'noimg'}">${s.img && ok ? LC.artImg(s.img, s.art) : '?'}</span><i class="sc-corner"></i></button>`;
      }).join('')}</div>${affHTML}</div></div>`;
    } else if (tab === 'acervo' && S.ficha && LC.item(S.ficha)) {
      body = `<div class="fwrap">${LC.fichaHTML(LC.item(S.ficha), { back: 'ACERVO' })}</div>`;
    } else if (tab === 'acervo') {
      const f = S.filter || 'ALL', got = c.items.filter(i => LC.owns(i.id)).length, tot = c.items.filter(i => !i.foreign).length;
      body = `<div class="acv-bar"><div class="chips">${[['ALL', 'TODOS'], ['MINE', 'MEUS'], ['ID', 'ID'], ['EGO', 'EGO']].map(([k, l]) => `<button class="${f === k ? 'on' : ''}" data-filter="${k}">${l}</button>`).join('')}</div>
        <input class="acv-q" id="acvq" type="search" placeholder="Pesquisar…" value="${esc(S.q || '')}" autocomplete="off"><span>${got}/${tot} seus</span></div>
        <div class="scroll acv">${acvCards()}</div>`;
    } else body = recursosView();
    return shell(left, body, 'pad');
  }

  /* ---------- Notícias / Drive (abas à esquerda + TV) ---------- */
  function docsPage(kind, list) {
    const S = LC.S, st = S.st;
    if (!S.sel || !list.find(x => x.id === S.sel)) S.sel = list.length ? list[0].id : null;
    const cur = list.find(x => x.id === S.sel);
    if (cur && kind !== 'drive' && !st.read[kind + ':' + cur.id]) { st.read[kind + ':' + cur.id] = 1; LC.saveState(); setTimeout(() => !LC.busy && LC.render(), 0); }
    const left = list.length ? list.map(x => {
      const isU = kind !== 'drive' && !st.read[kind + ':' + x.id];
      return `<button class="ptab ${S.sel === x.id ? 'on' : ''} ${isU ? 'unread' : ''}" data-doc="${x.id}" data-edit="${kind}:${x.id}"><i class="dot"></i><b>${esc(x.title)}</b><small>${esc(x.date || '')}${x.tag ? ' · ' + esc(x.tag) : ''}</small></button>`;
    }).join('') : '<p class="empty s">Vazio.</p>';
    const detail = cur ? `${cur.img ? `<div class="dd-img" style="${LC.bg(cur.img)}"></div>` : ''}<div class="dd-txt"><h3>${esc(cur.title)}</h3><div class="dd-meta">${esc(cur.date || '')}${cur.tag ? ' · ' + esc(cur.tag) : ''}</div><div class="dd-body">${LC.nl2br(cur.body || '')}</div></div>` : '<p class="empty">Nada por aqui ainda.</p>';
    return shell(left, `<div class="dd scroll ${cur && cur.img ? 'wimg' : ''}">${detail}</div>`);
  }

  /* ---------- Caixa de entrada (painel de papel) ---------- */
  function mailPage() {
    const S = LC.S, st = S.st, c = S.camp, list = mails(), pend = mailPending().length;
    const emblem = (m) => c.logoImg ? `<i style="${LC.bg(c.logoImg)}"></i>` : `<i style="${LC.bg(LC.ui(m ? 'coin-red' : 'coin-gold'))}"></i>`;
    const rows = list.map(m => {
      const open = S.open === m.id, claimed = st.claimed[m.id], gift = hasReward(m);
      return `<div class="mrow ${open ? 'open' : ''} ${st.read['mail:' + m.id] ? '' : 'unread'}" data-edit="mail:${m.id}">
        <div class="mrow-h" data-mrow="${m.id}"><span class="memb">${emblem(!st.read['mail:' + m.id] || (gift && !claimed))}</span>
          <div class="mt"><b>${esc(m.title)}</b><small>${esc(m.date || '')} &nbsp; de. ${esc(m.from || '')}</small></div>
          <div class="mrw">${gift ? chipsOf(m.reward) : ''}</div>
          ${gift ? `<button class="mbtn ${claimed ? 'done' : ''}" data-act="claim" data-id="${m.id}">${claimed ? '✔ Recebido' : '✔ Receber'}</button>` : '<span class="mbtn ghost"></span>'}</div>
        ${open ? `<div class="mrow-b">${m.img ? `<div class="dd-img" style="${LC.bg(m.img)}"></div>` : ''}<div>${LC.nl2br(m.body || '')}</div></div>` : ''}</div>`;
    }).join('') || '<p class="empty dk">Caixa vazia.</p>';
    return `<div class="mailbox"><div class="mail-title">${esc(c.labels.mail)}</div><div class="mail-in"><div class="mlist scroll">${rows}</div>
      <div class="mfoot"><span>Mensagens: <b>${list.length}</b></span><div><button class="mbtn big" data-go="window">Fechar</button><button class="mbtn big ${pend ? '' : 'dis'}" data-act="claim-all">Receber tudo${pend ? ` (${pend})` : ''}</button></div></div></div></div>`;
  }

  /* ---------- Extração ---------- */
  function extractPage() {
    const S = LC.S, c = S.camp, L = c.labels, st = S.st;
    const bs = c.banners;
    if (!bs.length) return shell('', '<p class="empty">Nenhuma extração disponível. O mestre ainda não criou banners.</p>');
    if (!S.sub || !bs.find(b => b.id === S.sub)) S.sub = bs[0].id;
    const b = bs.find(x => x.id === S.sub), rt = LC.rates(b);
    const feat = rt.filter(x => x.featured);
    const cur = b.currency || 'tickets';
    const pityLeft = (+b.pityN || 0) > 0 ? Math.max(0, b.pityN - (st.pity[b.id] || 0)) : null;
    const can = n => (st.wallet[cur] || 0) >= (n >= 10 ? +b.cost10 : +b.cost1) && rt.length;
    const left = bs.map(x => `<button class="ptab bn ${x.id === b.id ? 'on' : ''}" data-banner="${x.id}" data-edit="banners:${x.id}"><span class="bn-img ${x.img ? '' : 'noimg'}" style="${LC.bg(x.img)}"></span><b>${esc(x.name)}</b></button>`).join('');
    const inner = `
      <div class="ext-art ${b.img ? '' : 'noimg'}" style="${LC.bg(b.img)}" data-edit="banners:${b.id}"></div><div class="ext-shade"></div>
      <div class="ext-cap"><small>${esc(b.sub || '')}</small><b>${esc(b.name)}</b></div>
      ${pityLeft !== null ? `<div class="ext-pity"><em>${LC.RAR[b.pityMin || 3].l} GARANTIDO EM ${b.pityN} EXTRAÇÕES</em><div><span>Extrações restantes</span><b>${pityLeft}</b><small>vez(es)</small></div></div>` : ''}
      ${feat.length ? `<div class="ext-feat">${feat.map(x => `<div class="fi" style="--rc:${LC.RAR[x.item.rarity].c}" data-item-info="${x.item.id}"><span class="fi-art ${x.item.img ? '' : 'noimg'}" style="${LC.bg(x.item.img)}">${x.item.img ? '' : '?'}</span><div><small>${LC.RAR[x.item.rarity].l} · ${esc(x.item.type)}</small><b>${esc(x.item.name)}</b><em>${x.pct.toFixed(2)}%</em></div></div>`).join('')}</div>` : ''}
      <div class="ext-small"><button class="sbtn" data-act="rates">Probabilidades</button><button class="sbtn" data-act="hist">Histórico de extração</button></div>
      ${+b.guarantee10 ? `<div class="ext-g10">x10 garante ao menos um ${LC.RAR[b.guarantee10].l}</div>` : ''}
      <div class="ext-buy">
        <button class="xbtn ${can(1) ? '' : 'dis'}" data-act="extract" data-n="1"><b>Extrair 1</b><span>${ico(cur)}<em>${+b.cost1}</em></span></button>
        <button class="xbtn ${can(10) ? '' : 'dis'}" data-act="extract" data-n="10"><b>Extrair 10</b><span>${ico(cur)}<em>${+b.cost10}</em></span></button>
      </div>`;
    return shell(left, inner, 'ext');
  }

  /* ---------- Dispensa ---------- */
  function dispensePage() {
    const S = LC.S, c = S.camp, st = S.st;
    const cats = [...new Set(c.shop.map(s => s.cat || 'Geral'))];
    if (!S.cat || !cats.includes(S.cat)) S.cat = cats[0];
    const left = cats.length ? cats.map(k => `<button class="ptab ${S.cat === k ? 'on' : ''}" data-cat="${esc(k)}"><b>${esc(k)}</b></button>`).join('') : '';
    const items = c.shop.filter(s => (s.cat || 'Geral') === S.cat);
    const body = items.length ? `<div class="scroll shop">${items.map(s => {
      const bought = st.bought[s.id] || 0, lim = +s.stock || 0, out = lim && bought >= lim, cur = s.currency || 'lunacy';
      return `<div class="dcard ${out ? 'out' : ''}" data-shopitem="${s.id}" data-edit="shop:${s.id}">
        <div class="dcard-art ${s.img ? '' : 'noimg'}" style="${LC.bg(s.img)}">${s.img ? '' : '?'}</div>
        <div class="dcard-price ${(st.wallet[cur] || 0) < +s.price ? 'poor' : ''}">${out ? 'ESGOTADO' : `${ico(cur)}${+s.price}`}</div>
        <div class="dcard-name">${esc(s.name)}</div>${lim ? `<div class="dcard-lim">${Math.max(0, lim - bought)}/${lim}</div>` : ''}</div>`;
    }).join('')}</div>` : '<p class="empty">A dispensa está vazia.</p>';
    return shell(left, `<div class="shelf-bg">${body}</div>`, 'pad');
  }

  /* ---------- Ações ---------- */
  LC.go = (page, sub = null) => {
    LC.S.page = page; LC.S.sub = sub; LC.S.sel = null; LC.S.ficha = null; LC.sfx[page === 'window' ? 'back' : 'nav'](); LC.render();
  };

  function itemModal(it) { LC.modal(LC.fichaHTML(it, { cls: 'in-modal' }), 'wide ficha-modal'); }

  function ratesModal(b) {
    const rt = LC.rates(b);
    const by = r => rt.filter(x => x.item.rarity === r);
    const html = [3, 2, 1].map(r => { const l = by(r); if (!l.length) return ''; const tot = l.reduce((s, x) => s + x.pct, 0);
      return `<div class="rt-g" style="--rc:${LC.RAR[r].c}"><h5>${LC.rarImg(r, 'rarimg sm')} ${LC.RAR[r].n}<span>${tot.toFixed(2)}%</span></h5>${l.map(x => `<div class="rt-i"><span>${esc(x.item.name)} <small>${esc(x.item.type)}</small>${x.featured ? ' <i>★</i>' : ''}</span><b>${x.pct.toFixed(2)}%</b></div>`).join('')}</div>`; }).join('');
    LC.modal(`<h3>Probabilidades · ${esc(b.name)}</h3><div class="rt scroll">${html || '<p class="empty">Sem itens.</p>'}</div>`, 'wide');
  }

  async function buy(id) {
    const c = LC.S.camp, s = c.shop.find(x => x.id === id); if (!s || LC.busy) return;
    LC.busy = true;
    try { await LC.act('buy', { shopId: id }); }
    catch (e) { LC.busy = false; LC.sfx.err(); console.error(e); return LC.toast(LC.userErr(e)); }
    await LC.playDispense(s, LC.giveList(s.give || {})); LC.busy = false; LC.render();
  }

  async function claim(ids) {
    if (!ids.length || LC.busy) return; LC.busy = true; let r;
    try { r = await LC.act('claim', { ids }); } catch (e) { LC.busy = false; LC.sfx.err(); console.error(e); return LC.toast(LC.userErr(e)); }
    LC.busy = false; const tot = { items: [] };
    for (const m of LC.S.camp.mail) if (r.ids.includes(m.id)) { for (const k of LC.CUR) tot[k] = (tot[k] || 0) + (m.reward[k] || 0); tot.items.push(...(m.reward.items || [])); }
    if (r.ids.length) { LC.sfx.ok(); LC.toast('Recebido: ' + LC.rewardText(tot)); }
    LC.render();
  }

  function settings() {
    const S = LC.S, c = S.camp, st = S.st, p = LC.player();
    const m = LC.modal(`<h3>Configurações</h3>
      <div class="set">
        <div class="set-r"><span>Personagem</span><b>${esc(p ? p.name : 'Mestre (vendo tudo)')}</b></div>
        <div class="set-r"><span>Som</span><button class="btn sm" data-s="sound">${LC.sfx.on ? 'LIGADO' : 'DESLIGADO'}</button></div>
        <div class="set-r"><span>Tela cheia</span><button class="btn sm" data-s="full">ALTERNAR</button></div>
        <div class="set-r col"><span>Código promocional</span><div class="code"><input id="codeIn" placeholder="DIGITE O CÓDIGO" maxlength="40"><button class="btn sm" data-s="code">RESGATAR</button></div></div>
        <div class="set-r"><span>Conta</span><b>${esc((LC.net.user || {}).name || '—')}</b></div>
        <div class="set-r"><span>Campanhas</span><button class="btn sm" data-s="exit">MINHAS CAMPANHAS</button></div>
        <div class="set-r"><span>Sair da conta</span><button class="btn sm" data-s="logout">SAIR</button></div>
      </div>`);
    m.addEventListener('click', e => {
      const b = e.target.closest('[data-s]'); if (!b) return; const a = b.dataset.s; LC.sfx.click();
      if (a === 'sound') { LC.sfx.on = !LC.sfx.on; st.sound = LC.sfx.on; LC.saveState(); b.textContent = LC.sfx.on ? 'LIGADO' : 'DESLIGADO'; }
      if (a === 'full') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); }
            if (a === 'exit') { m.remove(); LC.leave(); }
      if (a === 'logout') { m.remove(); LC.logout(); }
      if (a === 'code') {
        const code = $('#codeIn', m).value.trim(); if (!code || b.disabled) return; b.disabled = true;
        LC.act('redeem', { code }).then(r => { LC.sfx.ok(); LC.toast('Recebido: ' + (LC.rewardText(r.reward) || '—')); m.remove(); LC.render(); })
          .catch(e => { LC.sfx.err(); LC.toast(LC.userErr(e)); }).finally(() => { b.disabled = false; });
      }
    });
  }

  LC.download = (name, text) => {
    const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: name }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };
  LC.pickFile = (accept, cb) => { const i = h('input', { type: 'file', accept }); i.onchange = () => i.files[0] && cb(i.files[0]); i.click(); };

  /* ---------- Delegação de eventos do palco ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    const stage = $('#stage');
    stage.addEventListener('input', e => { if (e.target.id === 'acvq') { LC.S.q = e.target.value; drawAcv(); } });
    stage.addEventListener('click', e => {
      const S = LC.S; if (!S.camp || LC.busy) return;
      // modo edição do mestre: clique abre o editor correspondente
      if (LC.editMode && S.mode === 'master') {
        const ed = e.target.closest('[data-edit]');
        if (ed && !e.target.closest('.modal,.toast')) { e.preventDefault(); e.stopPropagation(); LC.openPanel(ed.dataset.edit); return; }
      }
      const t = e.target.closest('[data-go],[data-act],[data-back],[data-ficha],[data-tab],[data-slot],[data-sinner],[data-item],[data-item-info],[data-doc],[data-banner],[data-filter],[data-cat],[data-mrow],[data-shopitem]');
      if (!t) return; LC.sfx.click(); const d = t.dataset;
      if (d.go) { const [pg, sub] = d.go.split(':'); return LC.go(pg, sub || null); }
      if (d.tab) { S.sub = d.tab; S.ficha = null; return LC.render(); }
      if (d.filter) { S.filter = d.filter; return LC.render(); }
      if (d.slot) { S.focusP = S.focusP === d.slot ? null : d.slot; return updateTV(); }
      if (d.sinner) { if (S.selSin === d.sinner) return; S.selSin = d.sinner; return updateSinStage(); }
      if (d.ficha) { S.sub = 'acervo'; S.ficha = d.ficha; S.page = 'sinners'; return LC.render(); }
      if (d.back !== undefined) { S.ficha = null; return LC.render(); }
      if (d.itemInfo) return itemModal(LC.item(d.itemInfo));
      if (d.doc) { S.sel = d.doc; return LC.render(); }
      if (d.cat) { S.cat = d.cat; return LC.render(); }
      if (d.mrow) { S.open = S.open === d.mrow ? null : d.mrow; if (S.open) { S.st.read['mail:' + S.open] = 1; LC.saveState(); } return LC.render(); }
      if (d.shopitem) { const it = S.camp.shop.find(x => x.id === d.shopitem), cur = it.currency || 'lunacy', lim = +it.stock || 0, out = lim && (S.st.bought[it.id] || 0) >= lim;
        return LC.modal(`<div class="idet"><div class="idet-art ${it.img ? '' : 'noimg'}" style="${LC.bg(it.img)}">${it.img ? '' : '?'}</div><div><small>${esc(S.camp.labels.dispense)}</small><h3>${esc(it.name)}</h3><p>${LC.nl2br(it.desc || '')}</p><p class="gv">${esc(LC.rewardText(it.give))}</p>
          <button class="xbtn sm ${out || (S.st.wallet[cur] || 0) < +it.price ? 'dis' : ''}" data-act="buy" data-id="${it.id}"><b>${out ? 'Esgotado' : 'Comprar'}</b>${out ? '' : `<span>${ico(cur)}<em>${+it.price}</em></span>`}</button></div></div>`); }
      if (d.banner) { S.sub = d.banner; return LC.render(); }
      switch (d.act) {
        case 'settings': return settings();
        case 'extract': { const b = S.camp.banners.find(x => x.id === S.sub); return LC.extract(b, +d.n); }
        case 'rates': return ratesModal(S.camp.banners.find(x => x.id === S.sub));
        case 'hist': { const h2 = S.st.hist.filter(x => true).slice(0, 25);
          return LC.modal(`<h3>Histórico</h3><div class="rt scroll">${h2.map(x => `<div class="rt-g"><h5>${esc(x.b)}<span>${new Date(x.t).toLocaleString('pt-BR')}</span></h5><div class="hist">${x.ids.map(id => { const i = LC.item(id); return i ? `<span style="--rc:${LC.RAR[i.rarity].c}">${esc(i.name)}</span>` : ''; }).join('')}</div></div>`).join('') || '<p class="empty">Nenhuma extração ainda.</p>'}</div>`, 'wide'); }
        case 'buy': $$('.modal', stage).forEach(m => m.remove()); return buy(d.id);
        case 'claim': return claim([d.id]);
        case 'claim-all': return claim(mailPending().map(m => m.id));
      }
    });
    // modais dentro do palco precisam do mesmo handler para mini-cards
    LC.fit();
  });

  /* ============ TELAS FORA DO PALCO ============ */
  const scr = () => $('#screen');
  const show = html => { const s = scr(); s.innerHTML = html; s.classList.add('on'); $('#stage').classList.remove('on'); document.body.classList.remove('ingame'); return s; };
  const hide = () => { scr().classList.remove('on'); scr().innerHTML = ''; $('#stage').classList.add('on'); document.body.classList.add('ingame'); };
  const logoTitle = `<div class="boot-logo"><small>MESTRE DE</small><b>CAMPANHA</b><i></i></div>`;

  const busyBtn = async (b, fn) => { if (b.disabled) return; b.disabled = true; try { await fn(); } catch (e) { LC.sfx.err(); LC.toast(e && e.user ? e.message : 'Algo deu errado: ' + ((e && e.message) || e)); e && e.user || console.error(e); } finally { b.disabled = false; } };
  const demoNote = () => LC.net.demo ? `<div class="demo-note"><b>MODO DEMONSTRAÇÃO</b> — o Supabase ainda não foi configurado (config.js vazio), então contas e campanhas existem só neste navegador. Veja o README para ligar o banco online.</div>` : '';

  /* ---- login / criar conta ---- */
  LC.screenAuth = () => {
    LC.leaveWatch();
    const s = show(`${logoTitle}<div class="boot-box">${demoNote()}
      <div class="boot-sec"><h3>ENTRAR</h3>
        <input id="au" placeholder="USUÁRIO" maxlength="24" autocomplete="username" autocapitalize="off">
        <input id="ap" type="password" placeholder="SENHA" maxlength="64" autocomplete="current-password">
        <div class="crow"><button class="btn" data-a="in">ENTRAR</button><button class="btn danger" data-a="up">CRIAR CONTA</button></div>
        <small class="hint">Cada pessoa tem a sua conta. O progresso fica salvo nela, em qualquer aparelho.</small></div></div>`);
    const go = (b, up) => busyBtn(b, async () => {
      const u = $('#au', s).value.trim(), p = $('#ap', s).value;
      if (!u || !p) throw Object.assign(new Error('Preencha usuário e senha.'), { user: true });
      await (up ? LC.net.signUp(u, p) : LC.net.signIn(u, p)); LC.sfx.ok(); LC.screenHome();
    });
    s.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; LC.sfx.click(); go(b, b.dataset.a === 'up'); };
    s.onkeydown = e => { if (e.key === 'Enter') go($('[data-a=in]', s), false); };
  };
  LC.logout = async () => { LC.leaveWatch(); await LC.net.signOut(); LC.S.camp = null; LC.screenAuth(); };

  /* ---- início: minhas campanhas ---- */
  LC.screenHome = async () => {
    LC.leaveWatch(); LC.S.camp = null; $('#masterbtn').style.display = 'none'; $('#syncbadge').style.display = 'none'; document.body.classList.remove('panel-open');
    const s = show(`${logoTitle}<div class="boot-box"><div class="boot-sec"><h3>CARREGANDO…</h3></div></div>`);
    let list = []; try { list = await LC.net.listMine(); } catch (e) { console.error(e); LC.toast('Não consegui listar suas campanhas.'); }
    s.innerHTML = `${logoTitle}<div class="boot-box">${demoNote()}
      <div class="boot-sec"><h3>OLÁ, ${esc((LC.net.user || {}).name || '')}</h3>
        ${list.length ? list.map(c => `<div class="crow"><button class="btn" data-a="open" data-id="${c.id}" data-role="${c.role}">${esc(c.name)}</button><span class="tag ${c.role}">${c.role === 'master' ? 'MESTRE' : 'JOGADOR'}</span></div>`).join('') : '<small class="hint">Você ainda não está em nenhuma campanha.</small>'}</div>
      <div class="boot-sec"><h3>ENTRAR COM CÓDIGO</h3><div class="code"><input id="jc" placeholder="CÓDIGO DO MESTRE" maxlength="10" autocapitalize="characters"><button class="btn" data-a="join">ENTRAR</button></div></div>
      <div class="boot-sec"><h3>SOU MESTRE · NOVA CAMPANHA</h3><div class="code"><input id="nn" placeholder="NOME DA CAMPANHA" value="INFERNO" maxlength="30"><button class="btn" data-a="new">CRIAR</button></div></div>
      <div class="boot-sec"><button class="btn sm danger" data-a="logout">SAIR DA CONTA</button></div></div>`;
    s.onclick = e => {
      const b = e.target.closest('[data-a]'); if (!b) return; LC.sfx.click(); const a = b.dataset.a;
      if (a === 'logout') return LC.logout();
      if (a === 'open') return busyBtn(b, () => b.dataset.role === 'master' ? LC.enterMaster(b.dataset.id) : LC.enterPlayer(b.dataset.id));
      if (a === 'join') return busyBtn(b, async () => { const id = await LC.net.joinByCode($('#jc', s).value); await LC.enterPlayer(id); });
      if (a === 'new') return busyBtn(b, async () => { const c = LC.newCampaign($('#nn', s).value.trim() || 'CAMPANHA'); const id = await LC.net.createCampaign(c); await LC.enterMaster(id); });
    };
    s.onkeydown = e => { if (e.key === 'Enter' && e.target.id === 'jc') $('[data-a=join]', s).click(); };
  };

  /* ---- sem vaga: todos os personagens já têm dono; espera o mestre abrir mais um (a tela atualiza sozinha) ---- */
  LC.screenWait = () => {
    const c = LC.S.camp;
    const s = show(`${logoTitle}<div class="boot-box"><div class="boot-sec"><h3>${esc(c.name)} · SEM VAGA POR ENQUANTO</h3>
      <small class="hint">Todos os personagens desta campanha já estão com outras contas. Avise o mestre: assim que ele criar ou liberar um personagem, esta tela entra sozinha.</small></div>
      <div class="boot-sec"><button class="btn sm danger" data-a="back">‹ MINHAS CAMPANHAS</button></div></div>`);
    s.onclick = e => { if (e.target.closest('[data-a=back]')) LC.leave(); };
  };

  /* ---- entrar numa campanha ---- */
  let unWatch = [];
  LC.leaveWatch = () => { unWatch.forEach(f => { try { f(); } catch { } }); unWatch = []; };
  LC.leave = async () => { if (LC.S.mode === 'player') await LC.flushState(); LC.S.mode = 'player'; LC.screenHome(); };
  const every = (ms, fn) => { const t = setInterval(() => fn().catch(() => { }), ms); unWatch.push(() => clearInterval(t)); };

  LC.enterMaster = async id => {
    const r = await LC.net.loadCampaign(id);
    if (r.role !== 'master') throw Object.assign(new Error('Você não é o mestre desta campanha.'), { user: true });
    LC.S.camp = LC.normalize(r.camp); LC.S.camp.id = id; LC.S.mode = 'master'; LC.S.page = 'window'; LC.S.sub = null; LC.S.code = r.code; LC.S.members = [];
    /* edição que não chegou a ser enviada (conexão caiu / aba fechada): oferece recuperar */
    try { const dr = await LC.db.get('draft:' + id); if (dr && dr.data && Date.now() - dr.t < 7 * 864e5 && confirm('Há alterações suas de ' + new Date(dr.t).toLocaleString('pt-BR') + ' que não chegaram a ser enviadas.\n\nRecuperar essas alterações? (Cancelar descarta.)')) { LC.S.camp = LC.normalize(dr.data); LC.S.camp.id = id; setTimeout(LC.saveNow, 500); } else if (dr) LC.db.del('draft:' + id); } catch { }
    LC.loadState(); LC.sfx.on = LC.S.st.sound !== false;
    LC.S.st.playerId = LC.S.st.playerId && LC.S.camp.players.some(p => p.id === LC.S.st.playerId) ? LC.S.st.playerId : null;
    LC.leaveWatch();
    const pull = async () => { LC.S.members = await LC.net.members(id); LC.refreshInvite && LC.refreshInvite(); };
    pull().catch(() => { }); every(4000, pull);
    LC.start();
  };

  LC.enterPlayer = async id => {
    const r = await LC.net.loadCampaign(id);
    LC.S.camp = LC.normalize(r.camp); LC.S.camp.id = id; LC.S.mode = 'player'; LC.S.page = 'window'; LC.S.sub = null;
    const me = await LC.net.loadMe(id);
    if (!me.slot) { me.slot = await LC.net.ensureSlot(id); if (me.slot) { const r2 = await LC.net.loadCampaign(id); LC.S.camp = LC.normalize(r2.camp); LC.S.camp.id = id; } }
    LC.S.st = me.state; LC.S.st.playerId = me.slot || null; LC.sfx.on = LC.S.st.sound !== false;
    LC.leaveWatch();
    /* atualizações do mestre chegam sozinhas (a cada poucos segundos) */
    let ver = await LC.net.getVersion(id);
    every(5000, async () => {
      if (LC.S.mode !== 'player' || !LC.S.camp || LC.S.camp.id !== id) return;
      const v = await LC.net.getVersion(id); if (!v || v === ver) return; ver = v;
      let m2 = await LC.net.loadMe(id); if (!m2.slot) m2.slot = await LC.net.ensureSlot(id);
      const rr = await LC.net.loadCampaign(id);
      const next = LC.normalize(rr.camp); next.id = id;
      const slotChanged = (m2.slot || null) !== (LC.S.st.playerId || null);
      if (JSON.stringify(next) === JSON.stringify(LC.S.camp) && !slotChanged) return;
      LC.S.camp = next;
      if (slotChanged) { LC.S.st.playerId = m2.slot || null; if (!LC.S.st.playerId) return LC.screenWait(); LC.start(); return; }
      if (!LC.S.st.playerId) return;
      const apply = () => { if (LC.busy || $('#stage .modal') || !$('#stage').classList.contains('on')) { setTimeout(apply, 1500); } else LC.render(); }; apply();
    });
    if (!LC.S.st.playerId) return LC.screenWait();
    LC.start();
  };

  LC.start = () => {
    hide(); LC.fit(); LC.render();
    const m = LC.S.mode === 'master';
    $('#masterbtn').style.display = m ? 'flex' : 'none'; $('#syncbadge').style.display = m ? 'block' : 'none';
    if (m) LC.buildPanel();
  };

  LC.boot = async () => {
    LC.fit();
    try { await LC.net.init(); } catch (e) { console.error(e); show(`${logoTitle}<div class="boot-box"><div class="boot-sec"><h3>ERRO</h3><small class="hint">Não consegui conectar ao Supabase. Confira o config.js (URL e chave anon) e a internet.<br>${esc(e.message)}</small></div></div>`); return; }
    LC.net.user ? LC.screenHome() : LC.screenAuth();
  };
  LC.home = () => LC.leave();
  document.addEventListener('DOMContentLoaded', () => LC.boot());
})(window.LC);
