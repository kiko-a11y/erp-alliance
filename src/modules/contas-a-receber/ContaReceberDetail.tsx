import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Loader2,
  Pencil,
  DollarSign,
  Calendar,
  FileText,
} from 'lucide-react'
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
import { formatBRL, formatDate, formatDateTime } from '@/lib/formatters'
import {
  useContaReceber,
  useRecebimentos,
  STATUS_CR_LABELS,
  STATUS_CR_VARIANT,
  FORMA_RECEBIMENTO_LABELS,
} from './useContasReceber'
import RegistrarRecebimentoDialog from './RegistrarRecebimentoDialog'

export default function ContaReceberDetail() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()

  const { data: conta, isLoading, error } = useContaReceber(id)
  const { data: recebimentos } = useRecebimentos(id)

  const [recebimentoDialogOpen, setRecebimentoDialogOpen] = useState(false)

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    )
  }

  if (error || !conta) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={() => navigate('/contas-a-receber')}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Voltar
        </Button>
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error ? `Erro: ${error.message}` : 'Conta nao encontrada.'}
        </div>
      </div>
    )
  }

  // Calcular total retido em impostos
  const totalRetido = (conta.iss_retido ? (conta.iss_valor || 0) : 0)
    + (conta.irrf_retido ? (conta.irrf_valor || 0) : 0)
    + (conta.pis_retido ? (conta.pis_valor || 0) : 0)
    + (conta.cofins_retido ? (conta.cofins_valor || 0) : 0)
    + (conta.csll_retido ? (conta.csll_valor || 0) : 0)
  // Valor líquido a receber = bruto - retenções
  const valorLiquido = (conta.valor ?? 0) - totalRetido
  const saldoRestante = valorLiquido - (conta.valor_recebido ?? 0)
  const hoje = new Date().toISOString().split('T')[0]
  const vencido =
    conta.data_prevista &&
    conta.data_prevista < hoje &&
    !['recebido', 'conciliado'].includes(conta.status)

  const podeRegistrar = !['recebido', 'conciliado'].includes(conta.status)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/contas-a-receber')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-800">
                {conta.projetos?.nome || 'Conta a Receber'}
              </h1>
              {conta.parcela_numero && conta.parcela_total && (
                <span className="text-sm text-slate-500">
                  (Parcela {conta.parcela_numero}/{conta.parcela_total})
                </span>
              )}
            </div>
            <div className="mt-1 flex items-center gap-2">
              <Badge variant={STATUS_CR_VARIANT[conta.status] || 'default'}>
                {STATUS_CR_LABELS[conta.status] || conta.status}
              </Badge>
              {vencido && (
                <Badge variant="destructive">Vencido</Badge>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => navigate(`/contas-a-receber/${conta.id}/editar`)}
          >
            <Pencil className="h-4 w-4 mr-1" />
            Editar
          </Button>
          {podeRegistrar && (
            <Button onClick={() => setRecebimentoDialogOpen(true)}>
              <DollarSign className="h-4 w-4 mr-1" />
              Registrar Recebimento
            </Button>
          )}
        </div>
      </div>

      {/* Cards resumo */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Valor Bruto</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-slate-800 font-mono">
              {formatBRL(conta.valor)}
            </p>
            {totalRetido > 0 && (
              <p className="text-xs text-amber-600 mt-1">
                Retenções: {formatBRL(totalRetido)} → Líquido: {formatBRL(valorLiquido)}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Valor Recebido</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-green-600 font-mono">
              {formatBRL(conta.valor_recebido)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Saldo Restante</CardTitle>
          </CardHeader>
          <CardContent>
            <p className={`text-2xl font-bold font-mono ${saldoRestante > 0 ? 'text-amber-600' : 'text-slate-400'}`}>
              {formatBRL(saldoRestante)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Informacoes */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Informacoes</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Cliente</p>
              <p className="text-sm text-slate-800">{conta.clientes?.razao_social || 'Cliente Interno'}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Projeto</p>
              <p className="text-sm text-slate-800">{conta.projetos?.nome || '-'}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">BU</p>
              <p className="text-sm text-slate-800">{conta.business_units?.nome || '-'}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Tipo de Receita</p>
              <p className="text-sm text-slate-800">{conta.tipo_receita || '-'}</p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs font-medium text-slate-500 uppercase">Descricao</p>
              <p className="text-sm text-slate-800">{conta.descricao || '-'}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase flex items-center gap-1">
                <Calendar className="h-3 w-3" /> Data Prevista
              </p>
              <p className={`text-sm ${vencido ? 'text-red-600 font-medium' : 'text-slate-800'}`}>
                {conta.data_prevista
                  ? formatDate(conta.data_prevista + 'T00:00:00')
                  : '-'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Data Recebimento</p>
              <p className="text-sm text-slate-800">
                {conta.data_recebimento
                  ? formatDate(conta.data_recebimento + 'T00:00:00')
                  : '-'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase flex items-center gap-1">
                <FileText className="h-3 w-3" /> NF Emitida
              </p>
              <p className="text-sm text-slate-800">
                {conta.nf_emitida ? `Sim — ${conta.numero_nf || 'S/N'}` : 'Nao'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Forma de Recebimento</p>
              <p className="text-sm text-slate-800">
                {conta.forma_recebimento
                  ? FORMA_RECEBIMENTO_LABELS[conta.forma_recebimento] || conta.forma_recebimento
                  : '-'}
              </p>
            </div>
            {conta.observacao && (
              <div className="sm:col-span-2">
                <p className="text-xs font-medium text-slate-500 uppercase">Observacao</p>
                <p className="text-sm text-slate-800 whitespace-pre-wrap">{conta.observacao}</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Historico de Recebimentos */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Historico de Recebimentos</CardTitle>
        </CardHeader>
        <CardContent>
          {!recebimentos || recebimentos.length === 0 ? (
            <p className="text-sm text-slate-500 py-4 text-center">
              Nenhum recebimento registrado ainda.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead>Forma</TableHead>
                  <TableHead>Conta</TableHead>
                  <TableHead>Observacao</TableHead>
                  <TableHead>Registrado por</TableHead>
                  <TableHead>Registrado em</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recebimentos.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="text-sm">
                      {formatDate(r.data_recebimento + 'T00:00:00')}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm text-green-600">
                      {formatBRL(r.valor)}
                    </TableCell>
                    <TableCell className="text-sm">
                      {FORMA_RECEBIMENTO_LABELS[r.forma] || r.forma}
                    </TableCell>
                    <TableCell className="text-sm text-slate-600">
                      {r.contas_bancarias?.nome || '-'}
                    </TableCell>
                    <TableCell className="text-sm text-slate-500 max-w-[200px] truncate">
                      {r.observacao || '-'}
                    </TableCell>
                    <TableCell className="text-sm text-slate-500">
                      {r.users?.nome || '-'}
                    </TableCell>
                    <TableCell className="text-sm text-slate-500">
                      {formatDateTime(r.created_at)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Dialog registrar recebimento */}
      {podeRegistrar && (
        <RegistrarRecebimentoDialog
          open={recebimentoDialogOpen}
          onOpenChange={setRecebimentoDialogOpen}
          conta={conta}
        />
      )}
    </div>
  )
}
