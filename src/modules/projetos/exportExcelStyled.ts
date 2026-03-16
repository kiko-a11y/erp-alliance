/**
 * Export Excel estilizado — replica visual da planilha do sistema
 * Usa exceljs para cores, bordas, merge e formatação condicional
 */

import ExcelJS from 'exceljs'
import { saveAs } from 'file-saver'
import type { ProjetoItemOrcamento, ProjetoData, Projeto } from '@/types'
import { calcTotal, type PagosMap } from './useOrcamento'
import { calcNsco, isNscoBu, FORMA_FATURAMENTO_LABELS } from './nscoCalc'
import { formatDate } from '@/lib/formatters'

// ── Cores hex dos grupos (espelhando GRUPO_COLORS do sistema) ──

const GRUPO_HEX = [
  { bg: '8B5CF6', light: 'F5F3FF' },  // purple
  { bg: '3B82F6', light: 'EFF6FF' },  // blue
  { bg: '10B981', light: 'ECFDF5' },  // emerald
  { bg: 'F59E0B', light: 'FFFBEB' },  // amber
  { bg: 'EF4444', light: 'FEF2F2' },  // red
  { bg: 'EC4899', light: 'FDF2F8' },  // pink
  { bg: '06B6D4', light: 'ECFEFF' },  // cyan
  { bg: 'F97316', light: 'FFF7ED' },  // orange
  { bg: '14B8A6', light: 'F0FDFA' },  // teal
  { bg: '6366F1', light: 'EEF2FF' },  // indigo
  { bg: '65A30D', light: 'F7FEE7' },  // lime
]

// Cores dos blocos de colunas
const BLOCK_COLORS = {
  orcado: { header: 'DBEAFE', cell: 'EFF6FF', border: '93C5FD', text: '1D4ED8' },       // blue
  faturamento: { header: 'EDE9FE', cell: 'F5F3FF', border: 'C4B5FD', text: '7C3AED' },  // purple
  realizado: { header: 'D1FAE5', cell: 'ECFDF5', border: '6EE7B7', text: '047857' },     // emerald
  pagamento: { header: 'FEF3C7', cell: 'FFFBEB', border: 'FCD34D', text: 'B45309' },     // amber
}

// ── Interface ──

interface ExportOptions {
  projeto: Projeto
  grupos: Array<{ id: string; numero: number; nome: string }>
  itens: ProjetoItemOrcamento[]
  pagosMap: PagosMap
  multiplasDatas: boolean
  dataInicio?: string
  projetoDatas: ProjetoData[]
}

// ── Helpers ──

function brl(centavos: number): number {
  return centavos / 100
}

function thinBorder(): Partial<ExcelJS.Borders> {
  return {
    top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  }
}

// ── Export principal ──

export async function exportStyledExcel(opts: ExportOptions) {
  const { projeto, grupos, itens, pagosMap, multiplasDatas, dataInicio, projetoDatas } = opts
  const isNsco = isNscoBu(projeto.business_units?.tipo_bu)

  const wb = new ExcelJS.Workbook()
  wb.creator = 'ERP naSala'
  wb.created = new Date()

  const ws = wb.addWorksheet('Orcamento', {
    views: [{ state: 'frozen', ySplit: 4, xSplit: 0 }],
  })

  // ── Definir colunas ──

  type ColDef = {
    key: string
    header: string
    width: number
    block?: 'info' | 'orcado' | 'faturamento' | 'realizado' | 'pagamento' | 'extra'
    numFmt?: string
    align?: 'left' | 'center' | 'right'
  }

  const cols: ColDef[] = [
    { key: 'grupo', header: 'Grupo', width: 28, block: 'info', align: 'left' },
    { key: 'subgrupo', header: 'Subgrupo', width: 18, block: 'info', align: 'left' },
  ]

  // Data só para não-nSco
  if (!isNsco) {
    cols.push({ key: 'data', header: 'Data', width: 12, block: 'info', align: 'center' })
  }

  cols.push(
    { key: 'responsavel', header: 'Responsavel', width: 16, block: 'info', align: 'left' },
    { key: 'fornecedor', header: 'Fornecedor', width: 22, block: 'info', align: 'left' },
    { key: 'descricao', header: 'Descricao', width: 22, block: 'info', align: 'left' },
    { key: 'qtd_orc', header: 'Qtd', width: 7, block: 'orcado', align: 'center' },
    { key: 'dias_orc', header: 'Dias', width: 7, block: 'orcado', align: 'center' },
    { key: 'vunit_orc', header: 'V.Unit', width: 13, block: 'orcado', numFmt: '#,##0.00', align: 'right' },
    { key: 'total_orc', header: 'Total', width: 14, block: 'orcado', numFmt: '#,##0.00', align: 'right' },
  )

  // Faturamento nSco
  if (isNsco) {
    cols.push(
      { key: 'forma_fat', header: 'Forma Fat.', width: 18, block: 'faturamento', align: 'center' },
      { key: 'fee', header: 'Honorarios', width: 13, block: 'faturamento', numFmt: '#,##0.00', align: 'right' },
      { key: 'enc_imp', header: 'Enc/Impostos', width: 13, block: 'faturamento', numFmt: '#,##0.00', align: 'right' },
      { key: 'valor_final', header: 'Valor Final', width: 14, block: 'faturamento', numFmt: '#,##0.00', align: 'right' },
    )
  }

  cols.push(
    { key: 'qtd_real', header: 'Qtd', width: 7, block: 'realizado', align: 'center' },
    { key: 'dias_real', header: 'Dias', width: 7, block: 'realizado', align: 'center' },
    { key: 'vunit_real', header: 'V.Unit', width: 13, block: 'realizado', numFmt: '#,##0.00', align: 'right' },
    { key: 'total_real', header: 'Total', width: 14, block: 'realizado', numFmt: '#,##0.00', align: 'right' },
    { key: 'pago', header: 'Pago', width: 14, block: 'pagamento', numFmt: '#,##0.00', align: 'right' },
    { key: 'falta', header: 'Falta', width: 14, block: 'pagamento', numFmt: '#,##0.00', align: 'right' },
  )

  // Saving removido do export — informação sigilosa

  cols.push(
    { key: 'obs', header: 'Obs', width: 24, block: 'extra', align: 'left' },
    { key: 'status', header: 'Status', width: 11, block: 'extra', align: 'center' },
  )

  // Configurar colunas no worksheet
  ws.columns = cols.map((c) => ({
    key: c.key,
    width: c.width,
  }))

  // ── Linha 1: Título do projeto ──

  const titleRow = ws.addRow([`Orcamento — ${projeto.nome}`])
  ws.mergeCells(1, 1, 1, cols.length)
  const titleCell = titleRow.getCell(1)
  titleCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FF1E293B' } }
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } }
  titleCell.alignment = { vertical: 'middle', horizontal: 'left' }
  titleRow.height = 28

  // ── Linha 2: Info do projeto ──

  let infoText = `${projeto.clientes?.razao_social || 'Cliente Interno'} • ${projeto.business_units?.nome}`
  if (isNsco) {
    infoText += ` • Fee ${projeto.fee_percentual ?? 0}% • Impostos ${projeto.imposto_percentual ?? 0}%`
  }
  const infoRow = ws.addRow([infoText])
  ws.mergeCells(2, 1, 2, cols.length)
  const infoCell = infoRow.getCell(1)
  infoCell.font = { name: 'Calibri', size: 10, color: { argb: 'FF64748B' } }
  infoCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } }
  infoRow.height = 20

  // ── Linha 3: Headers de blocos (ORCADO, FATURAMENTO, REALIZADO, PAGAMENTO) ──

  const blockHeaderRow = ws.addRow([])
  blockHeaderRow.height = 18

  // Calcular spans dos blocos
  const blocks: Array<{ block: string; start: number; end: number }> = []
  let currentBlock = cols[0].block
  let blockStart = 1

  for (let i = 0; i < cols.length; i++) {
    if (cols[i].block !== currentBlock) {
      blocks.push({ block: currentBlock!, start: blockStart, end: i })
      currentBlock = cols[i].block
      blockStart = i + 1
    }
  }
  blocks.push({ block: currentBlock!, start: blockStart, end: cols.length })

  const blockLabels: Record<string, string> = {
    info: '',
    orcado: 'ORCADO',
    faturamento: 'FATURAMENTO',
    realizado: 'REALIZADO / CONTRATADO',
    pagamento: 'PAGAMENTO',
    extra: '',
  }

  for (const b of blocks) {
    if (b.end - b.start + 1 > 0) {
      ws.mergeCells(3, b.start, 3, b.end)
    }
    const cell = blockHeaderRow.getCell(b.start)
    const label = blockLabels[b.block] || ''
    cell.value = label
    cell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: 'FF' + (BLOCK_COLORS[b.block as keyof typeof BLOCK_COLORS]?.text || '475569') } }
    cell.alignment = { horizontal: 'center', vertical: 'middle' }
    if (BLOCK_COLORS[b.block as keyof typeof BLOCK_COLORS]) {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + BLOCK_COLORS[b.block as keyof typeof BLOCK_COLORS].header } }
    }
  }

  // ── Linha 4: Headers de colunas ──

  const headerRow = ws.addRow(cols.map((c) => c.header))
  headerRow.height = 22

  for (let i = 0; i < cols.length; i++) {
    const cell = headerRow.getCell(i + 1)
    const blockColor = BLOCK_COLORS[cols[i].block as keyof typeof BLOCK_COLORS]
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF475569' } }
    cell.alignment = { horizontal: cols[i].align || 'left', vertical: 'middle' }
    cell.border = {
      bottom: { style: 'medium', color: { argb: 'FF94A3B8' } },
      top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    }
    if (blockColor) {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + blockColor.header } }
    } else {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } }
    }
  }

  // ── Dados por grupo ──

  let grandTotalOrc = 0
  let grandTotalReal = 0
  let grandTotalPago = 0
  let grandFee = 0
  let grandImp = 0
  let grandVF = 0
  let grandCustoInterno = 0
  let grandCustoReal = 0

  for (let gIdx = 0; gIdx < grupos.length; gIdx++) {
    const grupo = grupos[gIdx]
    const grupoItens = itens.filter((i) => i.grupo_id === grupo.id)
    if (grupoItens.length === 0) continue

    const color = GRUPO_HEX[gIdx % GRUPO_HEX.length]

    // ── Header do grupo (merge) ──
    const grupoRow = ws.addRow([])
    const rowNum = grupoRow.number
    ws.mergeCells(rowNum, 1, rowNum, cols.length)
    const grupoCell = grupoRow.getCell(1)
    grupoCell.value = `${grupo.numero} - ${grupo.nome}  (${grupoItens.length} ${grupoItens.length === 1 ? 'item' : 'itens'})`
    grupoCell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } }
    grupoCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + color.bg } }
    grupoCell.alignment = { vertical: 'middle', horizontal: 'left' }
    grupoRow.height = 24

    // ── Itens ──
    let grupoTotalOrc = 0
    let grupoTotalReal = 0
    let grupoTotalPago = 0
    let grupoFee = 0
    let grupoImp = 0
    let grupoVF = 0

    for (let itemIdx = 0; itemIdx < grupoItens.length; itemIdx++) {
      const item = grupoItens[itemIdx]
      const totalOrc = calcTotal(item.qtd_orcado, item.dias_orcado, item.valor_unitario_orcado)
      const totalReal = calcTotal(item.qtd_realizado, item.dias_realizado, item.valor_unitario_realizado)
      const totalPago = pagosMap.get(item.id) ?? 0
      const faltaPagar = Math.max(totalReal - totalPago, 0)

      // Marcar item interno
      const isInterno = item.fornecedores?.is_interno === true

      grupoTotalOrc += totalOrc
      grupoTotalReal += totalReal
      grupoTotalPago += totalPago

      // Margem interna
      if (isInterno) {
        const valorCobrado = totalReal > 0 ? totalReal : totalOrc
        grandCustoInterno += valorCobrado
        grandCustoReal += totalPago
      }

      // nSco cálculos
      let nscoFee = 0, nscoImp = 0, nscoVF = 0
      let formaLabel = ''
      if (isNsco && item.forma_faturamento) {
        const r = calcNsco({
          valorTotal: totalOrc,
          formaFaturamento: item.forma_faturamento,
          feePercentual: projeto.fee_percentual || 0,
          impostoPercentual: projeto.imposto_percentual || 0,
        })
        nscoFee = r.feeAmount
        nscoImp = r.impostoAmount
        nscoVF = r.valorFinal
        grupoFee += nscoFee
        grupoImp += nscoImp
        grupoVF += nscoVF
        formaLabel = FORMA_FATURAMENTO_LABELS[item.forma_faturamento as keyof typeof FORMA_FATURAMENTO_LABELS] || ''
      }

      const dataDisplay = multiplasDatas
        ? item.projeto_data_id
          ? formatDate(projetoDatas.find((d) => d.id === item.projeto_data_id)?.data ?? '')
          : 'Custo Fixo'
        : formatDate(dataInicio ?? '')

      const statusLabel =
        item.status_item === 'fechado' ? 'Fechado' :
        item.status_item === 'cancelado' ? 'Cancelado' : 'Orcando'

      // Montar row data
      const rowData: Record<string, string | number> = {
        grupo: '',
        subgrupo: item.projeto_subgrupos?.nome || '',
        responsavel: item.responsavel?.nome || '',
        fornecedor: (item.fornecedores?.razao_social || '') + (isInterno ? ' [INT]' : ''),
        descricao: item.descricao || '',
        qtd_orc: item.qtd_orcado || 0,
        dias_orc: item.dias_orcado || 0,
        vunit_orc: brl(item.valor_unitario_orcado),
        total_orc: brl(totalOrc),
        qtd_real: item.qtd_realizado || 0,
        dias_real: item.dias_realizado || 0,
        vunit_real: brl(item.valor_unitario_realizado),
        total_real: brl(totalReal),
        pago: brl(totalPago),
        falta: brl(faltaPagar),
        obs: item.observacao || '',
        status: statusLabel,
      }

      if (!isNsco) {
        rowData.data = dataDisplay
      }

      if (isNsco) {
        rowData.forma_fat = formaLabel
        rowData.fee = brl(nscoFee)
        rowData.enc_imp = brl(nscoImp)
        rowData.valor_final = brl(nscoVF)
      }

      const dataRow = ws.addRow(cols.map((c) => rowData[c.key] ?? ''))
      dataRow.height = 20
      const rowNum = dataRow.number

      // Adicionar fórmulas nas colunas calculadas
      const colIndex = (key: string) => cols.findIndex(c => c.key === key) + 1
      const colLetter = (idx: number) => String.fromCharCode(64 + idx)

      // Total Orçado = Qtd × Dias × V.Unit / 100
      const qtdOrcIdx = colIndex('qtd_orc')
      const diasOrcIdx = colIndex('dias_orc')
      const vunitOrcIdx = colIndex('vunit_orc')
      const totalOrcIdx = colIndex('total_orc')
      if (qtdOrcIdx > 0 && diasOrcIdx > 0 && vunitOrcIdx > 0 && totalOrcIdx > 0) {
        dataRow.getCell(totalOrcIdx).value = {
          formula: `${colLetter(qtdOrcIdx)}${rowNum}*${colLetter(diasOrcIdx)}${rowNum}*${colLetter(vunitOrcIdx)}${rowNum}`,
          result: brl(totalOrc),
        } as any
      }

      // Total Realizado = Qtd × Dias × V.Unit / 100
      const qtdRealIdx = colIndex('qtd_real')
      const diasRealIdx = colIndex('dias_real')
      const vunitRealIdx = colIndex('vunit_real')
      const totalRealIdx = colIndex('total_real')
      if (qtdRealIdx > 0 && diasRealIdx > 0 && vunitRealIdx > 0 && totalRealIdx > 0) {
        dataRow.getCell(totalRealIdx).value = {
          formula: `${colLetter(qtdRealIdx)}${rowNum}*${colLetter(diasRealIdx)}${rowNum}*${colLetter(vunitRealIdx)}${rowNum}`,
          result: brl(totalReal),
        } as any
      }

      // Falta = Total Realizado - Pago
      const pagoIdx = colIndex('pago')
      const faltaIdx = colIndex('falta')
      if (totalRealIdx > 0 && pagoIdx > 0 && faltaIdx > 0) {
        dataRow.getCell(faltaIdx).value = {
          formula: `MAX(${colLetter(totalRealIdx)}${rowNum}-${colLetter(pagoIdx)}${rowNum},0)`,
          result: brl(faltaPagar),
        } as any
      }

      // Estilizar células
      const isEven = itemIdx % 2 === 0
      for (let ci = 0; ci < cols.length; ci++) {
        const cell = dataRow.getCell(ci + 1)
        const col = cols[ci]
        const blockColor = BLOCK_COLORS[col.block as keyof typeof BLOCK_COLORS]

        // Formato numérico
        if (col.numFmt) cell.numFmt = col.numFmt

        // Alinhamento
        cell.alignment = { horizontal: col.align || 'left', vertical: 'middle' }

        // Fonte
        cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF334155' } }

        // Background alternado
        if (blockColor) {
          cell.fill = {
            type: 'pattern', pattern: 'solid',
            fgColor: { argb: isEven ? ('FF' + blockColor.cell) : 'FFFFFFFF' },
          }
        } else {
          cell.fill = {
            type: 'pattern', pattern: 'solid',
            fgColor: { argb: isEven ? 'FFF8FAFC' : 'FFFFFFFF' },
          }
        }

        cell.border = thinBorder()

        // Destaque para valores negativos / alertas
        if (col.key === 'total_real' && totalReal > totalOrc && totalOrc > 0) {
          cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFDC2626' } }
        }
        if (col.key === 'falta' && faltaPagar > 0) {
          cell.font = { name: 'Calibri', size: 10, color: { argb: 'FFEA580C' } }
        }
        if (col.key === 'status') {
          if (statusLabel === 'Fechado') {
            cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF16A34A' } }
          } else if (statusLabel === 'Cancelado') {
            cell.font = { name: 'Calibri', size: 10, color: { argb: 'FFDC2626' } }
          }
        }
        // nSco purple para fee/imposto/valor_final
        if (blockColor && col.block === 'faturamento') {
          cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF' + blockColor.text } }
        }
      }
    }

    // ── Subtotal do grupo ──
    grandTotalOrc += grupoTotalOrc
    grandTotalReal += grupoTotalReal
    grandTotalPago += grupoTotalPago
    grandFee += grupoFee
    grandImp += grupoImp
    grandVF += grupoVF

    const subData: Record<string, string | number> = {
      grupo: '',
      subgrupo: 'Subtotal',
      total_orc: brl(grupoTotalOrc),
      total_real: brl(grupoTotalReal),
      pago: brl(grupoTotalPago),
      falta: brl(Math.max(grupoTotalReal - grupoTotalPago, 0)),
    }
    if (isNsco) {
      subData.fee = brl(grupoFee)
      subData.enc_imp = brl(grupoImp)
      subData.valor_final = brl(grupoVF)
    }

    const subRow = ws.addRow(cols.map((c) => subData[c.key] ?? ''))
    subRow.height = 20
    for (let ci = 0; ci < cols.length; ci++) {
      const cell = subRow.getCell(ci + 1)
      const col = cols[ci]
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF334155' } }
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + color.light } }
      cell.alignment = { horizontal: col.align || 'left', vertical: 'middle' }
      if (col.numFmt) cell.numFmt = col.numFmt
      cell.border = {
        top: { style: 'thin', color: { argb: 'FF' + color.bg } },
        bottom: { style: 'medium', color: { argb: 'FF' + color.bg } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      }
    }
  }

  // ── Grand Total ──

  const totalData: Record<string, string | number> = {
    grupo: '',
    subgrupo: 'TOTAL GERAL',
    total_orc: brl(grandTotalOrc),
    total_real: brl(grandTotalReal),
    pago: brl(grandTotalPago),
    falta: brl(Math.max(grandTotalReal - grandTotalPago, 0)),
  }
  if (isNsco) {
    totalData.fee = brl(grandFee)
    totalData.enc_imp = brl(grandImp)
    totalData.valor_final = brl(grandVF)
  }

  // Linha vazia de espaçamento
  ws.addRow([])

  const totalRow = ws.addRow(cols.map((c) => totalData[c.key] ?? ''))
  totalRow.height = 26
  for (let ci = 0; ci < cols.length; ci++) {
    const cell = totalRow.getCell(ci + 1)
    const col = cols[ci]
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF1E293B' } }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } }
    cell.alignment = { horizontal: col.align || 'left', vertical: 'middle' }
    if (col.numFmt) cell.numFmt = col.numFmt
    cell.border = {
      top: { style: 'medium', color: { argb: 'FF94A3B8' } },
      bottom: { style: 'medium', color: { argb: 'FF94A3B8' } },
      left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    }

    // Cores especiais no total geral
    if (col.key === 'total_orc') {
      cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF1D4ED8' } }
    }
    if (col.key === 'total_real') {
      const alertColor = grandTotalReal > grandTotalOrc && grandTotalOrc > 0 ? 'FFDC2626' : 'FF047857'
      cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: alertColor } }
    }
    if (col.key === 'pago') {
      cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFB45309' } }
    }
    if (col.block === 'faturamento') {
      cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF7C3AED' } }
    }
  }

  // ── Margem Interna (se houver custos internos) ──
  if (grandCustoInterno > 0) {
    ws.addRow([])

    const tealBg = 'FF0D9488'    // teal-600
    const tealLight = 'FFCCFBF1' // teal-50
    const tealText = 'FF115E59'  // teal-800

    // Header da seção
    const miHeaderRow = ws.addRow(['', 'MARGEM INTERNA'])
    miHeaderRow.height = 24
    ws.mergeCells(miHeaderRow.number, 2, miHeaderRow.number, cols.length)
    const miHeaderCell = miHeaderRow.getCell(2)
    miHeaderCell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } }
    miHeaderCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: tealBg } }
    miHeaderCell.alignment = { horizontal: 'left', vertical: 'middle' }
    miHeaderCell.border = {
      top: { style: 'medium', color: { argb: tealBg } },
      bottom: { style: 'medium', color: { argb: tealBg } },
    }
    // Preencher a célula 1 também
    miHeaderRow.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: tealBg } }
    miHeaderRow.getCell(1).border = miHeaderCell.border

    // Linha: Custos Internos (cobrado do cliente)
    const miRow1 = ws.addRow(['', 'Custos Internos (cobrado)', '', '', brl(grandCustoInterno)])
    miRow1.height = 20
    for (let ci = 1; ci <= cols.length; ci++) {
      const cell = miRow1.getCell(ci)
      cell.font = { name: 'Calibri', size: 10, color: { argb: tealText } }
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: tealLight } }
      cell.alignment = { vertical: 'middle' }
      cell.border = {
        bottom: { style: 'thin', color: { argb: 'FF99F6E4' } },
        left: { style: 'thin', color: { argb: 'FF99F6E4' } },
        right: { style: 'thin', color: { argb: 'FF99F6E4' } },
      }
    }
    miRow1.getCell(2).font = { name: 'Calibri', size: 10, bold: true, color: { argb: tealText } }
    miRow1.getCell(5).alignment = { horizontal: 'right', vertical: 'middle' }
    miRow1.getCell(5).numFmt = '#,##0.00'

    // Linha: (-) Custos Reais
    const miRow2 = ws.addRow(['', '(-) Custos Reais', '', '', brl(grandCustoReal)])
    miRow2.height = 20
    for (let ci = 1; ci <= cols.length; ci++) {
      const cell = miRow2.getCell(ci)
      cell.font = { name: 'Calibri', size: 10, color: { argb: tealText } }
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: tealLight } }
      cell.alignment = { vertical: 'middle' }
      cell.border = {
        bottom: { style: 'thin', color: { argb: 'FF99F6E4' } },
        left: { style: 'thin', color: { argb: 'FF99F6E4' } },
        right: { style: 'thin', color: { argb: 'FF99F6E4' } },
      }
    }
    miRow2.getCell(2).font = { name: 'Calibri', size: 10, bold: true, color: { argb: tealText } }
    miRow2.getCell(5).alignment = { horizontal: 'right', vertical: 'middle' }
    miRow2.getCell(5).numFmt = '#,##0.00'
    miRow2.getCell(5).font = { name: 'Calibri', size: 10, color: { argb: 'FFDC2626' } } // vermelho para custo

    // Linha: = Margem Interna (X%)
    const margemInterna = grandCustoInterno - grandCustoReal
    const margemPct = grandCustoInterno > 0 ? ((margemInterna / grandCustoInterno) * 100).toFixed(1) : '0.0'
    const miRow3 = ws.addRow(['', `= Margem Interna (${margemPct}%)`, '', '', brl(margemInterna)])
    miRow3.height = 24
    for (let ci = 1; ci <= cols.length; ci++) {
      const cell = miRow3.getCell(ci)
      cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } }
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: tealBg } }
      cell.alignment = { vertical: 'middle' }
      cell.border = {
        top: { style: 'medium', color: { argb: tealBg } },
        bottom: { style: 'medium', color: { argb: tealBg } },
        left: { style: 'thin', color: { argb: tealBg } },
        right: { style: 'thin', color: { argb: tealBg } },
      }
    }
    miRow3.getCell(5).alignment = { horizontal: 'right', vertical: 'middle' }
    miRow3.getCell(5).numFmt = '#,##0.00'
  }

  // ── Rodapé ──
  ws.addRow([])
  const footerRow = ws.addRow([`Gerado pelo ERP naSala em ${new Date().toLocaleDateString('pt-BR')} as ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`])
  ws.mergeCells(footerRow.number, 1, footerRow.number, cols.length)
  footerRow.getCell(1).font = { name: 'Calibri', size: 9, italic: true, color: { argb: 'FF94A3B8' } }

  // ── Gerar e baixar ──

  const buffer = await wb.xlsx.writeBuffer()
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  saveAs(blob, `Orcamento_${projeto.nome.replace(/\s/g, '_')}.xlsx`)
}
