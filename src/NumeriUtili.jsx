import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase'
import Foglio from './Foglio'

/** "2444 - 2403, 3672 / 2447" -> ["2444", "2403", "3672", "2447"] */
const numeriDi = (testo) => (testo || '').split(/[\s,;/·-]+/).map((x) => x.replace(/[^\d+]/g, '')).filter(Boolean)

/** rubrica dei numeri utili (reparti di consulenza, guardie, servizi), condivisa da tutti */
export default function NumeriUtili({ chiudi, mostraToast, session }) {
  const [numeri, setNumeri] = useState(null)
  const [q, setQ] = useState('')
  const [modifica, setModifica] = useState(null) // { id?, reparto, nome, numero, note }
  // reparti aperti: all'inizio tutti chiusi (si vede l'elenco dei reparti); con la ricerca si aprono da soli
  const [aperti, setAperti] = useState(() => new Set())

  const carica = useCallback(async () => {
    const { data, error } = await supabase.from('numeri_utili').select('*').order('reparto').order('nome')
    if (error) return mostraToast(`Errore: ${error.message}`, null, 'errore')
    setNumeri(data)
  }, [mostraToast])
  useEffect(() => { carica() }, [carica])

  const gruppi = useMemo(() => {
    const t = q.trim().toLowerCase()
    const xs = (numeri || []).filter((n) => !t ||
      [n.reparto, n.nome, n.numero, n.note].some((v) => (v || '').toLowerCase().includes(t)))
    const m = new Map()
    for (const n of xs) { if (!m.has(n.reparto)) m.set(n.reparto, []); m.get(n.reparto).push(n) }
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], 'it'))
  }, [numeri, q])
  const repartiEsistenti = useMemo(() => [...new Set((numeri || []).map((n) => n.reparto))].sort(), [numeri])

  async function salva(e) {
    e.preventDefault()
    const row = {
      reparto: modifica.reparto.trim(), nome: modifica.nome.trim(),
      numero: modifica.numero.trim(), note: modifica.note.trim(),
      aggiornato_da: session.user.id, aggiornato_il: new Date().toISOString(),
    }
    if (!row.reparto || !row.numero) return mostraToast('Servono almeno reparto e numero', null, 'errore')
    const { error } = modifica.id
      ? await supabase.from('numeri_utili').update(row).eq('id', modifica.id)
      : await supabase.from('numeri_utili').insert(row)
    if (error) return mostraToast(error.message, null, 'errore')
    setModifica(null)
    mostraToast('Numero salvato')
    carica()
  }
  async function elimina() {
    if (!confirm(`Eliminare il numero ${modifica.numero} (${modifica.nome || modifica.reparto})?`)) return
    const { error } = await supabase.from('numeri_utili').delete().eq('id', modifica.id)
    if (error) return mostraToast(error.message, null, 'errore')
    setModifica(null)
    carica()
  }

  if (modifica) {
    return (
      <Foglio titolo={modifica.id ? 'Modifica numero' : 'Nuovo numero'} chiudi={chiudi} indietro={() => setModifica(null)}>
        <form className="form" onSubmit={salva}>
          <label>Reparto / servizio
            <input list="reparti-numeri" value={modifica.reparto} onChange={(e) => setModifica({ ...modifica, reparto: e.target.value })}
              placeholder="es. Cardiologia" required />
            <datalist id="reparti-numeri">{repartiEsistenti.map((r) => <option key={r} value={r} />)}</datalist>
          </label>
          <label>A chi appartiene <span className="grigio">(persona o ruolo)</span>
            <input value={modifica.nome} onChange={(e) => setModifica({ ...modifica, nome: e.target.value })}
              placeholder="es. Medico di guardia, Dr. Bianchi, Caposala" />
          </label>
          <label>Numero <span className="grigio">(anche più di uno, separati da spazio o trattino)</span>
            <input value={modifica.numero} onChange={(e) => setModifica({ ...modifica, numero: e.target.value })}
              inputMode="tel" placeholder="es. 4521 oppure 2444 - 2403" required />
          </label>
          <label>Note <span className="grigio">(facoltative)</span>
            <input value={modifica.note} onChange={(e) => setModifica({ ...modifica, note: e.target.value })}
              placeholder="es. solo giorni feriali 8–14" />
          </label>
          <button className="btn primario">Salva</button>
        </form>
        {modifica.id && <div className="sezione"><button className="btn pericolo" onClick={elimina}>Elimina numero</button></div>}
      </Foglio>
    )
  }

  return (
    <Foglio titolo="📞 Numeri utili" chiudi={chiudi}>
      <div className="riga-form">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cerca reparto, nome o numero…" enterKeyHint="search" />
      </div>
      <button className="btn primario largo spazio-sopra"
        onClick={() => setModifica({ reparto: '', nome: '', numero: '', note: '' })}>+ Aggiungi numero</button>
      {numeri === null && <p className="grigio">Caricamento…</p>}
      {numeri?.length === 0 && <p className="grigio">Nessun numero ancora. Aggiungi il primo!</p>}
      {numeri?.length > 0 && gruppi.length === 0 && <p className="grigio">Nessun risultato.</p>}
      <div className="rubrica">
        {gruppi.map(([rep, xs]) => {
          const chiuso = !aperti.has(rep) && !q
          return (
            <section key={rep} className="gruppo-numeri">
              <button className="testa-gruppo" onClick={() => setAperti((s) => { const n = new Set(s); n.has(rep) ? n.delete(rep) : n.add(rep); return n })}>
                <span className="freccina">{chiuso ? '▸' : '▾'}</span> {rep} <span className="grigio piccolo">{xs.length}</span>
              </button>
              {!chiuso && xs.map((n) => (
                <div key={n.id ?? `${n.reparto}-${n.nome}-${n.numero}`} className="voce-numero">
                  <div className="cresce" onClick={() => setModifica({ ...n, nome: n.nome || '', note: n.note || '' })}>
                    <span className="chi">{n.nome || 'Numeri principali'}</span>
                    {n.note && <small className="grigio">{n.note}</small>}
                  </div>
                  <div className="numeri">
                    {numeriDi(n.numero).map((x) => (x.length >= 8
                      // numero esterno completo: si può chiamare anche dal cellulare personale
                      ? <a key={x} className="numero esterno" href={`tel:${x}`}>{x}</a>
                      // numero breve interno: solo da leggere (funziona solo dai telefoni dell'ospedale)
                      : <span key={x} className="numero breve">{x}</span>))}
                  </div>
                </div>
              ))}
            </section>
          )
        })}
      </div>
      <p className="grigio piccolo">I numeri brevi si chiamano dai telefoni interni; quelli esterni (080…, 3…) si possono chiamare toccandoli. Tocca il nome per modificare o eliminare una voce. La rubrica è condivisa con tutti i colleghi.</p>
    </Foglio>
  )
}
