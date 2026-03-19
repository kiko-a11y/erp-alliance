import type { StatusOperacao, StatusTarefaOperacao, QuadroOperacao } from '@/types'

// ---------- Status da Operacao (unificado para todos os fluxos) ----------

export const STATUS_OPERACAO_MAP: Record<StatusOperacao, { label: string; color: string; bg: string }> = {
  validacao: { label: 'Validação', color: 'text-indigo-700', bg: 'bg-indigo-100' },
  proximo_evento: { label: 'Próximo Evento', color: 'text-cyan-700', bg: 'bg-cyan-100' },
  entregue: { label: 'Entregue', color: 'text-emerald-700', bg: 'bg-emerald-100' },
  standby: { label: 'Standby', color: 'text-amber-700', bg: 'bg-amber-100' },
  cancelado: { label: 'Cancelado', color: 'text-red-700', bg: 'bg-red-100' },
}

export const STATUS_OPERACAO_OPTIONS = Object.entries(STATUS_OPERACAO_MAP).map(([value, { label }]) => ({
  value: value as StatusOperacao,
  label,
}))

// ---------- Status da Tarefa (subitem) ----------

export const STATUS_TAREFA_MAP: Record<StatusTarefaOperacao, { label: string; color: string; bg: string }> = {
  a_fazer: { label: 'A Fazer', color: 'text-slate-700', bg: 'bg-slate-100' },
  em_andamento: { label: 'Em Andamento', color: 'text-blue-700', bg: 'bg-blue-100' },
  feito: { label: 'Feito', color: 'text-green-700', bg: 'bg-green-100' },
  aguardando_cliente: { label: 'Aguardando Cliente', color: 'text-orange-700', bg: 'bg-orange-100' },
  aguardando_internamente: { label: 'Aguardando Internamente', color: 'text-yellow-700', bg: 'bg-yellow-100' },
  aguardando_fornecedor: { label: 'Aguardando Fornecedor', color: 'text-cyan-700', bg: 'bg-cyan-100' },
  cancelado: { label: 'Cancelado', color: 'text-red-700', bg: 'bg-red-100' },
}

export const STATUS_TAREFA_OPTIONS = Object.entries(STATUS_TAREFA_MAP).map(([value, { label }]) => ({
  value: value as StatusTarefaOperacao,
  label,
}))

// ---------- Parser de nome no formato "BH | CLIENTE | PROJETO | extra" ----------

export interface OperacaoNomeParts {
  escritorio: string
  cliente: string
  projeto: string
  extra: string
}

export function parseOperacaoNome(nome: string): OperacaoNomeParts {
  const parts = nome.split('|').map(s => s.trim())
  return {
    escritorio: parts[0] || '',
    cliente: parts[1] || '',
    projeto: parts[2] || '',
    extra: parts.slice(3).join(' | ').trim(),
  }
}

export function buildOperacaoNome(parts: Partial<OperacaoNomeParts>): string {
  const segments = [parts.escritorio, parts.cliente, parts.projeto, parts.extra].filter(Boolean)
  return segments.join(' | ')
}

// ---------- Helpers de usuario ----------

export function getUserName(user: { raw_user_meta_data?: { nome?: string } } | null | undefined): string {
  return user?.raw_user_meta_data?.nome || 'Sem nome'
}

// ---------- Helpers de status do Monday → ERP ----------

export function mapMondayStatusToOperacao(mondayStatus: string): StatusOperacao {
  const s = mondayStatus.toUpperCase().trim()
  if (s.includes('VALIDAÇÃO') || s.includes('VALIDACAO') || s.includes('NOVO BRIEFING')) return 'validacao'
  if (s.includes('PROXIMO') || s.includes('PRÓXIMO') || s.includes('EM ANDAMENTO')) return 'proximo_evento'
  if (s.includes('ENTREGUE') || s.includes('CONCLUIDO') || s.includes('CONCLUÍDO')) return 'entregue'
  if (s.includes('STANDBY') || s.includes('STAND BY')) return 'standby'
  if (s.includes('CANCELADO')) return 'cancelado'
  return 'validacao'
}

export function mapMondayStatusToTarefa(mondayStatus: string): StatusTarefaOperacao {
  const s = mondayStatus.toUpperCase().trim()
  if (s === 'A FAZER') return 'a_fazer'
  if (s === 'EM ANDAMENTO') return 'em_andamento'
  if (s === 'FEITO') return 'feito'
  if (s.includes('AGUARDANDO CLIENTE')) return 'aguardando_cliente'
  if (s.includes('AGUARDANDO INTERNAMENTE')) return 'aguardando_internamente'
  if (s.includes('AGUARDANDO FORNECEDOR')) return 'aguardando_fornecedor'
  if (s === 'CANCELADO') return 'cancelado'
  return 'a_fazer'
}

// ---------- Mapper de Status Evento ----------

export function mapQuadroGeralStatus(statusEvento: string, grupo: string): StatusOperacao {
  const s = statusEvento.toLowerCase().trim()
  if (s.includes('validação') || s.includes('validacao')) return 'validacao'
  if (s.includes('proximos') || s.includes('próximos')) return 'proximo_evento'
  if (s.includes('entregue')) return 'entregue'
  if (s.includes('stand by') || s.includes('standby')) return 'standby'
  if (s.includes('cancelad')) return 'cancelado'

  // Fallback pelo grupo
  const g = grupo.toUpperCase()
  if (g.includes('VALIDAÇÃO') || g.includes('VALIDACAO')) return 'validacao'
  if (g.includes('PROXIMOS') || g.includes('PRÓXIMOS')) return 'proximo_evento'
  if (g.includes('ENTREGUE')) return 'entregue'
  if (g.includes('STAND BY')) return 'standby'
  if (g.includes('CANCELAD')) return 'cancelado'

  return 'validacao'
}

// ---------- Fluxo configs ----------

export const QUADRO_OPTIONS = [
  { value: 'fluxo_nsco' as QuadroOperacao, label: 'Fluxo nSco' },
  { value: 'fluxo_ns_eventos' as QuadroOperacao, label: 'Fluxo nS Eventos' },
  { value: 'fluxo_cidade' as QuadroOperacao, label: 'Fluxo Cidade' },
] as const

export const FLUXO_STATUSES: StatusOperacao[] = ['validacao', 'proximo_evento', 'entregue', 'standby', 'cancelado']

export const STATUS_BY_QUADRO: Record<QuadroOperacao, StatusOperacao[]> = {
  fluxo_nsco: FLUXO_STATUSES,
  fluxo_ns_eventos: FLUXO_STATUSES,
  fluxo_cidade: FLUXO_STATUSES,
}

// ---------- Status → Grupo padrão ----------

/** Mapeia o status de uma operação para o grupo-padrão no board.
 *  Operações com status "validação" → grupo VALIDAÇÃO, etc.
 *  Quando o status é proximo_evento, o grupo vira o nome do responsável (comportamento original).
 */
export function statusToGrupo(status: StatusOperacao, responsavelNome?: string): string {
  switch (status) {
    case 'validacao': return 'VALIDAÇÃO'
    case 'proximo_evento': return responsavelNome?.split(' ')[0]?.toUpperCase() || 'PROXIMOS EVENTOS'
    case 'entregue': return 'EVENTOS ENTREGUES'
    case 'standby': return 'STAND BY'
    case 'cancelado': return 'CANCELADOS'
  }
}

// ---------- Campos válidos de equipe ----------

export const EQUIPE_FIELDS_VALIDOS = ['planejamento', 'criacao', 'arquitetura', 'producao', 'atendimento', 'squad'] as const

// ---------- BU → Fluxo mapping ----------

/** Mapeia um BU para o fluxo correspondente. Retorna null se não tem fluxo (ex: Complex). */
export function buToFluxo(buFluxo?: string | null): QuadroOperacao | null {
  if (buFluxo === 'fluxo_nsco' || buFluxo === 'fluxo_ns_eventos' || buFluxo === 'fluxo_cidade') {
    return buFluxo
  }
  return null
}
