import { useState, useRef, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/lib/utils'
import { useSearchFornecedores } from '@/modules/contas-a-pagar/useContasPagar'
import { subscribeDropdownClose } from '@/modules/projetos/orcamentoDropdown'

interface FornecedorCellProps {
  fornecedorId?: string
  displayName?: string
  onSave: (fornecedorId: string, subgrupoPadrao?: string) => void
  disabled?: boolean
  className?: string
}

export default function FornecedorCell({
  fornecedorId,
  displayName,
  onSave,
  disabled,
  className,
}: FornecedorCellProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [searchDebounced, setSearchDebounced] = useState('')
  const triggerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ top: 0, left: 0, width: 0 })

  const { data: results } = useSearchFornecedores(searchDebounced)

  // Debounce
  useEffect(() => {
    const timer = setTimeout(() => setSearchDebounced(search), 300)
    return () => clearTimeout(timer)
  }, [search])

  // Calcular posicao do dropdown
  const updatePos = useCallback(() => {
    if (!triggerRef.current) return
    const rect = triggerRef.current.getBoundingClientRect()
    setPos({ top: rect.bottom + 2, left: rect.left, width: Math.max(rect.width, 200) })
  }, [])

  useEffect(() => {
    if (open) updatePos()
  }, [open, updatePos])

  // Fechar ao clicar fora
  useEffect(() => {
    if (!open) return
    function handleClickOutside(e: MouseEvent) {
      if (
        triggerRef.current && !triggerRef.current.contains(e.target as Node) &&
        dropdownRef.current && !dropdownRef.current.contains(e.target as Node)
      ) {
        setOpen(false)
        setSearch('')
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
      setSearch('')
    }
    const scrollContainer = triggerRef.current?.closest('.overflow-x-auto')
    scrollContainer?.addEventListener('scroll', handleScroll)
    return () => scrollContainer?.removeEventListener('scroll', handleScroll)
  }, [open])

  // Fechar quando mutations disparam closeAllDropdowns
  useEffect(() => {
    return subscribeDropdownClose(() => {
      setOpen(false)
      setSearch('')
    })
  }, [])

  // Focar input ao abrir
  useEffect(() => {
    if (open && inputRef.current) {
      inputRef.current.focus()
    }
  }, [open])

  function handleSelect(id: string, subgrupoPadrao?: string) {
    if (id !== fornecedorId) {
      onSave(id, subgrupoPadrao || undefined)
    }
    setOpen(false)
    setSearch('')
  }

  if (disabled) {
    return (
      <div className={cn('min-h-[28px] flex items-center px-1.5 text-xs text-slate-400 cursor-default truncate', className)}>
        {displayName || '-'}
      </div>
    )
  }

  return (
    <div ref={triggerRef}>
      {open ? (
        <>
          <input
            ref={inputRef}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setOpen(false)
                setSearch('')
              }
            }}
            className="h-7 w-full rounded-sm border border-blue-400 px-1.5 text-xs outline-none"
            placeholder="Buscar fornecedor..."
          />
          {search.length >= 2 && createPortal(
            <div
              ref={dropdownRef}
              className="fixed max-h-48 overflow-auto rounded-md border border-slate-200 bg-white shadow-xl"
              style={{ top: pos.top, left: pos.left, width: pos.width, zIndex: 9999 }}
            >
              {!results || results.length === 0 ? (
                <div className="px-2 py-1.5 text-xs text-slate-400">Nenhum fornecedor</div>
              ) : (
                results.map((f: any) => (
                  <div
                    key={f.id}
                    onClick={() => handleSelect(f.id, f.subgrupo_padrao)}
                    className={cn(
                      'cursor-pointer px-2 py-1.5 text-xs hover:bg-blue-50 transition-colors',
                      f.id === fornecedorId && 'bg-blue-50 font-medium'
                    )}
                  >
                    <div className="font-medium truncate">{f.razao_social}</div>
                    {f.nome_fantasia && (
                      <div className="text-[10px] text-slate-400 truncate">{f.nome_fantasia}</div>
                    )}
                  </div>
                ))
              )}
            </div>,
            document.body
          )}
        </>
      ) : (
        <div
          onClick={() => setOpen(true)}
          className={cn(
            'min-h-[28px] flex items-center rounded-sm px-1.5 text-xs cursor-pointer hover:bg-blue-50 transition-colors truncate',
            !displayName && 'text-slate-300',
            className
          )}
        >
          {displayName || '-'}
        </div>
      )}
    </div>
  )
}
