import { useState } from 'react'
import { formatBRL } from '@/lib/formatters'
import HelpButton from '@/components/HelpButton'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  useBoletosDDA,
  useBoletosDDAResumo,
  useSyncBoletos,
  useMarcarBoleto,
  useCriarContaPagarDoBoleto,
  type BoletoDDA,
} from './useBoletosDDA'
import {
  RefreshCw,
  Search,
  AlertTriangle,
  CheckCircle2,
  Clock,
  XCircle,
  FileText,
  ArrowRight,
  Loader2,
  Receipt,
  Banknote,
  AlertCircle,
  Copy,
} from 'lucide-react'

// ---------- Status helpers ----------

const STATUS_CONFIG: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'warning'; icon: typeof Clock }> = {
  aberto: { label: 'Aberto', variant: 'default', icon: Clock },
  pago: { label: 'Pago', variant: 'secondary', icon: CheckCircle2 },
  vencido: { label: 'Vencido', variant: 'destructive', icon: AlertTriangle },
  cancelado: { label: 'Cancelado', variant: 'warning', icon: XCircle },
}

function formatCNPJ(cnpj: string): string {
  const c = (cnpj || '').replace(/\D/g, '')
  if (c.length !== 14) return cnpj
  return `${c.slice(0, 2)}.${c.slice(2, 5)}.${c.slice(5, 8)}/${c.slice(8, 12)}-${c.slice(12)}`
}

function formatDate(d: string | null): string {
  if (!d) return '-'
  const [y, m, day] = d.split('-')
  return `${day}/${m}/${y}`
}

function isVencido(boleto: BoletoDDA): boolean {
  if (boleto.status !== 'aberto') return false
  const hoje = new Date().toISOString().split('T')[0]
  return boleto.data_vencimento < hoje
}

function diasParaVencer(data: string): number {
  const hoje = new Date()
  hoje.setHours(0, 0, 0, 0)
  const venc = new Date(data + 'T00:00:00')
  return Math.ceil((venc.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24))
}

// ---------- Component ----------

export default function BoletosDDAPage() {
  const [busca, setBusca] = useState('')
  const [filtroStatus, setFiltroStatus] = useState<string>('todos')
  const [filtroPeriodo, setFiltroPeriodo] = useState<'todos' | 'vencidos' | 'hoje' | 'semana' | 'mes'>('todos')
  const [detalheBoleto, setDetalheBoleto] = useState<BoletoDDA | null>(null)

  const { data: boletos, isLoading } = useBoletosDDA({
    status: filtroStatus,
    busca,
    periodo: filtroPeriodo,
  })
  const { data: resumo } = useBoletosDDAResumo()
  const syncMutation = useSyncBoletos()
  const marcarMutation = useMarcarBoleto()
  const criarContaMutation = useCriarContaPagarDoBoleto()

  const handleSync = () => {
    syncMutation.mutate()
  }

  const handleMarcarPago = (boleto: BoletoDDA) => {
    marcarMutation.mutate({ id: boleto.id, status: 'pago' })
  }

  const handleCriarContaPagar = (boleto: BoletoDDA) => {
    criarContaMutation.mutate(boleto)
  }

  const handleCopiarLinha = (linha: string) => {
    navigator.clipboard.writeText(linha)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Boletos DDA</h1>
          <p className="text-sm text-slate-500">
            Boletos recebidos via DDA (Qive) - Debito Direto Autorizado
          </p>
        </div>
        <div className="flex items-center gap-2">
          <HelpButton pageId="boletos-dda" />
          <Button
            onClick={handleSync}
            disabled={syncMutation.isPending}
            className="gap-2"
          >
          {syncMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          Sincronizar Qive
          </Button>
        </div>
      </div>

      {/* Sync result */}
      {syncMutation.isSuccess && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
          Sincronizacao concluida! {(syncMutation.data as any)?.boletos_imported || 0} novos boletos importados,{' '}
          {(syncMutation.data as any)?.boletos_updated || 0} atualizados.
        </div>
      )}
      {syncMutation.isError && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          Erro na sincronizacao: {(syncMutation.error as Error).message}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100">
              <Receipt className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Total Boletos</p>
              <p className="text-xl font-bold text-slate-800">{resumo?.qtdTotal || 0}</p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-100">
              <Clock className="h-5 w-5 text-orange-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Em Aberto</p>
              <p className="text-xl font-bold text-orange-600">
                {formatBRL(resumo?.totalAberto || 0)}
              </p>
              <p className="text-[10px] text-slate-400">{resumo?.qtdAbertos || 0} boletos</p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border bg-white p-5 shadow-sm border-red-200 bg-red-50/30">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-100">
              <AlertCircle className="h-5 w-5 text-red-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Vencidos</p>
              <p className="text-xl font-bold text-red-600">
                {formatBRL(resumo?.totalVencido || 0)}
              </p>
              <p className="text-[10px] text-slate-400">{resumo?.qtdVencidos || 0} boletos</p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-100">
              <Banknote className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Pagos</p>
              <p className="text-xl font-bold text-green-600">
                {formatBRL(resumo?.totalPago || 0)}
              </p>
              <p className="text-[10px] text-slate-400">{resumo?.qtdPagos || 0} boletos</p>
            </div>
          </div>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Buscar por emissor, CNPJ ou numero..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="flex gap-2">
          {[
            { value: 'todos', label: 'Todos' },
            { value: 'aberto', label: 'Abertos' },
            { value: 'vencido', label: 'Vencidos' },
            { value: 'pago', label: 'Pagos' },
          ].map((f) => (
            <Button
              key={f.value}
              variant={filtroStatus === f.value ? 'default' : 'outline'}
              size="sm"
              onClick={() => setFiltroStatus(f.value)}
            >
              {f.label}
            </Button>
          ))}
        </div>

        <select
          value={filtroPeriodo}
          onChange={(e) => setFiltroPeriodo(e.target.value as any)}
          className="rounded-md border border-slate-200 px-3 py-1.5 text-sm"
        >
          <option value="todos">Todos os periodos</option>
          <option value="vencidos">Vencidos</option>
          <option value="hoje">Vence hoje</option>
          <option value="semana">Proximos 7 dias</option>
          <option value="mes">Proximo mes</option>
        </select>
      </div>

      {/* Tabela */}
      <div className="rounded-xl border bg-white shadow-sm">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
          </div>
        ) : !boletos?.length ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Receipt className="mb-3 h-10 w-10 text-slate-300" />
            <p className="text-sm text-slate-500">Nenhum boleto encontrado</p>
            <p className="text-xs text-slate-400 mt-1">
              Clique em "Sincronizar Qive" para puxar os boletos
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-slate-50 text-left text-xs font-medium uppercase text-slate-500">
                  <th className="px-4 py-3">Emissor</th>
                  <th className="px-4 py-3">CNPJ Emitente</th>
                  <th className="px-4 py-3">Emissao</th>
                  <th className="px-4 py-3">Vencimento</th>
                  <th className="px-4 py-3 text-right">Valor</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-center">Vinculo</th>
                  <th className="px-4 py-3 text-center">Acoes</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {boletos.map((boleto) => {
                  const vencido = isVencido(boleto)
                  const dias = diasParaVencer(boleto.data_vencimento)
                  const statusReal = vencido ? 'vencido' : boleto.status
                  const cfg = STATUS_CONFIG[statusReal] || STATUS_CONFIG.aberto
                  const Icon = cfg.icon

                  return (
                    <tr
                      key={boleto.id}
                      className={cn(
                        'hover:bg-slate-50 cursor-pointer transition-colors',
                        vencido && 'bg-red-50/50'
                      )}
                      onClick={() => setDetalheBoleto(boleto)}
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-800">
                          {boleto.beneficiario_razao || '-'}
                        </p>
                        {boleto.fornecedor && (
                          <p className="text-[10px] text-blue-500">Fornecedor vinculado</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600 font-mono text-xs">
                        {formatCNPJ(boleto.beneficiario_cnpj)}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {formatDate(boleto.data_emissao)}
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn(
                          'font-medium',
                          vencido ? 'text-red-600' : dias <= 3 && boleto.status === 'aberto' ? 'text-orange-600' : 'text-slate-700'
                        )}>
                          {formatDate(boleto.data_vencimento)}
                        </span>
                        {boleto.status === 'aberto' && (
                          <p className="text-[10px] text-slate-400">
                            {vencido
                              ? `${Math.abs(dias)} dias atrasado`
                              : dias === 0
                              ? 'Vence hoje'
                              : `${dias} dias`}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-800">
                        {formatBRL(boleto.valor_total)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Badge variant={cfg.variant} className="gap-1">
                          <Icon className="h-3 w-3" />
                          {cfg.label}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-center">
                        {boleto.conta_pagar_id ? (
                          <Badge variant="secondary" className="gap-1 text-[10px]">
                            <FileText className="h-3 w-3" />
                            Vinculado
                          </Badge>
                        ) : (
                          <span className="text-xs text-slate-400">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-1">
                          {boleto.status === 'aberto' && !boleto.conta_pagar_id && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 gap-1 text-xs text-blue-600 hover:text-blue-800"
                              onClick={() => handleCriarContaPagar(boleto)}
                              disabled={criarContaMutation.isPending}
                            >
                              <ArrowRight className="h-3 w-3" />
                              Conta a Pagar
                            </Button>
                          )}
                          {boleto.status === 'aberto' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 gap-1 text-xs text-green-600 hover:text-green-800"
                              onClick={() => handleMarcarPago(boleto)}
                              disabled={marcarMutation.isPending}
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              Pago
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Detalhe lateral */}
      {detalheBoleto && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/40"
            onClick={() => setDetalheBoleto(null)}
          />
          <div className="fixed inset-y-0 right-0 z-50 w-full max-w-md overflow-y-auto bg-white shadow-xl">
            <div className="p-6 space-y-6">
              {/* Header */}
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs text-slate-500">Boleto</p>
                  <h2 className="text-lg font-bold text-slate-800 break-all">
                    {detalheBoleto.numero_boleto || 'Sem numero'}
                  </h2>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setDetalheBoleto(null)}
                >
                  X
                </Button>
              </div>

              {/* Status */}
              <div>
                <p className="text-xs text-slate-500 mb-1">Status</p>
                <Badge
                  variant={
                    STATUS_CONFIG[isVencido(detalheBoleto) ? 'vencido' : detalheBoleto.status]?.variant || 'default'
                  }
                  className="text-sm"
                >
                  {STATUS_CONFIG[isVencido(detalheBoleto) ? 'vencido' : detalheBoleto.status]?.label || detalheBoleto.status}
                </Badge>
              </div>

              {/* Valores */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-slate-500">Vencimento</p>
                  <p className="text-lg font-bold text-slate-800">
                    {formatDate(detalheBoleto.data_vencimento)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Total a pagar</p>
                  <p className="text-lg font-bold text-slate-800">
                    {formatBRL(detalheBoleto.valor_total)}
                  </p>
                </div>
              </div>

              {/* Beneficiário */}
              <div className="rounded-lg border p-4 space-y-2">
                <p className="text-xs font-semibold uppercase text-slate-500">Beneficiario</p>
                <div>
                  <p className="text-xs text-slate-400">CNPJ</p>
                  <p className="text-sm font-mono text-slate-700">
                    {formatCNPJ(detalheBoleto.beneficiario_cnpj)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Razao social</p>
                  <p className="text-sm text-slate-700">{detalheBoleto.beneficiario_razao || '-'}</p>
                </div>
                {detalheBoleto.beneficiario_fantasia && (
                  <div>
                    <p className="text-xs text-slate-400">Nome fantasia</p>
                    <p className="text-sm text-slate-700">{detalheBoleto.beneficiario_fantasia}</p>
                  </div>
                )}
              </div>

              {/* Pagamento */}
              <div className="rounded-lg border p-4 space-y-2">
                <p className="text-xs font-semibold uppercase text-slate-500">Pagamento</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs text-slate-400">Data de emissao</p>
                    <p className="text-sm text-slate-700">{formatDate(detalheBoleto.data_emissao)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Valor do documento</p>
                    <p className="text-sm text-slate-700">{formatBRL(detalheBoleto.valor_documento)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Descontos / Abatimentos</p>
                    <p className="text-sm text-slate-700">{formatBRL(detalheBoleto.valor_desconto)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Mora / Multa</p>
                    <p className="text-sm text-slate-700">{formatBRL(detalheBoleto.valor_mora_multa)}</p>
                  </div>
                </div>
              </div>

              {/* Linha digitável */}
              {detalheBoleto.linha_digitavel && (
                <div className="rounded-lg border p-4">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-xs font-semibold uppercase text-slate-500">Linha Digitavel</p>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 gap-1 text-xs"
                      onClick={() => handleCopiarLinha(detalheBoleto.linha_digitavel!)}
                    >
                      <Copy className="h-3 w-3" />
                      Copiar
                    </Button>
                  </div>
                  <p className="text-xs font-mono text-slate-600 break-all">
                    {detalheBoleto.linha_digitavel}
                  </p>
                </div>
              )}

              {/* Vínculo */}
              {detalheBoleto.conta_pagar_id ? (
                <div className="rounded-lg border border-green-200 bg-green-50 p-4">
                  <p className="text-xs font-semibold text-green-800 mb-1">Vinculado a Conta a Pagar</p>
                  <p className="text-sm text-green-700">
                    {detalheBoleto.conta_pagar?.descricao || detalheBoleto.conta_pagar_id}
                  </p>
                </div>
              ) : detalheBoleto.status === 'aberto' ? (
                <div className="space-y-2">
                  <Button
                    className="w-full gap-2"
                    onClick={() => {
                      handleCriarContaPagar(detalheBoleto)
                      setDetalheBoleto(null)
                    }}
                    disabled={criarContaMutation.isPending}
                  >
                    <ArrowRight className="h-4 w-4" />
                    Criar Conta a Pagar
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full gap-2 text-green-600 border-green-300 hover:bg-green-50"
                    onClick={() => {
                      handleMarcarPago(detalheBoleto)
                      setDetalheBoleto(null)
                    }}
                    disabled={marcarMutation.isPending}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Marcar como Pago
                  </Button>
                </div>
              ) : null}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
