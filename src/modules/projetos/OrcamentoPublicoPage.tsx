import { useMemo } from 'react'
import { useParams } from 'react-router-dom'
import { Loader2, FileSpreadsheet, Download, FileText, ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatBRL, formatBRLCompact } from '@/lib/formatters'
import { calcTotal } from './useOrcamento'
import { calcNsco, isNscoBu, FORMA_FATURAMENTO_LABELS } from './nscoCalc'
import { useOrcamentoPublico } from './useOrcamentoPublico'
import {
  getColumnsForBU,
  buildColumnMap,
  GROUP_LABELS,
  GROUP_HEADER_BG,
  GROUP_HEADER_TEXT,
  GROUP_CELL_BG,
  GROUP_FOOTER_BG,
  GROUP_BORDER,
  computeGroupSpans,
  isLastInGroup,
} from './orcamentoColumns'

// ---------- Page ----------

export default function OrcamentoPublicoPage() {
  const { token } = useParams<{ token: string }>()
  const { isLoading, isInvalid, projeto, itens, grupos } = useOrcamentoPublico(token)

  const tipoBu = projeto?.business_units?.tipo_bu ?? null
  const isNsco = isNscoBu(tipoBu)

  // Colunas: sem BV (remover bv_percentual e bv_valor)
  const activeColumns = useMemo(() => {
    const cols = getColumnsForBU(tipoBu)
    return cols.filter((c) => c.id !== 'bv_percentual' && c.id !== 'bv_valor' && c.id !== 'acoes')
  }, [tipoBu])

  const colMap = useMemo(() => buildColumnMap(activeColumns), [activeColumns])
  const columnOrder = useMemo(() => activeColumns.map((c) => c.id), [activeColumns])
  const colWidths = useMemo(() => {
    const w: Record<string, number> = {}
    for (const c of activeColumns) w[c.id] = c.defaultWidth
    return w
  }, [activeColumns])

  const groupSpans = useMemo(() => computeGroupSpans(columnOrder, colMap), [columnOrder, colMap])

  // Totais
  const totalGeralOrcado = itens.reduce(
    (sum, item) => sum + calcTotal(item.qtd_orcado, item.dias_orcado, item.valor_unitario_orcado),
    0
  )
  const totalGeralRealizado = itens.reduce(
    (sum, item) =>
      sum + calcTotal(item.qtd_realizado, item.dias_realizado, item.valor_unitario_realizado),
    0
  )

  const nscoTotais = useMemo(() => {
    if (!isNsco || !projeto) return null
    let fee = 0,
      imposto = 0,
      valorFinal = 0
    for (const item of itens) {
      if (!item.forma_faturamento) continue
      const total = calcTotal(item.qtd_orcado, item.dias_orcado, item.valor_unitario_orcado)
      const r = calcNsco({
        valorTotal: total,
        formaFaturamento: item.forma_faturamento,
        feePercentual: projeto.fee_percentual || 0,
        impostoPercentual: projeto.imposto_percentual || 0,
      })
      fee += r.feeAmount
      imposto += r.impostoAmount
      valorFinal += r.valorFinal
    }
    return { fee, imposto, valorFinal }
  }, [isNsco, itens, projeto])

  // ---------- Export Excel ----------

  async function handleExportExcel() {
    if (!projeto || !grupos) return
    const { exportStyledExcel } = await import('./exportExcelStyled')
    // Montar projeto fake com o tipo correto para o export
    const projetoExport = {
      ...projeto,
      multiplas_datas: false,
      data_inicio: undefined,
    } as any
    await exportStyledExcel({
      projeto: projetoExport,
      grupos,
      itens,
      pagosMap: new Map(),
      multiplasDatas: false,
      projetoDatas: [],
    })
  }

  // ---------- Export PDF (via print) ----------

  function handleExportPDF() {
    window.print()
  }

  // ---------- Loading / Error states ----------

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600 mx-auto mb-3" />
          <p className="text-sm text-slate-500">Carregando orcamento...</p>
        </div>
      </div>
    )
  }

  if (isInvalid || !projeto) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50">
        <div className="text-center max-w-md">
          <ShieldAlert className="h-12 w-12 text-red-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-slate-800 mb-2">Link invalido ou expirado</h2>
          <p className="text-sm text-slate-500">
            Este link de orcamento nao existe, foi desativado ou expirou.
          </p>
        </div>
      </div>
    )
  }

  // ---------- Render ----------

  return (
    <div className="min-h-screen bg-slate-50 print:bg-white">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-6 py-4 print:border-0 print:pb-2">
        <div className="max-w-[1600px] mx-auto flex items-center justify-between">
          <div>
            <div className="flex items-center gap-3">
              <FileSpreadsheet className="h-5 w-5 text-slate-500 print:hidden" />
              <h1 className="text-xl font-bold text-slate-800">
                Orcamento - {projeto.nome}
              </h1>
            </div>
            <p className="mt-0.5 text-sm text-slate-500 ml-8 print:ml-0">
              {projeto.clientes?.razao_social || ''} • {projeto.business_units?.nome}
              {isNsco && (
                <span className="ml-3 text-purple-600 font-medium">
                  Fee {projeto.fee_percentual ?? 0}% • Impostos {projeto.imposto_percentual ?? 0}%
                </span>
              )}
            </p>
          </div>

          <div className="flex items-center gap-3 print:hidden">
            <Button variant="outline" size="sm" onClick={handleExportExcel}>
              <Download className="h-4 w-4 mr-1" />
              Excel
            </Button>
            <Button variant="outline" size="sm" onClick={handleExportPDF}>
              <FileText className="h-4 w-4 mr-1" />
              PDF
            </Button>

            <div className="h-8 border-l border-slate-200" />

            <div className="text-right">
              <p className="text-[10px] text-slate-400 uppercase">Orcado</p>
              <p className="text-sm font-mono font-bold text-blue-700">
                {formatBRL(totalGeralOrcado)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10px] text-slate-400 uppercase">Realizado</p>
              <p
                className={`text-sm font-mono font-bold ${
                  totalGeralRealizado > totalGeralOrcado && totalGeralOrcado > 0
                    ? 'text-red-600'
                    : 'text-emerald-700'
                }`}
              >
                {formatBRL(totalGeralRealizado)}
              </p>
            </div>
            {isNsco && nscoTotais && nscoTotais.valorFinal > 0 && (
              <>
                <div className="h-8 border-l border-purple-200" />
                <div className="text-right">
                  <p className="text-[10px] text-purple-400 uppercase">Honorarios</p>
                  <p className="text-sm font-mono font-bold text-purple-600">
                    {formatBRL(nscoTotais.fee)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] text-purple-400 uppercase">Enc/Imp</p>
                  <p className="text-sm font-mono font-bold text-purple-600">
                    {formatBRL(nscoTotais.imposto)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] text-purple-400 uppercase">V. Final</p>
                  <p className="text-sm font-mono font-bold text-purple-700">
                    {formatBRL(nscoTotais.valorFinal)}
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Totais para impressão */}
      <div className="hidden print:flex justify-between px-6 py-2 text-sm border-b">
        <span>
          <strong>Orcado:</strong> {formatBRL(totalGeralOrcado)}
        </span>
        <span>
          <strong>Realizado:</strong> {formatBRL(totalGeralRealizado)}
        </span>
        {isNsco && nscoTotais && nscoTotais.valorFinal > 0 && (
          <>
            <span>
              <strong>Honorarios:</strong> {formatBRL(nscoTotais.fee)}
            </span>
            <span>
              <strong>Enc/Imp:</strong> {formatBRL(nscoTotais.imposto)}
            </span>
            <span>
              <strong>V. Final:</strong> {formatBRL(nscoTotais.valorFinal)}
            </span>
          </>
        )}
      </div>

      {/* Planilha Read-Only */}
      <div className="max-w-[1600px] mx-auto px-6 py-4 print:px-0 print:py-0">
        <div className="rounded-lg border border-slate-200 bg-white shadow-sm overflow-hidden print:border-0 print:shadow-none">
          <div className="overflow-x-auto print:overflow-visible">
            <table className="w-full text-sm border-collapse" style={{ minWidth: 1200 }}>
              <thead>
                {/* Linha 1: Grupos */}
                <tr className="bg-slate-50 border-b border-slate-100">
                  {groupSpans.map((gs, idx) => {
                    const label = GROUP_LABELS[gs.group] || ''
                    const bg = GROUP_HEADER_BG[gs.group] || ''
                    const text = GROUP_HEADER_TEXT[gs.group] || ''
                    const border =
                      idx < groupSpans.length - 1 ? GROUP_BORDER[gs.group] : ''
                    return (
                      <th
                        key={`${gs.group}-${idx}`}
                        colSpan={gs.span}
                        className={`px-2 py-1 text-[10px] font-semibold uppercase tracking-wider ${bg} ${text} ${border}`}
                      >
                        {label}
                      </th>
                    )
                  })}
                </tr>

                {/* Linha 2: Colunas */}
                <tr className="bg-white border-b border-slate-200">
                  {columnOrder.map((colId) => {
                    const col = colMap.get(colId)
                    if (!col) return null
                    const w = colWidths[colId] ?? col.defaultWidth
                    const lastInGrp = isLastInGroup(colId, columnOrder, colMap)
                    const border = lastInGrp ? GROUP_BORDER[col.group] : ''
                    return (
                      <th
                        key={colId}
                        className={`px-2 py-2 text-xs font-semibold text-slate-600 ${border}`}
                        style={{ width: w, minWidth: 40 }}
                      >
                        {col.label}
                      </th>
                    )
                  })}
                </tr>
              </thead>

              {/* Grupos */}
              {grupos.map((grupo, gIdx) => {
                const grupoItens = itens.filter((i) => i.grupo_id === grupo.id)
                if (grupoItens.length === 0) return null

                const GRUPO_COLORS = [
                  { bg: 'bg-blue-600', text: 'text-white', light: 'bg-blue-50', border: 'border-blue-200' },
                  { bg: 'bg-emerald-600', text: 'text-white', light: 'bg-emerald-50', border: 'border-emerald-200' },
                  { bg: 'bg-violet-600', text: 'text-white', light: 'bg-violet-50', border: 'border-violet-200' },
                  { bg: 'bg-amber-600', text: 'text-white', light: 'bg-amber-50', border: 'border-amber-200' },
                  { bg: 'bg-rose-600', text: 'text-white', light: 'bg-rose-50', border: 'border-rose-200' },
                  { bg: 'bg-cyan-600', text: 'text-white', light: 'bg-cyan-50', border: 'border-cyan-200' },
                  { bg: 'bg-orange-600', text: 'text-white', light: 'bg-orange-50', border: 'border-orange-200' },
                  { bg: 'bg-indigo-600', text: 'text-white', light: 'bg-indigo-50', border: 'border-indigo-200' },
                ]
                const colors = GRUPO_COLORS[gIdx % GRUPO_COLORS.length]

                // Subtotais do grupo
                const totalOrcGrupo = grupoItens.reduce(
                  (s, i) => s + calcTotal(i.qtd_orcado, i.dias_orcado, i.valor_unitario_orcado),
                  0
                )
                const totalRealGrupo = grupoItens.reduce(
                  (s, i) =>
                    s +
                    calcTotal(i.qtd_realizado, i.dias_realizado, i.valor_unitario_realizado),
                  0
                )

                let nscoGrupo: { fee: number; imposto: number; valorFinal: number } | null = null
                if (isNsco && projeto) {
                  let fee = 0,
                    imp = 0,
                    vf = 0
                  for (const item of grupoItens) {
                    if (!item.forma_faturamento) continue
                    const t = calcTotal(item.qtd_orcado, item.dias_orcado, item.valor_unitario_orcado)
                    const r = calcNsco({
                      valorTotal: t,
                      formaFaturamento: item.forma_faturamento,
                      feePercentual: projeto.fee_percentual || 0,
                      impostoPercentual: projeto.imposto_percentual || 0,
                    })
                    fee += r.feeAmount
                    imp += r.impostoAmount
                    vf += r.valorFinal
                  }
                  nscoGrupo = { fee, imposto: imp, valorFinal: vf }
                }

                return (
                  <tbody key={grupo.id}>
                    {/* Header do grupo */}
                    <tr className={`${colors.bg} print:bg-slate-200`}>
                      <td colSpan={columnOrder.length} className="px-3 py-2">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-white print:text-slate-800">
                            {grupo.numero} - {grupo.nome}
                            <span className="text-xs font-normal ml-2 opacity-70">
                              ({grupoItens.length}{' '}
                              {grupoItens.length === 1 ? 'item' : 'itens'})
                            </span>
                          </span>
                          <div className="flex items-center gap-6 text-xs text-white/90 print:text-slate-600">
                            <span>
                              Orcado:{' '}
                              <strong className="font-mono">{formatBRL(totalOrcGrupo)}</strong>
                            </span>
                            <span>
                              Realizado:{' '}
                              <strong className="font-mono">{formatBRL(totalRealGrupo)}</strong>
                            </span>
                            {isNsco && nscoGrupo && nscoGrupo.valorFinal > 0 && (
                              <span>
                                V.Final:{' '}
                                <strong className="font-mono">
                                  {formatBRL(nscoGrupo.valorFinal)}
                                </strong>
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>

                    {/* Itens */}
                    {grupoItens.map((item) => {
                      const totalOrcItem = calcTotal(
                        item.qtd_orcado,
                        item.dias_orcado,
                        item.valor_unitario_orcado
                      )
                      const totalRealItem = calcTotal(
                        item.qtd_realizado,
                        item.dias_realizado,
                        item.valor_unitario_realizado
                      )

                      let nscoItem: {
                        feeAmount: number
                        impostoAmount: number
                        valorFinal: number
                      } | null = null
                      if (isNsco && projeto && item.forma_faturamento) {
                        nscoItem = calcNsco({
                          valorTotal: totalOrcItem,
                          formaFaturamento: item.forma_faturamento,
                          feePercentual: projeto.fee_percentual || 0,
                          impostoPercentual: projeto.imposto_percentual || 0,
                        })
                      }

                      return (
                        <tr
                          key={item.id}
                          className="border-b border-slate-100 hover:bg-slate-50/50"
                        >
                          {columnOrder.map((colId) => {
                            const col = colMap.get(colId)
                            if (!col) return null
                            const w = colWidths[colId] ?? col.defaultWidth
                            const lastInGrp = isLastInGroup(colId, columnOrder, colMap)
                            const groupBg = GROUP_CELL_BG[col.group] || ''
                            const border = lastInGrp ? GROUP_BORDER[col.group] : ''

                            let content: React.ReactNode = ''

                            switch (colId) {
                              case 'subgrupo':
                                content = item.projeto_subgrupos?.nome || ''
                                break
                              case 'data_evento':
                                content = ''
                                break
                              case 'responsavel':
                                content = item.responsavel?.nome || ''
                                break
                              case 'fornecedor':
                                content = item.fornecedores?.razao_social || ''
                                break
                              case 'descricao':
                                content = item.descricao || ''
                                break
                              case 'qtd_orcado':
                                content = item.qtd_orcado > 0 ? item.qtd_orcado : ''
                                break
                              case 'dias_orcado':
                                content = item.dias_orcado > 0 ? item.dias_orcado : ''
                                break
                              case 'vunit_orcado':
                                content =
                                  item.valor_unitario_orcado > 0
                                    ? formatBRLCompact(item.valor_unitario_orcado)
                                    : ''
                                break
                              case 'total_orcado':
                                content = totalOrcItem > 0 ? formatBRLCompact(totalOrcItem) : ''
                                break
                              case 'forma_faturamento':
                                content = item.forma_faturamento
                                  ? FORMA_FATURAMENTO_LABELS[
                                      item.forma_faturamento as keyof typeof FORMA_FATURAMENTO_LABELS
                                    ] || ''
                                  : ''
                                break
                              case 'fee_amount':
                                content =
                                  nscoItem && nscoItem.feeAmount > 0
                                    ? formatBRLCompact(nscoItem.feeAmount)
                                    : '-'
                                break
                              case 'imposto_amount':
                                content =
                                  nscoItem && nscoItem.impostoAmount > 0
                                    ? formatBRLCompact(nscoItem.impostoAmount)
                                    : '-'
                                break
                              case 'valor_final':
                                content =
                                  nscoItem && nscoItem.valorFinal > 0
                                    ? formatBRLCompact(nscoItem.valorFinal)
                                    : '-'
                                break
                              case 'qtd_realizado':
                                content = item.qtd_realizado > 0 ? item.qtd_realizado : ''
                                break
                              case 'dias_realizado':
                                content = item.dias_realizado > 0 ? item.dias_realizado : ''
                                break
                              case 'vunit_realizado':
                                content =
                                  item.valor_unitario_realizado > 0
                                    ? formatBRLCompact(item.valor_unitario_realizado)
                                    : ''
                                break
                              case 'total_realizado':
                                content =
                                  totalRealItem > 0 ? formatBRLCompact(totalRealItem) : ''
                                break
                              case 'pago':
                                content = ''
                                break
                              case 'falta':
                                content = ''
                                break
                              case 'projeto_lei':
                                content = item.projetos_lei?.nome || ''
                                break
                              case 'lei_incentivo':
                                content =
                                  item.valor_lei_incentivo > 0
                                    ? formatBRLCompact(item.valor_lei_incentivo)
                                    : ''
                                break
                              case 'observacao':
                                content = item.observacao || ''
                                break
                              case 'status':
                                content =
                                  item.status_item === 'fechado'
                                    ? 'Fechado'
                                    : item.status_item === 'cancelado'
                                      ? 'Cancelado'
                                      : 'Orcando'
                                break
                              default:
                                content = ''
                            }

                            return (
                              <td
                                key={colId}
                                className={`px-2 py-1.5 text-xs text-slate-700 ${groupBg} ${border} ${
                                  col.align === 'right'
                                    ? 'text-right font-mono'
                                    : col.align === 'center'
                                      ? 'text-center'
                                      : ''
                                }`}
                                style={{ width: w, minWidth: 40, maxWidth: w + 50 }}
                              >
                                <span className="truncate block">{content}</span>
                              </td>
                            )
                          })}
                        </tr>
                      )
                    })}

                    {/* Subtotal */}
                    <tr className={`${colors.light} border-b border-slate-200 print:bg-slate-50`}>
                      {columnOrder.map((colId, idx) => {
                        const col = colMap.get(colId)
                        const w = colWidths[colId] ?? col?.defaultWidth
                        const lastInGrp = isLastInGroup(colId, columnOrder, colMap)
                        const groupBg = col ? GROUP_CELL_BG[col.group] : ''
                        const border = lastInGrp && col ? GROUP_BORDER[col.group] : ''

                        if (idx === 0) {
                          return (
                            <td key={colId} className="px-3 py-1.5" style={{ width: w }}>
                              <span className="text-xs font-semibold text-slate-500">
                                Subtotal
                              </span>
                            </td>
                          )
                        }

                        let val: React.ReactNode = ''
                        switch (colId) {
                          case 'total_orcado':
                            val = (
                              <span className="text-xs font-mono font-semibold text-slate-700">
                                {formatBRLCompact(totalOrcGrupo)}
                              </span>
                            )
                            break
                          case 'total_realizado':
                            val = (
                              <span
                                className={`text-xs font-mono font-semibold ${
                                  totalRealGrupo > totalOrcGrupo && totalOrcGrupo > 0
                                    ? 'text-red-600'
                                    : 'text-slate-700'
                                }`}
                              >
                                {formatBRLCompact(totalRealGrupo)}
                              </span>
                            )
                            break
                          case 'fee_amount':
                            val =
                              nscoGrupo && nscoGrupo.fee > 0 ? (
                                <span className="text-xs font-mono font-semibold text-purple-600">
                                  {formatBRLCompact(nscoGrupo.fee)}
                                </span>
                              ) : (
                                '-'
                              )
                            break
                          case 'imposto_amount':
                            val =
                              nscoGrupo && nscoGrupo.imposto > 0 ? (
                                <span className="text-xs font-mono font-semibold text-purple-600">
                                  {formatBRLCompact(nscoGrupo.imposto)}
                                </span>
                              ) : (
                                '-'
                              )
                            break
                          case 'valor_final':
                            val =
                              nscoGrupo && nscoGrupo.valorFinal > 0 ? (
                                <span className="text-xs font-mono font-semibold text-purple-700">
                                  {formatBRLCompact(nscoGrupo.valorFinal)}
                                </span>
                              ) : (
                                '-'
                              )
                            break
                        }

                        return (
                          <td
                            key={colId}
                            className={`px-1 py-1.5 text-right ${groupBg} ${border}`}
                            style={{ width: w, minWidth: 40 }}
                          >
                            {val}
                          </td>
                        )
                      })}
                    </tr>
                  </tbody>
                )
              })}

              {/* Grand Total */}
              <tfoot>
                <tr className="bg-slate-100 border-t-2 border-slate-300 font-semibold">
                  {columnOrder.map((colId, idx) => {
                    const col = colMap.get(colId)
                    const w = colWidths[colId] ?? col?.defaultWidth
                    const lastInGrp = isLastInGroup(colId, columnOrder, colMap)
                    const footerBg = col ? GROUP_FOOTER_BG[col.group] : ''
                    const border = lastInGrp && col ? GROUP_BORDER[col.group] : ''

                    if (idx === 0) {
                      return (
                        <td key={colId} className="px-3 py-2" style={{ width: w }}>
                          <span className="text-xs font-bold text-slate-700">TOTAL GERAL</span>
                        </td>
                      )
                    }

                    let val: React.ReactNode = ''
                    switch (colId) {
                      case 'total_orcado':
                        val = (
                          <span className="text-xs font-mono font-bold text-blue-700">
                            {formatBRLCompact(totalGeralOrcado)}
                          </span>
                        )
                        break
                      case 'total_realizado':
                        val = (
                          <span
                            className={`text-xs font-mono font-bold ${
                              totalGeralRealizado > totalGeralOrcado && totalGeralOrcado > 0
                                ? 'text-red-600'
                                : 'text-emerald-700'
                            }`}
                          >
                            {formatBRLCompact(totalGeralRealizado)}
                          </span>
                        )
                        break
                      case 'fee_amount':
                        val =
                          nscoTotais && nscoTotais.fee > 0 ? (
                            <span className="text-xs font-mono font-bold text-purple-600">
                              {formatBRLCompact(nscoTotais.fee)}
                            </span>
                          ) : (
                            ''
                          )
                        break
                      case 'imposto_amount':
                        val =
                          nscoTotais && nscoTotais.imposto > 0 ? (
                            <span className="text-xs font-mono font-bold text-purple-600">
                              {formatBRLCompact(nscoTotais.imposto)}
                            </span>
                          ) : (
                            ''
                          )
                        break
                      case 'valor_final':
                        val =
                          nscoTotais && nscoTotais.valorFinal > 0 ? (
                            <span className="text-xs font-mono font-bold text-purple-700">
                              {formatBRLCompact(nscoTotais.valorFinal)}
                            </span>
                          ) : (
                            ''
                          )
                        break
                    }

                    return (
                      <td
                        key={colId}
                        className={`px-1 py-2 text-right ${footerBg} ${border}`}
                        style={{ width: w, minWidth: 40 }}
                      >
                        {val}
                      </td>
                    )
                  })}
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Rodapé */}
        <p className="mt-4 text-center text-xs text-slate-400 print:mt-8">
          Orcamento gerado pelo ERP naSala • {new Date().toLocaleDateString('pt-BR')}
        </p>
      </div>
    </div>
  )
}
