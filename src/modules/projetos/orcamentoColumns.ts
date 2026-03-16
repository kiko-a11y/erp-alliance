// Definicoes de colunas da planilha de orcamento
// Usado por OrcamentoPage, OrcamentoRow e GrupoSection

export type ColumnGroup = 'info' | 'orcado' | 'realizado' | 'pagamento' | 'extra'

export interface OrcColumnDef {
  id: string
  label: string
  group: ColumnGroup
  defaultWidth: number
  align: 'left' | 'right' | 'center'
}

// ── Colunas base (BUs nao-nSco) ──

export const ORCAMENTO_COLUMNS: OrcColumnDef[] = [
  { id: 'subgrupo', label: 'Subgrupo', group: 'info', defaultWidth: 130, align: 'left' },
  { id: 'data_evento', label: 'Data', group: 'info', defaultWidth: 110, align: 'center' },
  { id: 'responsavel', label: 'Responsavel', group: 'info', defaultWidth: 110, align: 'left' },
  { id: 'fornecedor', label: 'Fornecedor', group: 'info', defaultWidth: 150, align: 'left' },
  { id: 'descricao', label: 'Descricao', group: 'info', defaultWidth: 140, align: 'left' },
  { id: 'qtd_orcado', label: 'Qtd', group: 'orcado', defaultWidth: 60, align: 'center' },
  { id: 'dias_orcado', label: 'Dias', group: 'orcado', defaultWidth: 60, align: 'center' },
  { id: 'vunit_orcado', label: 'V.Unit', group: 'orcado', defaultWidth: 100, align: 'center' },
  { id: 'total_orcado', label: 'Total', group: 'orcado', defaultWidth: 110, align: 'right' },
  { id: 'qtd_realizado', label: 'Qtd', group: 'realizado', defaultWidth: 60, align: 'center' },
  { id: 'dias_realizado', label: 'Dias', group: 'realizado', defaultWidth: 60, align: 'center' },
  { id: 'vunit_realizado', label: 'V.Unit', group: 'realizado', defaultWidth: 100, align: 'center' },
  { id: 'total_realizado', label: 'Total', group: 'realizado', defaultWidth: 110, align: 'right' },
  { id: 'pago', label: 'Pago', group: 'pagamento', defaultWidth: 110, align: 'right' },
  { id: 'falta', label: 'Falta', group: 'pagamento', defaultWidth: 110, align: 'right' },
  { id: 'projeto_lei', label: 'Proj. Lei', group: 'extra', defaultWidth: 120, align: 'left' },
  { id: 'lei_incentivo', label: 'Lei Inc.', group: 'extra', defaultWidth: 100, align: 'center' },
  { id: 'observacao', label: 'Obs', group: 'extra', defaultWidth: 120, align: 'left' },
  { id: 'status', label: 'Status', group: 'extra', defaultWidth: 90, align: 'center' },
  { id: 'acoes', label: 'Acoes', group: 'extra', defaultWidth: 72, align: 'center' },
]

// ── Colunas nSco (estrutura propria) ──
// Info + Forma Fat. → Orcado (qtd,dias,vunit,total,imposto,fee,total_final) → Contratado (idem) → Pagamento → Extra

export const NSCO_COLUMNS: OrcColumnDef[] = [
  // Info
  { id: 'subgrupo', label: 'Subgrupo', group: 'info', defaultWidth: 130, align: 'left' },
  { id: 'responsavel', label: 'Responsavel', group: 'info', defaultWidth: 110, align: 'left' },
  { id: 'fornecedor', label: 'Fornecedor', group: 'info', defaultWidth: 150, align: 'left' },
  { id: 'descricao', label: 'Descricao', group: 'info', defaultWidth: 140, align: 'left' },
  { id: 'forma_faturamento', label: 'Forma Fat.', group: 'info', defaultWidth: 130, align: 'center' },
  // Orcado
  { id: 'qtd_orcado', label: 'Qtd', group: 'orcado', defaultWidth: 55, align: 'center' },
  { id: 'dias_orcado', label: 'Dias', group: 'orcado', defaultWidth: 55, align: 'center' },
  { id: 'vunit_orcado', label: 'V.Unit', group: 'orcado', defaultWidth: 95, align: 'center' },
  { id: 'total_orcado', label: 'Total', group: 'orcado', defaultWidth: 100, align: 'right' },
  { id: 'imposto_orcado', label: 'Imposto', group: 'orcado', defaultWidth: 90, align: 'right' },
  { id: 'fee_orcado', label: 'Fee', group: 'orcado', defaultWidth: 90, align: 'right' },
  { id: 'total_final_orcado', label: 'Total Final', group: 'orcado', defaultWidth: 105, align: 'right' },
  // Contratado / Realizado
  { id: 'qtd_realizado', label: 'Qtd', group: 'realizado', defaultWidth: 55, align: 'center' },
  { id: 'dias_realizado', label: 'Dias', group: 'realizado', defaultWidth: 55, align: 'center' },
  { id: 'vunit_realizado', label: 'V.Unit', group: 'realizado', defaultWidth: 95, align: 'center' },
  { id: 'total_realizado', label: 'Total', group: 'realizado', defaultWidth: 100, align: 'right' },
  { id: 'imposto_realizado', label: 'Imposto', group: 'realizado', defaultWidth: 90, align: 'right' },
  { id: 'fee_realizado', label: 'Fee', group: 'realizado', defaultWidth: 90, align: 'right' },
  { id: 'total_final_realizado', label: 'Total Final', group: 'realizado', defaultWidth: 105, align: 'right' },
  // Pagamento
  { id: 'pago', label: 'Pago', group: 'pagamento', defaultWidth: 100, align: 'right' },
  { id: 'falta', label: 'Falta', group: 'pagamento', defaultWidth: 100, align: 'right' },
  // Extra
  { id: 'saving', label: 'Saving', group: 'extra', defaultWidth: 100, align: 'right' },
  { id: 'observacao', label: 'Obs', group: 'extra', defaultWidth: 120, align: 'left' },
  { id: 'status', label: 'Status', group: 'extra', defaultWidth: 90, align: 'center' },
  { id: 'acoes', label: 'Acoes', group: 'extra', defaultWidth: 72, align: 'center' },
]

// ── Função para montar colunas por BU ──

export function getColumnsForBU(tipoBu?: string | null): OrcColumnDef[] {
  if (tipoBu === 'nsco') return NSCO_COLUMNS
  return ORCAMENTO_COLUMNS
}

// ── Maps e defaults ──

export function buildColumnMap(columns: OrcColumnDef[]): Map<string, OrcColumnDef> {
  return new Map(columns.map((c) => [c.id, c]))
}

export const COLUMN_MAP = buildColumnMap(ORCAMENTO_COLUMNS)
export const DEFAULT_COLUMN_ORDER = ORCAMENTO_COLUMNS.map((c) => c.id)

// ── Estilos de grupo ──

export const GROUP_LABELS: Record<string, string> = {
  info: '',
  orcado: 'Orcado',
  realizado: 'Contratado',
  pagamento: 'Pagamento',
  extra: '',
}

export const GROUP_HEADER_BG: Record<string, string> = {
  info: 'bg-slate-50',
  orcado: 'bg-blue-50/50',
  realizado: 'bg-emerald-50/50',
  pagamento: 'bg-amber-50/50',
  extra: '',
}

export const GROUP_HEADER_TEXT: Record<string, string> = {
  info: 'text-slate-500',
  orcado: 'text-blue-600',
  realizado: 'text-emerald-600',
  pagamento: 'text-amber-600',
  extra: 'text-slate-500',
}

export const GROUP_CELL_BG: Record<string, string> = {
  info: '',
  orcado: 'bg-blue-50/30',
  realizado: 'bg-emerald-50/30',
  pagamento: 'bg-amber-50/30',
  extra: '',
}

export const GROUP_FOOTER_BG: Record<string, string> = {
  info: 'bg-slate-100',
  orcado: 'bg-blue-50/40',
  realizado: 'bg-emerald-50/40',
  pagamento: 'bg-amber-50/40',
  extra: '',
}

export const GROUP_BORDER: Record<string, string> = {
  info: '',
  orcado: 'border-r border-blue-100',
  realizado: 'border-r border-emerald-100',
  pagamento: 'border-r border-amber-100',
  extra: '',
}

// ── Helpers ──

export function computeGroupSpans(order: string[], colMap: Map<string, OrcColumnDef>): Array<{ group: string; span: number }> {
  const spans: Array<{ group: string; span: number }> = []
  for (const colId of order) {
    const col = colMap.get(colId)
    const group = col?.group || 'extra'
    if (spans.length > 0 && spans[spans.length - 1].group === group) {
      spans[spans.length - 1].span++
    } else {
      spans.push({ group, span: 1 })
    }
  }
  return spans
}

export function isLastInGroup(colId: string, order: string[], colMap: Map<string, OrcColumnDef>): boolean {
  const idx = order.indexOf(colId)
  if (idx === order.length - 1) return true
  const nextCol = colMap.get(order[idx + 1])
  const thisCol = colMap.get(colId)
  return thisCol?.group !== nextCol?.group
}

// ── LocalStorage ──
// Usa key diferente por tipo de BU para não misturar ordens
// Versão 2: forçar reset quando colunas mudam drasticamente

function lsOrderKey(tipoBu?: string | null): string {
  return tipoBu === 'nsco' ? 'orcamento-col-order-nsco-v2' : 'orcamento-col-order-v2'
}

function lsWidthsKey(tipoBu?: string | null): string {
  return tipoBu === 'nsco' ? 'orcamento-col-widths-nsco-v2' : 'orcamento-col-widths-v2'
}

export function loadColumnOrder(columns: OrcColumnDef[], tipoBu?: string | null): string[] {
  const allIds = columns.map((c) => c.id)
  const colMap = buildColumnMap(columns)
  try {
    const saved = localStorage.getItem(lsOrderKey(tipoBu))
    if (saved) {
      const parsed = JSON.parse(saved)
      if (Array.isArray(parsed)) {
        const valid = parsed.filter((id: string) => colMap.has(id))
        const missing = allIds.filter((id) => !valid.includes(id))
        // Se tem colunas faltando, o set mudou — usar ordem padrão
        if (missing.length > 0) return [...allIds]
        if (valid.length === allIds.length) return valid
      }
    }
  } catch {
    // ignore
  }
  return [...allIds]
}

export function saveColumnOrder(order: string[], tipoBu?: string | null) {
  localStorage.setItem(lsOrderKey(tipoBu), JSON.stringify(order))
}

export function loadColWidths(tipoBu?: string | null): Record<string, number> {
  try {
    const saved = localStorage.getItem(lsWidthsKey(tipoBu))
    if (saved) return JSON.parse(saved)
  } catch {
    // ignore
  }
  return {}
}

export function saveColWidths(widths: Record<string, number>, tipoBu?: string | null) {
  localStorage.setItem(lsWidthsKey(tipoBu), JSON.stringify(widths))
}
