import React, { useState } from 'react'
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
  AlertTriangle,
  CheckCircle2,
  Landmark,
  BadgeDollarSign,
  Banknote,
  FileText,
} from 'lucide-react'
import { formatBRL, parseBRL } from '@/lib/formatters'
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

function MiniCard({ label, value, detail, positive }: { label: string; value: string; detail?: string; positive?: boolean }) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`text-lg font-bold ${positive === false ? 'text-red-600' : positive === true ? 'text-green-600' : ''}`}>{value}</p>
      {detail && <p className="text-xs text-muted-foreground">{detail}</p>}
    </div>
  )
}

function MiniCardOutline({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <Card>
      <CardContent className="pt-4 pb-3 px-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={`text-xl font-bold ${color}`}>{value}</p>
      </CardContent>
    </Card>
  )
}

// ─── Dashboard Content ──────────────────────────────────────

function DashboardContent({ data }: { data: ProjetoDashboardData }) {
  const navigate = useNavigate()
  const [nfDialogOpen, setNfDialogOpen] = useState(false)
  const { projeto, dre, receitas, custosGrupos, topFornecedores, contasPagar, contasReceber, nscoBreakdown, nscoMargem, resumo, subgruposCusto, custosPorData, multiplasDatas } = data
  const [expandedGrupos, setExpandedGrupos] = useState<Set<string>>(new Set())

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

  // ─ nSco totals
  const nscoTotalBase = nscoBreakdown?.reduce((s, n) => s + n.totalBase, 0) ?? 0
  const nscoTotalFee = nscoBreakdown?.reduce((s, n) => s + n.fee, 0) ?? 0
  const nscoTotalImposto = nscoBreakdown?.reduce((s, n) => s + n.imposto, 0) ?? 0
  const nscoTotalFinal = nscoBreakdown?.reduce((s, n) => s + n.valorFinal, 0) ?? 0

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

      {/* ── Seção 1: Resumo Orçado ──────────────────────── */}
      <Card>
        <CardHeader><CardTitle className="text-blue-700">Resumo Orçado</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            <MiniCard label="Receitas Orçadas" value={formatBRL(resumo.receitasOrcado)} />
            <MiniCard label="Despesas Orçadas" value={formatBRL(resumo.despesasOrcado)} />
            <MiniCard label="Margem Contribuição" value={formatBRL(resumo.margemOrcado)} detail={`${resumo.pctMargemOrcado}%`} positive={resumo.margemOrcado >= 0} />
            {resumo.pessoasPrevisto > 0 && <MiniCard label="Pessoas Estimadas" value={resumo.pessoasPrevisto.toLocaleString('pt-BR')} />}
            {resumo.patrocinioOrcado > 0 && <MiniCard label="Patrocínio Orçado" value={formatBRL(resumo.patrocinioOrcado)} />}
            {resumo.custosInternosOrcado > 0 && <MiniCard label="Custos Internos" value={formatBRL(resumo.custosInternosOrcado)} />}
            {resumo.temSocios && (
              <>
                <MiniCard label={`Margem naSala (${(resumo.nasalaPercentual / 100).toFixed(0)}%)`} value={formatBRL(resumo.margemNasalaOrcado)} positive={resumo.margemNasalaOrcado >= 0} />
                {resumo.custosInternosOrcado > 0 && (
                  <MiniCard label="Margem naSala + Internos" value={formatBRL(resumo.margemNasalaMaisInternosOrcado)} positive={resumo.margemNasalaMaisInternosOrcado >= 0} />
                )}
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* ── Seção 2: Resumo Realizado ────────────────────── */}
      <Card>
        <CardHeader><CardTitle className="text-green-700">Resumo Realizado</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            <MiniCard label="Receitas Realizadas" value={formatBRL(resumo.receitasRealizado)} />
            <MiniCard label="Despesas Realizadas" value={formatBRL(resumo.despesasRealizado)} />
            <MiniCard label="Margem Contribuição" value={formatBRL(resumo.margemRealizado)} detail={`${resumo.pctMargemRealizado}%`} positive={resumo.margemRealizado >= 0} />
            {resumo.pessoasRealizado > 0 && <MiniCard label="Pessoas Realizadas" value={resumo.pessoasRealizado.toLocaleString('pt-BR')} />}
            {resumo.patrocinioRealizado > 0 && <MiniCard label="Patrocínio Realizado" value={formatBRL(resumo.patrocinioRealizado)} />}
            {resumo.custosInternosRealizado > 0 && <MiniCard label="Custos Internos" value={formatBRL(resumo.custosInternosRealizado)} />}
            {resumo.temSocios && (
              <>
                <MiniCard label={`Margem naSala (${(resumo.nasalaPercentual / 100).toFixed(0)}%)`} value={formatBRL(resumo.margemNasalaRealizado)} positive={resumo.margemNasalaRealizado >= 0} />
                {resumo.custosInternosRealizado > 0 && (
                  <MiniCard label="Margem naSala + Internos" value={formatBRL(resumo.margemNasalaMaisInternosRealizado)} positive={resumo.margemNasalaMaisInternosRealizado >= 0} />
                )}
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* ── Seção 3: Comparativo Orçado vs Realizado ──────── */}
      <Card>
        <CardHeader><CardTitle>Comparativo Orçado vs Realizado</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Descrição</TableHead>
                <TableHead className="text-right">Orçado</TableHead>
                <TableHead className="text-right">Realizado</TableHead>
                <TableHead className="text-right">Δ Valor</TableHead>
                <TableHead className="text-right">Δ %</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {/* Receitas */}
              <TableRow className="bg-green-50/50 font-semibold">
                <TableCell>RECEITAS</TableCell>
                <TableCell className="text-right">{formatBRL(resumo.receitasOrcado)}</TableCell>
                <TableCell className="text-right">{formatBRL(resumo.receitasRealizado)}</TableCell>
                <TableCell className={`text-right ${resumo.receitasRealizado >= resumo.receitasOrcado ? 'text-green-600' : 'text-red-600'}`}>
                  {formatBRL(resumo.receitasRealizado - resumo.receitasOrcado)}
                </TableCell>
                <TableCell className="text-right">{safePct(resumo.receitasRealizado, resumo.receitasOrcado)}%</TableCell>
              </TableRow>
              {receitas.map((r) => (
                <TableRow key={r.id} className="text-sm">
                  <TableCell className="pl-6 text-muted-foreground">{r.tipo_receita}{r.descricao ? ` — ${r.descricao}` : ''}</TableCell>
                  <TableCell className="text-right">{formatBRL(r.valor_previsto)}</TableCell>
                  <TableCell className="text-right">{formatBRL(r.valor_realizado)}</TableCell>
                  <TableCell className={`text-right ${r.valor_realizado >= r.valor_previsto ? 'text-green-600' : 'text-red-600'}`}>
                    {formatBRL(r.valor_realizado - r.valor_previsto)}
                  </TableCell>
                  <TableCell className="text-right">{safePct(r.valor_realizado, r.valor_previsto)}%</TableCell>
                </TableRow>
              ))}

              {/* Custos */}
              <TableRow className="bg-orange-50/50 font-semibold">
                <TableCell>CUSTOS</TableCell>
                <TableCell className="text-right">{formatBRL(resumo.despesasOrcado)}</TableCell>
                <TableCell className="text-right">{formatBRL(resumo.despesasRealizado)}</TableCell>
                <TableCell className={`text-right ${resumo.despesasRealizado <= resumo.despesasOrcado ? 'text-green-600' : 'text-red-600'}`}>
                  {formatBRL(resumo.despesasRealizado - resumo.despesasOrcado)}
                </TableCell>
                <TableCell className="text-right">{safePct(resumo.despesasRealizado, resumo.despesasOrcado)}%</TableCell>
              </TableRow>
              {custosGrupos.map((g) => {
                const grupoNome = g.nome
                const isExpanded = expandedGrupos.has(grupoNome)
                const grupoSubs = subgruposCusto.filter(s => `${s.grupo}` === grupoNome.replace(/^\d+\.\s*/, ''))
                return (
                  <React.Fragment key={grupoNome}>
                    <TableRow
                      className="text-sm cursor-pointer hover:bg-slate-50"
                      onClick={() => setExpandedGrupos(prev => { const n = new Set(prev); n.has(grupoNome) ? n.delete(grupoNome) : n.add(grupoNome); return n })}
                    >
                      <TableCell className="pl-6 font-medium">
                        {grupoSubs.length > 0 && <span className="mr-1">{isExpanded ? '▼' : '▶'}</span>}
                        {grupoNome}
                      </TableCell>
                      <TableCell className="text-right">{formatBRL(g.orcado)}</TableCell>
                      <TableCell className="text-right">{formatBRL(g.realizado)}</TableCell>
                      <TableCell className={`text-right ${g.realizado <= g.orcado ? 'text-green-600' : 'text-red-600'}`}>
                        {formatBRL(g.realizado - g.orcado)}
                      </TableCell>
                      <TableCell className="text-right">{safePct(g.realizado, g.orcado)}%</TableCell>
                    </TableRow>
                    {isExpanded && grupoSubs.map(s => (
                      <TableRow key={s.nome} className="text-xs bg-slate-50/50">
                        <TableCell className="pl-12 text-muted-foreground">{s.nome}</TableCell>
                        <TableCell className="text-right text-muted-foreground">{formatBRL(s.orcado)}</TableCell>
                        <TableCell className="text-right">{formatBRL(s.realizado)}</TableCell>
                        <TableCell className={`text-right ${s.realizado <= s.orcado ? 'text-green-600' : 'text-red-600'}`}>
                          {formatBRL(s.realizado - s.orcado)}
                        </TableCell>
                        <TableCell className="text-right">{safePct(s.realizado, s.orcado)}%</TableCell>
                      </TableRow>
                    ))}
                  </React.Fragment>
                )
              })}

              {/* Margem */}
              <TableRow className="border-t-2 font-bold">
                <TableCell>MARGEM</TableCell>
                <TableCell className="text-right">{formatBRL(resumo.margemOrcado)}</TableCell>
                <TableCell className="text-right">{formatBRL(resumo.margemRealizado)}</TableCell>
                <TableCell className={`text-right ${resumo.margemRealizado >= resumo.margemOrcado ? 'text-green-600' : 'text-red-600'}`}>
                  {formatBRL(resumo.margemRealizado - resumo.margemOrcado)}
                </TableCell>
                <TableCell className="text-right">{resumo.pctMargemRealizado}%</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* ── Seção 4: Resumo Financeiro ────────────────────── */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MiniCardOutline label="Total Pago" value={formatBRL(contasPagar.pago)} color="text-green-600" />
        <MiniCardOutline label="Falta Pagar" value={formatBRL(Math.max(0, resumo.despesasRealizado - contasPagar.pago))} color="text-orange-600" />
        <MiniCardOutline label="Total Recebido" value={formatBRL(contasReceber.recebido)} color="text-green-600" />
        <MiniCardOutline label="Falta Receber" value={formatBRL(Math.max(0, resumo.receitasRealizado - contasReceber.recebido))} color="text-orange-600" />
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

      {/* ── Subgrupos por custo (ranking) ───────────────── */}
      {subgruposCusto.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Subgrupos por Custo Realizado</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-2">
              {subgruposCusto.slice(0, 15).map((s, i) => {
                const maxVal = subgruposCusto[0]?.realizado || 1
                return (
                  <div key={`${s.grupo}-${s.nome}-${i}`} className="flex items-center gap-3">
                    <span className="w-6 text-xs text-muted-foreground text-right">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="truncate">{s.grupo} → {s.nome}</span>
                        <span className="font-mono font-medium shrink-0 ml-2">{formatBRL(s.realizado)}</span>
                      </div>
                      <div className="mt-0.5 h-1.5 rounded-full bg-gray-100">
                        <div className="h-1.5 rounded-full bg-blue-400" style={{ width: `${Math.round(s.realizado / maxVal * 100)}%` }} />
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── CMV de Bar ─────────────────────────────────────── */}
      {resumo.temAB && resumo.receitaBar > 0 && (
        <Card>
          <CardHeader><CardTitle>CMV & Custo A&B / Bar</CardTitle></CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-6 md:grid-cols-3">
              <div>
                <p className="text-sm text-muted-foreground">Receita de Bar</p>
                <p className="text-xl font-bold">{formatBRL(resumo.receitaBar)}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">CMV (subgrupo CMV)</p>
                <p className="text-xl font-bold">{formatBRL(resumo.cmvBar)}</p>
                <p className="text-xs text-muted-foreground">{resumo.pctCmvBar}% da receita de bar</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Custo Total A&B</p>
                <p className="text-xl font-bold">{formatBRL(resumo.custoTotalAB)}</p>
                <p className="text-xs text-muted-foreground">{resumo.pctCustoABBar}% da receita de bar</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Análise por Data (multiplas datas) ──────────────── */}
      {multiplasDatas && custosPorData.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Analise por Data do Evento</CardTitle></CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Data</TableHead>
                    <TableHead className="text-center w-20">Peso %</TableHead>
                    <TableHead className="text-right">Bilheteria</TableHead>
                    <TableHead className="text-right">Bar</TableHead>
                    <TableHead className="text-right">Receita Rateada</TableHead>
                    <TableHead className="text-right font-semibold">Receita Total</TableHead>
                    <TableHead className="text-right">Custo Alocado</TableHead>
                    <TableHead className="text-right">Fixo Rateado</TableHead>
                    <TableHead className="text-right font-semibold">Custo Total</TableHead>
                    <TableHead className="text-right font-semibold">Margem</TableHead>
                    <TableHead className="text-right">%</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {custosPorData.map((d) => {
                    const margemPct = d.receitaTotal > 0 ? ((d.margem / d.receitaTotal) * 100).toFixed(1) : '—'
                    return (
                      <TableRow key={d.data}>
                        <TableCell className="font-medium whitespace-nowrap">{formatDate(d.data)}</TableCell>
                        <TableCell className="text-center">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step={0.1}
                            defaultValue={d.peso ?? ''}
                            placeholder="—"
                            className="w-14 rounded border px-1.5 py-1 text-center text-sm"
                            onBlur={async (e) => {
                              const val = e.target.value ? parseFloat(e.target.value) : null
                              await (supabase as any)
                                .from('projeto_datas')
                                .update({ peso: val })
                                .eq('id', d.dataId)
                              window.location.reload()
                            }}
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          <input
                            type="text"
                            defaultValue={d.receitaBilheteria ? formatBRL(d.receitaBilheteria) : ''}
                            placeholder="—"
                            className="w-24 rounded border px-1.5 py-1 text-right text-sm"
                            onBlur={async (e) => {
                              const val = parseBRL(e.target.value)
                              await (supabase as any)
                                .from('projeto_datas')
                                .update({ receita_bilheteria: val })
                                .eq('id', d.dataId)
                              window.location.reload()
                            }}
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          <input
                            type="text"
                            defaultValue={d.receitaBar ? formatBRL(d.receitaBar) : ''}
                            placeholder="—"
                            className="w-24 rounded border px-1.5 py-1 text-right text-sm"
                            onBlur={async (e) => {
                              const val = parseBRL(e.target.value)
                              await (supabase as any)
                                .from('projeto_datas')
                                .update({ receita_bar: val })
                                .eq('id', d.dataId)
                              window.location.reload()
                            }}
                          />
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">{formatBRL(d.receitaRateada)}</TableCell>
                        <TableCell className="text-right font-medium text-green-700">{formatBRL(d.receitaTotal)}</TableCell>
                        <TableCell className="text-right">{formatBRL(d.alocado)}</TableCell>
                        <TableCell className="text-right text-muted-foreground">{formatBRL(d.fixoRateado)}</TableCell>
                        <TableCell className="text-right font-medium text-red-600">{formatBRL(d.total)}</TableCell>
                        <TableCell className={`text-right font-bold ${d.margem >= 0 ? 'text-green-700' : 'text-red-600'}`}>
                          {formatBRL(d.margem)}
                        </TableCell>
                        <TableCell className={`text-right text-sm ${d.margem >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                          {margemPct}%
                        </TableCell>
                      </TableRow>
                    )
                  })}
                  <TableRow className="border-t-2 font-semibold">
                    <TableCell>TOTAL</TableCell>
                    <TableCell className="text-center text-sm">
                      {custosPorData.some((d) => d.peso != null)
                        ? `${custosPorData.reduce((s, d) => s + (d.peso || 0), 0).toFixed(1)}%`
                        : 'Igual'
                      }
                    </TableCell>
                    <TableCell className="text-right">{formatBRL(custosPorData.reduce((s, d) => s + d.receitaBilheteria, 0))}</TableCell>
                    <TableCell className="text-right">{formatBRL(custosPorData.reduce((s, d) => s + d.receitaBar, 0))}</TableCell>
                    <TableCell className="text-right">{formatBRL(custosPorData.reduce((s, d) => s + d.receitaRateada, 0))}</TableCell>
                    <TableCell className="text-right text-green-700">{formatBRL(custosPorData.reduce((s, d) => s + d.receitaTotal, 0))}</TableCell>
                    <TableCell className="text-right">{formatBRL(custosPorData.reduce((s, d) => s + d.alocado, 0))}</TableCell>
                    <TableCell className="text-right">{formatBRL(custosPorData.reduce((s, d) => s + d.fixoRateado, 0))}</TableCell>
                    <TableCell className="text-right text-red-600">{formatBRL(custosPorData.reduce((s, d) => s + d.total, 0))}</TableCell>
                    <TableCell className={`text-right font-bold ${custosPorData.reduce((s, d) => s + d.margem, 0) >= 0 ? 'text-green-700' : 'text-red-600'}`}>
                      {formatBRL(custosPorData.reduce((s, d) => s + d.margem, 0))}
                    </TableCell>
                    <TableCell className="text-right text-sm">
                      {(() => {
                        const totRec = custosPorData.reduce((s, d) => s + d.receitaTotal, 0)
                        const totMarg = custosPorData.reduce((s, d) => s + d.margem, 0)
                        return totRec > 0 ? `${((totMarg / totRec) * 100).toFixed(1)}%` : '—'
                      })()}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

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
