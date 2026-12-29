import { useEffect, useRef, useState } from 'react'
import { ATTRS, ATTR_NAMES, COINS, RANKS, CONDITIONS, CATALOG, XP_THRESHOLDS, addFromTemplate, catalogItem, buyItem, derive, normalize, clamp, levelInfo, pontos, skillBonus, skillDice, skillLabel, diceCount, attackInfo, weaponAttr, weaponSkillId, isBroken, bestRoll, rollDice, parseDice, parseDamage, advanceTurn, consumeItem, castHab, hasFx, fxText, habCost, costText, cleanAttr, type Sheet, type Row, type Equip, type Attr } from './rules'

import { uid, fileToAvatar, Avatar } from './ui'
import { FxEditor, AttrFields } from './fx'
import { Shop } from './Shop'
import type { GmItem } from './db'
const ok = (m:string) => confirm(m)
const COLORS: Record<string,string> = { FOR:'#e5484d', AGI:'#4cae4f', MEN:'#2f7cf6', CAR:'#e5b52f', VIT:'#9b59d0' }
const COIN_COLORS = ['#b87333','#a8a8a8','#e5b52f','#bfe3ff','#b28cf0']
// 'Ficha' só aparece no celular (no computador atributos e barras ficam sempre na coluna da esquerda).
const TABS = ['Ficha','Combate','Perícias','Habilidades','Inventário','Descrição','Loja']
const ICONS: Record<string,string> = { Ficha:'👤', Combate:'⚔️', 'Perícias':'🎯', Habilidades:'✨', 'Inventário':'🎒', 'Descrição':'📜', Loja:'🛒' }
const SHORT: Record<string,string> = { Habilidades:'Poderes', 'Inventário':'Mochila', 'Descrição':'História' }
const PHONE = '(max-width:820px)'
function usePhone() {
  const [m, setM] = useState(() => window.matchMedia(PHONE).matches)
  useEffect(() => { const q = window.matchMedia(PHONE), f = () => setM(q.matches); q.addEventListener('change', f); return () => q.removeEventListener('change', f) }, [])
  return m
}
const PENT = ['AGI','MEN','VIT','CAR','FOR'] as const

function Num({ v, set, min=0, max }: { v:number; set:(n:number)=>void; min?:number; max?:number }) {
  const put = (n:number) => set(clamp(n, min, max ?? 1e9))
  return <span className="num"><button onClick={()=>put(v-1)}>−</button><input type="number" value={v} onChange={e=>put(+e.target.value)}/><button onClick={()=>put(v+1)}>+</button></span>
}
const F = ({ l, children }: { l:string; children:React.ReactNode }) => <label className="f"><span className="lbl">{l}</span>{children}</label>

function Bar({ label, v, max, set, color, step }: { label:string; v:number; max:number; set:(n:number)=>void; color:string; step:number }) {
  const pct = max ? 100*v/max : 0
  return <div className="bw"><div className="bl">{label}</div>
    <div className="bb" style={{'--c':color,'--pct':pct+'%'} as any}>
      <button onClick={()=>set(v-step)} aria-label={`−${step}`}>«</button><button onClick={()=>set(v-1)} aria-label="−1">‹</button>
      <span className="bv"><input type="number" value={v} onChange={e=>set(+e.target.value)}/>/ {max}</span>
      <button onClick={()=>set(v+1)} aria-label="+1">›</button><button onClick={()=>set(v+step)} aria-label={`+${step}`}>»</button></div></div>
}

export function SheetView({ s, setS, ro=false, gmItems, campaignId }: { s:Sheet; setS:(f:(s:Sheet)=>Sheet)=>void; ro?:boolean; gmItems?:GmItem[]; campaignId?:string|null }) {
  const d = derive(s), lv = levelInfo(s.xp), pt = pontos(s)
  const phone = usePhone()
  const [picked, setPicked] = useState(() => window.matchMedia(PHONE).matches ? 'Ficha' : 'Combate'); const [dir, setDir] = useState(1)
  const tab = !phone && picked==='Ficha' ? 'Combate' : picked
  const tabs = phone ? TABS : TABS.filter(t=>t!=='Ficha')
  const goTab = (t:string) => { if (t===tab) return; setDir(TABS.indexOf(t)>TABS.indexOf(tab) ? 1 : -1); setPicked(t); if (phone) window.scrollTo(0,0) }
  // Celular: arrastar o dedo para o lado passa de aba (ignora toques em campos e botões).
  const touch = useRef<{x:number;y:number}|null>(null)
  const swipeStart = (e:React.TouchEvent) => { touch.current = !phone || (e.target as HTMLElement).closest('input,textarea,select,button,.bb') ? null : { x:e.touches[0].clientX, y:e.touches[0].clientY } }
  const swipeEnd = (e:React.TouchEvent) => { const t = touch.current; touch.current = null; if (!t) return
    const dx = e.changedTouches[0].clientX-t.x, dy = e.changedTouches[0].clientY-t.y
    if (Math.abs(dx)<60 || Math.abs(dx)<2*Math.abs(dy)) return
    const next = tabs[tabs.indexOf(tab)+(dx<0?1:-1)]; if (next) goTab(next) }
  const [step, setStep] = useState(5); const [gain, setGain] = useState(0)
  const [log, setLog] = useState<string[]>([]); const [openEq, setOpenEq] = useState<string|null>(null); const [expr, setExpr] = useState('1d20'); const [openHab, setOpenHab] = useState<string|null>(null); const [openInv, setOpenInv] = useState<string|null>(null)
  const P = (p:Partial<Sheet>) => { if (!ro) setS(x=>normalize({ ...x, ...p })) }  // somente leitura: nada altera a ficha
  const say = (t:string) => setLog(l=>[t,...l].slice(0,20))
  const sum = (r:number[]) => r.reduce((a,b)=>a+b,0)
  const sgn = (v:number) => v>0 ? '+' : '−'
  // Teste: rola nd20 (n vem do atributo) e vale o MAIOR dado (não soma) + partes fixas. Ex.: "[14, 7 → 14] + 3 (FOR/3) + 1 (Luta) = 18"
  const test = (n:number, parts:[string,number][]) => { const r = rollDice(n,20); const ex = parts.filter(p=>p[1]!==0)
    const total = bestRoll(r) + ex.reduce((t,p)=>t+p[1],0)
    return { total, text:`[${r.length>1 ? `${r.join(', ')} → ${bestRoll(r)}` : r[0]}]${ex.map(([l,v])=>` ${sgn(v)} ${Math.abs(v)}${l?` (${l})`:''}`).join('')} = ${total}` } }
  const rollAttr = (a:Attr) => { const v = d.attrs[a]; say(`${ATTR_NAMES[a]} (${diceCount(v)}d20): ${test(diceCount(v),[]).text}`) }
  const rollSkill = (p:Row) => say(`${p.nome||'Perícia'} (${skillLabel(s,p)}): ${test(skillDice(s,p),[['bônus',skillBonus(p,s)]]).text}`)
  const rollIni = () => ini && rollSkill(ini)
  // Ataque + dano juntos numa mensagem só.
  const attack = (e:Equip) => { const a = attackInfo(s,e), dd = parseDamage(e.dano)
    const atk = test(a.n,[[`${a.attr}/3`,a.mod],[a.periciaNome||'perícia',a.pericia],['acessório',a.acess]])
    let dmg = ''
    if (dd) { const r = dd.n>0 ? rollDice(Math.min(dd.n,50),dd.f) : []; const parts:[string,number][] = [['arma',dd.mod],[a.attr,a.val]].filter(p=>p[1]!==0) as any
      // sem dados (dano fixo): "2 (arma) + 5 (FOR)"; com dados: "[3] + 5 (FOR)"
      const txt = parts.map(([l,v],i)=> r.length===0 && i===0 ? `${v} (${l})` : ` ${sgn(v)} ${Math.abs(v)} (${l})`).join('')
      dmg = ` | Dano: ${r.length?`[${r.join(' + ')}]`:''}${txt} = ${sum(r)+parts.reduce((t,p)=>t+(p[1] as number),0)}` }
    say(`${e.nome} — Ataque (${a.n}d20): ${atk.text}${dmg}${dd&&e.pa?` | PA ${e.pa}: ignora ${e.pa} da defesa`:''}`) }
  const roll = (label:string, n:number, f:number, mod=0) => { const r = rollDice(n,f); const t = sum(r)+mod
    say(`${label}: ${r.join(' + ')}${mod?(mod>0?' + ':' − ')+Math.abs(mod):''} = ${t}`) }
  const rollExpr = () => { const dd = parseDice(expr); dd ? roll(expr.trim(), Math.min(dd.n,50), dd.f, dd.mod) : say('Use o formato 2d6+3') }
  const upP = (i:number, p:Partial<Row>) => P({ pericias:s.pericias.map((x,j)=>j===i?{...x,...p}:x) })
  const upE = (i:number, p:Partial<Equip>) => P({ equip:s.equip.map((x,j)=>j===i?{...x,...p}:x) })
  // Muda a durabilidade máxima: se o item estava cheio (ou é novo, 0/0), continua cheio; nunca fica acima do novo máximo.
  const setDurMax = (i:number, n:number) => P({ equip:s.equip.map((x,j)=>j!==i?x:{ ...x, durMax:n, dur: x.dur>=x.durMax || x.dur>n ? n : x.dur }) })
  const setAttr = (a:Attr, n:number) => P({ attrs:{...s.attrs,[a]:clamp(n,5,s.attrs[a]+Math.max(0,pt.restantes))} })
  const ini = s.pericias.find(p=>p.nome==='Iniciativa')
  const addCond = (nome:string) => { const c = CONDITIONS.find(x=>x.nome===nome)!; P({ conds:[...s.conds,{ id:uid(), nome, dur:c.dur??0 }] }) }
  // Aplica o resultado de uma ação (passar turno, usar item, usar habilidade) e mostra o que aconteceu.
  const apply = (r:{ sheet?:Sheet; notes:string[]; error?:string }) => { if (ro) return
    if (r.error || !r.sheet) { say(r.error || 'Não foi possível.'); return }
    const sh = r.sheet; setS(()=>sh); say(r.notes.join(' — ')) }
  const passTurn = () => { const r = advanceTurn(s); apply({ sheet:r.sheet, notes:['Turno passou', ...(r.notes.length?[r.notes.join('; ')]:[])] }) }
  const efs = s.efeitos ?? []
  const upH = (i:number, p:Partial<Row>) => P({ habs:s.habs.map((x,j)=>j===i?{...x,...p}:x) })
  const upI = (i:number, p:Partial<Row>) => P({ inv:s.inv.map((x,j)=>j===i?{...x,...p}:x) })
  const addCatalog = (i:number) => { if (!ro) setS(x=>normalize(addFromTemplate(x, catalogItem(i)))) }
  const addGm = (id:string) => { const g = gmItems?.find(x=>x.id===id)?.data; if (g && !ro) setS(x=>normalize(addFromTemplate(x, g))) }
  const base = XP_THRESHOLDS[lv.nivel-1], pct = lv.proximo===null ? 100 : 100*(s.xp-base)/(lv.proximo-base)
  const equipped = s.equip.filter(e=>e.equipado)

  const skills = <section className="panel"><h2>Perícias</h2>
    <div className="sk shd"><span style={{width:36}}/><span className="sn">Perícia</span><span style={{width:66}}>Atrib.</span><span style={{width:56}}>Bônus</span><span style={{width:62}}>Rolagem</span></div>
    {s.pericias.map((p,i)=><div className="sk" key={p.id}>
      <button className="dc" title="nd20 (pelo atributo): vale o maior dado + bônus" onClick={()=>rollSkill(p)}>🎲</button>
      {p.base?<b className="sn">{p.nome}</b>:<input className="sn" placeholder="Nome" value={p.nome??''} onChange={e=>upP(i,{nome:e.target.value})}/>}
      <select value={p.attr??''} onChange={e=>upP(i,{attr:e.target.value})}><option value="">—</option>{ATTRS.map(a=><option key={a}>{a}</option>)}</select>
      <input type="number" className="bn" value={p.bonus??0} onChange={e=>upP(i,{bonus:clamp(+e.target.value,-99,999)})}/>
      <b className="tot">{skillLabel(s,p)}</b>
      {!p.base&&<button className="del dc" onClick={()=>ok('Remover perícia?')&&P({pericias:s.pericias.filter((_,j)=>j!==i)})}>🗑</button>}</div>)}
    <button className="pri" style={{marginTop:8}} onClick={()=>P({pericias:[...s.pericias,{id:uid(),nome:'',attr:'',bonus:0}]})}>+ Perícia</button></section>

  const bars = <>
    <Bar label="PV" v={s.pv} max={d.pvMax} set={n=>P({pv:clamp(n,0,d.pvMax)})} color="#b3262b" step={step}/>
    <Bar label="MANA" v={s.mana} max={d.manaMax} set={n=>P({mana:clamp(n,0,d.manaMax)})} color="#2f6fe0" step={step}/>
    <Bar label="AURA" v={s.aura} max={d.auraMax} set={n=>P({aura:clamp(n,0,d.auraMax)})} color="#c99a1c" step={step}/>
  </>

  return <div className={`sv ${ro?'ro':''} ${phone?'phone':''}`} data-tab={tab}>
    {(!phone||tab==='Ficha') && <section className="panel hdr">
      <div className="ph"><label className={ro?'':'clk'} title={ro?'':'Trocar foto'}><Avatar src={s.foto} name={s.nome} size={76}/>
        {!ro&&<input type="file" accept="image/*" onChange={async e=>{ const f=e.target.files?.[0]; e.target.value=''; if(!f) return; try { P({foto:await fileToAvatar(f)}) } catch { alert('Não consegui ler essa imagem.') } }}/>}</label>
        {!ro&&s.foto&&<button className="xph" title="Remover foto" onClick={()=>P({foto:''})}>✕</button>}</div>
      <F l="Personagem"><input value={s.nome} onChange={e=>P({nome:e.target.value})} placeholder="Nome"/></F>
      <F l="Jogador"><input value={s.jogador??''} onChange={e=>P({jogador:e.target.value})} placeholder="Quem joga"/></F>
      <F l="Classe"><input value={s.classe} onChange={e=>P({classe:e.target.value})}/></F>
      <F l="Idade"><input type="number" value={s.idade??''} onChange={e=>P({idade:e.target.value===''?null:clamp(+e.target.value,0,10000)})}/></F>
      <F l="Raça"><input value={s.raca??'Humano'} onChange={e=>P({raca:e.target.value})}/></F></section>}

    <div className="sheet" onTouchStart={swipeStart} onTouchEnd={swipeEnd}>
      {(!phone||tab==='Ficha') && <div className="left">
        <section className="panel"><h2>Atributos <small className={pt.restantes<0?'neg':''}>{pt.restantes} pontos livres</small></h2>
          {ATTRS.map(a=><div className="al" key={a} style={{'--c':COLORS[a]} as any}>
            <button className="dc" title="nd20 pelo atributo: vale o maior dado" onClick={()=>rollAttr(a)}>🎲</button>
            <b className="aa">{a}</b><span className="lbl an">{ATTR_NAMES[a]}{d.attrs[a]!==s.attrs[a]?` (ef. ${d.attrs[a]})`:''}</span>
            <span className="num"><button onClick={()=>setAttr(a,s.attrs[a]-1)}>−</button><input type="number" value={s.attrs[a]} onChange={e=>setAttr(a,+e.target.value)}/><button onClick={()=>setAttr(a,s.attrs[a]+1)}>+</button></span></div>)}</section>

        <div className="xrow"><div className="lv">Nível <b>{lv.nivel}</b></div>
          <div style={{flex:1}}><div className="xb"><i style={{width:pct+'%'}}/></div><span className="lbl">{lv.proximo===null?'Nível máximo':`${s.xp} / ${lv.proximo} XP`}</span></div>
          <input type="number" min={0} value={gain} onChange={e=>setGain(Math.max(0,+e.target.value))} aria-label="XP ganho" style={{width:64}}/><button onClick={()=>{P({xp:s.xp+gain});setGain(0)}}>+ XP</button></div>
        <div className="tiles"><div className="tile"><span className="lbl">Defesa</span><b>{d.defesa}</b></div><div className="tile" title="Valor fixo, não é um teste"><span className="lbl">Esquiva Seca</span><b>{d.esquiva}</b></div>
          <button className="tile" title="Rolar iniciativa" onClick={rollIni} disabled={!ini}><span className="lbl">Iniciativa</span><b>{ini?skillLabel(s,ini):'—'}</b></button></div>

        {bars}
        <div className="qty"><span className="lbl">« e » alteram de</span><input type="number" min={1} value={step} onChange={e=>setStep(Math.max(1,+e.target.value))}/></div>
      </div>}

      <div className="mid only-d">{skills}</div>

      <div className="right">
        <nav className="tabs">{tabs.map(t=><button key={t} className={`${t===tab?'on':''} ${t==='Perícias'?'only-m':''}`} aria-current={t===tab?'page':undefined} onClick={()=>goTab(t)}>
          {(phone||t==='Loja')&&<i>{ICONS[t]}</i>}<span>{phone ? SHORT[t]??t : t}</span></button>)}</nav>
        <div className={`tabin ${dir<0?'back':''}`} key={tab}>

        {tab==='Combate' && phone && <div className="panel">{bars}</div>}
        {tab==='Combate' && <section className="panel">
          <div className="row"><input style={{flex:1}} value={expr} onChange={e=>setExpr(e.target.value)} onKeyDown={e=>e.key==='Enter'&&rollExpr()} placeholder="Rolar dados (ex.: 2d6+3)"/><button className="pri" onClick={rollExpr}>🎲</button></div>
          <h2 style={{marginTop:14}}>Ataques</h2>
          {equipped.length>0 ? equipped.map(e=>{ const dd=parseDamage(e.dano), a=attackInfo(s,e); return <div className="wp" key={e.id}><div style={{flex:1}}><b>{e.nome}{isBroken(e)&&' (quebrado)'}</b><div className="lbl">{e.dano} · {a.n}d20+{a.mod+a.pericia+a.acess} · dano +{a.val} ({a.attr}){e.pa?` · PA ${e.pa}`:''}</div></div>{dd&&<button className="pri" title="Ataque + dano" onClick={()=>attack(e)}>🎲</button>}</div>}) : <p className="lbl">Equipe uma arma na aba Inventário.</p>}
          <div className="row" style={{marginTop:8}}>{ini&&<button onClick={rollIni}>🎲 Iniciativa</button>}<button onClick={passTurn} disabled={!s.conds.length&&!efs.length} title="Aplica dano/cura por turno e diminui as durações">⏭ Passar turno</button></div>
          <h2 style={{marginTop:14}}>Condições</h2>
          <div className="chips">{CONDITIONS.map(c=><button key={c.nome} title={c.efeito} onClick={()=>addCond(c.nome)}>+ {c.nome}</button>)}</div>
          {s.conds.map((c,i)=><div className="wp" key={c.id}><div style={{flex:1}}><b>{c.nome}</b><div className="lbl">{CONDITIONS.find(x=>x.nome===c.nome)?.efeito}</div></div>
            <Num v={c.dur} set={n=>P({conds:s.conds.map((x,j)=>j===i?{...x,dur:n}:x)})}/><button className="del" onClick={()=>P({conds:s.conds.filter((_,j)=>j!==i)})}>✕</button></div>)}
          {efs.length>0&&<><h2 style={{marginTop:14}}>Efeitos ativos</h2>
            {efs.map((f,i)=><div className="wp" key={f.id}><div style={{flex:1}}><b>{f.nome}</b><div className="lbl">{fxText({attr:f.attr,tick:f.tick})} · {f.dur>0?`${f.dur} turno(s) restante(s)`:'sem prazo'}</div></div>
              <Num v={f.dur??0} set={n=>P({efeitos:efs.map((x,j)=>j===i?{...x,dur:n}:x)})}/><button className="del" title="Encerrar efeito" onClick={()=>P({efeitos:efs.filter((_,j)=>j!==i)})}>✕</button></div>)}</>}</section>}

        {tab==='Perícias' && <div className="only-m">{skills}</div>}

        {tab==='Habilidades' && <section className="panel"><h2>Habilidades</h2>
          {s.habs.map((h,i)=>{ const ct = costText(habCost(h)), op = openHab===h.id, can = ct!==''||hasFx(h.fx)
            return <div className="eq" key={h.id}>
              <div className="row"><input className="grow" placeholder="Nome" value={h.nome??''} onChange={e=>upH(i,{nome:e.target.value})}/>
                {can&&<button className="pri usar" title={ct?`Gasta ${ct}`:'Usar'} onClick={()=>apply(castHab(s,h.id))}>✨ Usar{ct?` (${ct})`:''}</button>}
                <button title="Editar custo e efeito" onClick={()=>setOpenHab(op?null:h.id)}>{op?'▲':'✎'}</button>
                <button className="del" onClick={()=>ok('Remover habilidade?')&&P({habs:s.habs.filter((_,j)=>j!==i)})}>🗑</button></div>
              <input placeholder="Efeito / descrição" value={h.desc??''} onChange={e=>upH(i,{desc:e.target.value})}/>
              {hasFx(h.fx)&&<div className="lbl" style={{marginTop:4}}>Ao usar: {fxText(h.fx)}</div>}
              {op&&<><div className="eqf"><F l="Custo (texto livre)"><input value={h.custo??''} onChange={e=>upH(i,{custo:e.target.value})} placeholder="10 mana"/></F>
                  <F l="Gasta Mana"><Num v={h.cMana??0} set={n=>upH(i,{cMana:n})}/></F><F l="Gasta Aura"><Num v={h.cAura??0} set={n=>upH(i,{cAura:n})}/></F><F l="Gasta PV"><Num v={h.cPv??0} set={n=>upH(i,{cPv:n})}/></F></div>
                <FxEditor fx={h.fx} set={f=>upH(i,{fx:f})} title="Efeito ao usar (opcional): buff, cura, dano por turno…"/></>}</div>})}
          <div className="row"><button className="pri" onClick={()=>P({habs:[...s.habs,{id:uid(),nome:'',custo:'',desc:''}]})}>+ Adicionar</button>
          {!!gmItems?.some(g=>g.data.cat==='hab')&&!ro&&<select value="" onChange={e=>e.target.value&&addGm(e.target.value)} title="Só o mestre enxerga estas habilidades"><option value="">+ Habilidade do mestre…</option>{gmItems.filter(g=>g.data.cat==='hab').map(g=><option key={g.id} value={g.id}>{g.data.nome}</option>)}</select>}</div></section>}

        {tab==='Inventário' && <>
          <section className="panel"><h2>Equipamentos</h2>
            {s.equip.map((e,i)=>{ const dd=parseDamage(e.dano), op=openEq===e.id; return <div className="eq" key={e.id} style={isBroken(e)?{opacity:.55}:undefined}>
              <div className="row"><input type="checkbox" className="ck" checked={e.equipado} onChange={ev=>upE(i,{equipado:ev.target.checked})} title="Equipado"/>
                <div style={{flex:1,minWidth:120}}><b>{e.nome||'(sem nome)'}</b><div className="lbl">{e.dano}{e.pa?` · PA ${e.pa}`:''} · {e.durMax>0?`${e.dur}/${e.durMax}`:'sem durabilidade'}{cleanAttr(e.bAttr)?` · ${fxText({attr:e.bAttr})}`:''}</div></div>
                {dd&&<button title="Ataque + dano" onClick={()=>attack(e)}>🎲</button>}<button onClick={()=>setOpenEq(op?null:e.id)}>{op?'▲':'✎'}</button></div>
              {op&&<div className="eqf"><F l="Nome"><input value={e.nome} onChange={ev=>upE(i,{nome:ev.target.value})}/></F><F l="Tipo"><input value={e.tipo} onChange={ev=>upE(i,{tipo:ev.target.value})}/></F>
                <F l="Dano / Efeito"><input value={e.dano} onChange={ev=>upE(i,{dano:ev.target.value})}/></F>
                <F l="PA (ignora defesa)"><Num v={e.pa??0} set={n=>upE(i,{pa:n})}/></F>
                <F l="Durabilidade atual"><Num v={e.dur} max={e.durMax} set={n=>upE(i,{dur:n})}/></F><F l="Durabilidade máx. (0 = sem durabilidade)"><Num v={e.durMax} set={n=>setDurMax(i,n)}/></F><F l="Espaços"><Num v={e.espacos} set={n=>upE(i,{espacos:n})}/></F>
                <F l="Atributo (ataque/dano)"><select value={weaponAttr(e)} onChange={ev=>upE(i,{atq:ev.target.value as 'FOR'|'AGI'})}><option>FOR</option><option>AGI</option></select></F>
                <F l="Perícia do ataque"><select value={weaponSkillId(e)} onChange={ev=>upE(i,{pericia:ev.target.value})}><option value="">—</option>{s.pericias.map(p=><option key={p.id} value={p.id}>{p.nome||'(sem nome)'}</option>)}</select></F>
                <F l="Bônus (acessório)"><Num v={e.bonus??0} min={-99} set={n=>upE(i,{bonus:n})}/></F>
                <F l="Bloqueio"><Num v={e.bloqueio} set={n=>upE(i,{bloqueio:n})}/></F><F l="Mana máx."><Num v={e.mana} set={n=>upE(i,{mana:n})}/></F>
                <div className="wide"><span className="lbl">Bônus de atributo (vale enquanto estiver equipado e não quebrado)</span><AttrFields v={e.bAttr} set={m=>upE(i,{bAttr:m})}/></div>
                <button className="del eqrm" onClick={()=>ok('Remover item?')&&P({equip:s.equip.filter((_,j)=>j!==i)})}>🗑 Remover</button></div>}</div>})}
            <div className="row"><select value="" onChange={e=>e.target.value!==''&&addCatalog(+e.target.value)}><option value="">+ Item do livro…</option>{CATALOG.map((c,i)=><option key={c[0]} value={i}>{c[0]}</option>)}</select>
              {!!gmItems?.some(g=>g.data.cat!=='hab')&&!ro&&<select value="" onChange={e=>e.target.value&&addGm(e.target.value)} title="Só o mestre enxerga estes itens"><option value="">+ Item do mestre…</option>{gmItems.filter(g=>g.data.cat!=='hab').map(g=><option key={g.id} value={g.id}>{g.data.nome} ({g.data.cat==='equip'?'equip.':'item'})</option>)}</select>}
              <button onClick={()=>{const id=uid();P({equip:[...s.equip,{id,nome:'',tipo:'',espacos:0,dur:0,durMax:0,dano:'',bloqueio:0,mana:0,equipado:false}]});setOpenEq(id)}}>+ Personalizado</button></div></section>
          <section className="panel"><h2>Itens</h2>
            {s.inv.map((r,i)=>{ const can = hasFx(r.fx), op = openInv===r.id
              return <div className="eq" key={r.id}>
                <div className="row"><input className="grow" placeholder="Item" value={r.nome??''} onChange={e=>upI(i,{nome:e.target.value})}/>
                  <Num v={r.qtd??0} set={n=>upI(i,{qtd:n})}/>
                  {can&&<button className="pri usar" title="Gasta 1 unidade e aplica o efeito" onClick={()=>apply(consumeItem(s,r.id))}>🧪 Usar</button>}
                  <button title="Editar efeito" onClick={()=>setOpenInv(op?null:r.id)}>{op?'▲':'✎'}</button>
                  <button className="del" onClick={()=>ok('Remover item?')&&P({inv:s.inv.filter((_,j)=>j!==i)})}>🗑</button></div>
                <input placeholder="Descrição" value={r.desc??''} onChange={e=>upI(i,{desc:e.target.value})}/>
                {can&&<div className="lbl" style={{marginTop:4}}>Ao usar: {fxText(r.fx)}</div>}
                {op&&<FxEditor fx={r.fx} set={f=>upI(i,{fx:f})} title="Efeito ao usar (poção, comida…): o item é consumido"/>}</div>})}
            <button className="pri" onClick={()=>P({inv:[...s.inv,{id:uid(),nome:'',qtd:1,desc:''}]})}>+ Adicionar</button></section>
          <section className="panel"><h2>Moedas</h2><div className="coins">{COINS.map((c,i)=><div className="coin" key={c}><span><i style={{background:COIN_COLORS[i]}}/>{c}</span><Num v={s.moedas[c]??0} set={n=>P({moedas:{...s.moedas,[c]:n}})}/></div>)}</div>
            <details><summary>Pedras Mágicas</summary><div className="coins">{RANKS.map(r=><div className="coin" key={r}><span><b>{r}</b></span><Num v={s.pedras[r]??0} set={n=>P({pedras:{...s.pedras,[r]:n}})}/></div>)}</div></details></section></>}

        {tab==='Descrição' && <section className="panel"><h2>Histórico</h2><textarea value={s.historico} onChange={e=>P({historico:e.target.value})}/><h2>Anotações</h2><textarea value={s.notas} onChange={e=>P({notas:e.target.value})}/></section>}

        {tab==='Loja' && <Shop campaignId={campaignId} sheet={s} onBuy={ro?undefined:d=>apply(buyItem(s,d))}/>}
        </div>
      </div>
    </div>
    <details className="panel hist"><summary>Histórico de rolagens ({log.length})</summary>{log.length?log.map((l,i)=><div className="lg" key={i}>{l}</div>):<p className="lbl">Nenhuma rolagem ainda.</p>}</details>
    {log.length>0&&<div className="toast" key={log.length+log[0]}>{log[0]}</div>}
  </div>
}
