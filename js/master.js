/* ====== Painel do Mestre: edita TUDO da campanha ====== */
(function (LC) {
  const { $, $$, h, esc } = LC;
  const touch = el => {
    if (el) el.dispatchEvent(new CustomEvent('lcupd', { bubbles: true }));
    LC.saveSoon(); if (!LC.busy) LC.render();
  };

  /* ---------- Campos ---------- */
  const wrap = (label, ctl, cls = '') => h('label', { class: 'fld ' + cls }, h('span', {}, label), ctl);
  const F = {
    text: (o, k, label, ph) => wrap(label, h('input', { type: 'text', value: o[k] ?? '', placeholder: ph || '', oninput: e => { o[k] = e.target.value; touch(e.target); } })),
    area: (o, k, label, rows = 4) => wrap(label, h('textarea', { rows, oninput: e => { o[k] = e.target.value; touch(e.target); } }, o[k] ?? '')),
    num: (o, k, label, min = 0, step = 1) => wrap(label, h('input', { type: 'number', min, step, value: o[k] ?? 0, oninput: e => { o[k] = +e.target.value || 0; touch(e.target); } }), 'num'),
    color: (o, k, label) => wrap(label, h('input', { type: 'color', value: o[k], oninput: e => { o[k] = e.target.value; touch(e.target); } }), 'col'),
    select: (o, k, label, opts, after) => wrap(label, h('select', { onchange: e => { const v = e.target.value; o[k] = /^-?\d+$/.test(v) && opts.some(x => typeof x[0] === 'number') ? +v : v; touch(e.target); after && after(); } },
      opts.map(([v, l]) => h('option', { value: v, selected: String(o[k]) === String(v) }, l)))),
    check: (o, k, label) => h('label', { class: 'fld chk' }, h('input', { type: 'checkbox', checked: !!o[k], onchange: e => { o[k] = e.target.checked; touch(e.target); } }), h('span', {}, label)),
    img(o, k, label, kind = 'art') {
      const prev = h('div', { class: 'imgprev' });
      const upd = () => { prev.style.backgroundImage = o[k] ? `url('${LC.url(o[k])}')` : ''; prev.classList.toggle('empty', !o[k]); };
      const url = h('input', { type: 'text', placeholder: 'ou cole um link de imagem', value: o[k] && !o[k].startsWith('data:') ? o[k] : '', onchange: e => { o[k] = e.target.value.trim(); upd(); touch(e.target); } });
      const row = h('div', { class: 'imgrow' }, prev, h('div', { class: 'imgbtns' },
        h('button', { type: 'button', class: 'mb', onclick: () => LC.pickFile('image/*', async f => { try { o[k] = await LC.fileToDataURL(f, kind); url.value = ''; upd(); touch(row); } catch (e) { alert('Não consegui ler a imagem.'); } }) }, 'Enviar imagem'),
        h('button', { type: 'button', class: 'mb ghost', onclick: () => { o[k] = ''; url.value = ''; upd(); touch(row); } }, 'Remover'), url));
      upd(); return wrap(label, row, 'img');
    }
  };

  /* Enquadramento da arte: arraste para posicionar, barra para zoom. Salva {x,y,s} (%) e vale para todo o site */
  F.frame = (o, imgKey, artKey, label, ratio = 1.88) => {
    o[artKey] = Object.assign({ x: 50, y: 50, s: 100 }, o[artKey] || {}); const a = o[artKey];
    const box = h('div', { class: 'frame', style: { aspectRatio: String(ratio) } });
    const zr = h('input', { type: 'range', min: 100, max: 400, step: 5, value: a.s });
    const zt = h('b', {}, a.s + '%');
    const draw = () => {
      box.innerHTML = o[imgKey] ? LC.artImg(o[imgKey], a) : '<em>Envie a imagem acima para ajustar</em>'; box.classList.toggle('empty', !o[imgKey]);
      const im = $('img', box); if (im) { im.style.setProperty('--ax', a.x + '%'); im.style.setProperty('--ay', a.y + '%'); im.style.setProperty('--as', a.s / 100); }
      zr.value = a.s; zt.textContent = Math.round(a.s) + '%';
    };
    let drag = null;
    box.addEventListener('pointerdown', e => { if (!o[imgKey]) return; drag = { x: e.clientX, y: e.clientY, ax: a.x, ay: a.y }; box.setPointerCapture(e.pointerId); box.classList.add('drag'); });
    box.addEventListener('pointermove', e => {
      if (!drag) return; const r = box.getBoundingClientRect(), k = 100 / Math.max(1, a.s / 100);
      a.x = Math.max(0, Math.min(100, drag.ax - (e.clientX - drag.x) / r.width * k)); a.y = Math.max(0, Math.min(100, drag.ay - (e.clientY - drag.y) / r.height * k)); draw();
    });
    const end = () => { if (!drag) return; drag = null; box.classList.remove('drag'); a.x = Math.round(a.x * 10) / 10; a.y = Math.round(a.y * 10) / 10; touch(box); };
    box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
    box.addEventListener('wheel', e => { if (!o[imgKey]) return; e.preventDefault(); a.s = Math.max(100, Math.min(400, a.s - Math.sign(e.deltaY) * 10)); draw(); clearTimeout(box._w); box._w = setTimeout(() => touch(box), 250); }, { passive: false });
    zr.oninput = () => { a.s = +zr.value; draw(); }; zr.onchange = () => touch(zr);
    const reset = h('button', { type: 'button', class: 'mb ghost', onclick: () => { a.x = 50; a.y = 50; a.s = 100; draw(); touch(box); } }, 'Centralizar');
    draw();
    return wrap(label + ' — arraste a imagem, use a barra ou a rodinha do mouse para zoom', h('div', { class: 'frm' }, box, h('div', { class: 'frm-z' }, h('span', {}, 'Zoom'), zr, zt, reset)), 'frmw');
  };

  /* Lista pequena de linhas dentro de um editor (atributos, habilidades, passivas...) */
  const sub = (arr, o) => {
    const box = h('div', { class: 'sub' });
    const draw = () => {
      box.innerHTML = '';
      arr.forEach((it, i) => {
        const mv = d => h('button', { type: 'button', class: 'ib', onclick: () => { const j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; draw(); touch(); } }, d < 0 ? '↑' : '↓');
        const del = h('button', { type: 'button', class: 'ib dang', onclick: () => { arr.splice(i, 1); draw(); touch(); } }, '✕');
        box.append(h('div', { class: 'subrow' }, h('div', { class: 'subtop' }, h('b', {}, o.label ? o.label(it, i) : '#' + (i + 1)), h('span', { class: 'acts' }, mv(-1), mv(1), del)), h('div', { class: 'subbody' }, o.row(it, i, draw))));
      });
      box.append(h('button', { type: 'button', class: 'mb add', onclick: () => { arr.push(o.make()); draw(); touch(); } }, '+ ' + o.add));
    };
    draw(); return box;
  };
  /* efeitos aplicados: [{eff, val, turns, text}] */
  const effRows = arr => sub(arr, {
    add: 'Efeito', make: () => ({ eff: '', val: '', turns: '', text: '' }), label: e => (LC.S.camp.effects.find(x => x.id === e.eff) || {}).name || 'Efeito',
    row: e => [F.select(e, 'eff', 'Efeito', [['', '— escolha —'], ...LC.S.camp.effects.map(x => [x.id, x.name])]), h('div', { class: 'grid3' }, F.text(e, 'val', 'Valor/potência'), F.text(e, 'turns', 'Turnos'), F.text(e, 'text', 'Texto extra'))]
  });
  /* escolher efeitos (chips) */
  const effChips = arr => {
    const box = h('div', { class: 'chips2' });
    const draw = () => {
      box.innerHTML = '';
      arr.forEach((id, i) => { const e = LC.S.camp.effects.find(x => x.id === id); box.append(h('span', { class: 'chip' }, e ? e.name : '(removido)', h('b', { onclick: () => { arr.splice(i, 1); draw(); touch(); } }, '✕'))); });
      const free = LC.S.camp.effects.filter(x => !arr.includes(x.id));
      const sel = h('select', {}, h('option', { value: '' }, LC.S.camp.effects.length ? '+ efeito...' : 'crie efeitos na aba Efeitos'), free.map(x => h('option', { value: x.id }, x.name)));
      sel.onchange = () => { if (sel.value) { arr.push(sel.value); draw(); touch(); } }; box.append(sel);
    };
    draw(); return box;
  };

  function itemBody(i) {
    const c = LC.S.camp; LC.normItem(i);
    const prev = h('button', { type: 'button', class: 'mb ghost', onclick: () => LC.modal(`<div class="fwrap prevf">${LC.fichaHTML(i, {})}</div>`, 'ficha-modal') }, '👁 Ver como o jogador vê');
    return [prev,
      sec('Identidade', h('div', { class: 'grid2' }, F.select(i, 'type', 'Tipo', [['ID', 'ID'], ['EGO', 'EGO']]), F.select(i, 'rarity', 'Raridade', [[1, '0 · comum'], [2, '00 · raro'], [3, '000 · épico']])),
        F.text(i, 'name', 'Nome'), F.select(i, 'sinner', 'Pecador', [['', '— nenhum —'], ...c.sinners.map(s => [s.id, s.name])]),
        h('div', { class: 'grid3' }, F.select(i, 'sin', 'Pecado / afinidade', [['', '—'], ...LC.SINS]), F.select(i, 'dmg', 'Tipo de dano', [['', '—'], ...LC.DMG]), F.select(i, 'tier', 'Tier', [[0, '—'], [1, 'I'], [2, 'II'], [3, 'III'], [4, 'IV'], [5, 'V']])),
        F.area(i, 'desc', 'Descrição', 3)),
      sec('Quem tem', F.select(i, 'owner', 'Pertence a (exclusivo de um jogador)', [['', 'Acervo geral (sai na extração / dispensa)'], ...c.players.map(p => [p.id, p.name + ' — só este jogador vê e possui'])]),
        note('Se outro jogador sortear um item exclusivo, ele vira shard. O slot é preenchido pela ordem de entrada (o 1º que entrar, sem contar você, é o Jogador 1).'),
        h('div', { class: 'grid3' }, F.check(i, 'active', 'Ativo'), F.check(i, 'secret', 'Secreto até obter (???)'), F.num(i, 'order', 'Ordem'))),
      sec('Arte', F.img(i, 'img', 'Arte (card e ficha)', 'art'), F.frame(i, 'img', 'art', 'Enquadramento', 0.74), F.img(i, 'icon', 'Ícone pequeno (opcional)', 'icon')),
      sec('Atributos', sub(i.attrs, { add: 'Atributo', make: () => ({ k: '', v: '' }), label: a => a.k || 'Atributo', row: a => h('div', { class: 'grid2' }, F.text(a, 'k', 'Nome'), F.text(a, 'v', 'Valor')) })),
      sec('Resistências', sub(i.resist, { add: 'Resistência', make: () => ({ dmg: 'slash', level: 'normal', mult: '' }), label: r => (LC.DMG.find(x => x[0] === r.dmg) || ['', 'Dano'])[1], row: r => h('div', { class: 'grid3' }, F.select(r, 'dmg', 'Dano', LC.DMG), F.select(r, 'level', 'Nível', LC.RES_LV), F.text(r, 'mult', 'Multiplicador (ex.: x1.5)')) })),
      sec('Efeitos do item', effChips(i.effects)),
      sec('Habilidades', sub(i.skills, {
        add: 'Habilidade', make: () => ({ id: LC.uid('k'), name: 'Nova habilidade', kind: 's1', sin: '', dmg: '', power: '', coin: '', coins: '', cost: '', cond: '', desc: '', effects: [] }), label: k => k.name || 'Habilidade',
        row: k => { k.effects = k.effects || []; return [h('div', { class: 'grid2' }, F.text(k, 'name', 'Nome'), F.select(k, 'kind', 'Tipo', LC.SKILL_KINDS)),
          h('div', { class: 'grid2' }, F.select(k, 'sin', 'Pecado', [['', '—'], ...LC.SINS]), F.select(k, 'dmg', 'Dano', [['', '—'], ...LC.DMG])),
          h('div', { class: 'grid4' }, F.text(k, 'power', 'Poder'), F.text(k, 'coin', 'Moeda'), F.text(k, 'coins', 'Nº moedas'), F.text(k, 'cost', 'Custo')),
          F.text(k, 'cond', 'Condição'), F.area(k, 'desc', 'Descrição', 3), h('div', { class: 'fld' }, h('span', {}, 'Efeitos da habilidade'), effRows(k.effects))]; }
      })),
      sec('Passivas', sub(i.passives, {
        add: 'Passiva', make: () => ({ name: 'Nova passiva', cond: '', desc: '', effects: [] }), label: k => k.name || 'Passiva',
        row: k => { k.effects = k.effects || []; return [F.text(k, 'name', 'Nome'), F.text(k, 'cond', 'Condição'), F.area(k, 'desc', 'Descrição', 3), h('div', { class: 'fld' }, h('span', {}, 'Efeitos da passiva'), effRows(k.effects))]; }
      })),
      sec('Informações extras', F.area(i, 'info', 'Texto livre', 3), sub(i.extra, { add: 'Linha', make: () => ({ k: '', v: '' }), label: a => a.k || 'Linha', row: a => h('div', { class: 'grid2' }, F.text(a, 'k', 'Título'), F.text(a, 'v', 'Texto')) }))];
  }

  const sec = (t, ...k) => h('div', { class: 'sec' }, h('h4', {}, t), ...k);
  const note = t => h('p', { class: 'note' }, t);
  const CURS = () => LC.curs().map(x => [x.id, x.name]);

  /* ---------- Editor de lista ---------- */
  function list(arr, o) {
    const box = h('div', { class: 'lst' });
    const draw = () => {
      box.innerHTML = '';
      if (o.search && arr.length > 3) box.append(h('input', { type: 'search', class: 'lsq', placeholder: 'Buscar...', value: box._q || '', oninput: e => { box._q = e.target.value.toLowerCase(); $$('.li', box).forEach(x => { x.style.display = x.textContent.toLowerCase().includes(box._q) || x.open ? '' : 'none'; }); } }));
      arr.forEach((it, i) => {
        const t = h('span', { class: 'ls-t' }, o.title(it, i));
        const mv = (d) => h('button', { type: 'button', class: 'ib', title: d < 0 ? 'Subir' : 'Descer', onclick: e => { e.preventDefault(); const j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; draw(); touch(); } }, d < 0 ? '↑' : '↓');
        const del = h('button', { type: 'button', class: 'ib dang', title: 'Excluir', onclick: e => { e.preventDefault(); if (confirm('Excluir este item?')) { arr.splice(i, 1); draw(); touch(); } } }, '✕');
        const dup = o.dup ? h('button', { type: 'button', class: 'ib', title: 'Duplicar', onclick: e => { e.preventDefault(); arr.splice(i + 1, 0, o.dup(it)); draw(); touch(); } }, '⧉') : '';
        const d = h('details', { class: 'li', 'data-id': it.id }, h('summary', {}, t, h('span', { class: 'acts' }, dup, mv(-1), mv(1), del)), h('div', { class: 'lbody' }, o.body(it, i, draw)));
        d.addEventListener('lcupd', () => { t.textContent = o.title(it, i); });
        box.append(d);
      });
      if (!o.max || arr.length < o.max) box.append(h('button', { type: 'button', class: 'mb add', onclick: () => { const n = o.make(); o.top ? arr.unshift(n) : arr.push(n); draw(); touch(); const d = $(`[data-id="${n.id}"]`, box); d && (d.open = true); } }, '+ ' + (o.addLabel || 'Adicionar')));
      if (o.extra) box.append(o.extra(draw));
    };
    draw(); return box;
  }

  const rewardEditor = (r, label = 'Recompensa') => {
    r.items = r.items || [];
    const L = LC.S.camp.labels;
    const chips = h('div', { class: 'chips2' });
    const drawChips = () => {
      chips.innerHTML = '';
      r.items.forEach((id, i) => { const it = LC.item(id); chips.append(h('span', { class: 'chip' }, it ? it.name : '(removido)', h('b', { onclick: () => { r.items.splice(i, 1); drawChips(); touch(); } }, '✕'))); });
      const items = LC.S.camp.items;
      const sel = h('select', {}, h('option', { value: '' }, items.length ? '+ dar ID/EGO...' : 'crie IDs/EGOs primeiro'), items.map(i => h('option', { value: i.id }, `[${LC.RAR[i.rarity].l}] ${i.type} · ${i.name}`)));
      sel.onchange = () => { if (sel.value) { r.items.push(sel.value); drawChips(); touch(); } };
      chips.append(sel);
    };
    drawChips();
    return h('div', { class: 'rew' }, h('h5', {}, label),
      h('div', { class: 'grid4' }, ...LC.curs().map(x => F.num(r, x.id, x.name))), chips);
  };

  const today = () => new Date().toISOString().slice(0, 10);

  /* ---------- Abas ---------- */
  // IDs/EGOs exclusivos de um slot de jogador (atribuição rápida)
  function ownedBox(p) {
    const box = h('div', { class: 'fld' }, h('span', {}, 'IDs / EGOs exclusivos deste jogador (só ele vê e possui)'));
    const chips = h('div', { class: 'chips' }), pick = h('div', { class: 'row' });
    const draw = () => {
      const c = LC.S.camp, mine = c.items.filter(i => i.owner === p.id);
      chips.replaceChildren(...(mine.length ? mine.map(i => h('span', { class: 'chip' }, `[${LC.RAR[i.rarity].l}] ${i.type} · ${i.name}`, h('b', { title: 'Remover do jogador', onclick: () => { i.owner = ''; draw(); touch(); } }, '✕'))) : [h('em', {}, 'nenhum ainda')]));
      const free = c.items.filter(i => !i.owner);
      const sel = h('select', {}, h('option', { value: '' }, free.length ? '+ dar ID/EGO exclusivo...' : (c.items.length ? 'todos já têm dono' : 'crie IDs/EGOs primeiro')), free.map(i => h('option', { value: i.id }, `[${LC.RAR[i.rarity].l}] ${i.type} · ${i.name}`)));
      sel.onchange = () => { const it = c.items.find(x => x.id === sel.value); if (it) { it.owner = p.id; draw(); touch(); } };
      pick.replaceChildren(sel);
    };
    draw(); box.append(chips, pick); return box;
  }

  const TABS = {
    campaign: ['Campanha', () => {
      const c = LC.S.camp;
      return [
        sec('Identidade', F.text(c, 'name', 'Título da campanha (aparece no TV, no logo e na aba)', 'INFERNO'),
          F.text(c, 'logoText', 'Texto do logo no painel (vazio = usa o título)'), F.img(c, 'logoImg', 'Imagem do logo (opcional)', 'art')),
        sec('Fundo e cores', F.img(c.theme, 'bgImage', 'Imagem de fundo da tela', 'bg'), F.color(c.theme, 'bgColor', 'Cor do fundo'),
          F.color(c.theme, 'frame', 'Cor da moldura (madeira/metal)'), F.color(c.theme, 'accent', 'Cor de destaque (botões, barras)'),
          F.color(c.theme, 'text', 'Cor dos textos dourados'), F.color(c.theme, 'nav', 'Cor da barra de navegação')),
        sec('Nomes dos botões', h('div', { class: 'grid2' }, ...['window', 'sinners', 'drive', 'extract', 'dispense'].map(k => F.text(c.labels, k, 'Botão: ' + k))),
          h('div', { class: 'grid2' }, ...['news', 'mail', 'settings'].map(k => F.text(c.labels, k, 'Ícone: ' + k)))),
        sec('Moedas e HUD', h('div', { class: 'grid2' }, ...['lunacy', 'tickets', 'res2', 'enk', 'level'].map(k => F.text(c.labels, k, 'Nome: ' + k))), F.num(c, 'enkMax', 'Máximo da barra verde')),
        sec('Ícones (suas próprias imagens)', note('Suba aqui os ícones que quiser (PNG/WebP com fundo transparente fica melhor). Vazio = ícone desenhado padrão.'),
          h('div', { class: 'grid2' }, ...[['lunacy', 'Lunacy'], ['tickets', 'Ticket de extração'], ['res2', 'Módulo'], ['enk', 'Enkephalin'], ['news', 'Botão notícias'], ['mail', 'Botão caixa'], ['settings', 'Botão config'], ['window', 'Nav: janela'], ['sinners', 'Nav: pecadores'], ['drive', 'Nav: drive'], ['extract', 'Nav: extração'], ['dispense', 'Nav: dispensa']].map(([k, l]) => (k === 'tickets' || k === 'res2') ? h('div', {}, F.img(c.icons, k, l, 'icon'), h('div', { class: 'row' }, h('span', { class: 'note' }, 'Prontos:'), ...['enk-box', 'enk-module'].map(n => h('button', { type: 'button', class: 'mb ghost', title: n, onclick: () => { c.icons[k] = `assets/ui/${n}.webp`; LC.buildPanel(); touch(); } }, h('img', { src: `assets/ui/${n}.webp`, style: { height: '22px' } }))), ...[1, 2, 3, 4].map(n => h('button', { type: 'button', class: 'mb ghost', title: 'Ticket de treino ' + n, onclick: () => { c.icons[k] = `assets/ticket-${n}.webp`; LC.buildPanel(); touch(); } }, h('img', { src: `assets/ticket-${n}.webp`, style: { height: '22px', imageRendering: 'auto' } }))))) : F.img(c.icons, k, l, 'icon')))),
        sec('Shards: quando alguém sorteia ID/EGO que é de OUTRO jogador', note('Esse item não vai para o dono nem para quem sorteou: vira shard de quem sorteou. Quantos shards por raridade:'), h('div', { class: 'grid3' }, F.num(c.shards, 1, 'Shards · 0'), F.num(c.shards, 2, 'Shards · 00'), F.num(c.shards, 3, 'Shards · 000'))),
        sec('Carteira inicial dos jogadores', h('div', { class: 'grid4' }, ...LC.curs().map(x => F.num(c.start, x.id, x.name))),
          note('Vale para quem abrir a campanha pela primeira vez. Para dar mais depois, use Caixa de entrada (anexos), Dispensa ou Códigos.'))
      ];
    }],
    home: ['Janela', () => {
      const c = LC.S.camp;
      const goOpts = [['window', 'Janela'], ['sinners', 'Pecadores'], ['drive', 'Drive'], ['extract', 'Extração (geral)'], ...c.banners.map(b => ['extract:' + b.id, 'Extração: ' + b.name]), ['dispense', 'Dispensa'], ['news', 'Notícias'], ['mail', 'Caixa de entrada']];
      return [sec('Banner principal (TV)', F.img(c.home, 'banner', 'Imagem do banner', 'banner'), F.frame(c.home, 'banner', 'art', 'Enquadramento do banner na TV', 1.84), F.area(c.home, 'caption', 'Texto sob o banner', 3)),
      sec('Cards à direita', list(c.home.cards, {
        title: k => k.title || 'Card', max: 4, addLabel: 'Novo card', make: () => ({ id: LC.uid('k'), title: 'NOVO', sub: '', img: '', go: 'news' }),
        body: k => [F.text(k, 'title', 'Título grande'), F.text(k, 'sub', 'Texto pequeno'), F.img(k, 'img', 'Imagem do card', 'card'), F.select(k, 'go', 'Ao clicar, abre', goOpts)]
      }))];
    }],
    players: ['Jogadores', () => {
      const c = LC.S.camp;
      return [note('Cada jogador aparece como um símbolo nas laterais da TV (“?” enquanto não houver imagem). Marque quais pecadores cada um possui: os outros aparecem bloqueados (“?”) só para ele.'),
      list(c.players, {
        title: p => p.name, max: 20, addLabel: 'Novo jogador', make: () => ({ id: LC.uid('p'), name: 'Jogador ' + (c.players.length + 1), symbol: '', level: 1, sinners: [] }),
        body: p => [F.text(p, 'name', 'Nome'), F.img(p, 'symbol', 'Símbolo', 'icon'), F.num(p, 'level', 'Nível', 1), note('Banner que aparece na TV quando alguém clica no símbolo deste jogador.'), F.img(p, 'banner', 'Banner do jogador', 'banner'), F.frame(p, 'banner', 'art', 'Enquadramento do banner', 1.84),
        ownedBox(p),
        h('div', { class: 'fld' }, h('span', {}, 'Pecadores que este jogador possui'), h('div', { class: 'chk-grid' }, ...c.sinners.map(s => h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: p.sinners.includes(s.id), onchange: e => { p.sinners = e.target.checked ? [...p.sinners, s.id] : p.sinners.filter(x => x !== s.id); touch(e.target); } }), h('span', {}, s.name)))))]
      })];
    }],
    sinners: ['Pecadores', () => {
      const c = LC.S.camp;
      return [note('Suba a imagem de cada pecador (retrato em pé fica melhor). Quem o jogador não possui vira “?” automaticamente.'),
      list(c.sinners, { title: s => s.name, addLabel: 'Novo pecador', make: () => ({ id: LC.uid('s'), name: 'Pecador', img: '', desc: '', hp: 0, speed: 0, def: 0, sanity: 0 }), body: s => [F.text(s, 'name', 'Nome'), F.img(s, 'img', 'Imagem', 'card'), F.frame(s, 'img', 'art', 'Enquadramento do retrato', 0.9), h('div', { class: 'grid4' }, ...LC.STATS.map(([k, n]) => F.num(s, k, n))), F.area(s, 'desc', 'Descrição')] })];
    }],
    news: ['Notícias', () => {
      const c = LC.S.camp;
      return [list(c.news, { top: true, title: n => n.title, addLabel: 'Nova notícia', make: () => ({ id: LC.uid('n'), title: 'Nova notícia', date: today(), tag: '', img: '', body: '' }), body: n => [F.text(n, 'title', 'Título'), F.text(n, 'date', 'Data'), F.text(n, 'tag', 'Etiqueta (ex.: EVENTO)'), F.img(n, 'img', 'Imagem', 'card'), F.area(n, 'body', 'Texto', 7)] })];
    }],
    mail: ['Caixa', () => {
      const c = LC.S.camp;
      return [note('Mensagens para os jogadores (todos ou só um). Com anexo, eles clicam em RECEBER e ganham a recompensa (uma vez por jogador).'),
      list(c.mail, { top: true, title: m => m.title, addLabel: 'Nova mensagem', make: () => ({ id: LC.uid('m'), title: 'Nova mensagem', to: '', from: 'Mestre', date: today(), img: '', body: '', reward: { lunacy: 0, tickets: 0, res2: 0, enk: 0, items: [] } }), body: m => { m.reward = m.reward || { items: [] }; return [F.text(m, 'title', 'Assunto'), F.select(m, 'to', 'Destinatário', [['', 'Todos os jogadores'], ...c.players.map(p => [p.id, p.name])]), F.text(m, 'from', 'De'), F.text(m, 'date', 'Data'), F.img(m, 'img', 'Imagem', 'card'), F.area(m, 'body', 'Mensagem', 6), rewardEditor(m.reward, 'Anexo (recompensa)')]; } })];
    }],
    items: ['IDs / EGOs', () => {
      const c = LC.S.camp;
      return [note('Crie aqui os IDs e EGOs. Raridade: 0 (comum), 00 (raro), 000 (épico). Efeitos e moedas próprias você cria nas abas Efeitos e Moedas.'),
      list(c.items, {
        search: true, title: i => `[${LC.RAR[i.rarity].l}] ${i.type} · ${i.name}${i.active === false ? ' (inativo)' : ''}${i.owner ? ' ★' : ''}`, addLabel: 'Novo ID / EGO',
        make: () => LC.normItem({ id: LC.uid('i'), type: 'ID', name: 'Novo item', rarity: 1, img: '', sinner: '', desc: '', sin: '', dmg: '', tier: 0, owner: '', active: true, secret: false, order: 0 }),
        dup: i => { const n = JSON.parse(JSON.stringify(i)); n.id = LC.uid('i'); n.name += ' (cópia)'; n.owner = ''; (n.skills || []).forEach(k => k.id = LC.uid('k')); return n; },
        body: i => itemBody(i)
      })];
    }],
    effects: ['Efeitos', () => {
      const c = LC.S.camp;
      return [note('Efeitos próprios da sua campanha (Sangramento, Fúria, etc.). Depois você aplica em IDs, EGOs, habilidades e passivas. O jogador vê todos na aba Recursos.'),
      list(c.effects, {
        search: true, title: e => e.name || 'Efeito', addLabel: 'Novo efeito', make: () => ({ id: LC.uid('e'), name: 'Novo efeito', icon: '', kind: 'neutral', duration: '', max: '', cond: '', desc: '' }),
        dup: e => ({ ...JSON.parse(JSON.stringify(e)), id: LC.uid('e'), name: e.name + ' (cópia)' }),
        body: e => [F.text(e, 'name', 'Nome'), F.img(e, 'icon', 'Ícone', 'icon'), h('div', { class: 'grid3' }, F.select(e, 'kind', 'Tipo', LC.EFF_KINDS.concat([['neutral', 'Neutro']]).filter((x, i, a) => a.findIndex(y => y[0] === x[0]) === i)), F.text(e, 'duration', 'Duração'), F.text(e, 'max', 'Máximo (acúmulo)')), F.text(e, 'cond', 'Condição'), F.area(e, 'desc', 'Descrição', 3)]
      })];
    }],
    currencies: ['Moedas', () => {
      const c = LC.S.camp;
      return [note('Moedas e recursos próprios (Shards, Fragmentos, XP...). Depois aparecem como preço em extrações e dispensa, em recompensas da caixa e em códigos, e na carteira inicial. Cada jogador tem a sua.'),
      list(c.currencies, {
        title: x => x.name || 'Moeda', addLabel: 'Nova moeda', make: () => ({ id: LC.uid('c'), name: 'Nova moeda', icon: '', desc: '', value: '', cat: '', rules: '' }),
        body: x => [F.text(x, 'name', 'Nome'), F.img(x, 'icon', 'Ícone', 'icon'), h('div', { class: 'grid2' }, F.text(x, 'cat', 'Categoria (ex.: MOEDA, XP)'), F.text(x, 'value', 'Valor / equivalência')), F.area(x, 'desc', 'Descrição', 2), F.text(x, 'rules', 'Regras (ex.: não expira)')]
      }), note('Se você apagar uma moeda, o saldo dela nas contas dos jogadores deixa de aparecer.')];
    }],
    banners: ['Extrações', () => {
      const c = LC.S.camp;
      return [note('Cada banner tem seu próprio conjunto de itens e chances. O peso é relativo: o % mostrado é o peso dividido pela soma.'),
      list(c.banners, {
        title: b => b.name, addLabel: 'Novo banner de extração', make: () => ({ id: LC.uid('b'), name: 'Novo banner', sub: '', img: '', currency: 'lunacy', cost1: 130, cost10: 1300, pityN: 0, pityMin: 3, guarantee10: 2, pool: [], preset: { 3: 2, 2: 13, 1: 85, m: 1 } }),
        body: b => [F.text(b, 'name', 'Nome'), F.text(b, 'sub', 'Subtítulo'), F.img(b, 'img', 'Arte do banner', 'banner'),
        h('div', { class: 'grid3' }, F.select(b, 'currency', 'Paga com', CURS()), F.num(b, 'cost1', 'Custo x1'), F.num(b, 'cost10', 'Custo x10')),
        h('div', { class: 'grid3' }, F.num(b, 'pityN', 'Garantia a cada N (0 = sem)'), F.select(b, 'pityMin', 'Garante raridade', [[2, '00 ou mais'], [3, '000']]), F.select(b, 'guarantee10', 'x10 garante ao menos', [[0, 'nada'], [2, '00 ou mais'], [3, '000']])),
        poolEditor(b)]
      })];
    }],
    shop: ['Dispensa', () => {
      const c = LC.S.camp;
      return [note('Loja da campanha. Cada compra toca a animação de dispensa.'),
      list(c.shop, { title: s => s.name, addLabel: 'Novo item da dispensa', make: () => ({ id: LC.uid('d'), name: 'Novo produto', desc: '', img: '', currency: 'lunacy', price: 100, stock: 0, give: { lunacy: 0, tickets: 1, res2: 0, enk: 0, items: [] } }),
        body: s => { s.give = s.give || { items: [] }; return [F.text(s, 'name', 'Nome'), F.text(s, 'cat', 'Categoria (vira uma aba à esquerda)', 'Geral'), F.area(s, 'desc', 'Descrição', 2), F.img(s, 'img', 'Imagem', 'art'), h('div', { class: 'grid3' }, F.select(s, 'currency', 'Preço em', CURS()), F.num(s, 'price', 'Preço'), F.num(s, 'stock', 'Limite por jogador (0 = ilimitado)')), rewardEditor(s.give, 'O que o jogador recebe')]; } })];
    }],
    drive: ['Drive', () => {
      const c = LC.S.camp;
      return [note('Arquivos/handouts para os jogadores: mapas, regras, pistas, fichas.'),
      list(c.drive, { title: d => d.title, addLabel: 'Novo arquivo', make: () => ({ id: LC.uid('f'), title: 'Novo arquivo', date: today(), img: '', body: '' }), body: d => [F.text(d, 'title', 'Título'), F.text(d, 'date', 'Data'), F.img(d, 'img', 'Imagem', 'card'), F.area(d, 'body', 'Texto', 6)] })];
    }],
    codes: ['Códigos', () => {
      const c = LC.S.camp;
      return [note('Jogadores digitam o código em Config → Código promocional. Cada um só resgata uma vez. Ótimo para dar bônus no meio da sessão sem republicar o site.'),
      list(c.codes, { title: x => x.code || '(sem código)', addLabel: 'Novo código', make: () => ({ id: LC.uid('x'), code: 'BONUS', reward: { lunacy: 500, tickets: 0, res2: 0, enk: 0, items: [] } }), body: x => { x.reward = x.reward || { items: [] }; return [F.text(x, 'code', 'Código'), rewardEditor(x.reward)]; } })];
    }],
    backup: ['Backup', () => {
      const c = LC.S.camp; const box = h('div', { class: 'bk' });
      const restore = (data, why) => {
        if (!confirm(why + '\n\nISSO SUBSTITUI toda a campanha atual (jogadores, IDs, banners, imagens...). As contas e carteiras dos jogadores não mudam. Continuar?')) return;
        const id = c.id, name = c.name; LC.S.camp = LC.normalize(Object.assign({}, data)); LC.S.camp.id = id; if (!LC.S.camp.name) LC.S.camp.name = name;
        LC.saveNow(); LC.buildPanel(); LC.render();
      };
      const snaps = h('div', { class: 'bk-snaps' }, h('em', {}, 'carregando...'));
      LC.snapshots(c.id).then(l => { snaps.innerHTML = ''; if (!l.length) snaps.append(h('em', {}, 'Ainda não há pontos automáticos (eles são criados enquanto você edita).')); l.forEach(x => snaps.append(h('div', { class: 'row' }, h('span', {}, new Date(x.t).toLocaleString('pt-BR')), h('button', { type: 'button', class: 'mb ghost', onclick: () => restore(x.data, 'Voltar para o ponto de ' + new Date(x.t).toLocaleString('pt-BR') + '?') }, 'Restaurar')))); });
      box.append(
        note('Opcional. Você não precisa de nenhum arquivo para jogar: tudo é salvo sozinho na sua conta e chega aos jogadores automaticamente. Use o backup só se quiser uma cópia de segurança.'),
        sec('Exportar cópia de segurança', note('Baixa um arquivo com a campanha inteira (inclui as imagens). Não contém contas nem carteiras dos jogadores.'),
          h('button', { type: 'button', class: 'mb', onclick: () => LC.download('backup-' + (c.name || 'campanha').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify({ app: 'limbus-campanha', v: 1, camp: Object.assign({}, c, { id: undefined }) })) }, 'Baixar backup')),
        sec('Restaurar de um arquivo', h('button', { type: 'button', class: 'mb ghost', onclick: () => LC.pickFile('.json,application/json', f => { const r = new FileReader(); r.onload = () => { try { const j = JSON.parse(r.result); const d = j && j.app === 'limbus-campanha' ? j.camp : null; if (!d || !Array.isArray(d.players) || !Array.isArray(d.items)) throw 0; restore(d, 'Restaurar o backup "' + f.name + '"?'); } catch { alert('Esse arquivo não é um backup válido desta campanha.'); } }; r.readAsText(f); }) }, 'Escolher arquivo de backup')),
        sec('Pontos automáticos deste navegador', note('Cópias feitas sozinhas enquanto você edita (as 3 mais recentes, a cada 10 min). Ficam só neste navegador.'), snaps),
        sec('Conexão', note(LC.syncState === 'err' ? 'Agora: sem conexão. Suas edições estão guardadas neste navegador e serão reenviadas sozinhas.' : 'Se a conexão cair, suas edições ficam guardadas neste navegador e são reenviadas sozinhas quando voltar.')));
      return [box];
    }],
    invite: ['Convite', () => {
      const c = LC.S.camp, st = LC.S.st, S = LC.S;
      const give = (k, n) => h('button', { type: 'button', class: 'mb ghost', onclick: () => { st.wallet[k] = (st.wallet[k] || 0) + n; LC.saveState(); touch(); } }, `+${n} ${c.labels[k]}`);
      const pname = pid => (c.players.find(p => p.id === pid) || {}).name;
      const mem = (S.members || []).map(m => {
        const w = (m.st && m.st.wallet) || {}, inv = (m.st && m.st.inv) || {}, nItems = Object.keys(inv).filter(k => inv[k] > 0).length + c.items.filter(i => i.owner && i.owner === m.slot).length;
        const taken = new Set((S.members || []).filter(x => x.uid !== m.uid && x.slot).map(x => x.slot));
        const sel = h('select', {}, h('option', { value: '' }, '— sem personagem —'), ...c.players.map(p => h('option', { value: p.id, selected: m.slot === p.id, disabled: taken.has(p.id) }, p.name + (taken.has(p.id) ? ' (ocupado)' : ''))));
        return h('div', { class: 'mem' },
          h('div', { class: 'mem-h' }, h('b', {}, m.name), h('span', {}, m.slot ? 'Personagem: ' + (pname(m.slot) || '—') : 'sem personagem (todos ocupados)')),
          h('div', { class: 'mem-s' }, `${c.labels.lunacy}: ${w.lunacy || 0} · ${c.labels.tickets}: ${w.tickets || 0} · ${c.labels.res2}: ${w.res2 || 0} · IDs/EGOs: ${nItems}`),
          h('div', { class: 'row' }, sel,
            h('button', { type: 'button', class: 'mb ghost sm', onclick: async () => { try { await LC.net.setSlot(c.id, m.uid, sel.value); S.members = await LC.net.members(c.id); LC.buildPanel(); LC.toast('Personagem atualizado.'); } catch (e) { LC.toast(e.message); } } }, 'Trocar'),
            h('button', { type: 'button', class: 'mb ghost sm dang', onclick: async () => { if (!confirm(`Remover ${m.name} da campanha? O progresso dele será apagado.`)) return; await LC.net.removeMember(c.id, m.uid); S.members = await LC.net.members(c.id); LC.buildPanel(); } }, 'Remover')));
      });
      const codeBox = h('div', { class: 'invite-code' }, h('small', {}, 'CÓDIGO DA CAMPANHA'), h('b', {}, S.code || '······'),
        h('div', { class: 'row' },
          h('button', { type: 'button', class: 'mb', onclick: () => { navigator.clipboard && navigator.clipboard.writeText(S.code || ''); LC.toast('Código copiado.'); } }, 'Copiar código'),
          h('button', { type: 'button', class: 'mb ghost', onclick: async () => { if (!confirm('Gerar um novo código? O antigo deixa de funcionar para novos jogadores (quem já entrou continua).')) return; S.code = await LC.net.newCode(c.id); LC.buildPanel(); } }, 'Gerar novo código')));
      return [
        sec('Convidar jogadores', note('Mande o código abaixo. Cada jogador abre o site, cria a própria conta (usuário e senha) e clica em “Entrar com código”. Os personagens são dados NA ORDEM de entrada: o 1º que entrar fica com o personagem 1 (o mestre não conta), o 2º com o personagem 2, e assim por diante. Tudo o que você edita aparece para eles sozinho, sem enviar arquivo.'), codeBox),
        sec(`Jogadores na campanha (${(S.members || []).length})`, ...(mem.length ? mem : [note('Ninguém entrou ainda.')])),
        sec('Ferramentas de teste (só para você)', note('Mexem só na sua pré-visualização, não nas contas dos jogadores. Para dar algo a um jogador, use a aba Caixa e escolha o destinatário.'), h('div', { class: 'row' }, give('lunacy', 1000), give('tickets', 10), give('res2', 10), give('enk', 50)),
          h('button', { type: 'button', class: 'mb ghost', onclick: () => { if (confirm('Zerar carteira, inventário e leituras do TESTE do mestre?')) { localStorage.removeItem(LC.stateKey()); const pid = st.playerId; LC.loadState(); LC.S.st.playerId = pid; LC.saveState(); touch(); } } }, 'Zerar progresso de teste')),
        sec('Sobre segurança', note(LC.net.demo
          ? 'MODO DEMONSTRAÇÃO: o banco online ainda não foi configurado, então contas e campanhas existem só neste navegador. Siga o README para ligar o Supabase.'
          : 'Tudo é conferido no servidor: saldo, extrações, compras, caixa e códigos. Cada jogador só recebe os pecadores, itens e mensagens que são dele; códigos promocionais nunca saem do servidor.'))
      ];
    }]
  };

  function poolEditor(b) {
    b.pool = b.pool || []; b.preset = b.preset || { 3: 2, 2: 13, 1: 85, m: 1 };
    const box = h('div', { class: 'pool' });
    const total = () => b.pool.reduce((s, p) => s + (LC.item(p.itemId) ? Math.max(0, +p.weight || 0) : 0), 0);
    const pcts = () => { const t = total() || 1; $$('.pct', box).forEach((e, i) => { const p = b.pool[+e.dataset.i]; e.textContent = (Math.max(0, +p.weight || 0) / t * 100).toFixed(2) + '%'; }); const tt = $('.ptot', box); if (tt) tt.textContent = 'Soma dos pesos: ' + (+total().toFixed(4)); };
    const draw = () => {
      box.innerHTML = ''; box.append(h('h5', {}, 'Itens do banner e chances'));
      b.pool.forEach((p, i) => {
        const it = LC.item(p.itemId);
        box.append(h('div', { class: 'prow' + (it ? '' : ' gone') },
          h('span', { class: 'pn' }, it ? `[${LC.RAR[it.rarity].l}] ${it.name}` : '(item removido)'),
          h('input', { type: 'number', min: 0, step: 'any', value: p.weight, title: 'Peso', oninput: e => { p.weight = +e.target.value || 0; pcts(); touch(e.target); } }),
          h('span', { class: 'pct', 'data-i': i }, ''),
          h('label', { class: 'star', title: 'Destaque (mostra no banner)' }, h('input', { type: 'checkbox', checked: !!p.featured, onchange: e => { p.featured = e.target.checked; touch(e.target); } }), '★'),
          h('button', { type: 'button', class: 'ib dang', onclick: () => { b.pool.splice(i, 1); draw(); touch(); } }, '✕')));
      });
      const avail = LC.S.camp.items.filter(i => !b.pool.some(p => p.itemId === i.id));
      const sel = h('select', {}, h('option', { value: '' }, avail.length ? '+ adicionar item ao banner...' : (LC.S.camp.items.length ? 'todos os itens já estão no banner' : 'crie IDs/EGOs na aba "IDs / EGOs"')), avail.map(i => h('option', { value: i.id }, `[${LC.RAR[i.rarity].l}] ${i.type} · ${i.name}`)));
      sel.onchange = () => { if (sel.value) { b.pool.push({ itemId: sel.value, weight: 1, featured: false }); draw(); touch(); } };
      box.append(h('div', { class: 'row' }, sel, h('button', { type: 'button', class: 'mb ghost', onclick: () => { LC.S.camp.items.filter(i => !b.pool.some(p => p.itemId === i.id)).forEach(i => b.pool.push({ itemId: i.id, weight: 1, featured: false })); draw(); touch(); } }, 'Adicionar todos')));
      box.append(h('div', { class: 'ptot' }));
      const P = b.preset;
      box.append(h('div', { class: 'preset' }, h('h5', {}, 'Atalho: definir por raridade (%)'),
        h('div', { class: 'grid4' }, F.num(P, 3, '000 %', 0, 'any'), F.num(P, 2, '00 %', 0, 'any'), F.num(P, 1, '0 %', 0, 'any'), F.num(P, 'm', 'Peso do destaque ×', 0, 'any')),
        h('button', { type: 'button', class: 'mb', onclick: () => {
          [3, 2, 1].forEach(r => {
            const l = b.pool.filter(p => (LC.item(p.itemId) || {}).rarity === r); if (!l.length) return;
            const sum = l.reduce((s, p) => s + (p.featured ? (+P.m || 1) : 1), 0);
            l.forEach(p => p.weight = +((+P[r] || 0) * (p.featured ? (+P.m || 1) : 1) / sum).toFixed(4));
          }); draw(); touch();
        } }, 'Aplicar (divide igualmente dentro de cada raridade)')));
      pcts();
    };
    draw(); return box;
  }

  /* ---------- Painel ---------- */
  let cur = 'campaign';
  LC.buildPanel = () => {
    let p = $('#panel'); if (!p) { p = h('aside', { id: 'panel' }); document.body.append(p); }
    const c = LC.S.camp;
    p.innerHTML = '';
    const head = h('div', { class: 'mp-head' },
      h('b', {}, 'PAINEL DO MESTRE'),
      h('button', { class: 'mb ghost', onclick: () => LC.togglePanel(false), title: 'Fechar painel' }, '✕'));
    const view = h('label', { class: 'fld inl' }, h('span', {}, 'Ver como'), h('select', { onchange: e => { LC.S.st.playerId = e.target.value || null; LC.saveState(); LC.render(); } },
      h('option', { value: '' }, 'Mestre (vê tudo)'), c.players.map(pl => h('option', { value: pl.id, selected: LC.S.st.playerId === pl.id }, pl.name))));
    const edit = h('label', { class: 'fld chk inl' }, h('input', { type: 'checkbox', checked: !!LC.editMode, onchange: e => { LC.editMode = e.target.checked; LC.render(); } }), h('span', {}, 'Clicar nos elementos para editar'));
    const menu = h('button', { class: 'mb ghost sm', onclick: async () => { await LC.saveNow(); LC.leave(); } }, '‹ Minhas campanhas');
    const nav = h('nav', { class: 'mp-tabs' }, Object.entries(TABS).map(([k, [l]]) => h('button', { 'data-tab': k, class: k === cur ? 'on' : '', onclick: () => { cur = k; LC.buildPanel(); } }, l)));
    const body = h('div', { class: 'mp-body' }, TABS[cur][1]());
    p.append(head, h('div', { class: 'mp-opts' }, view, edit, menu), nav, body);
  };
  LC.togglePanel = on => {
    document.body.classList.toggle('panel-open', on); LC.fit();
  };
  LC.openPanel = spec => {
    const [tab, id] = String(spec).split(':');
    const map = { campaign: 'campaign', home: 'home', players: 'players', sinners: 'sinners', news: 'news', mail: 'mail', drive: 'drive', items: 'items', effects: 'effects', currencies: 'currencies', backup: 'backup', banners: 'banners', shop: 'shop', codes: 'codes' };
    if (map[tab]) cur = map[tab];
    LC.buildPanel(); LC.togglePanel(true);
    if (id) { const d = $(`#panel [data-id="${id}"]`); if (d) { d.open = true; d.scrollIntoView({ block: 'center' }); } }
  };
  LC.refreshInvite = () => { const ae = document.activeElement; if (cur === 'invite' && document.body.classList.contains('panel-open') && !(ae && ae.closest && ae.closest('#panel'))) LC.buildPanel(); };
  document.addEventListener('DOMContentLoaded', () => {
    $('#masterbtn').addEventListener('click', () => { LC.buildPanel(); LC.togglePanel(!document.body.classList.contains('panel-open')); });
  });
})(window.LC);
