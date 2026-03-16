import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatBRL } from '@/lib/formatters'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { useHistoricoPagamentos } from './usePainelFinanceiro'
import {
  Search,
  Loader2,
  Download,
  History,
  ExternalLink,
  FileText,
  CheckCircle2,
} from 'lucide-react'

// ---------- Helpers ----------

function formatDate(d: string | null): string {
  if (!d) return '-'
  const [y, m, day] = d.split('-')
  return `${day}/${m}/${y}`
}

const STATUS_LABELS: Record<string, string> = {
  pago: 'Pago',
  parcial: 'Parcial',
  conciliado: 'Conciliado',
  processado: 'Processado',
}

const FORMA_LABELS: Record<string, string> = {
  boleto: 'Boleto',
  ted: 'TED',
  pix: 'PIX',
  gps: 'GPS',
  darf: 'DARF',
  concessionaria: 'Concess.',
}

// ---------- Component ----------

export default function HistoricoTab() {
  const navigate = useNavigate()
  const [busca, setBusca] = useState('')
  const [periodoInicio, setPeriodoInicio] = useState('')
  const [periodoFim, setPeriodoFim] = useState('')

  const { data: historico, isLoading } = useHistoricoPagamentos({
    busca,
    periodo_inicio: periodoInicio || undefined,
    periodo_fim: periodoFim || undefined,
  })

  const totalPago = useMemo(() => {
    if (!historico) return 0
    return historico.reduce((s, c) => s + (c.valor_pago || c.valor || 0), 0)
  }, [historico])

  // Export CSV
  const handleExportar = () => {
    if (!historico?.length) return

    const BOM = '\uFEFF'
    const header = 'Numero;Fornecedor;Projeto;Descricao;Valor;Valor Pago;Data Pagamento;Forma;Status\n'
    const rows = historico.map((c) =>
      [
        c.numero_programacao || '',
        c.fornecedor?.razao_social || '',
        c.projeto?.nome || c.plano_contas_admin?.nome || '',
        `"${c.descricao.replace(/"/g, '""')}"`,
        (c.valor / 100).toFixed(2).replace('.', ','),
        ((c.valor_pago || 0) / 100).toFixed(2).replace('.', ','),
        c.data_pagamento_real || c.data_pagamento_desejada || '',
        FORMA_LABELS[c.forma_pagamento] || c.forma_pagamento,
        STATUS_LABELS[c.status] || c.status,
      ].join(';')
    ).join('\n')

    const blob = new Blob([BOM + header + rows], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `historico-pagamentos-${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
      {/* Filtros */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Buscar por descricao, numero, fornecedor..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500">De:</span>
          <input
            type="date"
            value={periodoInicio}
            onChange={(e) => setPeriodoInicio(e.target.value)}
            className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
          />
          <span className="text-xs text-slate-500">Ate:</span>
          <input
            type="date"
            value={periodoFim}
            onChange={(e) => setPeriodoFim(e.target.value)}
            className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
          />
        </div>
        <Button variant="outline" size="sm" className="gap-1" onClick={handleExportar}>
          <Download className="h-3 w-3" />
          Exportar CSV
        </Button>
      </div>

      {/* Tabela */}
      <div className="rounded-xl border bg-white shadow-sm">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
          </div>
        ) : !historico?.length ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <History className="mb-3 h-10 w-10 text-slate-300" />
            <p className="text-sm text-slate-500">Nenhum pagamento no historico</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-slate-50 text-left text-xs font-medium uppercase text-slate-500">
                    <th className="px-4 py-3">Nro</th>
                    <th className="px-4 py-3">Fornecedor</th>
                    <th className="px-4 py-3">Projeto</th>
                    <th className="px-4 py-3">Descricao</th>
                    <th className="px-4 py-3 text-right">Valor</th>
                    <th className="px-4 py-3 text-right">Pago</th>
                    <th className="px-4 py-3">Data Pgto</th>
                    <th className="px-4 py-3">Forma</th>
                    <th className="px-4 py-3">Responsavel</th>
                    <th className="px-4 py-3 text-center">Status</th>
                    <th className="px-4 py-3 text-center">Docs</th>
                    <th className="px-4 py-3 w-8"></th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {historico.map((cp) => (
                    <tr key={cp.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-2.5">
                        <span className="text-xs font-mono text-slate-600">
                          {cp.numero_programacao || '-'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        <p className="text-xs font-medium text-slate-800 truncate max-w-[160px]">
                          {cp.fornecedor?.razao_social || '-'}
                        </p>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-600 truncate max-w-[120px]">
                        {cp.projeto?.nome || cp.plano_contas_admin?.nome || '-'}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-600 truncate max-w-[180px]">
                        {cp.descricao}
                      </td>
                      <td className="px-4 py-2.5 text-right text-xs text-slate-600">
                        {formatBRL(cp.valor)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-xs font-semibold text-green-600">
                        {formatBRL(cp.valor_pago || 0)}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-700">
                        {formatDate(cp.data_pagamento_real || cp.data_pagamento_desejada)}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge variant="secondary" className="text-[10px]">
                          {FORMA_LABELS[cp.forma_pagamento] || cp.forma_pagamento}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-600">
                        {cp.responsavel?.nome?.split(' ')[0] || cp.criador?.nome?.split(' ')[0] || '-'}
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <Badge
                          variant={cp.status === 'conciliado' ? 'default' : 'secondary'}
                          className="text-[10px] gap-1"
                        >
                          <CheckCircle2 className="h-2.5 w-2.5" />
                          {STATUS_LABELS[cp.status] || cp.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <div className="flex items-center justify-center gap-1">
                          {(cp as any).comprovante_url && (
                            <span title="Comprovante"><FileText className="h-3.5 w-3.5 text-green-500" /></span>
                          )}
                          {cp.arquivo_nf_url && (
                            <span title="NF"><FileText className="h-3.5 w-3.5 text-blue-500" /></span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7"
                          onClick={() => navigate(`/contas-a-pagar/${cp.id}`)}
                        >
                          <ExternalLink className="h-3 w-3" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Total */}
            <div className="border-t bg-slate-50 px-4 py-3 text-right">
              <span className="text-sm text-slate-500">
                Total pago: <span className="font-bold text-green-600">{formatBRL(totalPago)}</span>
                {' '}({historico.length} pagamentos)
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
