import { useState, useRef, useEffect } from 'react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { formatBRLCompact, parseBRL } from '@/lib/formatters'

// ---------- Helpers ----------

function maskBRL(value: string): string {
  const digits = value.replace(/\D/g, '')
  if (!digits) return ''
  return formatBRLCompact(parseInt(digits, 10))
}

function formatNumber(v: number): string {
  if (v === 0) return ''
  // Se e inteiro, mostra sem decimal. Se fracionario, mostra com 1-2 casas.
  return Number.isInteger(v) ? String(v) : v.toFixed(2).replace('.', ',')
}

// ---------- Component ----------

interface EditableCellProps {
  value: string | number
  type: 'text' | 'number' | 'currency'
  onSave: (newValue: string | number) => void
  placeholder?: string
  className?: string
  align?: 'left' | 'right'
  disabled?: boolean
}

export default function EditableCell({
  value,
  type,
  onSave,
  placeholder,
  className,
  align = type === 'currency' || type === 'number' ? 'right' : 'left',
  disabled,
}: EditableCellProps) {
  const [editing, setEditing] = useState(false)
  const [localValue, setLocalValue] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  // Formata valor pra exibicao
  function displayValue(): string {
    if (type === 'currency') {
      const n = typeof value === 'number' ? value : 0
      return n > 0 ? formatBRLCompact(n) : ''
    }
    if (type === 'number') {
      const n = typeof value === 'number' ? value : 0
      return formatNumber(n)
    }
    return String(value || '')
  }

  // Converte valor local pra exibicao no input
  function editDisplayValue(): string {
    if (type === 'currency') {
      const n = typeof value === 'number' ? value : 0
      return n > 0 ? formatBRLCompact(n) : ''
    }
    if (type === 'number') {
      const n = typeof value === 'number' ? value : 0
      return formatNumber(n)
    }
    return String(value || '')
  }

  function handleClick() {
    if (disabled) return
    setLocalValue(editDisplayValue())
    setEditing(true)
  }

  function handleBlur() {
    setEditing(false)
    saveValue()
  }

  function saveValue() {
    let parsed: string | number
    if (type === 'currency') {
      parsed = localValue ? parseBRL(localValue) : 0
    } else if (type === 'number') {
      const cleaned = localValue.replace(',', '.')
      parsed = cleaned ? parseFloat(cleaned) || 0 : 0
    } else {
      parsed = localValue
    }

    if (parsed !== value) {
      onSave(parsed)
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault()
      saveValue()
      // Tab: capturar referencia da celula ANTES de desmontar o input
      if (e.key === 'Tab') {
        const cell = inputRef.current?.closest('td')
        const row = cell?.closest('tr')
        if (row && cell) {
          const cells = Array.from(row.querySelectorAll('td'))
          const idx = cells.indexOf(cell as HTMLTableCellElement)
          const direction = e.shiftKey ? -1 : 1
          setEditing(false)
          requestAnimationFrame(() => {
            for (let i = idx + direction; i >= 0 && i < cells.length; i += direction) {
              const clickable = cells[i].querySelector('[data-editable]') as HTMLElement
              if (clickable) {
                clickable.click()
                return
              }
            }
          })
        } else {
          setEditing(false)
        }
      } else {
        setEditing(false)
      }
    } else if (e.key === 'Escape') {
      setLocalValue(editDisplayValue())
      setEditing(false)
    }
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (type === 'currency') {
      setLocalValue(maskBRL(e.target.value))
    } else {
      setLocalValue(e.target.value)
    }
  }

  // Focar input quando entra em modo edicao
  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [editing])

  if (editing) {
    return (
      <Input
        ref={inputRef}
        value={localValue}
        onChange={handleChange}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        className={cn(
          'h-7 rounded-sm border-blue-400 text-xs px-1.5',
          align === 'right' && 'text-right font-mono',
          className
        )}
      />
    )
  }

  const display = displayValue()

  return (
    <div
      data-editable
      onClick={handleClick}
      className={cn(
        'min-h-[28px] flex items-center rounded-sm px-1.5 text-xs transition-colors',
        align === 'right' && 'justify-end font-mono',
        disabled
          ? 'cursor-default text-slate-400'
          : 'cursor-pointer hover:bg-blue-50',
        !display && 'text-slate-300',
        className
      )}
    >
      {display || placeholder || '-'}
    </div>
  )
}
