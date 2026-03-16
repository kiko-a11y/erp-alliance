import { useState, useRef, useEffect } from 'react'
import { Search, X, Check } from 'lucide-react'
import { useProjetosParaDRE } from '../useDRE'

interface Props {
  selectedIds: string[]
  onChange: (ids: string[]) => void
  multiple?: boolean
  placeholder?: string
}

export default function ProjetoSelector({ selectedIds, onChange, multiple = false, placeholder }: Props) {
  const { data: projetos } = useProjetosParaDRE()
  const [busca, setBusca] = useState('')
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const filtered = (projetos || []).filter((p) => {
    if (!busca) return true
    const term = busca.toLowerCase()
    return (
      p.nome.toLowerCase().includes(term) ||
      p.clientes?.razao_social?.toLowerCase().includes(term) ||
      p.business_units?.nome?.toLowerCase().includes(term)
    )
  })

  const selectedProjetos = (projetos || []).filter((p) => selectedIds.includes(p.id))

  function toggle(id: string) {
    if (multiple) {
      if (selectedIds.includes(id)) {
        onChange(selectedIds.filter((sid) => sid !== id))
      } else {
        onChange([...selectedIds, id])
      }
    } else {
      onChange([id])
      setOpen(false)
    }
  }

  function remove(id: string) {
    onChange(selectedIds.filter((sid) => sid !== id))
  }

  return (
    <div ref={ref} className="relative">
      {/* Selected items */}
      <div
        onClick={() => setOpen(true)}
        className="flex min-h-[38px] cursor-pointer flex-wrap items-center gap-1 rounded-md border px-3 py-1.5 text-sm hover:border-slate-400"
      >
        {selectedProjetos.length === 0 ? (
          <span className="text-slate-400">{placeholder || 'Selecione...'}</span>
        ) : (
          selectedProjetos.map((p) => (
            <span
              key={p.id}
              className="flex items-center gap-1 rounded bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700"
            >
              {p.nome}
              {multiple && (
                <button
                  onClick={(e) => { e.stopPropagation(); remove(p.id) }}
                  className="hover:text-blue-900"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </span>
          ))
        )}
      </div>

      {/* Dropdown */}
      {open && (
        <div className="absolute left-0 top-full z-50 mt-1 w-full rounded-lg border bg-white shadow-lg">
          <div className="relative border-b p-2">
            <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar projeto..."
              className="w-full rounded border py-1.5 pl-8 pr-3 text-sm"
              autoFocus
            />
          </div>
          <div className="max-h-60 overflow-auto">
            {filtered.length === 0 ? (
              <div className="px-4 py-3 text-center text-sm text-slate-500">Nenhum projeto encontrado.</div>
            ) : (
              filtered.map((p) => {
                const isSelected = selectedIds.includes(p.id)
                return (
                  <button
                    key={p.id}
                    onClick={() => toggle(p.id)}
                    className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-slate-50"
                  >
                    {multiple && (
                      <div
                        className={`flex h-4 w-4 items-center justify-center rounded border ${
                          isSelected ? 'border-blue-500 bg-blue-500' : 'border-slate-300'
                        }`}
                      >
                        {isSelected && <Check className="h-3 w-3 text-white" />}
                      </div>
                    )}
                    <div className="flex-1">
                      <div className="font-medium text-slate-900">{p.nome}</div>
                      <div className="text-xs text-slate-500">
                        {p.clientes?.razao_social || '—'} • {p.business_units?.nome || '—'}
                      </div>
                    </div>
                    {!multiple && isSelected && <Check className="h-4 w-4 text-blue-500" />}
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
