import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { History, Loader2, Plus, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

interface AuditEntry {
  id: string
  acao: string
  dados_anteriores: Record<string, unknown> | null
  dados_novos: Record<string, unknown> | null
  user_id: string | null
  created_at: string
  users?: { nome: string } | null
}

const FIELD_LABELS: Record<string, string> = {
  descricao: 'Descricao',
  qtd_orcado: 'Orc.Qtd',
  dias_orcado: 'Orc.Dias',
  valor_unitario_orcado: 'Orc.V.Unit',
  qtd_realizado: 'Real.Qtd',
  dias_realizado: 'Real.Dias',
  valor_unitario_realizado: 'Real.V.Unit',
  valor_lei_incentivo: 'Lei Incentivo',
  observacao: 'Observacao',
  responsavel_id: 'Responsavel',
  fornecedor_id: 'Fornecedor',
  subgrupo_id: 'Subgrupo',
  grupo_id: 'Grupo',
  forma_faturamento: 'Faturamento',
  tem_saving: 'Tem Saving',
  saving_valor: 'Saving Valor',
  saving_fornecedor_recebe: 'Fornecedor Recebe',
  projeto_data_id: 'Data',
  projeto_lei_id: 'Projeto Lei',
  status_item: 'Status',
  ordem: 'Ordem',
}

const IGNORE_FIELDS = new Set([
  'id', 'projeto_id', 'created_at', 'updated_at', 'created_by',
  'is_template_row',
])

function formatValue(key: string, val: unknown): string {
  if (val === null || val === undefined) return '-'
  if (key.includes('valor') && typeof val === 'number') {
    return (val / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
  }
  return String(val)
}

function getChangedFields(
  antes: Record<string, unknown> | null,
  depois: Record<string, unknown> | null
): Array<{ field: string; label: string; de: string; para: string }> {
  if (!antes || !depois) return []
  const changes: Array<{ field: string; label: string; de: string; para: string }> = []
  for (const key of Object.keys(depois)) {
    if (IGNORE_FIELDS.has(key)) continue
    const oldVal = antes[key]
    const newVal = depois[key]
    if (JSON.stringify(oldVal) !== JSON.stringify(newVal)) {
      changes.push({
        field: key,
        label: FIELD_LABELS[key] || key,
        de: formatValue(key, oldVal),
        para: formatValue(key, newVal),
      })
    }
  }
  return changes
}

function formatTimeAgo(dateStr: string): string {
  const now = new Date()
  const date = new Date(dateStr)
  const diffMs = now.getTime() - date.getTime()
  const diffMin = Math.floor(diffMs / 60000)
  if (diffMin < 1) return 'agora'
  if (diffMin < 60) return `${diffMin}min atras`
  const diffH = Math.floor(diffMin / 60)
  if (diffH < 24) return `${diffH}h atras`
  const diffD = Math.floor(diffH / 24)
  if (diffD < 30) return `${diffD}d atras`
  return date.toLocaleDateString('pt-BR')
}

const ACAO_CONFIG: Record<string, { icon: typeof Plus; label: string; color: string }> = {
  INSERT: { icon: Plus, label: 'Criado', color: 'bg-green-100 text-green-700' },
  UPDATE: { icon: Pencil, label: 'Alterado', color: 'bg-blue-100 text-blue-700' },
  DELETE: { icon: Trash2, label: 'Excluido', color: 'bg-red-100 text-red-700' },
}

interface HistoricoOrcamentoProps {
  projetoId: string
}

export default function HistoricoOrcamento({ projetoId }: HistoricoOrcamentoProps) {
  const [open, setOpen] = useState(false)

  const { data: entries, isLoading } = useQuery({
    queryKey: ['audit-log-orcamento', projetoId],
    queryFn: async () => {
      // Buscar IDs dos itens deste projeto
      const { data: itemIds } = await db
        .from('projeto_itens_orcamento')
        .select('id')
        .eq('projeto_id', projetoId)

      const ids = (itemIds ?? []).map((i: { id: string }) => i.id)

      // Buscar audit_log para esses itens + itens deletados via dados_anteriores
      const { data, error } = await db
        .from('audit_log')
        .select('id, acao, dados_anteriores, dados_novos, user_id, created_at, users(nome)')
        .eq('tabela', 'projeto_itens_orcamento')
        .order('created_at', { ascending: false })
        .limit(200)

      if (error) throw new Error(error.message)

      // Filtrar por projeto_id nos dados
      const filtered = (data ?? []).filter((entry: AuditEntry) => {
        const projetoIdNovo = (entry.dados_novos as Record<string, unknown>)?.projeto_id
        const projetoIdAntigo = (entry.dados_anteriores as Record<string, unknown>)?.projeto_id
        return projetoIdNovo === projetoId || projetoIdAntigo === projetoId || ids.includes(entry.dados_novos?.id || entry.dados_anteriores?.id)
      })

      return filtered as AuditEntry[]
    },
    enabled: open,
  })

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <History className="h-4 w-4 mr-1" />
        Historico
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <History className="h-5 w-5 text-slate-600" />
              Historico de Alteracoes
            </DialogTitle>
            <DialogDescription>
              Registro de todas as alteracoes feitas nesta planilha de orcamento.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {isLoading && (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
              </div>
            )}

            {!isLoading && (!entries || entries.length === 0) && (
              <div className="text-center text-slate-400 py-12 text-sm">
                Nenhuma alteracao registrada.
              </div>
            )}

            {entries?.map((entry) => {
              const config = ACAO_CONFIG[entry.acao] || ACAO_CONFIG.UPDATE
              const Icon = config.icon
              const changes = entry.acao === 'UPDATE'
                ? getChangedFields(entry.dados_anteriores, entry.dados_novos)
                : []
              const descricao = (entry.dados_novos?.descricao || entry.dados_anteriores?.descricao || '') as string

              return (
                <div
                  key={entry.id}
                  className="border border-slate-100 rounded-lg p-3 hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <Badge variant="outline" className={`${config.color} text-[10px] shrink-0 mt-0.5`}>
                        <Icon className="h-3 w-3 mr-1" />
                        {config.label}
                      </Badge>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-700 truncate">
                          {descricao || '(sem descricao)'}
                        </p>
                        <p className="text-xs text-slate-400">
                          {entry.users?.nome || 'Sistema'} • {formatTimeAgo(entry.created_at)}
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] text-slate-400 shrink-0 tabular-nums">
                      {new Date(entry.created_at).toLocaleString('pt-BR', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  {entry.acao === 'UPDATE' && changes.length > 0 && (
                    <div className="mt-2 space-y-1">
                      {changes.map((change) => (
                        <div
                          key={change.field}
                          className="text-xs flex items-center gap-1.5 text-slate-500"
                        >
                          <span className="font-medium text-slate-600">{change.label}:</span>
                          <span className="line-through text-red-400">{change.de}</span>
                          <span className="text-slate-300">→</span>
                          <span className="text-green-600 font-medium">{change.para}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {entry.acao === 'INSERT' && (
                    <div className="mt-1 text-xs text-slate-400">
                      Item adicionado ao orcamento
                    </div>
                  )}

                  {entry.acao === 'DELETE' && (
                    <div className="mt-1 text-xs text-red-400">
                      Item removido do orcamento
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
