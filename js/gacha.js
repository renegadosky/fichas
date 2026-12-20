/* ====== Som sintetizado + lógica de extração + animações (Extração e Dispensa) ====== */
(function (LC) {
  /* ---------- SFX (WebAudio, sem arquivos) ---------- */
  const A = LC.sfx = {
    ctx: null, on: true,
    c() { if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { } } if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); return this.ctx; },
    tone(f, d = .15, type = 'square', v = .06, slideTo = null, at = 0) {
      if (!this.on) return; const c = this.c(); if (!c) return; const t = c.currentTime + at;
      const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + d);
      g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + d + .02);
    },
    noise(d = .3, v = .12, lp = 1200, sweepTo = null, at = 0) {
      if (!this.on) return; const c = this.c(); if (!c) return; const t = c.currentTime + at;
      const buf = c.createBuffer(1, Math.max(1, c.sampleRate * d), c.sampleRate), data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const s = c.createBufferSource(); s.buffer = buf;
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(lp, t);
      if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + d);
      const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      s.connect(f).connect(g).connect(c.destination); s.start(t);
    },
    click() { this.tone(740, .05, 'square', .035); },
    nav() { this.tone(520, .07, 'square', .04, 780); },
    back() { this.tone(520, .07, 'square', .035, 330); },
    clank() { this.noise(.25, .2, 500); this.tone(90, .25, 'sine', .25, 40); this.tone(1800, .05, 'square', .03); },
    whoosh() { this.noise(.9, .12, 300, 5000); },
    steam() { this.noise(.7, .07, 4000, 800); },
    gear() { for (let i = 0; i < 6; i++) this.tone(260 + (i % 2) * 30, .04, 'square', .025, null, i * .08); },
    card(r) { this.tone(500 + r * 120, .12, 'triangle', .08); if (r >= 2) this.tone(900 + r * 150, .35, 'sine', .07, null, .05); if (r >= 3) { this.noise(.7, .15, 6000, 300); [523, 659, 784, 1046].forEach((f, i) => this.tone(f, .5, 'sine', .08, null, .1 + i * .09)); } },
    rattle() { for (let i = 0; i < 14; i++) { const at = i * .085 + Math.random() * .03; this.noise(.06, .09, 6500, 2500, at); this.tone(1900 + Math.random() * 900, .03, 'square', .018, null, at); if (i % 3 === 0) this.tone(120 + i * 6, .1, 'sine', .08, 80, at); } },
    boom() { this.tone(60, .9, 'sine', .35, 28); this.noise(.7, .22, 900, 90); },
    charge(r) { this.tone(180, 1.3, 'sawtooth', .035, 180 + r * 260); this.tone(360, 1.3, 'sine', .04, 520 + r * 420); this.noise(1.3, .05, 500, 7000); },
    flip(r) { this.noise(.12, .08, 3500, 800); this.tone(300 + r * 90, .09, 'triangle', .06, 520 + r * 110); },
    sting(r) { const n = r >= 3 ? [392, 523, 659, 784, 1046] : [440, 554, 659]; n.forEach((f, i) => { this.tone(f, .9, 'triangle', .07, null, i * .09); this.tone(f * 2, .6, 'sine', .03, null, i * .09); }); this.tone(55, 1.1, 'sine', .3, 38); this.noise(1.1, .12, 7000, 400); },
    shardSnd() { [880, 1320, 1760].forEach((f, i) => this.tone(f, .16, 'square', .035, null, i * .06)); },
    ok() { [660, 880].forEach((f, i) => this.tone(f, .12, 'triangle', .06, null, i * .08)); },
    err() { this.tone(180, .2, 'sawtooth', .05, 120); }
  };

  /* ---------- Probabilidades ---------- */
  LC.rates = b => LC.engine.rates(LC.S.camp, b);

  /* ---------- Ação do jogo: mestre (pré-visualização) roda aqui; jogador pede ao servidor ---------- */
  LC.act = async (kind, args) => {
    const S = LC.S;
    if (S.mode === 'master') { const r = LC.engine[kind](S.camp, S.st, { ...args, slot: S.st.playerId }); LC.saveState(); return r; }
    await LC.flushState();
    const r = await LC.net.act(S.camp.id, kind, args);
    r.state.playerId = S.st.playerId; S.st = r.state;
    /* itens secretos (???) só chegam inteiros depois de obtidos: busca a campanha de novo */
    if (S.camp.items.some(i => i.secret && i.name === '???' && S.st.inv[i.id] > 0)) await LC.refreshCamp();
    return r;
  };
  LC.refreshCamp = async () => { const r = await LC.net.loadCampaign(LC.S.camp.id); const id = LC.S.camp.id; LC.S.camp = LC.normalize(r.camp); LC.S.camp.id = id; };
  LC.userErr = e => (e && e.user) ? e.message : 'Algo deu errado. Tente de novo.';

  /* ---------- Fluxo de compra da extração ---------- */
  LC.extract = async (b, n) => {
    if (LC.busy) return;
    if (!LC.rates(b).length) return LC.toast('Esta extração ainda não tem itens.');
    const before = { ...LC.S.st.inv }; LC.busy = true; let r;
    try { r = await LC.act('extract', { bannerId: b.id, n }); }
    catch (e) { LC.busy = false; A.err(); console.error(e); return LC.toast(LC.userErr(e)); }
    /* ID/EGO de outro jogador: o servidor manda os dados só desta tirada (peek) e o item vira shard */
    const marked = []; const seen = new Set();
    r.ids.forEach((id, ix) => {
      const sh = (r.shards || [])[ix] || 0, it = sh ? ((r.peek || {})[id] || LC.item(id)) : LC.item(id); if (!it) return;
      const isNew = !sh && !(before[it.id] > 0) && !seen.has(it.id); if (!sh) seen.add(it.id); marked.push({ it, isNew, shard: sh });
    });
    await LC.playExtract(marked, b);
    LC.busy = false; LC.render();
  };

  /* ---------- Animação da Extração ---------- */
  LC.cardHTML = (it, isNew, shard) => {
    const R = LC.RAR[it.rarity] || LC.RAR[1]; const n = LC.S.st.inv[it.id] || 1;
    return `<div class="gcard r${it.rarity}" style="--rc:${R.c}">
      <div class="gcard-art ${it.img ? '' : 'noimg'}">${it.img ? LC.artImg(it.img, it.art) : '?'}</div>
      <div class="gcard-chain"></div>
      <div class="gcard-rar">${LC.rarImg(it.rarity)}</div>${isNew ? '<div class="gcard-new">NEW!</div>' : ''}${shard ? `<div class="gcard-shard"><small>DE OUTRO JOGADOR</small>VIROU <b>+${shard}</b> ${LC.esc(LC.S.camp.labels.shard || 'Shards')}</div>` : ''}
      <div class="gcard-hex">${it.sin ? `<img src="${LC.ui('sin-' + it.sin)}" alt="">` : `<span>${LC.esc(it.type)}</span>`}<b>${n}</b></div>${it.dmg ? `<img class="gcard-dmg" src="${LC.ui('dmg-' + it.dmg)}" alt="">` : ''}
      <div class="gcard-name">${LC.esc(it.name)}</div></div>`;
  };

  LC.playExtract = (marked, banner) => new Promise(async done => {
    const stage = LC.$('#stage'); const best = Math.max(...marked.map(m => m.it.rarity));
    const bc = LC.RAR[best].c;
    const ov = LC.h('div', { class: 'gx', style: { '--bc': bc } });
    ov.innerHTML = `
      <div class="gx-pipes">${Array.from({ length: 9 }, (_, i) => `<i style="left:${6 + i * 11.5}%;animation-delay:${-i * .37}s"></i>`).join('')}</div>
      <div class="gx-title">${LC.esc(banner.name)}</div>
      <div class="gx-beam"></div><div class="gx-chains"><i></i><i></i><i></i><i></i></div>
      <div class="gx-cap"><div class="gx-cap-top"></div><div class="gx-cap-win"></div><div class="gx-cap-bot"></div></div>
      <div class="gx-steam"></div>
      <div class="gx-door l"></div><div class="gx-door r"></div>
      <div class="gx-flash"></div>
      <div class="gx-cards n${marked.length}"></div>
      <div class="gx-embers">${Array.from({ length: 46 }, () => `<i style="left:${Math.random() * 100}%;top:${Math.random() * 100}%;--s:${(2 + Math.random() * 7).toFixed(1)}px;--d:${(3 + Math.random() * 5).toFixed(1)}s;animation-delay:${(-Math.random() * 6).toFixed(1)}s"></i>`).join('')}</div>
      <div class="gx-skip">PULAR ▸▸</div>
      <div class="gx-end"><button class="xbtn sm" data-ok><b>Voltar</b></button><button class="xbtn sm" data-again><b>Extrair de novo</b></button></div>`;
    stage.append(ov);
    let skipped = false; const wait = ms => new Promise(r => { const t0 = Date.now(); const iv = setInterval(() => { if (skipped || Date.now() - t0 >= ms) { clearInterval(iv); r(); } }, 30); });
    LC.$('.gx-skip', ov).onclick = e => { e.stopPropagation(); skipped = true; };
    ov.addEventListener('click', () => { if (ov.classList.contains('reveal')) ov._next && ov._next(); });
    const cardsEl = LC.$('.gx-cards', ov);
    cardsEl.innerHTML = marked.map(m => `<div class="gx-slot">${LC.cardHTML(m.it, m.isNew, m.shard)}<div class="gx-burst" style="background-image:url('${LC.ui(m.it.type === 'EGO' && m.it.rarity > 1 ? 'burst-ego' : 'burst-' + m.it.rarity)}')"></div><div class="gcard-back"><span>?</span></div></div>`).join('');
    const slots = LC.$$('.gx-slot', cardsEl);
    const finish = () => { ov.remove(); done(); };
    LC.$('[data-ok]', ov).onclick = e => { e.stopPropagation(); A.ok(); finish(); };
    LC.$('[data-again]', ov).onclick = e => { e.stopPropagation(); A.ok(); finish(); setTimeout(() => { const b2 = LC.S.camp.banners.find(x => x.id === banner.id); b2 && LC.extract(b2, marked.length); }, 150); };

    // fase 0: correntes tremem e a luz da melhor raridade aparece (já dá uma dica do que vem)
    ov.classList.add('p0', 'b' + best); A.rattle(); A.charge(best);
    await wait(1300);
    // fase 1: cápsula desce pelo tubo
    A.whoosh(); ov.classList.add('p1');
    await wait(1200);
    if (!skipped) { A.clank(); ov.classList.add('p2'); stage.classList.add('shake'); setTimeout(() => stage.classList.remove('shake'), 500); A.steam(); }
    await wait(850);
    // fase 2: flash + portas
    if (!skipped) { A.gear(); A.boom(); ov.classList.add('p3'); }
    await wait(800);
    if (!skipped) { A.whoosh(); }
    ov.classList.add('p4', 'reveal'); skipped = false;
    // fase 3: revelar cartas
    const skipBtn = LC.$('.gx-skip', ov);
    let idx = 0; let auto;
    let all = false, hlBusy = false;
    const showCard = i => {
      const s = slots[i]; if (!s || s.classList.contains('on')) return;
      const m = marked[i]; s.classList.add('on'); const r = m.it.rarity; if (m.shard) A.shardSnd(); else A.flip(r); setTimeout(() => A.card(r), 120);
      if (r >= 3 && !m.shard) { ov.classList.add('burst'); stage.classList.add('shake'); setTimeout(() => { ov.classList.remove('burst'); stage.classList.remove('shake'); }, 700); }
    };
    /* destaque em tela cheia para ID/EGO de raridade 000 (e EGO 00+): arte grande, nome, pecado */
    const highlight = m => new Promise(res => {
      const it = m.it, R = LC.RAR[it.rarity] || LC.RAR[1], sn = LC.sinner(it.sinner);
      const hl = LC.h('div', { class: 'gx-hl r' + it.rarity, style: { '--rc': R.c } });
      hl.innerHTML = `<div class="hl-rays"></div><div class="hl-art ${it.img ? '' : 'noimg'}">${it.img ? LC.artImg(it.img, it.art) : '<b>?</b>'}</div>
        <div class="hl-info"><small>${LC.esc(it.type)}${sn && sn.name !== '???' ? ' · ' + LC.esc(sn.name) : ''}</small><h2>${LC.esc(it.name)}</h2>
        <div class="hl-b">${LC.rarImg(it.rarity)}${it.sin ? `<img src="${LC.ui('sin-' + it.sin)}" alt="">` : ''}${it.dmg ? `<img src="${LC.ui('dmg-' + it.dmg)}" alt="">` : ''}${m.isNew ? '<span class="hl-new">NEW!</span>' : ''}</div></div><i class="hl-hint">CLIQUE PARA CONTINUAR</i>`;
      ov.append(hl); hlBusy = true; A.sting(it.rarity); stage.classList.add('shake'); setTimeout(() => stage.classList.remove('shake'), 600);
      let closed = false; const close = () => { if (closed) return; closed = true; hl.classList.add('out'); setTimeout(() => { hl.remove(); hlBusy = false; res(); }, 350); };
      hl.onclick = e => { e.stopPropagation(); close(); }; hl._close = close; ov._hl = hl; setTimeout(close, 3600);
    });
    const end = () => { clearTimeout(auto); skipBtn.style.display = 'none'; ov.classList.add('ended'); };
    ov._next = async () => {
      if (hlBusy) return; clearTimeout(auto);
      if (idx < slots.length) {
        const i = idx++, m = marked[i];
        if (!all && !m.shard && (m.it.rarity >= 3 || (m.it.type === 'EGO' && m.it.rarity >= 2))) await highlight(m);
        showCard(i); auto = setTimeout(ov._next, all ? 80 : 650);
      }
      if (idx >= slots.length) setTimeout(end, 500);
    };
    skipBtn.onclick = e => { e.stopPropagation(); all = true; if (ov._hl && ov._hl._close) ov._hl._close(); while (idx < slots.length) showCard(idx++); end(); };
    ov._next();
  });

  /* ---------- Animação da Dispensa ---------- */
  LC.playDispense = (shopItem, gained) => new Promise(async done => {
    const stage = LC.$('#stage');
    const ov = LC.h('div', { class: 'gx dsp' });
    const gainedItems = gained.filter(g => g.item).map(g => LC.item(g.item)).filter(Boolean);
    const first = gainedItems[0];
    ov.innerHTML = `
      <div class="dsp-machine">
        <div class="dsp-top"><span class="lamp"></span><span class="lamp l2"></span><span class="lamp l3"></span></div>
        <div class="dsp-gears"><i class="gear g1">${LC.icons.gear}</i><i class="gear g2">${LC.icons.gear}</i><i class="gear g3">${LC.icons.gear}</i></div>
        <div class="dsp-status">DISPENSANDO...</div>
        <div class="dsp-bar"><b></b></div>
        <div class="dsp-chute"><div class="dsp-drop ${shopItem.img ? '' : 'noimg'}" style="${LC.bg(shopItem.img)}">${shopItem.img ? '' : '?'}</div></div>
        <div class="dsp-tray"></div>
      </div>
      <div class="dsp-result">
        <div class="dsp-glow"></div>
        <div class="dsp-name">${LC.esc(shopItem.name)}</div>
        <div class="dsp-gain">${LC.esc(LC.rewardText({ ...Object.fromEntries(gained.filter(g => g.cur).map(g => [g.cur, g.n])), items: gained.filter(g => g.item).map(g => g.item) }) || '')}</div>
        <div class="dsp-cards">${gainedItems.length ? gainedItems.map(i => LC.cardHTML(i, false)).join('') : `<div class="dsp-art ${shopItem.img ? '' : 'noimg'}" style="${LC.bg(shopItem.img)}">${shopItem.img ? '' : '?'}</div>`}</div>
        <button class="xbtn sm" data-ok><b>Confirmar</b></button>
      </div>
      <div class="gx-flash"></div>`;
    stage.append(ov);
    let skipped = false; const wait = ms => new Promise(r => { const t0 = Date.now(); const iv = setInterval(() => { if (skipped || Date.now() - t0 >= ms) { clearInterval(iv); r(); } }, 30); });
    ov.addEventListener('click', e => { if (!ov.classList.contains('p3')) skipped = true; });
    LC.$('[data-ok]', ov).onclick = () => { A.ok(); ov.remove(); done(); };
    A.gear(); ov.classList.add('p1'); await wait(700); A.gear(); await wait(900);
    A.whoosh(); ov.classList.add('p2'); await wait(900);
    A.clank(); stage.classList.add('shake'); setTimeout(() => stage.classList.remove('shake'), 450); A.steam();
    ov.classList.add('p3'); skipped = false;
    if (first) A.card(first.rarity); else A.ok();
  });
})(window.LC);
