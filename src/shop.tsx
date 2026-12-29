import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { CATALOG, catalogItem, fxText, hasFx, cleanAttr, type Sheet } from './rules'
import { ItemForm } from './ItemForm'
import type { GmItem, GmItemData, ShopData, ShopItem } from './db'

const semTabela = (e:{ code?:string; message:string }) => e.code==='42P01' || e.code==='PGRST205'
const resumo = (d:GmItemData) => [
  d.cat==='equip' ? [d.tipo||'Equipamento', d.dano, d.pa?`PA ${d.pa}`:'', d.bloqueio?`bloqueio ${d.bloqueio}`:'', cleanAttr(d.bAttr)?fxText({attr:d.bAttr}):''] : [d.cat==='hab'?'Habilidade':`Item · qtd ${d.qtd??1}`, d.desc, hasFx(d.fx)?fxText(d.fx):''],
].flat().filter(Boolean).join(' · ')

// Loja da campanha. O mestre (dono da campanha) edita; jogadores compram quando a ficha é passada em `sheet` + `onBuy`.
export function Shop({ campaignId, sheet, onBuy }: { campaignId?:string|null; sheet?:Sheet; onBuy?:(d:ShopData)=>void }) {
  const [list, setList] = useState<ShopItem[]>([]); const [mine, setMine] = useState<GmItem[]>([])
  const [mestre, setMestre] = useState(false); const [loading, setLoading] = useState(true); const [msg, setMsg] = useState('')
  const [form, setForm] = useState<{ id?:string; data?:ShopData }|null>(null)

  const load = async () => { if (!campaignId) return
    const { data:auth } = await supabase.auth.getSession(); const me = auth.session?.user.id
    const [c, l] = await Promise.all([
      supabase.from('campaigns').select('owner_id').eq('id',campaignId).maybeSingle(),
      supabase.from('shop_items').select('id,campaign_id,data').eq('campaign_id',campaignId).order('created_at') ])
    const gm = !!me && (c.data as any)?.owner_id === me; setMestre(gm)
    if (l.error) setMsg(semTabela(l.error) ? (gm ? 'Falta ativar a loja no banco: rode o arquivo supabase/loja.sql no SQL Editor do Supabase.' : 'A loja ainda não foi aberta pelo mestre.') : l.error.message)
    else { setList(l.data as ShopItem[]); setMsg('') }
    if (gm) { const g = await supabase.from('gm_items').select('id,data').order('created_at'); setMine((g.data ?? []) as GmItem[]) }
    setLoading(false) }
  useEffect(() => { load() }, [campaignId])

  const save = async (data:ShopData) => {
    const { error } = form?.id ? await supabase.from('shop_items').update({ data }).eq('id',form.id) : await supabase.from('shop_items').insert({ campaign_id:campaignId, data })
    if (error) return error.message; setForm(null); load(); return null }
  const del = async (it:ShopItem) => { if (!confirm(`Tirar "${it.data.nome}" da loja? (quem já comprou continua com o item)`)) return
    const { error } = await supabase.from('shop_items').delete().eq('id',it.id); if (error) setMsg(error.message); else load() }
  const copy = (d:GmItemData) => setForm({ data:{ ...d, preco:0, moeda:'Bronze' } })

  if (!campaignId) return <section className="panel"><h2>🛒 Loja</h2><p className="lbl">Anexe a ficha a uma campanha para ver a loja do mestre.</p></section>

  return <section className="panel"><h2>🛒 Loja <button className="mini" onClick={load} title="Atualizar a loja">↻ Atualizar</button></h2>
    {sheet && <div className="chips">{Object.entries(sheet.moedas).filter(([,v])=>v>0).map(([c,v])=><span className="cpill" key={c}>{v} {c}</span>)}{!Object.values(sheet.moedas).some(v=>v>0)&&<span className="lbl">Você está sem moedas.</span>}</div>}
    {msg && <p className="neg">{msg}</p>}
    {mestre && (form ? <ItemForm key={form.id??form.data?.nome??'novo'} initial={form.data} loja titulo={form.id?'Editar item da loja':'Novo item da loja'} onSave={save} onCancel={()=>setForm(null)}/>
      : <div className="row"><button className="pri" onClick={()=>setForm({})}>+ Novo item</button>
          <select value="" onChange={e=>e.target.value!==''&&copy(catalogItem(+e.target.value))}><option value="">+ Do livro…</option>{CATALOG.map((c,i)=><option key={c[0]} value={i}>{c[0]}</option>)}</select>
          {mine.length>0&&<select value="" onChange={e=>{ const g = mine.find(x=>x.id===e.target.value); if (g) copy(g.data) }}><option value="">+ Dos meus itens…</option>{mine.map(g=><option key={g.id} value={g.id}>{g.data.nome}</option>)}</select>}</div>)}
    {list.map(it=>{ const d = it.data, falta = sheet ? d.preco - (sheet.moedas[d.moeda]??0) : 0
      return <div className="wp shop" key={it.id}><div className="info-i"><b>{d.nome}</b><div className="lbl">{resumo(d)}</div></div>
        <span className="price">{d.preco ? `${d.preco} ${d.moeda}` : 'Grátis'}</span>
        {onBuy&&<button className="pri" disabled={falta>0} title={falta>0?`Faltam ${falta} de ${d.moeda}`:''} onClick={()=>confirm(`Comprar "${d.nome}"${d.preco?` por ${d.preco} ${d.moeda}`:''}?`)&&onBuy(d)}>Comprar</button>}
        {mestre&&<><button onClick={()=>setForm({ id:it.id, data:d })} title="Editar">✎</button><button className="del" onClick={()=>del(it)} title="Tirar da loja">🗑</button></>}</div> })}
    {!loading && !list.length && !msg && <p className="lbl">A loja está vazia.</p>}</section>
}
