import { useState, useRef, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { Calendar } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatDate } from '@/lib/formatters'
import { subscribeDropdownClose } from '@/modules/projetos/orcamentoDropdown'
import type { ProjetoData } from '@/types'

interface DataEventCellProps {
  /** Current projeto_data_id (null = Custo Fixo or single-date) */
  value: string | null | undefined
  /** Project dates array (from useProjetoDatas) */
  projetoDatas: ProjetoData[]
  /** Whether the project has multiplas_datas */
  multiplasDatas: boolean
  /** Project's data_inicio (for single-date display) */
  dataInicio?: string
  /** Callback when user selects a date */
  onSave: (projetoDataId: string | null) => void
}

const CUSTO_FIXO_VALUE = '__CUSTO_FIXO__'

export default function DataEventCell({
  value,
  projetoDatas,
  multiplasDatas,
  dataInicio,
  onSave,
}: DataEventCellProps) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLDivElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ top: 0, left: 0, width: 0 })

  // Calcular posicao do dropdown
  const updatePos = useCallback(() => {
    if (!triggerRef.current) return
    const rect = triggerRef.current.getBoundingClientRect()
    setPos({ top: rect.bottom + 2, left: rect.left, width: Math.max(rect.width, 140) })
  }, [])

  useEffect(() => {
    if (open) updatePos()
  }, [open, updatePos])

  // Fechar ao clicar fora
  useEffect(() => {
    if (!open) return
    function handleClickOutside(e: MouseEvent) {
      if (
        triggerRef.current &&
        !triggerRef.current.contains(e.target as Node) &&
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  // Fechar ao scrollar tabela
  useEffect(() => {
    if (!open) return
    function handleScroll() {
      setOpen(false)
    }
    const scrollContainer = triggerRef.current?.closest('.overflow-x-auto')
    scrollContainer?.addEventListener('scroll', handleScroll)
    return () => scrollContainer?.removeEventListener('scroll', handleScroll)
  }, [open])

  // Fechar quando mutations disparam closeAllDropdowns
  useEffect(() => {
    return subscribeDropdownClose(() => setOpen(false))
  }, [])

  // Handler de selecao
  function handleSelect(val: string) {
    const newValue = val === CUSTO_FIXO_VALUE ? null : val
    if (newValue !== value) {
      onSave(newValue)
    }
    setOpen(false)
  }

  // Single-date project: show data_inicio read-only
  if (!multiplasDatas) {
    return (
      <div className="min-h-[28px] flex items-center justify-center px-1.5 text-xs text-slate-500 cursor-default">
        <Calendar className="h-3 w-3 mr-1 text-slate-400" />
        {dataInicio ? formatDate(dataInicio) : '-'}
      </div>
    )
  }

  // Multi-date: find current selection's display text
  const selectedData = value ? projetoDatas.find((d) => d.id === value) : null
  const displayText = selectedData ? formatDate(selectedData.data) : 'Custo Fixo'
  const isCustoFixo = !value

  // Opcoes do dropdown
  const options = [
    { value: CUSTO_FIXO_VALUE, label: 'Custo Fixo', isCusto: true },
    ...projetoDatas.map((d) => ({
      value: d.id,
      label: formatDate(d.data),
      isCusto: false,
    })),
  ]

  return (
    <div ref={triggerRef}>
      <div
        onClick={() => setOpen(!open)}
        className={cn(
          'min-h-[28px] flex items-center justify-center gap-1 rounded-sm px-1.5 text-xs cursor-pointer hover:bg-blue-50 transition-colors',
          isCustoFixo ? 'text-slate-400 italic' : 'text-slate-700'
        )}
      >
        <Calendar className="h-3 w-3 text-slate-400 shrink-0" />
        {displayText}
      </div>
      {open &&
        createPortal(
          <div
            ref={dropdownRef}
            className="fixed max-h-48 overflow-auto rounded-md border border-slate-200 bg-white shadow-xl py-1"
            style={{ top: pos.top, left: pos.left, width: pos.width, zIndex: 9999 }}
          >
            {options.map((opt) => (
              <div
                key={opt.value}
                onClick={() => handleSelect(opt.value)}
                className={cn(
                  'cursor-pointer px-3 py-1.5 text-xs hover:bg-blue-50 transition-colors',
                  opt.value === (value ?? CUSTO_FIXO_VALUE) && 'bg-blue-50 font-medium',
                  opt.isCusto &&
                    'italic text-slate-500 border-b border-slate-100 mb-0.5'
                )}
              >
                {opt.isCusto ? (
                  opt.label
                ) : (
                  <span className="flex items-center gap-1.5">
                    <Calendar className="h-3 w-3 text-slate-400" />
                    {opt.label}
                  </span>
                )}
              </div>
            ))}
          </div>,
          document.body
        )}
    </div>
  )
}
