import { memo, useCallback, useMemo, useState } from 'react'
import { Trash2, Zap, FileCheck, HandCoins, GripVertical, Scale } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { formatBRLCompact, formatBRL, parseBRL } from '@/lib/formatters'
import { calcTotal, useItemComprovantes } from '../useOrcamento'
import { calcNsco, isNscoBu, FORMA_FATURAMENTO_OPTIONS } from '../nscoCalc'
import ComprovantesDialog from './ComprovantesDialog'
import BaixaDiretaDialog from './BaixaDiretaDialog'
import FontesLeiDialog from './FontesLeiDialog'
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
  onDragStart?: (itemId: string) => void
  onDragOver?: (e: React.DragEvent, itemId: string) => void
  onDrop?: (targetId: string) => void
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

// ── Saving Cell (inline popover) ──

function SavingCell({
  temSaving,
  savingValor,
  fornecedorRecebe,
  onSave,
}: {
  temSaving: boolean
  savingValor: number
  fornecedorRecebe: boolean
  onSave: (temSaving: boolean, valor: number, fornecedorRecebe: boolean) => void
}) {
  const [open, setOpen] = useState(false)
  const [localTem, setLocalTem] = useState(temSaving)
  const [localValor, setLocalValor] = useState(savingValor > 0 ? formatBRL(savingValor) : '')
  const [localFornecedor, setLocalFornecedor] = useState(fornecedorRecebe)

  function handleOpen() {
    setLocalTem(temSaving)
    setLocalValor(savingValor > 0 ? formatBRL(savingValor) : '')
    setLocalFornecedor(fornecedorRecebe)
    setOpen(true)
  }

  function handleSave() {
    const valorCentavos = localTem ? parseBRL(localValor) : 0
    onSave(localTem, valorCentavos, localTem ? localFornecedor : false)
    setOpen(false)
  }

  function handleCancel() {
    setOpen(false)
  }

  function maskBRL(value: string): string {
    const digits = value.replace(/\D/g, '')
    if (!digits) return ''
    return formatBRL(parseInt(digits, 10))
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={handleOpen}
        className="w-full text-right px-1.5 py-0.5 rounded hover:bg-emerald-50 transition-colors"
      >
        {temSaving && savingValor > 0 ? (
          <span className="text-xs font-mono text-emerald-600 font-semibold">
            {formatBRLCompact(savingValor)}
            {fornecedorRecebe && <span className="ml-0.5 text-[9px] text-amber-500" title="Credito c/ fornecedor">&#9679;</span>}
          </span>
        ) : (
          <span className="text-xs text-slate-400">-</span>
        )}
      </button>
    )
  }

  return (
    <div className="absolute z-50 mt-1 right-0 w-64 rounded-lg border border-slate-200 bg-white shadow-lg p-3 space-y-3" onClick={(e) => e.stopPropagation()}>
      <p className="text-xs font-semibold text-slate-700">Saving</p>

      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={localTem}
          onChange={(e) => setLocalTem(e.target.checked)}
          className="h-3.5 w-3.5 accent-emerald-600"
        />
        <span className="text-xs text-slate-600">Pagamento tem saving?</span>
      </label>

      {localTem && (
        <>
          <div className="space-y-1">
            <label className="text-[10px] text-slate-500">Valor do saving</label>
            <input
              type="text"
              value={localValor}
              onChange={(e) => setLocalValor(maskBRL(e.target.value))}
              placeholder="R$ 0,00"
              className="w-full rounded border border-slate-200 px-2 py-1 text-xs focus:border-emerald-400 focus:outline-none"
              autoFocus
            />
          </div>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={localFornecedor}
              onChange={(e) => setLocalFornecedor(e.target.checked)}
              className="h-3.5 w-3.5 accent-amber-500"
            />
            <span className="text-xs text-slate-600">Fornecedor recebe direto do cliente?</span>
          </label>
          {localFornecedor && (
            <p className="text-[10px] text-amber-600 bg-amber-50 px-2 py-1 rounded">
              Credito ficara com o fornecedor para a naSala
            </p>
          )}
        </>
      )}

      <div className="flex justify-end gap-1.5">
        <button
          type="button"
          onClick={handleCancel}
          className="px-2 py-1 text-[10px] text-slate-500 hover:text-slate-700 rounded"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={handleSave}
          className="px-2 py-1 text-[10px] text-white bg-emerald-600 hover:bg-emerald-700 rounded font-medium"
        >
          Salvar
        </button>
      </div>
    </div>
  )
}

function OrcamentoRowInner({
  item,
  subgrupoOptions,
  responsavelOptions,
  onUpdateItem,
  onDeleteItem,
  onProgramarPagamentoItem,
  onDragStart,
  onDragOver,
  onDrop,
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
  const [baixaDiretaOpen, setBaixaDiretaOpen] = useState(false)
  const [fontesLeiOpen, setFontesLeiOpen] = useState(false)

  const totalOrcadoBase = calcTotal(item.qtd_orcado, item.dias_orcado, item.valor_unitario_orcado)
  const totalRealizadoBase = calcTotal(item.qtd_realizado, item.dias_realizado, item.valor_unitario_realizado)

  const isNsco = isNscoBu(projeto.business_units?.tipo_bu)

  // nSco: forma de faturamento efetiva (fallback para pagamento_direto)
  const formaFat = item.forma_faturamento || (isNsco ? 'pagamento_direto' as const : null)

  // nSco: calcular fee, imposto e valor final sobre orçado
  const nscoResultOrcado = useMemo(() => {
    if (!isNsco || !formaFat) return null
    return calcNsco({
      valorTotal: totalOrcadoBase,
      formaFaturamento: formaFat,
      feePercentual: projeto.fee_percentual || 0,
      impostoPercentual: projeto.imposto_percentual || 0,
    })
  }, [isNsco, totalOrcadoBase, formaFat, projeto.fee_percentual, projeto.imposto_percentual])

  // nSco: calcular fee, imposto e valor final sobre realizado
  const nscoResultRealizado = useMemo(() => {
    if (!isNsco || !formaFat || totalRealizadoBase === 0) return null
    return calcNsco({
      valorTotal: totalRealizadoBase,
      formaFaturamento: formaFat,
      feePercentual: projeto.fee_percentual || 0,
      impostoPercentual: projeto.imposto_percentual || 0,
    })
  }, [isNsco, totalRealizadoBase, formaFat, projeto.fee_percentual, projeto.imposto_percentual])

  // total_orcado e total_realizado = valor base (qtd × dias × vunit)
  // As colunas separadas mostram imposto, fee e total_final
  const totalOrcado = totalOrcadoBase
  const totalRealizado = totalRealizadoBase
  const faltaPagar = totalRealizado - totalPago
  const canProgramar = !!item.fornecedor_id && totalRealizadoBase > 0
  const temPagamento = totalPago > 0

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
                onSave={(v, subgrupoPadrao) => {
                  onUpdate('fornecedor_id', v)
                  // Auto-preencher subgrupo se fornecedor tem subgrupo padrão e o item ainda não tem subgrupo
                  if (subgrupoPadrao && !item.subgrupo_id) {
                    const match = subgrupoOptions.find(
                      (s) => s.label.toLowerCase() === subgrupoPadrao.toLowerCase()
                    )
                    if (match) {
                      onUpdate('subgrupo_id', match.value)
                    }
                  }
                }}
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

      // ── nSco: Forma de faturamento (info) ──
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

      // ── nSco: Imposto/Fee/Total Final no ORCADO ──
      case 'imposto_orcado':
        return (
          <td key={colId} className={`${cls} text-right`} style={style}>
            <span className="text-xs font-mono text-blue-600 px-1.5">
              {nscoResultOrcado && nscoResultOrcado.impostoAmount > 0 ? formatBRLCompact(nscoResultOrcado.impostoAmount) : '-'}
            </span>
          </td>
        )
      case 'fee_orcado':
        return (
          <td key={colId} className={`${cls} text-right`} style={style}>
            <span className="text-xs font-mono text-blue-600 px-1.5">
              {nscoResultOrcado && nscoResultOrcado.feeAmount > 0 ? formatBRLCompact(nscoResultOrcado.feeAmount) : '-'}
            </span>
          </td>
        )
      case 'total_final_orcado':
        return (
          <td key={colId} className={`${cls} text-right`} style={style}>
            <span className="text-xs font-mono font-semibold text-blue-700 px-1.5">
              {nscoResultOrcado && nscoResultOrcado.valorFinal > 0 ? formatBRLCompact(nscoResultOrcado.valorFinal) : '-'}
            </span>
          </td>
        )

      // ── nSco: Imposto/Fee/Total Final no CONTRATADO ──
      case 'imposto_realizado':
        return (
          <td key={colId} className={`${cls} text-right`} style={style}>
            <span className="text-xs font-mono text-emerald-600 px-1.5">
              {nscoResultRealizado && nscoResultRealizado.impostoAmount > 0 ? formatBRLCompact(nscoResultRealizado.impostoAmount) : '-'}
            </span>
          </td>
        )
      case 'fee_realizado':
        return (
          <td key={colId} className={`${cls} text-right`} style={style}>
            <span className="text-xs font-mono text-emerald-600 px-1.5">
              {nscoResultRealizado && nscoResultRealizado.feeAmount > 0 ? formatBRLCompact(nscoResultRealizado.feeAmount) : '-'}
            </span>
          </td>
        )
      case 'total_final_realizado':
        return (
          <td key={colId} className={`${cls} text-right`} style={style}>
            <span className="text-xs font-mono font-semibold text-emerald-700 px-1.5">
              {nscoResultRealizado && nscoResultRealizado.valorFinal > 0 ? formatBRLCompact(nscoResultRealizado.valorFinal) : '-'}
            </span>
          </td>
        )

      // ── Saving ──
      case 'saving': {
        const savingVal = item.saving_valor ?? 0
        return (
          <td key={colId} className={`${cls} text-right`} style={style}>
            <SavingCell
              temSaving={item.tem_saving ?? false}
              savingValor={savingVal}
              fornecedorRecebe={item.saving_fornecedor_recebe ?? false}
              onSave={(temSaving, valor, fornecedorRecebe) => {
                onUpdate('tem_saving', temSaving ? 1 : 0)
                onUpdate('saving_valor', valor)
                onUpdate('saving_fornecedor_recebe', fornecedorRecebe ? 1 : 0)
              }}
            />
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
            {item.baixa_direta ? (
              <span className="text-xs font-mono text-teal-600 px-1.5" title="Pagamento direto pelo cliente">
                {formatBRLCompact(totalRealizado)} <span className="text-[9px] text-teal-500">(direto)</span>
              </span>
            ) : (
              <span className="text-xs font-mono text-slate-600 px-1.5">
                {totalPago > 0 ? formatBRLCompact(totalPago) : '-'}
              </span>
            )}
          </td>
        )
      case 'falta':
        return (
          <td key={colId} className={`${cls} text-right`} style={style}>
            {item.baixa_direta ? (
              <span className="text-xs font-mono text-slate-400 px-1.5">-</span>
            ) : (
              <span
                className={`text-xs font-mono px-1.5 ${faltaPagar > 0 ? 'text-orange-600 font-semibold' : faltaPagar < 0 ? 'text-red-600' : 'text-slate-400'}`}
              >
                {totalRealizado > 0 ? formatBRLCompact(Math.max(faltaPagar, 0)) : '-'}
              </span>
            )}
          </td>
        )
      case 'projeto_lei':
        return (
          <td key={colId} className={cls} style={style}>
            <button
              type="button"
              onClick={() => setFontesLeiOpen(true)}
              className="flex items-center gap-1 px-1.5 py-0.5 rounded text-xs hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors w-full"
              title="Fontes de Lei de Incentivo"
            >
              {item.fontes_lei && item.fontes_lei.length > 0 ? (
                <span className="truncate text-blue-600 dark:text-blue-400 font-medium">
                  {item.fontes_lei.length} lei{item.fontes_lei.length > 1 ? 's' : ''} • {formatBRLCompact(item.valor_lei_incentivo)}
                </span>
              ) : projetosLeiOptions.length > 0 ? (
                <span className="text-slate-400 flex items-center gap-1">
                  <Scale className="h-3 w-3" /> —
                </span>
              ) : (
                <span className="text-slate-400">—</span>
              )}
            </button>
          </td>
        )
      case 'lei_incentivo':
        return (
          <td key={colId} className={cls} style={style}>
            <span className="text-xs font-mono px-1.5">
              {item.valor_lei_incentivo > 0 ? formatBRLCompact(item.valor_lei_incentivo) : '-'}
            </span>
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
      case 'acoes': {
        const isPagamentoDireto = isNsco && (item.forma_faturamento === 'pagamento_direto' || (!item.forma_faturamento))
        const canBaixaDireta = isPagamentoDireto && canProgramar && !item.baixa_direta
        return (
          <td key={colId} className={cls} style={style}>
            <div className="flex items-center gap-0.5">
              {/* Baixa Direta badge when already done */}
              {item.baixa_direta && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-teal-100 text-teal-700" title="Pagamento Direto realizado">
                  PD
                </span>
              )}

              {/* Baixa Direta button for nSco pagamento_direto items */}
              {!isConvidado && canBaixaDireta && (
                <TooltipProvider delayDuration={200}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 text-teal-600 hover:text-teal-700 hover:bg-teal-50"
                        onClick={() => setBaixaDiretaOpen(true)}
                      >
                        <HandCoins className="h-3.5 w-3.5" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Baixa Direta (cliente paga fornecedor)</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}

              {/* Programar Pagamento (hide for nSco pagamento_direto items) */}
              {!isConvidado && !isPagamentoDireto && (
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

            {baixaDiretaOpen && (
              <BaixaDiretaDialog
                item={item}
                projeto={projeto}
                open={baixaDiretaOpen}
                onOpenChange={setBaixaDiretaOpen}
              />
            )}
          </td>
        )
      }
      default:
        return <td key={colId} className={cls} style={style} />
    }
  }

  const [canDrag, setCanDrag] = useState(false)

  return (
    <tr
      className={`border-b border-slate-100 hover:bg-slate-50/50 transition-colors border-l-2 ${colorBorder} ${isSelected ? 'bg-blue-50/60' : ''}`}
      draggable={canDrag}
      onDragStart={(e) => {
        if (!canDrag) { e.preventDefault(); return }
        e.dataTransfer.effectAllowed = 'move'
        onDragStart?.(item.id)
      }}
      onDragOver={onDragOver ? (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; onDragOver(e, item.id) } : undefined}
      onDrop={(e) => { e.preventDefault(); setCanDrag(false); onDrop?.(item.id) }}
      onDragEnd={() => { setCanDrag(false) }}
    >
      <td className="sticky left-0 z-10 bg-inherit min-w-[60px] px-0.5 py-0.5 border-r border-slate-100">
        <div className="flex items-center gap-0.5">
          {onDragStart && !isConvidado && (
            <div
              className="cursor-grab active:cursor-grabbing p-0.5 text-slate-300 hover:text-slate-500"
              onMouseDown={() => setCanDrag(true)}
              onMouseUp={() => setCanDrag(false)}
              title="Arrastar para reordenar"
            >
              <GripVertical className="h-3.5 w-3.5" />
            </div>
          )}
          <input
            type="checkbox"
            checked={isSelected}
            onChange={() => onToggleSelect(item.id)}
            className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 cursor-pointer"
          />
        </div>
      </td>
      {columnOrder.map((colId, idx) => renderCell(colId, idx))}

      {/* Fontes Lei Dialog — renderizado dentro do td de ações pra evitar hydration issues */}
      {fontesLeiOpen && (
        <td style={{ display: 'none' }}>
          <FontesLeiDialog
            open={fontesLeiOpen}
            onOpenChange={setFontesLeiOpen}
            itemId={item.id}
            projetoId={projeto.id}
            itemTotal={totalRealizado}
            fontesAtuais={item.fontes_lei}
          />
        </td>
      )}
    </tr>
  )
}

const OrcamentoRow = memo(OrcamentoRowInner)
export default OrcamentoRow
