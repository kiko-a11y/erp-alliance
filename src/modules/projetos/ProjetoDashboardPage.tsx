import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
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
import { Separator } from '@/components/ui/separator'
import {
  ArrowLeft,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Receipt,
  Wallet,
  BarChart3,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Landmark,
  BadgeDollarSign,
  Banknote,
  FileText,
} from 'lucide-react'
import { formatBRL } from '@/lib/formatters'
import {
  useProjetoDashboard,
  type ProjetoDashboardData,
} from './useProjetoDashboard'
import SolicitacaoNFDialog from '@/modules/solicitacoes-nf/SolicitacaoNFDialog'

// ─── Helpers ────────────────────────────────────────────────

function formatDate(iso: string | undefined): string {
  if (!iso) return '—'
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

function safePct(a: number, b: number): number {
  if (b === 0) return 0
  return Math.round((a / b) * 100)
}

const STATUS_MAP: Record<string, { label: string; className: string }> = {
  em_orcamento: { label: 'Em Orçamento', className: 'bg-yellow-100 text-yellow-800' },
  aprovado: { label: 'Aprovado', className: 'bg-blue-100 text-blue-800' },
  em_execucao: { label: 'Em Execução', className: 'bg-green-100 text-green-800' },
  finalizado: { label: 'Finalizado', className: 'bg-gray-100 text-gray-800' },
  cancelado: { label: 'Cancelado', className: 'bg-red-100 text-red-800' },
}

// ─── Sub-components ─────────────────────────────────────────

function ProgressBar({
  value,
  max,
  color = 'bg-blue-500',
}: {
  value: number
  max: number
  color?: string
}) {
  const pct = max > 0 ? Math.min(Math.round((value / max) * 100), 100) : 0
  return (
    <div className="h-2 rounded-full bg-gray-100">
      <div
        className={`h-2 rounded-full ${color}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

function KpiCard({
  icon: Icon,
  iconBg,
  iconColor,
  title,
  value,
  detail,
}: {
  icon: React.ElementType
  iconBg: string
  iconColor: string
  title: string
  value: string
  detail?: string
}) {
  return (
    <Card>
      <CardContent className="flex items-start gap-4 pt-6">
        <div className={`rounded-full p-3 ${iconBg}`}>
          <Icon className={`h-5 w-5 ${iconColor}`} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="text-2xl font-bold">{value}</p>
          {detail && (
            <p className="text-xs text-muted-foreground">{detail}</p>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

// ─── Dashboard Content ──────────────────────────────────────

function DashboardContent({ data }: { data: ProjetoDashboardData }) {
  const navigate = useNavigate()
  const [nfDialogOpen, setNfDialogOpen] = useState(false)
  const { projeto, dre, receitas, custosGrupos, topFornecedores, contasPagar, contasReceber, nscoBreakdown, nscoMargem } = data

  // Buscar total já solicitado em NFs para este projeto
  const { data: totalNfSolicitado } = useQuery({
    queryKey: ['nf-solicitado-projeto', projeto.id],
    queryFn: async () => {
      const { data: sols } = await (supabase as any)
        .from('solicitacoes_nf')
        .select('valor_total')
        .eq('projeto_id', projeto.id)
        .not('status', 'in', '("rejeitada","cancelada")')
      return (sols ?? []).reduce((s: number, r: any) => s + (r.valor_total || 0), 0)
    },
  })

  const statusInfo = STATUS_MAP[projeto.status] ?? {
    label: projeto.status,
    className: 'bg-gray-100 text-gray-800',
  }

  const margemPositiva = dre.margemRealizada >= 0
  const pctReceitaVsPrevisto = safePct(dre.totalReceitasRealizado, dre.totalReceitasOrcado)
  const pctCustoVsOrcado = safePct(dre.totalCustosRealizado, dre.totalCustosOrcado)
  const pctMargem = safePct(
    dre.margemRealizada,
    dre.totalReceitasRealizado || dre.totalReceitasOrcado,
  )

  // ─ Receitas totals
  const totalReceitasPrevisto = receitas.reduce((s, r) => s + (r.valor_previsto || 0), 0)
  const totalReceitasRealizado = receitas.reduce((s, r) => s + (r.valor_realizado || 0), 0)

  // ─ Custos totals
  const totalCustosOrcado = custosGrupos.reduce((s, g) => s + g.orcado, 0)
  const totalCustosRealizado = custosGrupos.reduce((s, g) => s + g.realizado, 0)
  const totalCustosPago = custosGrupos.reduce((s, g) => s + g.pago, 0)

  // ─ nSco totals
  const nscoTotalBase = nscoBreakdown?.reduce((s, n) => s + n.totalBase, 0) ?? 0
  const nscoTotalFee = nscoBreakdown?.reduce((s, n) => s + n.fee, 0) ?? 0
  const nscoTotalImposto = nscoBreakdown?.reduce((s, n) => s + n.imposto, 0) ?? 0
  const nscoTotalFinal = nscoBreakdown?.reduce((s, n) => s + n.valorFinal, 0) ?? 0

  // ─ Margem bar widths
  const custoPctOfReceita = safePct(dre.totalCustosRealizado, dre.totalReceitasRealizado)
  const margemPctOfReceita = 100 - custoPctOfReceita

  return (
    <div className="space-y-6">
      {/* ── Header ──────────────────────────────────────── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(`/projetos/${projeto.id}`)}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">
              {projeto.nome} — Dashboard Financeiro
            </h1>
            <p className="text-sm text-muted-foreground">
              {projeto.cliente && `${projeto.cliente} • `}
              {projeto.bu_nome}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Badge className={statusInfo.className}>{statusInfo.label}</Badge>
          {(projeto.data_inicio || projeto.data_fim) && (
            <span className="text-sm text-muted-foreground">
              {formatDate(projeto.data_inicio)} — {formatDate(projeto.data_fim)}
            </span>
          )}
          <div className="flex items-center gap-2">
            {typeof totalNfSolicitado === 'number' && totalNfSolicitado > 0 && (
              <span className="text-xs text-muted-foreground">
                NF solicitada: {formatBRL(totalNfSolicitado)} | Saldo: {formatBRL(Math.max(0, (nscoBreakdown ? nscoTotalFinal : dre.totalCustosRealizado) - totalNfSolicitado))}
              </span>
            )}
            <Button
              size="sm"
              className="bg-teal-600 hover:bg-teal-700 text-white"
              onClick={() => setNfDialogOpen(true)}
            >
              <FileText className="mr-1.5 h-4 w-4" />
              Solicitar NF
            </Button>
          </div>
        </div>
      </div>

      {/* ── Seção 1: KPI Cards ──────────────────────────── */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        <KpiCard
          icon={DollarSign}
          iconBg="bg-blue-100"
          iconColor="text-blue-600"
          title="Receita Prevista"
          value={formatBRL(dre.totalReceitasOrcado)}
        />
        <KpiCard
          icon={DollarSign}
          iconBg="bg-green-100"
          iconColor="text-green-600"
          title="Receita Realizada"
          value={formatBRL(dre.totalReceitasRealizado)}
          detail={`${pctReceitaVsPrevisto}% vs previsto`}
        />
        <KpiCard
          icon={Receipt}
          iconBg="bg-orange-100"
          iconColor="text-orange-600"
          title="Custo Orçado"
          value={formatBRL(dre.totalCustosOrcado)}
        />
        <KpiCard
          icon={Receipt}
          iconBg="bg-red-100"
          iconColor="text-red-600"
          title="Custo Realizado"
          value={formatBRL(dre.totalCustosRealizado)}
          detail={`${pctCustoVsOrcado}% vs orçado`}
        />
        <KpiCard
          icon={margemPositiva ? TrendingUp : TrendingDown}
          iconBg={margemPositiva ? 'bg-green-100' : 'bg-red-100'}
          iconColor={margemPositiva ? 'text-green-600' : 'text-red-600'}
          title="Margem de Contribuição"
          value={formatBRL(dre.margemRealizada)}
          detail={`${pctMargem}%`}
        />
        <KpiCard
          icon={Clock}
          iconBg="bg-yellow-100"
          iconColor="text-yellow-600"
          title="A Pagar"
          value={formatBRL(contasPagar.pendente)}
          detail={`${contasPagar.count} contas`}
        />
        <KpiCard
          icon={Wallet}
          iconBg="bg-blue-100"
          iconColor="text-blue-600"
          title="A Receber"
          value={formatBRL(contasReceber.pendente)}
          detail={`${contasReceber.count} contas`}
        />
        {dre.margemInterna > 0 && (
          <KpiCard
            icon={BarChart3}
            iconBg="bg-purple-100"
            iconColor="text-purple-600"
            title="Margem Interna"
            value={formatBRL(dre.margemInterna)}
          />
        )}
      </div>

      {/* ── nSco KPI Cards ──────────────────────────────── */}
      {nscoBreakdown && nscoBreakdown.length > 0 && (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <KpiCard
            icon={Landmark}
            iconBg="bg-violet-100"
            iconColor="text-violet-600"
            title="V. Final Cliente"
            value={formatBRL(nscoTotalFinal)}
            detail={`Base ${formatBRL(nscoTotalBase)}`}
          />
          <KpiCard
            icon={BadgeDollarSign}
            iconBg="bg-indigo-100"
            iconColor="text-indigo-600"
            title="Fee nSala"
            value={formatBRL(nscoTotalFee)}
            detail={`${projeto.fee_percentual ?? 0}%`}
          />
          <KpiCard
            icon={Banknote}
            iconBg="bg-emerald-100"
            iconColor="text-emerald-600"
            title="nSala Recebe"
            value={formatBRL(nscoTotalFee + nscoTotalImposto)}
            detail="Fee + Impostos cobrados"
          />
          {nscoMargem && (
            <KpiCard
              icon={nscoMargem.margemNsco >= 0 ? TrendingUp : TrendingDown}
              iconBg={nscoMargem.margemNsco >= 0 ? 'bg-green-100' : 'bg-red-100'}
              iconColor={nscoMargem.margemNsco >= 0 ? 'text-green-600' : 'text-red-600'}
              title="Margem de Contribuição"
              value={formatBRL(nscoMargem.margemNsco)}
              detail={`${nscoTotalFinal > 0 ? safePct(nscoMargem.margemNsco, nscoTotalFinal) : 0}%`}
            />
          )}
        </div>
      )}

      {/* ── Composição da Margem nSco ──────────────────── */}
      {nscoMargem && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Composição da Margem nSco</CardTitle>
              <span className="text-sm text-muted-foreground">
                Imposto real: {projeto.imposto_real_percentual ?? 12}% sobre o Fee
              </span>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {/* Linha: Valor Final Cliente */}
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Valor Final Cliente</span>
                <span className="font-semibold">{formatBRL(nscoMargem.valorFinalCliente)}</span>
              </div>
              {/* Linha: Custo Fornecedores */}
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">(−) Custo Fornecedores</span>
                <span className="font-semibold text-red-600">− {formatBRL(nscoMargem.custoFornecedores)}</span>
              </div>
              {/* Linha: Imposto Real */}
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">
                  (−) Imposto Real ({projeto.imposto_real_percentual ?? 12}% × Fee {formatBRL(nscoMargem.totalFee)})
                </span>
                <span className="font-semibold text-red-600">− {formatBRL(nscoMargem.impostoRealPago)}</span>
              </div>
              {/* Linha: Margem Interna (se houver) */}
              {nscoMargem.margemInterna > 0 && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">(+) Margem Interna</span>
                  <span className="font-semibold text-purple-600">+ {formatBRL(nscoMargem.margemInterna)}</span>
                </div>
              )}
              {/* Linha: Saving (se houver) */}
              {nscoMargem.totalSaving > 0 && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">(+) Saving</span>
                  <span className="font-semibold text-emerald-600">+ {formatBRL(nscoMargem.totalSaving)}</span>
                </div>
              )}
              {/* Separador */}
              <Separator />
              {/* Resultado */}
              <div className="flex items-center justify-between">
                <span className="font-semibold">Margem de Contribuição</span>
                <div className="text-right">
                  <span className={`text-xl font-bold ${nscoMargem.margemNsco >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {formatBRL(nscoMargem.margemNsco)}
                  </span>
                  <span className={`ml-2 text-sm ${nscoMargem.margemNsco >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    ({nscoMargem.valorFinalCliente > 0 ? safePct(nscoMargem.margemNsco, nscoMargem.valorFinalCliente) : 0}%)
                  </span>
                </div>
              </div>
              {/* Detalhamento resumido */}
              <div className="rounded-md bg-slate-50 p-3 text-xs text-muted-foreground">
                <p>
                  Custo total: {formatBRL(nscoMargem.custoFornecedores + nscoMargem.impostoRealPago)} (fornecedores + imposto real)
                </p>
                <p>
                  Impostos cobrados do cliente: {formatBRL(nscoMargem.totalImpostoCobrado)} ({projeto.imposto_percentual ?? 0}% sobre fee) — retido pela nSala
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Seção 2: Margem de Contribuição Visual ──────── */}
      <Card>
        <CardHeader>
          <CardTitle>Margem de Contribuição</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Stacked bar */}
          <div className="h-6 w-full overflow-hidden rounded-full bg-gray-100">
            <div className="flex h-full">
              <div
                className="h-full bg-blue-500"
                style={{ width: `${custoPctOfReceita}%` }}
              />
              <div
                className={`h-full ${margemPositiva ? 'bg-green-500' : 'bg-red-500'}`}
                style={{ width: `${Math.max(margemPctOfReceita, 0)}%` }}
              />
            </div>
          </div>

          {/* 3-column breakdown */}
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <p className="text-sm text-muted-foreground">Receita</p>
              <p className="text-lg font-semibold">
                {formatBRL(dre.totalReceitasRealizado)}
              </p>
              <p className="text-xs text-muted-foreground">100%</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Custos</p>
              <p className="text-lg font-semibold">
                {formatBRL(dre.totalCustosRealizado)}
              </p>
              <p className="text-xs text-muted-foreground">
                {custoPctOfReceita}%
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Margem</p>
              <p
                className={`text-lg font-semibold ${
                  margemPositiva ? 'text-green-600' : 'text-red-600'
                }`}
              >
                {formatBRL(dre.margemRealizada)}
              </p>
              <p
                className={`text-xs ${
                  margemPositiva ? 'text-green-600' : 'text-red-600'
                }`}
              >
                {margemPctOfReceita > 0 ? margemPctOfReceita : 0}%
              </p>
            </div>
          </div>

          {/* Custos Internos sub-section */}
          {dre.custoInternoCobrado > 0 && (
            <>
              <Separator />
              <div>
                <p className="mb-2 text-sm font-semibold">Custos Internos</p>
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <div>
                    <p className="text-muted-foreground">
                      Cobrado pelo projeto
                    </p>
                    <p className="font-medium">
                      {formatBRL(dre.custoInternoCobrado)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Custo Real</p>
                    <p className="font-medium">
                      {formatBRL(dre.custoInternoReal)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Margem Interna</p>
                    <p className="font-bold text-green-600">
                      {formatBRL(dre.margemInterna)}
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Rateio Sócios */}
          {dre.temSocios && dre.margemFinalNaSala != null && (
            <>
              <Separator />
              <div>
                <p className="mb-1 text-sm font-semibold">Rateio Sócios</p>
                <p className="text-sm text-muted-foreground">
                  Margem final naSala após rateio entre sócios
                </p>
                <p className="mt-1 text-lg font-bold text-green-600">
                  {formatBRL(dre.margemFinalNaSala)}
                </p>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* ── Seção 3: Receitas por Tipo ──────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle>Receitas por Tipo</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tipo</TableHead>
                <TableHead className="text-right">Previsto</TableHead>
                <TableHead className="text-right">Realizado</TableHead>
                <TableHead className="text-right">%</TableHead>
                <TableHead className="w-32">Barra</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {receitas.map((r) => {
                const pct = safePct(r.valor_realizado, r.valor_previsto)
                return (
                  <TableRow key={r.id}>
                    <TableCell>
                      <div>
                        <span>{r.tipo_receita}</span>
                        {r.descricao && (
                          <span className="text-muted-foreground">
                            {' '}
                            — {r.descricao}
                          </span>
                        )}
                      </div>
                      {r.detalhes?.tipo === 'publico' && (
                        <>
                          {(r.detalhes.lotes_previsto && r.detalhes.lotes_previsto.length > 0) ||
                           (r.detalhes.lotes_realizado && r.detalhes.lotes_realizado.length > 0) ? (
                            <div className="mt-0.5 space-y-0.5">
                              {(r.detalhes.lotes_realizado || r.detalhes.lotes_previsto || []).map((lote, i) => (
                                <p key={i} className="text-xs text-gray-500">
                                  {lote.nome}: {lote.quantidade.toLocaleString('pt-BR')} ing. &times; {formatBRL(lote.preco)}
                                </p>
                              ))}
                              <p className="text-xs text-gray-400">
                                Total: {(r.detalhes.realizado.pessoas || r.detalhes.previsto.pessoas).toLocaleString('pt-BR')} pessoas
                              </p>
                            </div>
                          ) : (
                            <p className="mt-0.5 text-xs text-gray-500">
                              {(r.detalhes.realizado.pessoas || r.detalhes.previsto.pessoas).toLocaleString('pt-BR')} pessoas
                              {' '}
                              &times; TM{' '}
                              {formatBRL(
                                r.detalhes.realizado.ticket_medio ||
                                  r.detalhes.previsto.ticket_medio,
                              )}
                            </p>
                          )}
                        </>
                      )}
                      {r.detalhes?.tipo === 'patrocinio' && (
                        <p className="mt-0.5 text-xs text-gray-500">
                          {r.detalhes.empresas.length} patrocinadores
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatBRL(r.valor_previsto)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatBRL(r.valor_realizado)}
                    </TableCell>
                    <TableCell className="text-right">{pct}%</TableCell>
                    <TableCell>
                      <ProgressBar
                        value={r.valor_realizado}
                        max={r.valor_previsto}
                      />
                    </TableCell>
                  </TableRow>
                )
              })}
              {/* Footer */}
              <TableRow className="border-t-2 font-semibold">
                <TableCell>TOTAL</TableCell>
                <TableCell className="text-right">
                  {formatBRL(totalReceitasPrevisto)}
                </TableCell>
                <TableCell className="text-right">
                  {formatBRL(totalReceitasRealizado)}
                </TableCell>
                <TableCell className="text-right">
                  {safePct(totalReceitasRealizado, totalReceitasPrevisto)}%
                </TableCell>
                <TableCell />
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* ── Seção 4: Custos por Centro de Custo ─────────── */}
      <Card>
        <CardHeader>
          <CardTitle>Custos por Centro de Custo</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Grupo</TableHead>
                <TableHead className="text-right">Orçado</TableHead>
                <TableHead className="text-right">Realizado</TableHead>
                <TableHead className="text-right">Pago</TableHead>
                <TableHead className="text-right">A Pagar</TableHead>
                <TableHead className="text-right">% Total</TableHead>
                <TableHead className="w-24">Progresso</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {custosGrupos.map((g) => {
                const aPagar = g.realizado - g.pago
                const pctTotal = safePct(g.realizado, totalCustosRealizado)
                return (
                  <TableRow key={g.nome}>
                    <TableCell className="font-medium">{g.nome}</TableCell>
                    <TableCell className="text-right">
                      {formatBRL(g.orcado)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatBRL(g.realizado)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatBRL(g.pago)}
                    </TableCell>
                    <TableCell
                      className={`text-right ${
                        aPagar > 0 ? 'text-orange-600' : ''
                      }`}
                    >
                      {formatBRL(aPagar)}
                    </TableCell>
                    <TableCell className="text-right">{pctTotal}%</TableCell>
                    <TableCell>
                      <ProgressBar value={g.pago} max={g.realizado} />
                    </TableCell>
                  </TableRow>
                )
              })}
              {/* Footer */}
              <TableRow className="border-t-2 font-semibold">
                <TableCell>TOTAL</TableCell>
                <TableCell className="text-right">
                  {formatBRL(totalCustosOrcado)}
                </TableCell>
                <TableCell className="text-right">
                  {formatBRL(totalCustosRealizado)}
                </TableCell>
                <TableCell className="text-right">
                  {formatBRL(totalCustosPago)}
                </TableCell>
                <TableCell
                  className={`text-right ${
                    totalCustosRealizado - totalCustosPago > 0
                      ? 'text-orange-600'
                      : ''
                  }`}
                >
                  {formatBRL(totalCustosRealizado - totalCustosPago)}
                </TableCell>
                <TableCell className="text-right">100%</TableCell>
                <TableCell />
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* ── Seção 5: Top 10 Fornecedores ────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle>Maiores Fornecedores</CardTitle>
        </CardHeader>
        <CardContent>
          {topFornecedores.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              Nenhum fornecedor vinculado
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">#</TableHead>
                  <TableHead>Fornecedor</TableHead>
                  <TableHead className="text-right">Contratado</TableHead>
                  <TableHead className="text-right">Pago</TableHead>
                  <TableHead className="text-right">A Pagar</TableHead>
                  <TableHead className="w-28">Progresso</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topFornecedores.map((f, i) => {
                  const aPagar = f.contratado - f.pago
                  return (
                    <TableRow key={`${f.nome}-${i}`}>
                      <TableCell className="text-muted-foreground">
                        {i + 1}
                      </TableCell>
                      <TableCell className="font-medium">{f.nome}</TableCell>
                      <TableCell className="text-right">
                        {formatBRL(f.contratado)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatBRL(f.pago)}
                      </TableCell>
                      <TableCell
                        className={`text-right ${
                          aPagar > 0 ? 'text-orange-600' : ''
                        }`}
                      >
                        {formatBRL(aPagar)}
                      </TableCell>
                      <TableCell>
                        <ProgressBar value={f.pago} max={f.contratado} />
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* ── Seção 6: Financeiro Pendente ─────────────────── */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Contas a Pagar */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Contas a Pagar</span>
              <span className="text-2xl font-bold">
                {formatBRL(contasPagar.pendente)}
              </span>
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              {contasPagar.count} contas pendentes
            </p>
            {contasPagar.vencido > 0 && (
              <div className="mt-1 flex items-center gap-1 text-sm text-red-600">
                <AlertTriangle className="h-4 w-4" />
                <span>{formatBRL(contasPagar.vencido)} vencido</span>
              </div>
            )}
          </CardHeader>
          <CardContent>
            <Separator className="mb-3" />
            <p className="mb-2 text-sm font-semibold">
              Próximos Vencimentos
            </p>
            {contasPagar.proximosVencimentos.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhum vencimento próximo
              </p>
            ) : (
              <div className="space-y-2">
                {contasPagar.proximosVencimentos.map((cp, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between text-sm"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">
                        {cp.fornecedor || cp.descricao}
                      </p>
                      {cp.fornecedor && cp.descricao && (
                        <p className="truncate text-xs text-muted-foreground">
                          {cp.descricao}
                        </p>
                      )}
                    </div>
                    <div className="ml-2 flex shrink-0 items-center gap-2">
                      <span className="font-medium">
                        {formatBRL(cp.valor)}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatDate(cp.vencimento)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Contas a Receber */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Contas a Receber</span>
              <span className="text-2xl font-bold">
                {formatBRL(contasReceber.pendente)}
              </span>
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              {contasReceber.count} contas pendentes
            </p>
            {contasReceber.recebido > 0 && (
              <div className="mt-1 flex items-center gap-1 text-sm text-green-600">
                <CheckCircle2 className="h-4 w-4" />
                <span>Já recebido: {formatBRL(contasReceber.recebido)}</span>
              </div>
            )}
          </CardHeader>
          <CardContent>
            <Separator className="mb-3" />
            <p className="mb-2 text-sm font-semibold">
              Próximos Recebimentos
            </p>
            {contasReceber.proximosRecebimentos.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhum recebimento próximo
              </p>
            ) : (
              <div className="space-y-2">
                {contasReceber.proximosRecebimentos.map((cr, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between text-sm"
                  >
                    <p className="min-w-0 flex-1 truncate font-medium">
                      {cr.descricao}
                    </p>
                    <div className="ml-2 flex shrink-0 items-center gap-2">
                      <span className="font-medium">
                        {formatBRL(cr.valor)}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatDate(cr.data_prevista)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Seção 7: nSco Faturamento (condicional) ──────── */}
      {nscoBreakdown && nscoBreakdown.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Faturamento nSco</CardTitle>
            <p className="text-sm text-muted-foreground">
              Fee: {projeto.fee_percentual ?? 0}% | Impostos:{' '}
              {projeto.imposto_percentual ?? 0}%
            </p>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Forma de Pagamento</TableHead>
                  <TableHead className="text-right">Valor Base</TableHead>
                  <TableHead className="text-right">Fee</TableHead>
                  <TableHead className="text-right">Impostos</TableHead>
                  <TableHead className="text-right">Valor Final</TableHead>
                  <TableHead className="text-right">% Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {nscoBreakdown.map((n) => (
                  <TableRow key={n.forma}>
                    <TableCell className="font-medium">{n.label}</TableCell>
                    <TableCell className="text-right">
                      {formatBRL(n.totalBase)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatBRL(n.fee)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatBRL(n.imposto)}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {formatBRL(n.valorFinal)}
                    </TableCell>
                    <TableCell className="text-right">
                      {safePct(n.valorFinal, nscoTotalFinal)}%
                    </TableCell>
                  </TableRow>
                ))}
                {/* Footer */}
                <TableRow className="border-t-2 font-semibold">
                  <TableCell>TOTAL</TableCell>
                  <TableCell className="text-right">
                    {formatBRL(nscoTotalBase)}
                  </TableCell>
                  <TableCell className="text-right">
                    {formatBRL(nscoTotalFee)}
                  </TableCell>
                  <TableCell className="text-right">
                    {formatBRL(nscoTotalImposto)}
                  </TableCell>
                  <TableCell className="text-right">
                    {formatBRL(nscoTotalFinal)}
                  </TableCell>
                  <TableCell className="text-right">100%</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* ── Solicitar NF Dialog ──────────────────────────── */}
      <SolicitacaoNFDialog
        open={nfDialogOpen}
        onOpenChange={setNfDialogOpen}
        prefill={projeto.bu_id ? {
          bu_id: projeto.bu_id,
          cliente_id: projeto.cliente_id,
          projeto_id: projeto.id,
          descricao: `Servicos - ${projeto.nome}`,
          valorContratado: Math.max(0, (nscoBreakdown ? nscoTotalFinal : dre.totalCustosRealizado) - (totalNfSolicitado ?? 0)),
        } : undefined}
      />
    </div>
  )
}

// ─── Page Component ─────────────────────────────────────────

export default function ProjetoDashboardPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data, isLoading, error } = useProjetoDashboard(id)

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <p className="text-muted-foreground">Carregando dashboard...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="mx-auto max-w-lg py-12">
        <Card className="border-red-200 bg-red-50">
          <CardContent className="py-6 text-center">
            <AlertTriangle className="mx-auto mb-2 h-8 w-8 text-red-500" />
            <p className="font-semibold text-red-700">
              Erro ao carregar dashboard
            </p>
            <p className="mt-1 text-sm text-red-600">
              {error instanceof Error ? error.message : 'Erro desconhecido'}
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-lg py-12 text-center">
        <p className="mb-4 text-lg text-muted-foreground">
          Projeto não encontrado
        </p>
        <Button variant="outline" onClick={() => navigate('/projetos')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Voltar para Projetos
        </Button>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl p-6">
      <DashboardContent data={data} />
    </div>
  )
}
