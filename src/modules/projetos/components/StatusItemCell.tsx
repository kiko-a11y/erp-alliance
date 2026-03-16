import { useState, useRef, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { subscribeDropdownClose } from '@/modules/projetos/orcamentoDropdown'

const STATUS_OPTIONS = [
  { value: 'orcando', label: 'Orcando', bg: 'bg-yellow-100', text: 'text-yellow-700', dot: 'bg-yellow-500' },
  { value: 'fechado', label: 'Fechado', bg: 'bg-emerald-100', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  { value: 'cancelado', label: 'Cancelado', bg: 'bg-red-100', text: 'text-red-700', dot: 'bg-red-500' },
] as const

interface StatusItemCellProps {
  value: string
  onSave: (value: string) => void
}

export default function StatusItemCell({ value, onSave }: StatusItemCellProps) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLDivElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ top: 0, left: 0 })

  const current = STATUS_OPTIONS.find((s) => s.value === value) ?? STATUS_OPTIONS[0]

  const updatePos = useCallback(() => {
    if (!triggerRef.current) return
    const rect = triggerRef.current.getBoundingClientRect()
    setPos({ top: rect.bottom + 2, left: rect.left })
  }, [])

  useEffect(() => {
    if (open) updatePos()
  }, [open, updatePos])

  useEffect(() => {
    if (!open) return
    function handleClickOutside(e: MouseEvent) {
      if (
        triggerRef.current && !triggerRef.current.contains(e.target as Node) &&
        dropdownRef.current && !dropdownRef.current.contains(e.target as Node)
      ) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  useEffect(() => {
    if (!open) return
    function handleScroll() { setOpen(false) }
    const scrollContainer = triggerRef.current?.closest('.overflow-x-auto')
    scrollContainer?.addEventListener('scroll', handleScroll)
    return () => scrollContainer?.removeEventListener('scroll', handleScroll)
  }, [open])

  // Fechar quando mutations disparam closeAllDropdowns
  useEffect(() => {
    return subscribeDropdownClose(() => {
      setOpen(false)
    })
  }, [])

  function handleSelect(val: string) {
    if (val !== value) onSave(val)
    setOpen(false)
  }

  return (
    <div ref={triggerRef}>
      <div
        onClick={() => setOpen(!open)}
        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium cursor-pointer hover:opacity-80 transition-opacity ${current.bg} ${current.text}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${current.dot}`} />
        {current.label}
      </div>
      {open && createPortal(
        <div
          ref={dropdownRef}
          className="fixed rounded-md border border-slate-200 bg-white shadow-xl py-1"
          style={{ top: pos.top, left: pos.left, zIndex: 9999, minWidth: 120 }}
        >
          {STATUS_OPTIONS.map((opt) => (
            <div
              key={opt.value}
              onClick={() => handleSelect(opt.value)}
              className={`flex items-center gap-2 px-3 py-1.5 text-xs cursor-pointer hover:bg-slate-50 transition-colors ${opt.value === value ? 'font-medium' : ''}`}
            >
              <span className={`h-2 w-2 rounded-full ${opt.dot}`} />
              <span className={opt.text}>{opt.label}</span>
            </div>
          ))}
        </div>,
        document.body
      )}
    </div>
  )
}
