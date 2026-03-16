import { useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  History,
  User,
  ArrowRight,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatBRL, formatDateTime } from '@/lib/formatters'
import {
  useAuditLog,
  useAuditUsers,
  TABELA_LABELS,
  ACAO_LABELS,
  ACAO_COLORS,
  computeDiff,
  type AuditLogFilters,
  type FieldChange,
} from './useAuditLog'

const PAGE_SIZE = 30

const INSERT_DISPLAY_FIELDS = new Set([
  'descricao',
  'valor',
  'status',
  'razao_social',
  'nome',
])

function formatValue(val: unknown, monetario: boolean): string {
  if (val === null || val === undefined) return '\u2014'
  if (monetario && typeof val === 'number') return formatBRL(val)
  if (typeof val === 'boolean') return val ? 'Sim' : 'Nao'
  return String(val)
}

export default function AtividadesPage() {
  const [tabela, setTabela] = useState('')
  const [userId, setUserId] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [page, setPage] = useState(1)

  const filters: AuditLogFilters = {
    tabela: tabela || undefined,
    user_id: userId || undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    page,
    pageSize: PAGE_SIZE,
  }

  const { data, isLoading } = useAuditLog(filters)
  const { data: users } = useAuditUsers()

  const totalPages = data ? Math.ceil(data.count / PAGE_SIZE) : 0

  function resetFilters() {
    setTabela('')
    setUserId('')
    setDateFrom('')
    setDateTo('')
    setPage(1)
  }

  function renderInsertDetails(dados: Record<string, unknown> | null) {
    if (!dados) return null

    const entries = Object.entries(dados)
      .filter(([key]) => INSERT_DISPLAY_FIELDS.has(key))
      .slice(0, 5)

    if (entries.length === 0) return null

    return (
      <div className="mt-1 space-y-0.5">
        {entries.map(([key, val]) => {
          const monetario = key === 'valor'
          return (
            <p key={key} className="text-sm text-slate-500">
              {key}: {formatValue(val, monetario)}
            </p>
          )
        })}
      </div>
    )
  }

  function renderDiff(changes: FieldChange[]) {
    const limited = changes.slice(0, 10)

    return (
      <div className="mt-2 space-y-1">
        <p className="text-xs font-medium text-slate-500">Campos alterados:</p>
        {limited.map((change) => (
          <p key={change.campo} className="flex items-center gap-1 text-sm text-slate-700">
            <span className="text-slate-400">&bull;</span>
            <span className="font-medium">{change.label}:</span>
            <span className="text-slate-500">
              {formatValue(change.anterior, change.monetario)}
            </span>
            <ArrowRight className="h-3 w-3 shrink-0 text-slate-400" />
            <span>{formatValue(change.novo, change.monetario)}</span>
          </p>
        ))}
        {changes.length > 10 && (
          <p className="text-xs text-slate-400">
            ... e mais {changes.length - 10} campo(s)
          </p>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Historico de Atividades
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {data
            ? `${data.count} atividade${data.count !== 1 ? 's' : ''} registrada${data.count !== 1 ? 's' : ''}`
            : 'Carregando...'}
        </p>
      </div>

      {/* Filter bar */}
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[160px]">
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Tabela
            </label>
            <select
              className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-400"
              value={tabela}
              onChange={(e) => {
                setTabela(e.target.value)
                setPage(1)
              }}
            >
              <option value="">Todas</option>
              {Object.entries(TABELA_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-[160px]">
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Usuario
            </label>
            <select
              className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-400"
              value={userId}
              onChange={(e) => {
                setUserId(e.target.value)
                setPage(1)
              }}
            >
              <option value="">Todos</option>
              {users?.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nome}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-[150px]">
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Data inicio
            </label>
            <input
              type="date"
              className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-400"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value)
                setPage(1)
              }}
            />
          </div>

          <div className="min-w-[150px]">
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Data fim
            </label>
            <input
              type="date"
              className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-400"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value)
                setPage(1)
              }}
            />
          </div>

          <Button variant="ghost" size="sm" onClick={resetFilters}>
            Limpar filtros
          </Button>
        </div>
      </div>

      {/* Timeline list */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-5 w-48" />
                  <Skeleton className="h-4 w-28" />
                </div>
                <Skeleton className="mt-2 h-4 w-32" />
                <Skeleton className="mt-3 h-4 w-64" />
                <Skeleton className="mt-1 h-4 w-56" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : data && data.data.length > 0 ? (
        <div className="space-y-3">
          {data.data.map((entry) => {
            const changes =
              entry.acao === 'UPDATE'
                ? computeDiff(entry.dados_anteriores, entry.dados_novos)
                : []

            return (
              <Card key={entry.id}>
                <CardContent className="p-4">
                  {/* Top row */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant={ACAO_COLORS[entry.acao]}>
                        {ACAO_LABELS[entry.acao]}
                      </Badge>
                      <span className="text-sm font-medium text-slate-700">
                        {TABELA_LABELS[entry.tabela] || entry.tabela}
                      </span>
                    </div>
                    <span className="shrink-0 text-xs text-slate-400">
                      {formatDateTime(entry.created_at)}
                    </span>
                  </div>

                  {/* User line */}
                  <p className="mt-1 flex items-center gap-1 text-sm text-slate-500">
                    <User className="h-3.5 w-3.5" />
                    Por: {entry.users?.nome || 'Sistema'}
                  </p>

                  {/* Content based on action type */}
                  {entry.acao === 'UPDATE' && changes.length > 0 && renderDiff(changes)}

                  {entry.acao === 'INSERT' && (
                    <div className="mt-1">
                      <p className="text-sm text-slate-400">Registro criado</p>
                      {renderInsertDetails(entry.dados_novos)}
                    </div>
                  )}

                  {entry.acao === 'DELETE' && (
                    <p className="mt-1 text-sm text-slate-400">
                      Registro excluido
                    </p>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-16 text-slate-400">
          <History className="h-12 w-12" />
          <p className="mt-3 text-sm">Nenhuma atividade encontrada.</p>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-slate-200 pt-3">
          <p className="text-sm text-slate-500">
            Pagina {page} de {totalPages} ({data?.count} resultado
            {data?.count !== 1 ? 's' : ''})
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
            >
              <ChevronLeft className="h-4 w-4" />
              Anterior
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
            >
              Proxima
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
