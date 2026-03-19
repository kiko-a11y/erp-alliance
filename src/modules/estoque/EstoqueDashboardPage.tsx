import { Warehouse, Package, TrendingUp, TrendingDown, AlertTriangle, Loader2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { formatBRL } from '@/lib/formatters'
import { useEstoqueDashboard } from './useEstoque'
import HelpButton from '@/components/HelpButton'

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR')
}

const TIPO_LABELS: Record<string, { label: string; color: string }> = {
  entrada: { label: 'Entrada', color: 'bg-green-100 text-green-700' },
  saida: { label: 'Saída', color: 'bg-red-100 text-red-700' },
  ajuste: { label: 'Ajuste', color: 'bg-amber-100 text-amber-700' },
}

export default function EstoqueDashboardPage() {
  const { data, isLoading } = useEstoqueDashboard()

  if (isLoading || !data) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard Estoque</h1>
          <p className="text-sm text-slate-500">Visao geral do estoque central</p>
        </div>
        <HelpButton pageId="estoque" />
      </div>

      {/* Cards Resumo */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="flex items-start gap-4 pt-6">
            <div className="rounded-full bg-blue-100 p-3">
              <Warehouse className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Valor em Estoque</p>
              <p className="text-2xl font-bold">{formatBRL(data.valorTotalEstoque)}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-start gap-4 pt-6">
            <div className="rounded-full bg-purple-100 p-3">
              <Package className="h-5 w-5 text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">SKUs Ativos</p>
              <p className="text-2xl font-bold">{data.qtdSkus}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-start gap-4 pt-6">
            <div className="rounded-full bg-green-100 p-3">
              <TrendingUp className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Entradas no Mes</p>
              <p className="text-2xl font-bold">{formatBRL(data.entradasMes.valor)}</p>
              <p className="text-xs text-muted-foreground">{data.entradasMes.qtd} movimentacao(oes)</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-start gap-4 pt-6">
            <div className="rounded-full bg-red-100 p-3">
              <TrendingDown className="h-5 w-5 text-red-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Saidas no Mes</p>
              <p className="text-2xl font-bold">{formatBRL(data.saidasMes.valor)}</p>
              <p className="text-xs text-muted-foreground">{data.saidasMes.qtd} movimentacao(oes)</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Alertas: Estoque Baixo */}
      {data.abaixoMinimo.length > 0 && (
        <Card className="border-amber-200">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2 text-amber-700">
              <AlertTriangle className="h-4 w-4" />
              Produtos com Estoque Baixo ({data.abaixoMinimo.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Produto</TableHead>
                  <TableHead className="text-right">Saldo</TableHead>
                  <TableHead className="text-right">Minimo</TableHead>
                  <TableHead className="text-right">Diferenca</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.abaixoMinimo.map((s) => (
                  <TableRow key={s.produto_id}>
                    <TableCell className="font-medium">{s.produto_nome}</TableCell>
                    <TableCell className="text-right font-mono text-red-600">{Number(s.saldo_quantidade).toFixed(2)} {s.unidade}</TableCell>
                    <TableCell className="text-right font-mono">{Number(s.estoque_minimo).toFixed(2)} {s.unidade}</TableCell>
                    <TableCell className="text-right font-mono text-red-600">
                      {(Number(s.saldo_quantidade) - Number(s.estoque_minimo)).toFixed(2)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Últimas Movimentações */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Ultimas Movimentacoes</CardTitle>
          </CardHeader>
          <CardContent>
            {data.ultimasMovimentacoes.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">Nenhuma movimentacao registrada</p>
            ) : (
              <div className="space-y-2">
                {data.ultimasMovimentacoes.map((m: any) => {
                  const info = TIPO_LABELS[m.tipo] || { label: m.tipo, color: 'bg-slate-100 text-slate-700' }
                  return (
                    <div key={m.id} className="flex items-center gap-3 rounded-md border px-3 py-2">
                      <Badge className={info.color}>{info.label}</Badge>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">{m.produtos?.nome || '—'}</p>
                        <p className="text-xs text-muted-foreground">
                          {Number(m.quantidade).toFixed(2)} {m.produtos?.unidade || ''}
                          {m.projetos?.nome ? ` → ${m.projetos.nome}` : ''}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-mono">{formatBRL(m.custo_total || 0)}</p>
                        <p className="text-[10px] text-muted-foreground">{formatDate(m.created_at)}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Estoque por Categoria */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Estoque por Categoria</CardTitle>
          </CardHeader>
          <CardContent>
            {data.porCategoria.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">Nenhuma categoria</p>
            ) : (
              <div className="space-y-3">
                {data.porCategoria.map((c) => {
                  const pct = data.valorTotalEstoque > 0 ? (c.valorTotal / data.valorTotalEstoque) * 100 : 0
                  return (
                    <div key={c.categoria}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium">{c.categoria}</span>
                        <span className="text-sm font-mono">{formatBRL(c.valorTotal)}</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100">
                        <div
                          className="h-2 rounded-full bg-blue-500"
                          style={{ width: `${Math.min(pct, 100)}%` }}
                        />
                      </div>
                      <p className="text-[10px] text-muted-foreground mt-0.5">{c.qtdProdutos} produto(s) • {pct.toFixed(1)}%</p>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Top 10 Produtos */}
      {data.topProdutos.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Top 10 Produtos Mais Movimentados (Saidas)</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8">#</TableHead>
                  <TableHead>Produto</TableHead>
                  <TableHead className="text-right">Qtd Saidas</TableHead>
                  <TableHead className="text-right">Valor Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.topProdutos.map((p, i) => (
                  <TableRow key={p.produto}>
                    <TableCell className="text-muted-foreground">{i + 1}</TableCell>
                    <TableCell className="font-medium">{p.produto}</TableCell>
                    <TableCell className="text-right font-mono">{p.qtdSaidas.toFixed(2)}</TableCell>
                    <TableCell className="text-right font-mono">{formatBRL(p.valorSaidas)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
