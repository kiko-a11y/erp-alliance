import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useEstoqueSaldos, useMovimentacoes, useAjusteInventario } from './useEstoque'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { formatBRL } from '@/lib/formatters'
import HelpButton from '@/components/HelpButton'
import {
  Package,
  Search,
  ArrowDownCircle,
  ArrowUpCircle,
  AlertTriangle,
  History,
  ClipboardCheck,
  Loader2,
  FileDown,
} from 'lucide-react'

export default function EstoquePage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { data: saldos, isLoading } = useEstoqueSaldos()
  const { data: ultimasMovs } = useMovimentacoes({ limit: 10 })
  const ajusteMut = useAjusteInventario()
  const [busca, setBusca] = useState('')
  const [showMovs, setShowMovs] = useState(false)
  const [ajusteOpen, setAjusteOpen] = useState(false)
  const [ajusteProdutoId, setAjusteProdutoId] = useState('')
  const [ajusteQtd, setAjusteQtd] = useState('')
  const [ajusteObs, setAjusteObs] = useState('')

  const filtrados = (saldos ?? []).filter(
    (s) =>
      s.produto_nome.toLowerCase().includes(busca.toLowerCase()) ||
      (s.produto_codigo && s.produto_codigo.toLowerCase().includes(busca.toLowerCase()))
  )

  const abaixoMinimo = (saldos ?? []).filter((s) => s.abaixo_minimo).length
  const totalValor = (saldos ?? []).reduce(
    (acc, s) => acc + s.saldo_quantidade * s.custo_medio,
    0
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Estoque Central</h1>
          <p className="mt-1 text-sm text-slate-500">Saldo atual e movimentacoes</p>
        </div>
        <div className="flex items-center gap-2">
          <HelpButton pageId="estoque" />
          <Button variant="outline" onClick={() => navigate('/estoque/entrada')}>
            <ArrowDownCircle className="mr-2 h-4 w-4 text-green-600" />
            Entrada
          </Button>
          <Button variant="outline" onClick={() => navigate('/estoque/entrada', { state: { autoOpenImportNF: true } })}>
            <FileDown className="mr-2 h-4 w-4 text-blue-600" />
            Importar NF
          </Button>
          <Button variant="outline" onClick={() => navigate('/estoque/saida')}>
            <ArrowUpCircle className="mr-2 h-4 w-4 text-red-500" />
            Saida
          </Button>
          <Button variant="outline" onClick={() => { setAjusteOpen(true); setAjusteProdutoId(''); setAjusteQtd(''); setAjusteObs('') }}>
            <ClipboardCheck className="mr-2 h-4 w-4 text-amber-500" />
            Ajuste
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total de Produtos</p>
          <p className="mt-1 text-2xl font-bold text-slate-800">{saldos?.length ?? 0}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Valor Total em Estoque</p>
          <p className="mt-1 text-2xl font-bold text-slate-800">{formatBRL(totalValor)}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Abaixo do Minimo</p>
          <p className="mt-1 text-2xl font-bold text-red-600">{abaixoMinimo}</p>
        </div>
      </div>

      {/* Busca + Toggle */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-md flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Buscar produto..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="pl-9"
          />
        </div>
        <Button variant="outline" size="sm" onClick={() => setShowMovs(!showMovs)}>
          <History className="mr-1.5 h-4 w-4" />
          {showMovs ? 'Ver Saldos' : 'Ultimas Movimentacoes'}
        </Button>
      </div>

      {isLoading ? (
        <div className="py-12 text-center text-sm text-slate-400">Carregando...</div>
      ) : !showMovs ? (
        /* Tabela de saldos */
        filtrados.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-200 py-16">
            <Package className="mb-3 h-12 w-12 text-slate-300" />
            <p className="text-sm font-medium text-slate-500">Nenhum produto encontrado</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="px-4 py-3 text-left font-medium text-slate-600">Codigo</th>
                  <th className="px-4 py-3 text-left font-medium text-slate-600">Produto</th>
                  <th className="px-4 py-3 text-left font-medium text-slate-600">Categoria</th>
                  <th className="px-4 py-3 text-right font-medium text-slate-600">Saldo</th>
                  <th className="px-4 py-3 text-left font-medium text-slate-600">Un.</th>
                  <th className="px-4 py-3 text-right font-medium text-slate-600">Custo Medio</th>
                  <th className="px-4 py-3 text-right font-medium text-slate-600">Valor Total</th>
                  <th className="px-4 py-3 text-center font-medium text-slate-600">Status</th>
                </tr>
              </thead>
              <tbody>
                {filtrados.map((s) => (
                  <tr key={s.produto_id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">
                      {s.produto_codigo || '-'}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">{s.produto_nome}</td>
                    <td className="px-4 py-3 text-slate-600">{s.categoria_nome ?? '-'}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-800">
                      {Number(s.saldo_quantidade).toLocaleString('pt-BR')}
                    </td>
                    <td className="px-4 py-3 text-slate-500">{s.unidade}</td>
                    <td className="px-4 py-3 text-right text-slate-600">
                      {formatBRL(s.custo_medio)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-800">
                      {formatBRL(s.saldo_quantidade * s.custo_medio)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {s.abaixo_minimo ? (
                        <Badge variant="destructive" className="gap-1">
                          <AlertTriangle className="h-3 w-3" />
                          Baixo
                        </Badge>
                      ) : (
                        <Badge variant="default">OK</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : (
        /* Ultimas movimentacoes */
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="px-4 py-3 text-left font-medium text-slate-600">Data</th>
                <th className="px-4 py-3 text-left font-medium text-slate-600">Tipo</th>
                <th className="px-4 py-3 text-left font-medium text-slate-600">Produto</th>
                <th className="px-4 py-3 text-right font-medium text-slate-600">Qtd</th>
                <th className="px-4 py-3 text-right font-medium text-slate-600">Custo Unit.</th>
                <th className="px-4 py-3 text-right font-medium text-slate-600">Total</th>
                <th className="px-4 py-3 text-left font-medium text-slate-600">Projeto</th>
                <th className="px-4 py-3 text-left font-medium text-slate-600">NF</th>
              </tr>
            </thead>
            <tbody>
              {(ultimasMovs ?? []).map((m) => (
                <tr key={m.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                    {new Date(m.created_at).toLocaleString('pt-BR')}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={m.tipo === 'entrada' ? 'default' : m.tipo === 'saida' ? 'destructive' : 'secondary'}>
                      {m.tipo === 'entrada' ? 'Entrada' : m.tipo === 'saida' ? 'Saida' : 'Ajuste'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-800">
                    {m.produtos?.nome ?? '-'}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-700">
                    {Number(m.quantidade).toLocaleString('pt-BR')}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-600">
                    {formatBRL(m.custo_unitario)}
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-slate-800">
                    {formatBRL(m.custo_total)}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{m.projetos?.nome ?? '-'}</td>
                  <td className="px-4 py-3 text-slate-500">{m.nota_fiscal ?? '-'}</td>
                </tr>
              ))}
              {(!ultimasMovs || ultimasMovs.length === 0) && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                    Nenhuma movimentacao registrada
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      {/* Dialog de Ajuste de Inventário */}
      <Dialog open={ajusteOpen} onOpenChange={setAjusteOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Ajuste de Inventario</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Produto *</Label>
              <select
                value={ajusteProdutoId}
                onChange={(e) => setAjusteProdutoId(e.target.value)}
                className="w-full rounded-md border px-3 py-2 text-sm"
              >
                <option value="">Selecione o produto...</option>
                {(saldos ?? []).map((s) => (
                  <option key={s.produto_id} value={s.produto_id}>
                    {s.produto_nome} (saldo: {Number(s.saldo_quantidade).toFixed(2)} {s.unidade})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Quantidade (positiva = encontrou a mais, negativa = a menos) *</Label>
              <Input
                type="number"
                step="0.01"
                value={ajusteQtd}
                onChange={(e) => setAjusteQtd(e.target.value)}
                placeholder="Ex: 5 ou -3"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Observacao (obrigatoria) *</Label>
              <Textarea
                value={ajusteObs}
                onChange={(e) => setAjusteObs(e.target.value)}
                placeholder="Ex: Contagem fisica 19/03/2026"
                rows={2}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setAjusteOpen(false)}>Cancelar</Button>
              <Button
                disabled={!ajusteProdutoId || !ajusteQtd || !ajusteObs.trim() || ajusteMut.isPending}
                onClick={async () => {
                  if (!user) return
                  try {
                    await ajusteMut.mutateAsync({
                      produto_id: ajusteProdutoId,
                      quantidade: parseFloat(ajusteQtd) || 0,
                      observacao: ajusteObs.trim(),
                      userId: user.id,
                    })
                    setAjusteOpen(false)
                  } catch (err: any) {
                    alert(`Erro: ${err?.message || 'Erro desconhecido'}`)
                  }
                }}
              >
                {ajusteMut.isPending && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
                Salvar Ajuste
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
