import { useState, useRef, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/lib/utils'
import { subscribeDropdownClose } from '@/modules/projetos/orcamentoDropdown'

interface Option {
  value: string
  label: string
}

interface SelectCellProps {
  value: string
  options: Option[]
  displayValue?: string
  onSave: (newValue: string) => void
  placeholder?: string
  className?: string
  disabled?: boolean
}

export default function SelectCell({
  value,
  options,
  displayValue,
  onSave,
  placeholder,
  className,
  disabled,
}: SelectCellProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const triggerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ top: 0, left: 0, width: 0 })

  const display = displayValue || options.find((o) => o.value === value)?.label || ''

  // Calcular posicao do dropdown quando abre
  const updatePos = useCallback(() => {
    if (!triggerRef.current) return
    const rect = triggerRef.current.getBoundingClientRect()
    setPos({ top: rect.bottom + 2, left: rect.left, width: Math.max(rect.width, 160) })
  }, [])

  useEffect(() => {
    if (open) {
      updatePos()
    }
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

  const filtered = search
    ? options.filter((o) => o.label.toLowerCase().includes(search.toLowerCase()))
    : options

  function handleSelect(val: string) {
    if (val !== value) {
      onSave(val)
    }
    setOpen(false)
    setSearch('')
  }

  if (disabled) {
    return (
      <div className={cn('min-h-[28px] flex items-center px-1.5 text-xs text-slate-400 cursor-default', className)}>
        {display || placeholder || '-'}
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
            placeholder="Buscar..."
          />
          {createPortal(
            <div
              ref={dropdownRef}
              className="fixed max-h-48 overflow-auto rounded-md border border-slate-200 bg-white shadow-xl"
              style={{ top: pos.top, left: pos.left, width: pos.width, zIndex: 9999 }}
            >
              {filtered.length === 0 ? (
                <div className="px-2 py-1.5 text-xs text-slate-400">Nenhum resultado</div>
              ) : (
                filtered.map((opt) => (
                  <div
                    key={opt.value}
                    onClick={() => handleSelect(opt.value)}
                    className={cn(
                      'cursor-pointer px-2 py-1.5 text-xs hover:bg-blue-50 transition-colors',
                      opt.value === value && 'bg-blue-50 font-medium'
                    )}
                  >
                    {opt.label}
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
            'min-h-[28px] flex items-center rounded-sm px-1.5 text-xs cursor-pointer hover:bg-blue-50 transition-colors',
            !display && 'text-slate-300',
            className
          )}
        >
          {display || placeholder || '-'}
        </div>
      )}
    </div>
  )
}
