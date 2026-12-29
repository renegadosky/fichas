import { useState } from 'react'
import { COINS, cleanAttr } from './rules'
import { FxEditor, AttrFields } from './fx'
import type { GmItemData, ShopData } from './db'

// Formulário de arma / item / habilidade. Com loja=true pede também o preço.
export function ItemForm({ initial, titulo, loja=false, onSave, onCancel }: { initial?:GmItemData|ShopData; titulo:string; loja?:boolean; onSave:(d:any)=>Promise<string|null>; onCancel:()=>void }) {
  const [d, setD] = useState<GmItemData & { preco?:number; moeda?:string }>(initial ?? { cat:'equip', nome:'', tipo:'', espacos:1, dur:20, durMax:20, dano:'', bloqueio:0, mana:0, bonus:0, pa:0, qtd:1, desc:'', custo:'' })
  const [err, setErr] = useState('')
  const up = (p:Partial<GmItemData & { preco:number; moeda:string }>) => setD(x=>({ ...x, ...p }))
  const n = (k:keyof GmItemData) => <input type="number" value={(d[k] as number)??0} onChange={e=>up({[k]:+e.target.value} as any)}/>
  const save = async () => { if (!d.nome.trim()) return setErr('Dê um nome ao item.')
    const base:GmItemData = d.cat==='equip' ? { ...d, durMax:d.dur, bAttr:cleanAttr(d.bAttr) } : d
    const e = await onSave(loja ? { ...base, preco:Math.max(0, Math.trunc(d.preco||0)), moeda:d.moeda||COINS[0] } : base)
    if (e) setErr(e) }
  return <div className="panel"><h2>{titulo}</h2><div className="row">
    {loja && <><label className="f"><span className="lbl">Preço</span><input type="number" min={0} value={d.preco??0} onChange={e=>up({preco:+e.target.value})}/></label>
      <label className="f"><span className="lbl">Moeda</span><select value={d.moeda??COINS[0]} onChange={e=>up({moeda:e.target.value})}>{COINS.map(c=><option key={c}>{c}</option>)}</select></label></>}
    <label className="f"><span className="lbl">Categoria</span><select value={d.cat} onChange={e=>up({cat:e.target.value as any})}><option value="equip">Arma / armadura</option><option value="item">Item comum</option><option value="hab">Habilidade</option></select></label>
    <label className="f"><span className="lbl">Nome</span><input value={d.nome} onChange={e=>up({nome:e.target.value})}/></label>
    {d.cat==='equip' ? <>
      <label className="f"><span className="lbl">Tipo</span><input value={d.tipo??''} onChange={e=>up({tipo:e.target.value})} placeholder="Corte, Perfuração (Distância)…"/></label>
      <label className="f"><span className="lbl">Dano / Efeito</span><input value={d.dano??''} onChange={e=>up({dano:e.target.value})} placeholder="1d8+2 (corte)"/></label>
      <label className="f"><span className="lbl">Atributo do ataque</span><select value={d.atq??''} onChange={e=>up({atq:(e.target.value||undefined) as any})}><option value="">Automático</option><option>FOR</option><option>AGI</option></select></label>
      <label className="f"><span className="lbl">PA (ignora defesa)</span>{n('pa')}</label>
      <label className="f"><span className="lbl">Bônus (acessório)</span>{n('bonus')}</label>
      <label className="f"><span className="lbl">Durabilidade</span>{n('dur')}</label>
      <label className="f"><span className="lbl">Espaços</span>{n('espacos')}</label>
      <label className="f"><span className="lbl">Bloqueio</span>{n('bloqueio')}</label>
      <label className="f"><span className="lbl">Mana máx.</span>{n('mana')}</label>
      <div style={{flexBasis:'100%'}}><span className="lbl">Bônus de atributo (vale enquanto estiver equipado, ex.: luva +3 FOR)</span><AttrFields v={d.bAttr} set={m=>up({bAttr:m})}/></div></> : d.cat==='hab' ? <>
      <label className="f"><span className="lbl">Custo (texto livre)</span><input value={d.custo??''} onChange={e=>up({custo:e.target.value})} placeholder="10 mana"/></label>
      <label className="f"><span className="lbl">Gasta Mana</span>{n('cMana')}</label><label className="f"><span className="lbl">Gasta Aura</span>{n('cAura')}</label><label className="f"><span className="lbl">Gasta PV</span>{n('cPv')}</label>
      <label className="f" style={{flexBasis:'100%'}}><span className="lbl">Efeito (descrição)</span><input value={d.desc??''} onChange={e=>up({desc:e.target.value})}/></label>
      <div style={{flexBasis:'100%'}}><FxEditor fx={d.fx} set={f=>up({fx:f})} title="Efeito ao usar (opcional): buff, cura, dano por turno…"/></div></> : <>
      <label className="f"><span className="lbl">Quantidade</span>{n('qtd')}</label>
      <label className="f" style={{flexBasis:'100%'}}><span className="lbl">Descrição</span><input value={d.desc??''} onChange={e=>up({desc:e.target.value})}/></label>
      <div style={{flexBasis:'100%'}}><FxEditor fx={d.fx} set={f=>up({fx:f})} title="Efeito ao usar (poção, comida…): o jogador clica em Usar, gasta 1 unidade e o efeito entra"/></div></>}</div>
    {err && <p className="neg">{err}</p>}<div className="row"><button className="pri" onClick={save}>Salvar</button><button onClick={onCancel}>Cancelar</button></div></div>
}
