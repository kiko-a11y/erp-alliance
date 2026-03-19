import { useMemo, useState } from 'react'
import { ChevronDown, ChevronRight, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatBRL, formatBRLCompact } from '@/lib/formatters'
import { calcTotal, type PagosMap } from '../useOrcamento'
import { calcNsco, isNscoBu } from '../nscoCalc'
import {
  type OrcColumnDef,
  GROUP_CELL_BG,
  GROUP_BORDER,
  isLastInGroup,
} from '../orcamentoColumns'
import type { ProjetoItemOrcamento, ProjetoSubgrupo, Projeto, ProjetoData } from '@/types'
import OrcamentoRow from './OrcamentoRow'

interface GrupoSectionProps {
  grupoId: string
  grupoNumero: number
  grupoNome: string
  items: ProjetoItemOrcamento[]
  subgrupos: ProjetoSubgrupo[]
  responsavelOptions: Array<{ value: string; label: string }>
  colorIndex: number
  colors: { bg: string; text: string; light: string; border: string }
  canEditOrcado: boolean
  isConvidado: boolean
  pagosMap: PagosMap
  onUpdateItem: (itemId: string, field: string, value: string | number) => void
  onDeleteItem: (itemId: string) => void
  onProgramarPagamento: (item: ProjetoItemOrcamento) => void
  onDragStart: (itemId: string) => void
  onDragOver: (e: React.DragEvent, itemId: string) => void
  onRowDrop: (targetId: string) => void
  onAddItem: (grupoId: string) => void
  columnOrder: string[]
  colWidths: Record<string, number>
  colMap: Map<string, OrcColumnDef>
  projeto: Projeto
  projetoDatas: ProjetoData[]
  projetosLeiOptions: Array<{ value: string; label: string }>
  selectedIds: Set<string>
  onToggleSelect: (itemId: string) => void
  onToggleGrupo: (grupoId: string) => void
}

export default function GrupoSection({
  grupoId,
  grupoNumero,
  grupoNome,
  items,
  subgrupos,
  responsavelOptions,
  colors,
  canEditOrcado,
  isConvidado,
  pagosMap,
  onUpdateItem,
  onDeleteItem,
  onProgramarPagamento,
  onDragStart,
  onDragOver,
  onRowDrop,
  onAddItem,
  columnOrder,
  colWidths,
  colMap,
  projeto,
  projetoDatas,
  projetosLeiOptions,
  selectedIds,
  onToggleSelect,
  onToggleGrupo,
}: GrupoSectionProps) {
  const [collapsed, setCollapsed] = useState(false)

  const subgrupoOptions = subgrupos.map((s) => ({
    value: s.id,
    label: s.nome,
  }))

  const isNsco = isNscoBu(projeto.business_units?.tipo_bu)

  // Totais do grupo
  const totalOrcado = items.reduce(
    (sum, item) => sum + calcTotal(item.qtd_orcado, item.dias_orcado, item.valor_unitario_orcado),
    0
  )

  // nSco: totais de fee, imposto, valor_final do grupo (orçado E realizado)
  const nscoTotais = useMemo(() => {
    if (!isNsco) return null
    let feeOrc = 0, impostoOrc = 0, finalOrc = 0
    let feeReal = 0, impostoReal = 0, finalReal = 0
    let valorNaSala = 0, totalSaving = 0
    for (const item of items) {
      const formaFat = item.forma_faturamento || 'pagamento_direto'
      // Orcado
      const totalOrc = calcTotal(item.qtd_orcado, item.dias_orcado, item.valor_unitario_orcado)
      if (totalOrc > 0) {
        const r = calcNsco({ valorTotal: totalOrc, formaFaturamento: formaFat, feePercentual: projeto.fee_percentual || 0, impostoPercentual: projeto.imposto_percentual || 0 })
        feeOrc += r.feeAmount
        impostoOrc += r.impostoAmount
        finalOrc += r.valorFinal
        valorNaSala += r.valorNaSala
      }
      // Realizado
      const totalReal = calcTotal(item.qtd_realizado, item.dias_realizado, item.valor_unitario_realizado)
      if (totalReal > 0) {
        const r = calcNsco({ valorTotal: totalReal, formaFaturamento: formaFat, feePercentual: projeto.fee_percentual || 0, impostoPercentual: projeto.imposto_percentual || 0 })
        feeReal += r.feeAmount
        impostoReal += r.impostoAmount
        finalReal += r.valorFinal
      }
      if (item.tem_saving && item.saving_valor) {
        totalSaving += item.saving_valor
      }
    }
    return { feeOrc, impostoOrc, finalOrc, feeReal, impostoReal, finalReal, valorNaSala, totalSaving }
  }, [isNsco, items, projeto.fee_percentual, projeto.imposto_percentual])

  // Realizado base (sem fee/imposto — colunas separadas mostram isso)
  const totalRealizado = items.reduce(
    (sum, item) => sum + calcTotal(item.qtd_realizado, item.dias_realizado, item.valor_unitario_realizado),
    0
  )

  const totalPagoGrupo = items.reduce((sum, item) => sum + (pagosMap.get(item.id) ?? 0), 0)
  const faltaPagarGrupo = totalRealizado - totalPagoGrupo

  function renderSubtotalCell(colId: string, idx: number) {
    const col = colMap.get(colId)
    const w = colWidths[colId] ?? col?.defaultWidth
    const style = w ? { width: w, minWidth: 40 } : undefined
    const isFirst = idx === 0
    const lastInGrp = isLastInGroup(colId, columnOrder, colMap)
    const groupBg = col ? GROUP_CELL_BG[col.group] : ''
    const border = lastInGrp && col ? GROUP_BORDER[col.group] : ''

    // Primeiro cell: botao adicionar
    if (isFirst) {
      return (
        <td
          key={colId}
          className={`sticky left-0 z-10 px-3 py-1.5 border-r border-slate-100 ${border}`}
          style={style}
        >
          {canEditOrcado && (
            <Button
              variant="ghost"
              size="sm"
              className="h-6 text-xs text-slate-500 hover:text-slate-700 px-1"
              onMouseDown={(e) => {
                e.preventDefault()
                e.stopPropagation()
                onAddItem(grupoId)
              }}
            >
              <Plus className="h-3 w-3 mr-1" />
              Adicionar item
            </Button>
          )}
        </td>
      )
    }

    // Cells com subtotais
    switch (colId) {
      case 'total_orcado':
        return (
          <td
            key={colId}
            className={`px-1 py-1.5 text-right ${groupBg} ${border}`}
            style={style}
          >
            <span className="text-xs font-mono font-semibold text-slate-700 px-1.5">
              {formatBRLCompact(totalOrcado)}
            </span>
          </td>
        )
      case 'total_realizado':
        return (
          <td
            key={colId}
            className={`px-1 py-1.5 text-right ${groupBg} ${border}`}
            style={style}
          >
            <span
              className={`text-xs font-mono font-semibold px-1.5 ${
                totalRealizado > totalOrcado && totalOrcado > 0 ? 'text-red-600' : 'text-slate-700'
              }`}
            >
              {formatBRLCompact(totalRealizado)}
            </span>
          </td>
        )
      case 'pago':
        return (
          <td
            key={colId}
            className={`px-1 py-1.5 text-right ${groupBg} ${border}`}
            style={style}
          >
            <span className="text-xs font-mono font-semibold text-slate-700 px-1.5">
              {formatBRLCompact(totalPagoGrupo)}
            </span>
          </td>
        )
      case 'falta':
        return (
          <td
            key={colId}
            className={`px-1 py-1.5 text-right ${groupBg} ${border}`}
            style={style}
          >
            <span
              className={`text-xs font-mono font-semibold px-1.5 ${faltaPagarGrupo > 0 ? 'text-orange-600' : 'text-slate-700'}`}
            >
              {formatBRLCompact(Math.max(faltaPagarGrupo, 0))}
            </span>
          </td>
        )

      // nSco subtotais — Orcado
      case 'imposto_orcado':
        return (
          <td key={colId} className={`px-1 py-1.5 text-right ${groupBg} ${border}`} style={style}>
            <span className="text-xs font-mono font-semibold text-blue-600 px-1.5">
              {nscoTotais && nscoTotais.impostoOrc > 0 ? formatBRLCompact(nscoTotais.impostoOrc) : '-'}
            </span>
          </td>
        )
      case 'fee_orcado':
        return (
          <td key={colId} className={`px-1 py-1.5 text-right ${groupBg} ${border}`} style={style}>
            <span className="text-xs font-mono font-semibold text-blue-600 px-1.5">
              {nscoTotais && nscoTotais.feeOrc > 0 ? formatBRLCompact(nscoTotais.feeOrc) : '-'}
            </span>
          </td>
        )
      case 'total_final_orcado':
        return (
          <td key={colId} className={`px-1 py-1.5 text-right ${groupBg} ${border}`} style={style}>
            <span className="text-xs font-mono font-semibold text-blue-700 px-1.5">
              {nscoTotais && nscoTotais.finalOrc > 0 ? formatBRLCompact(nscoTotais.finalOrc) : '-'}
            </span>
          </td>
        )
      // nSco subtotais — Contratado
      case 'imposto_realizado':
        return (
          <td key={colId} className={`px-1 py-1.5 text-right ${groupBg} ${border}`} style={style}>
            <span className="text-xs font-mono font-semibold text-emerald-600 px-1.5">
              {nscoTotais && nscoTotais.impostoReal > 0 ? formatBRLCompact(nscoTotais.impostoReal) : '-'}
            </span>
          </td>
        )
      case 'fee_realizado':
        return (
          <td key={colId} className={`px-1 py-1.5 text-right ${groupBg} ${border}`} style={style}>
            <span className="text-xs font-mono font-semibold text-emerald-600 px-1.5">
              {nscoTotais && nscoTotais.feeReal > 0 ? formatBRLCompact(nscoTotais.feeReal) : '-'}
            </span>
          </td>
        )
      case 'total_final_realizado':
        return (
          <td key={colId} className={`px-1 py-1.5 text-right ${groupBg} ${border}`} style={style}>
            <span className="text-xs font-mono font-semibold text-emerald-700 px-1.5">
              {nscoTotais && nscoTotais.finalReal > 0 ? formatBRLCompact(nscoTotais.finalReal) : '-'}
            </span>
          </td>
        )

      // Saving subtotal
      case 'saving':
        return (
          <td
            key={colId}
            className={`px-1 py-1.5 text-right ${groupBg} ${border}`}
            style={style}
          >
            <span className="text-xs font-mono font-semibold text-emerald-600 px-1.5">
              {nscoTotais && nscoTotais.totalSaving > 0 ? formatBRLCompact(nscoTotais.totalSaving) : '-'}
            </span>
          </td>
        )

      default:
        return (
          <td
            key={colId}
            className={`px-1 py-1.5 ${groupBg} ${border}`}
            style={style}
          />
        )
    }
  }

  return (
    <tbody>
      {/* Header do grupo */}
      <tr
        className={`${colors.bg} cursor-pointer select-none`}
        onClick={() => setCollapsed(!collapsed)}
      >
        <td className="w-9 min-w-[36px] px-1 py-2 text-center">
          <input
            type="checkbox"
            checked={items.length > 0 && items.every((i) => selectedIds.has(i.id))}
            ref={(el) => {
              if (el) {
                const count = items.filter((i) => selectedIds.has(i.id)).length
                el.indeterminate = count > 0 && count < items.length
              }
            }}
            onChange={(e) => {
              e.stopPropagation()
              onToggleGrupo(grupoId)
            }}
            onClick={(e) => e.stopPropagation()}
            className="h-3.5 w-3.5 rounded border-white/50 text-blue-600 cursor-pointer"
          />
        </td>
        <td colSpan={columnOrder.length} className="px-3 py-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {collapsed ? (
                <ChevronRight className="h-4 w-4 text-white/80" />
              ) : (
                <ChevronDown className="h-4 w-4 text-white/80" />
              )}
              <span className="text-sm font-bold text-white">
                {grupoNumero} - {grupoNome}
              </span>
              <span className="text-xs text-white/70 ml-2">
                ({items.length} {items.length === 1 ? 'item' : 'itens'})
              </span>
            </div>
            <div className="flex items-center gap-6 text-xs text-white/90">
              <span>
                Orcado: <strong className="font-mono">{formatBRL(totalOrcado)}</strong>
              </span>
              <span>
                Realizado:{' '}
                <strong
                  className={`font-mono ${totalRealizado > totalOrcado && totalOrcado > 0 ? 'text-yellow-200' : ''}`}
                >
                  {formatBRL(totalRealizado)}
                </strong>
              </span>
              <span>
                Pago: <strong className="font-mono">{formatBRL(totalPagoGrupo)}</strong>
              </span>
              {isNsco && nscoTotais && nscoTotais.finalOrc > 0 && (
                <span>
                  V.Final: <strong className="font-mono">{formatBRL(nscoTotais.finalOrc)}</strong>
                </span>
              )}
            </div>
          </div>
        </td>
      </tr>

      {/* Linhas de itens */}
      {!collapsed &&
        items.map((item) => (
          <OrcamentoRow
            key={item.id}
            item={item}
            subgrupoOptions={subgrupoOptions}
            responsavelOptions={responsavelOptions}
            onUpdateItem={onUpdateItem}
            onDeleteItem={onDeleteItem}
            onProgramarPagamentoItem={onProgramarPagamento}
            onDragStart={onDragStart}
            onDragOver={onDragOver}
            onDrop={onRowDrop}
            canEditOrcado={canEditOrcado}
            isConvidado={isConvidado}
            colorBorder={colors.border}
            totalPago={pagosMap.get(item.id) ?? 0}
            columnOrder={columnOrder}
            colWidths={colWidths}
            colMap={colMap}
            projeto={projeto}
            projetoDatas={projetoDatas}
            projetosLeiOptions={projetosLeiOptions}
            isSelected={selectedIds.has(item.id)}
            onToggleSelect={onToggleSelect}
          />
        ))}

      {/* Subtotal + adicionar */}
      {!collapsed && (
        <tr className={`${colors.light} border-b border-slate-200`}>
          <td className="w-9 min-w-[36px]" />
          {columnOrder.map((colId, idx) => renderSubtotalCell(colId, idx))}
        </tr>
      )}
    </tbody>
  )
}
