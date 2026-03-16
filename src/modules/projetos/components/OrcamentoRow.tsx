import { memo, useCallback, useMemo, useState } from 'react'
import { Trash2, Zap, FileCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { formatBRLCompact } from '@/lib/formatters'
import { calcTotal, useItemComprovantes } from '../useOrcamento'
import { calcNsco, FORMA_FATURAMENTO_OPTIONS } from '../nscoCalc'
import ComprovantesDialog from './ComprovantesDialog'
import {
  type OrcColumnDef,
  GROUP_CELL_BG,
  GROUP_BORDER,
  isLastInGroup,
} from '../orcamentoColumns'
import type { ProjetoItemOrcamento, Projeto, ProjetoData } from '@/types'
import EditableCell from './EditableCell'
import SelectCell from './SelectCell'
import FornecedorCell from './FornecedorCell'
import StatusItemCell from './StatusItemCell'
import DataEventCell from './DataEventCell'

interface OrcamentoRowProps {
  item: ProjetoItemOrcamento
  subgrupoOptions: Array<{ value: string; label: string }>
  responsavelOptions: Array<{ value: string; label: string }>
  /** Callback geral: (itemId, field, value) — referencia estavel via useCallback */
  onUpdateItem: (itemId: string, field: string, value: string | number) => void
  onDeleteItem: (itemId: string) => void
  onProgramarPagamentoItem: (item: ProjetoItemOrcamento) => void
  canEditOrcado: boolean
  isConvidado: boolean
  colorBorder: string
  totalPago: number
  columnOrder: string[]
  colWidths: Record<string, number>
  colMap: Map<string, OrcColumnDef>
  projeto: Projeto
  projetoDatas: ProjetoData[]
  projetosLeiOptions: Array<{ value: string; label: string }>
  isSelected: boolean
  onToggleSelect: (itemId: string) => void
}

const FORMA_FAT_OPTIONS = FORMA_FATURAMENTO_OPTIONS.map((o) => ({
  value: o.value,
  label: o.label,
}))

function OrcamentoRowInner({
  item,
  subgrupoOptions,
  responsavelOptions,
  onUpdateItem,
  onDeleteItem,
  onProgramarPagamentoItem,
  canEditOrcado,
  isConvidado,
  colorBorder,
  totalPago,
  columnOrder,
  colWidths,
  colMap,
  projeto,
  projetoDatas,
  projetosLeiOptions,
  isSelected,
  onToggleSelect,
}: OrcamentoRowProps) {
  const [comprovantesOpen, setComprovantesOpen] = useState(false)

  const totalOrcado = calcTotal(item.qtd_orcado, item.dias_orcado, item.valor_unitario_orcado)
  const totalRealizado = calcTotal(item.qtd_realizado, item.dias_realizado, item.valor_unitario_realizado)
  const faltaPagar = totalRealizado - totalPago
  const canProgramar = !!item.fornecedor_id && totalRealizado > 0
  const temPagamento = totalPago > 0

  // nSco: calcular fee, imposto e valor final
  const nscoResult = useMemo(() => {
    if (!item.forma_faturamento || !projeto.fee_percentual) return null
    return calcNsco({
      valorTotal: totalOrcado,
      formaFaturamento: item.forma_faturamento,
      feePercentual: projeto.fee_percentual || 0,
      impostoPercentual: projeto.imposto_percentual || 0,
    })
  }, [totalOrcado, item.forma_faturamento, projeto.fee_percentual, projeto.imposto_percentual])

  const comprovantes = useItemComprovantes(
    projeto.id,
    item.subgrupo_id,
    item.fornecedor_id ?? undefined,
    comprovantesOpen && temPagamento,
  )

  // Wrappers estaveis — item.id e capturado mas os callbacks pais sao estaveis
  const onUpdate = useCallback(
    (field: string, value: string | number) => onUpdateItem(item.id, field, value),
    [item.id, onUpdateItem]
  )
  const onDelete = useCallback(() => onDeleteItem(item.id), [item.id, onDeleteItem])
  const onProgramarPagamento = useCallback(
    () => onProgramarPagamentoItem(item),
    [item, onProgramarPagamentoItem]
  )

  function cellStyle(colId: string) {
    const col = colMap.get(colId)
    const w = colWidths[colId] ?? col?.defaultWidth
    return w ? { width: w, minWidth: 40 } : undefined
  }

  function cellClass(colId: string, idx: number, extraBg?: string) {
    const col = colMap.get(colId)
    const isFirst = idx === 0
    const lastInGrp = isLastInGroup(colId, columnOrder, colMap)
    const groupBg = extraBg ?? (col ? GROUP_CELL_BG[col.group] : '')
    const border = lastInGrp && col ? GROUP_BORDER[col.group] : ''

    return [
      'px-1 py-0.5',
      isFirst ? 'sticky left-0 z-10 bg-white border-r border-slate-100' : groupBg,
      border,
    ]
      .filter(Boolean)
      .join(' ')
  }

  function renderCell(colId: string, idx: number) {
    const style = cellStyle(colId)
    const cls = cellClass(colId, idx)

    switch (colId) {
      case 'subgrupo':
        return (
          <td key={colId} className={cls} style={style}>
            <SelectCell
              value={item.subgrupo_id}
              options={subgrupoOptions}
              displayValue={item.projeto_subgrupos?.nome}
              onSave={(v) => onUpdate('subgrupo_id', v)}
            />
          </td>
        )
      case 'data_evento':
        return (
          <td key={colId} className={cls} style={style}>
            <DataEventCell
              value={item.projeto_data_id}
              projetoDatas={projetoDatas}
              multiplasDatas={projeto.multiplas_datas}
              dataInicio={projeto.data_inicio}
              onSave={(v) => onUpdate('projeto_data_id', v === null ? '' : v)}
            />
          </td>
        )
      case 'responsavel':
        return (
          <td key={colId} className={cls} style={style}>
            <SelectCell
              value={item.responsavel_id || ''}
              options={responsavelOptions}
              displayValue={item.responsavel?.nome}
              onSave={(v) => onUpdate('responsavel_id', v)}
              placeholder="—"
            />
          </td>
        )
      case 'fornecedor':
        return (
          <td key={colId} className={`${cls} max-w-[180px]`} style={style}>
            <div className="flex items-center">
              <FornecedorCell
                fornecedorId={item.fornecedor_id}
                displayName={item.fornecedores?.razao_social}
                onSave={(v) => onUpdate('fornecedor_id', v)}
              />
              {item.fornecedores?.is_interno && (
                <span className="ml-1 inline-flex items-center px-1 py-0.5 rounded text-[9px] font-bold bg-teal-100 text-teal-700" title="Fornecedor Interno">
                  INT
                </span>
              )}
            </div>
          </td>
        )
      case 'descricao':
        return (
          <td key={colId} className={cls} style={style}>
            <EditableCell
              value={item.descricao}
              type="text"
              onSave={(v) => onUpdate('descricao', v)}
              placeholder="Descricao..."
            />
          </td>
        )
      case 'qtd_orcado':
        return (
          <td key={colId} className={cls} style={style}>
            <EditableCell
              value={item.qtd_orcado}
              type="number"
              onSave={(v) => onUpdate('qtd_orcado', v)}
              disabled={!canEditOrcado}
              placeholder="0"
            />
          </td>
        )
      case 'dias_orcado':
        return (
          <td key={colId} className={cls} style={style}>
            <EditableCell
              value={item.dias_orcado}
              type="number"
              onSave={(v) => onUpdate('dias_orcado', v)}
              disabled={!canEditOrcado}
              placeholder="0"
            />
          </td>
        )
      case 'vunit_orcado':
        return (
          <td key={colId} className={cls} style={style}>
            <EditableCell
              value={item.valor_unitario_orcado}
              type="currency"
              onSave={(v) => onUpdate('valor_unitario_orcado', v)}
              disabled={!canEditOrcado}
              placeholder="R$ 0"
            />
          </td>
        )
      case 'total_orcado':
        return (
          <td key={colId} className={`${cls} text-right`} style={style}>
            <span className="text-xs font-mono text-slate-600 px-1.5">
              {totalOrcado > 0 ? formatBRLCompact(totalOrcado) : '-'}
            </span>
          </td>
        )

      // ── nSco: Faturamento ──
      case 'forma_faturamento':
        return (
          <td key={colId} className={cls} style={style}>
            <SelectCell
              value={item.forma_faturamento || ''}
              options={FORMA_FAT_OPTIONS}
              displayValue={
                item.forma_faturamento
                  ? FORMA_FATURAMENTO_OPTIONS.find((o) => o.value === item.forma_faturamento)?.label
                  : undefined
              }
              onSave={(v) => onUpdate('forma_faturamento', v)}
              placeholder="Selecione..."
            />
          </td>
        )
      case 'fee_amount':
        return (
          <td key={colId} className={`${cls} text-right`} style={style}>
            <span className="text-xs font-mono text-purple-600 px-1.5">
              {nscoResult && nscoResult.feeAmount > 0 ? formatBRLCompact(nscoResult.feeAmount) : '-'}
            </span>
          </td>
        )
      case 'imposto_amount':
        return (
          <td key={colId} className={`${cls} text-right`} style={style}>
            <span className="text-xs font-mono text-purple-600 px-1.5">
              {nscoResult && nscoResult.impostoAmount > 0 ? formatBRLCompact(nscoResult.impostoAmount) : '-'}
            </span>
          </td>
        )
      case 'valor_final':
        return (
          <td key={colId} className={`${cls} text-right`} style={style}>
            <span className="text-xs font-mono font-semibold text-purple-700 px-1.5">
              {nscoResult && nscoResult.valorFinal > 0 ? formatBRLCompact(nscoResult.valorFinal) : '-'}
            </span>
          </td>
        )

      // ── BV ──
      case 'bv_percentual':
        return (
          <td key={colId} className={cls} style={style}>
            <EditableCell
              value={item.bv_percentual ?? 0}
              type="number"
              onSave={(v) => {
                onUpdate('bv_percentual', v)
                // Auto-calcular BV valor a partir do percentual × total orçado (antes de fee/impostos)
                const pct = typeof v === 'string' ? parseFloat(v) : (v as number)
                if (pct > 0 && totalOrcado > 0) {
                  const bvCalc = Math.round(totalOrcado * (pct / 100))
                  onUpdate('bv_valor', bvCalc)
                }
              }}
              placeholder="%"
            />
          </td>
        )
      case 'bv_valor': {
        // Se tem percentual preenchido, exibe o valor calculado (read-only visual)
        const bvCalculado = (item.bv_percentual ?? 0) > 0 && totalOrcado > 0
          ? Math.round(totalOrcado * ((item.bv_percentual ?? 0) / 100))
          : item.bv_valor ?? 0
        return (
          <td key={colId} className={`${cls} text-right`} style={style}>
            <span className="text-xs font-mono text-slate-600 px-1.5">
              {bvCalculado > 0 ? formatBRLCompact(bvCalculado) : '-'}
            </span>
          </td>
        )
      }

      case 'qtd_realizado':
        return (
          <td key={colId} className={cls} style={style}>
            <EditableCell
              value={item.qtd_realizado}
              type="number"
              onSave={(v) => onUpdate('qtd_realizado', v)}
              placeholder="0"
            />
          </td>
        )
      case 'dias_realizado':
        return (
          <td key={colId} className={cls} style={style}>
            <EditableCell
              value={item.dias_realizado}
              type="number"
              onSave={(v) => onUpdate('dias_realizado', v)}
              placeholder="0"
            />
          </td>
        )
      case 'vunit_realizado':
        return (
          <td key={colId} className={cls} style={style}>
            <EditableCell
              value={item.valor_unitario_realizado}
              type="currency"
              onSave={(v) => onUpdate('valor_unitario_realizado', v)}
              placeholder="R$ 0"
            />
          </td>
        )
      case 'total_realizado':
        return (
          <td key={colId} className={`${cls} text-right`} style={style}>
            <span
              className={`text-xs font-mono px-1.5 ${totalRealizado > totalOrcado && totalOrcado > 0 ? 'text-red-600 font-bold' : 'text-slate-600'}`}
            >
              {totalRealizado > 0 ? formatBRLCompact(totalRealizado) : '-'}
            </span>
          </td>
        )
      case 'pago':
        return (
          <td key={colId} className={`${cls} text-right`} style={style}>
            <span className="text-xs font-mono text-slate-600 px-1.5">
              {totalPago > 0 ? formatBRLCompact(totalPago) : '-'}
            </span>
          </td>
        )
      case 'falta':
        return (
          <td key={colId} className={`${cls} text-right`} style={style}>
            <span
              className={`text-xs font-mono px-1.5 ${faltaPagar > 0 ? 'text-orange-600 font-semibold' : faltaPagar < 0 ? 'text-red-600' : 'text-slate-400'}`}
            >
              {totalRealizado > 0 ? formatBRLCompact(Math.max(faltaPagar, 0)) : '-'}
            </span>
          </td>
        )
      case 'projeto_lei':
        return (
          <td key={colId} className={cls} style={style}>
            {projetosLeiOptions.length > 0 ? (
              <SelectCell
                value={item.projeto_lei_id || ''}
                options={projetosLeiOptions}
                displayValue={item.projetos_lei?.nome}
                onSave={(v) => onUpdate('projeto_lei_id', v)}
                placeholder="—"
              />
            ) : (
              <span className="text-xs text-slate-400 px-1.5">—</span>
            )}
          </td>
        )
      case 'lei_incentivo':
        return (
          <td key={colId} className={cls} style={style}>
            <EditableCell
              value={item.valor_lei_incentivo}
              type="currency"
              onSave={(v) => onUpdate('valor_lei_incentivo', v)}
              placeholder="-"
            />
          </td>
        )
      case 'observacao':
        return (
          <td key={colId} className={cls} style={style}>
            <EditableCell
              value={item.observacao}
              type="text"
              onSave={(v) => onUpdate('observacao', v)}
              placeholder="Obs..."
            />
          </td>
        )
      case 'status':
        return (
          <td key={colId} className={`${cls} text-center`} style={style}>
            <StatusItemCell
              value={item.status_item || 'orcando'}
              onSave={(v) => onUpdate('status_item', v)}
            />
          </td>
        )
      case 'acoes':
        return (
          <td key={colId} className={cls} style={style}>
            <div className="flex items-center gap-0.5">
              {!isConvidado && (
                <TooltipProvider delayDuration={200}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                        onClick={onProgramarPagamento}
                        disabled={!canProgramar}
                      >
                        <Zap className="h-3.5 w-3.5" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      {canProgramar ? 'Programar Pagamento' : 'Preencha fornecedor e realizado'}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}

              {temPagamento && (
                <TooltipProvider delayDuration={200}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 text-emerald-500 hover:text-emerald-700 hover:bg-emerald-50"
                        onClick={() => setComprovantesOpen(true)}
                      >
                        <FileCheck className="h-3.5 w-3.5" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Comprovantes de Pagamento</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}

              {!isConvidado && !item.is_template_row && (
                <TooltipProvider delayDuration={200}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 text-red-400 hover:text-red-600 hover:bg-red-50"
                        onClick={onDelete}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Excluir linha</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
            </div>

            {comprovantesOpen && (
              <ComprovantesDialog
                open={comprovantesOpen}
                onOpenChange={setComprovantesOpen}
                comprovantes={comprovantes.data ?? []}
                isLoading={comprovantes.isLoading}
                fornecedorNome={item.fornecedores?.razao_social}
              />
            )}
          </td>
        )
      default:
        return <td key={colId} className={cls} style={style} />
    }
  }

  return (
    <tr
      className={`border-b border-slate-100 hover:bg-slate-50/50 transition-colors border-l-2 ${colorBorder} ${isSelected ? 'bg-blue-50/60' : ''}`}
    >
      <td className="sticky left-0 z-10 bg-inherit w-9 min-w-[36px] px-1 py-0.5 text-center border-r border-slate-100">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => onToggleSelect(item.id)}
          className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 cursor-pointer"
        />
      </td>
      {columnOrder.map((colId, idx) => renderCell(colId, idx))}
    </tr>
  )
}

const OrcamentoRow = memo(OrcamentoRowInner)
export default OrcamentoRow
