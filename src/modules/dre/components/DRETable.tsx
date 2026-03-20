import { useState } from 'react'
import { cn } from '@/lib/utils'
import { formatBRL } from '@/lib/formatters'
import { ChevronRight, ChevronDown } from 'lucide-react'
import type { DRELinha } from '../useDRE'

interface Props {
  linhas: DRELinha[]
  colunas: string[]   // headers das colunas de valor
  isPercentRow?: (label: string) => boolean
}

export default function DRETable({ linhas, colunas, isPercentRow }: Props) {
  const isPct = isPercentRow || ((label: string) => label.includes('MARGEM %'))
  const [expanded, setExpanded] = useState<Set<string>>(new Set())

  function isVisible(linha: DRELinha): boolean {
    if (!linha.parentId) return true
    // Check if parent is expanded
    if (!expanded.has(linha.parentId)) return false
    // Check grandparent (for nivel 3)
    const parent = linhas.find(l => l.id === linha.parentId)
    if (parent?.parentId && !expanded.has(parent.parentId)) return false
    return true
  }

  function toggleExpand(id: string) {
    setExpanded(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <div className="overflow-x-auto rounded-lg border bg-white">
      <table className="w-full text-sm">
        <thead className="bg-slate-50">
          <tr>
            <th className="sticky left-0 z-10 min-w-[250px] bg-slate-50 px-4 py-3 text-left font-medium text-slate-600">
              &nbsp;
            </th>
            {colunas.map((col, i) => (
              <th
                key={i}
                className="min-w-[130px] px-4 py-3 text-right font-medium text-slate-600"
              >
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((linha, idx) => {
            if (!isVisible(linha)) return null

            const isSection = linha.nivel === 0 && !linha.destaque
            const isTotal = linha.destaque
            const isPercent = isPct(linha.label)
            const isExpandable = linha.expandable && linha.id
            const isExpanded = linha.id ? expanded.has(linha.id) : false

            return (
              <tr
                key={idx}
                className={cn(
                  'border-t',
                  isSection && 'bg-slate-50',
                  isTotal && linha.tipo === 'margem' && 'bg-slate-100 border-t-2 border-slate-300',
                  isTotal && linha.tipo === 'margem_interna' && 'bg-teal-50 border-t-2 border-teal-300',
                  !isTotal && linha.tipo === 'margem_interna' && 'bg-teal-50/50',
                  isTotal && linha.tipo === 'total' && 'bg-slate-50 font-semibold',
                  isExpandable && 'cursor-pointer hover:bg-slate-50/80',
                )}
                onClick={isExpandable ? () => toggleExpand(linha.id!) : undefined}
              >
                <td
                  className={cn(
                    'sticky left-0 z-10 bg-inherit px-4 py-2.5',
                    linha.nivel === 0 && 'font-semibold text-slate-900',
                    linha.nivel === 1 && 'pl-8 text-slate-700',
                    linha.nivel === 2 && 'pl-12 text-slate-500 text-xs',
                    linha.nivel === 3 && 'pl-16 text-slate-400 text-xs',
                    isTotal && 'font-bold',
                  )}
                >
                  <span className="inline-flex items-center gap-1">
                    {isExpandable && (
                      isExpanded
                        ? <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        : <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    )}
                    {linha.label}
                  </span>
                </td>
                {linha.valores.map((val, vi) => {
                  // Secoes sem valor (headers)
                  if (isSection && val === 0 && !isTotal) {
                    return <td key={vi} className="px-4 py-2.5" />
                  }

                  const color = isPercent
                    ? val >= 0 ? 'text-green-700' : 'text-red-700'
                    : linha.tipo === 'margem'
                      ? val >= 0 ? 'text-green-700' : 'text-red-700'
                      : linha.tipo === 'margem_interna'
                        ? 'text-teal-700'
                        : linha.tipo === 'custo'
                          ? 'text-red-600'
                          : linha.tipo === 'receita'
                            ? 'text-green-700'
                            : 'text-slate-900'

                  return (
                    <td
                      key={vi}
                      className={cn(
                        'whitespace-nowrap px-4 py-2.5 text-right font-mono',
                        color,
                        isTotal && 'font-bold',
                      )}
                    >
                      {val === 0 && !isTotal ? (
                        <span className="text-slate-300">—</span>
                      ) : isPercent ? (
                        `${(val / 100).toFixed(1)}%`
                      ) : (
                        formatBRL(Math.abs(val))
                      )}
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
