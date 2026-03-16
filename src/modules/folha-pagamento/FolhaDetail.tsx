import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { formatBRL } from '@/lib/formatters'
import { ArrowLeft, Loader2, CheckCircle2, FileText, Lock, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Input } from '@/components/ui/input'
import {
  useFolhaPagamento,
  useUpdateFolhaItem,
  useAtualizarStatusFolha,
  useGerarContasPagarFolha,
  useDeleteFolha,
} from './useFolhaPagamento'
import { useAuth } from '@/contexts/AuthContext'

const STATUS_BADGE: Record<string, string> = {
  rascunho: 'bg-slate-100 text-slate-700 border-slate-200',
  conferido: 'bg-amber-100 text-amber-700 border-amber-200',
  aprovado: 'bg-green-100 text-green-700 border-green-200',
  pago: 'bg-blue-100 text-blue-700 border-blue-200',
}

const STATUS_LABEL: Record<string, string> = {
  rascunho: 'Rascunho',
  conferido: 'Conferido',
  aprovado: 'Aprovado',
  pago: 'Pago',
}


function formatCentavosInput(centavos: number): string {
  return (centavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })
}

function parseBRLInput(str: string): number {
  const cleaned = str.replace(/[^\d,]/g, '').replace(',', '.')
  return Math.round(parseFloat(cleaned || '0') * 100)
}

function formatCompetencia(comp: string): string {
  const d = new Date(comp + '-01')
  const formatted = d.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' })
  return formatted.charAt(0).toUpperCase() + formatted.slice(1)
}

interface EditableCellProps {
  value: number
  onChange: (v: number) => void
  readOnly?: boolean
}

function EditableCell({ value, onChange, readOnly }: EditableCellProps) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(formatCentavosInput(value))

  if (readOnly || !editing) {
    return (
      <button
        type="button"
        onClick={() => !readOnly && setEditing(true)}
        className={`w-full text-right tabular-nums px-2 py-1 rounded text-sm ${
          readOnly ? 'text-slate-500 cursor-default' : 'hover:bg-slate-100 cursor-text'
        }`}
      >
        {formatBRL(value)}
      </button>
    )
  }

  return (
    <Input
      autoFocus
      value={text}
      onChange={(e) => setText(e.target.value)}
      onFocus={() => setText(formatCentavosInput(value))}
      onBlur={() => {
        const parsed = parseBRLInput(text)
        if (parsed !== value) {
          onChange(parsed)
        }
        setEditing(false)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          (e.target as HTMLInputElement).blur()
        }
        if (e.key === 'Escape') {
          setText(formatCentavosInput(value))
          setEditing(false)
        }
      }}
      className="h-7 text-right tabular-nums text-sm w-28"
    />
  )
}

const COLUMNS = [
  { key: 'salario_bruto', label: 'Sal. Bruto' },
  { key: 'inss_desconto', label: 'INSS' },
  { key: 'irrf_desconto', label: 'IRRF' },
  { key: 'vt_desconto', label: 'VT Desc.' },
  { key: 'outros_descontos', label: 'Outros Desc.' },
  { key: 'salario_liquido', label: 'Sal. Liquido', readOnly: true },
  { key: 'fgts_empresa', label: 'FGTS' },
  { key: 'inss_patronal', label: 'INSS Patr.' },
  { key: 'vale_refeicao', label: 'VR' },
  { key: 'vale_transporte', label: 'VT' },
  { key: 'plano_saude', label: 'Pl. Saude' },
] as const

export default function FolhaDetail() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()

  const { data: folha, isLoading, error } = useFolhaPagamento(id)
  const updateItemMutation = useUpdateFolhaItem()
  const statusMutation = useAtualizarStatusFolha()
  const gerarCPMutation = useGerarContasPagarFolha()
  const deleteMutation = useDeleteFolha()

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    )
  }

  if (error || !folha) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={() => navigate('/folha-pagamento')}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Voltar
        </Button>
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error?.message ?? 'Folha nao encontrada.'}
        </div>
      </div>
    )
  }

  const isRascunho = folha.status === 'rascunho'
  const isConferido = folha.status === 'conferido'
  const isAprovado = folha.status === 'aprovado'
  const isPago = folha.status === 'pago'
  const userRole = user?.role
  const canApprove = userRole === 'gerente' || userRole === 'diretoria'

  const itens = folha.folha_itens ?? []

  const totals = itens.reduce(
    (acc: Record<string, number>, item: any) => {
      for (const col of COLUMNS) {
        acc[col.key] = (acc[col.key] ?? 0) + (item[col.key] ?? 0)
      }
      return acc
    },
    {} as Record<string, number>
  )

  const totalBruto = totals.salario_bruto ?? 0
  const totalLiquido = totals.salario_liquido ?? 0
  const totalEncargos = (totals.fgts_empresa ?? 0) + (totals.inss_patronal ?? 0)
  const totalBeneficios = (totals.vale_refeicao ?? 0) + (totals.vale_transporte ?? 0) + (totals.plano_saude ?? 0)

  function handleUpdateItem(itemId: string, field: string, value: number) {
    updateItemMutation.mutate({ itemId, data: { [field]: value } })
  }

  function handleChangeStatus(novoStatus: string) {
    if (!id || !user) return
    statusMutation.mutate({ folhaId: id, novoStatus, userId: user.id })
  }

  function handleGerarContasPagar() {
    if (!id || !user) return
    gerarCPMutation.mutate({ folhaId: id, userId: user.id })
  }

  function handleExcluir() {
    if (!id) return
    if (!confirm('Tem certeza que deseja excluir esta folha? Esta ação não pode ser desfeita.')) return
    deleteMutation.mutate(id, {
      onSuccess: () => navigate('/folha-pagamento'),
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate('/folha-pagamento')}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Voltar
          </Button>
          <h1 className="text-2xl font-bold text-slate-900">
            Folha {formatCompetencia(folha.competencia)} - {folha.business_units?.nome ?? ''}
          </h1>
          <Badge variant="outline" className={STATUS_BADGE[folha.status] ?? ''}>
            {STATUS_LABEL[folha.status] ?? folha.status}
          </Badge>
        </div>

        <div className="flex items-center gap-2">
          {(isRascunho || isConferido) && (
            <Button
              variant="outline"
              onClick={handleExcluir}
              disabled={deleteMutation.isPending}
              className="text-red-600 border-red-200 hover:bg-red-50"
            >
              {deleteMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4 mr-2" />
              )}
              Excluir
            </Button>
          )}
          {isRascunho && (
            <Button
              onClick={() => handleChangeStatus('conferido')}
              disabled={statusMutation.isPending}
            >
              {statusMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4 mr-2" />
              )}
              Marcar como Conferido
            </Button>
          )}
          {isConferido && canApprove && (
            <Button
              onClick={() => handleChangeStatus('aprovado')}
              disabled={statusMutation.isPending}
            >
              {statusMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4 mr-2" />
              )}
              Aprovar Folha
            </Button>
          )}
          {isAprovado && (
            <Button
              onClick={handleGerarContasPagar}
              disabled={gerarCPMutation.isPending}
            >
              {gerarCPMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <FileText className="h-4 w-4 mr-2" />
              )}
              Gerar Contas a Pagar
            </Button>
          )}
          {isPago && (
            <div className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-sm text-blue-700">
              <Lock className="h-4 w-4" />
              Folha encerrada
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Total Bruto</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">{formatBRL(totalBruto)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Total Liquido</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">{formatBRL(totalLiquido)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Total Encargos</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">{formatBRL(totalEncargos)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Total Beneficios</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">{formatBRL(totalBeneficios)}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="pt-6 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="sticky left-0 bg-white z-10 min-w-[180px]">Funcionario</TableHead>
                {COLUMNS.map((col) => (
                  <TableHead key={col.key} className="text-right min-w-[120px]">
                    {col.label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {itens.map((item: any) => (
                <TableRow key={item.id}>
                  <TableCell className="sticky left-0 bg-white z-10 font-medium">
                    {item.funcionarios?.nome ?? 'Funcionario'}
                  </TableCell>
                  {COLUMNS.map((col) => (
                    <TableCell key={col.key} className="p-0">
                      <EditableCell
                        value={item[col.key] ?? 0}
                        onChange={(v) => handleUpdateItem(item.id, col.key, v)}
                        readOnly={!isRascunho || ('readOnly' in col && col.readOnly)}
                      />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
              {itens.length > 0 && (
                <TableRow className="bg-slate-50 font-semibold">
                  <TableCell className="sticky left-0 bg-slate-50 z-10">Totais</TableCell>
                  {COLUMNS.map((col) => (
                    <TableCell key={col.key} className="text-right tabular-nums px-2 py-1 text-sm">
                      {formatBRL(totals[col.key] ?? 0)}
                    </TableCell>
                  ))}
                </TableRow>
              )}
              {itens.length === 0 && (
                <TableRow>
                  <TableCell colSpan={COLUMNS.length + 1} className="text-center text-slate-400 py-8">
                    Nenhum funcionario na folha.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
