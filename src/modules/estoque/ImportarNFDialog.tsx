import { useState, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { formatBRL } from '@/lib/formatters'
import { FileText, Search, Check, X, ArrowRight } from 'lucide-react'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

interface NFItem {
  descricao: string
  valor: number // centavos
  quantidade: number
}

interface NFResumida {
  id: string
  numero_nf?: string
  emitente_razao?: string
  emitente_cnpj?: string
  fornecedor_id?: string
  valor: number
  data_emissao?: string
  tipo_nf?: string
  icms_valor?: number
  pis_valor?: number
  cofins_valor?: number
  iss_valor?: number
  itens_json?: NFItem[]
  fornecedores?: { razao_social: string } | null
}

export interface ItemImportado {
  produto_nome: string
  quantidade: number
  custo_unitario: number // centavos (com impostos rateados)
  custo_sem_imposto: number // centavos
  impostos_rateados: number // centavos
}

export interface ResultadoImportacao {
  nota_fiscal: string
  fornecedor_id: string | null
  itens: ItemImportado[]
}

interface Props {
  open: boolean
  onClose: () => void
  onImportar: (resultado: ResultadoImportacao) => void
  /** Quando informado, pula a etapa de seleção e já abre direto na NF */
  preSelectedNfId?: string
}

export default function ImportarNFDialog({ open, onClose, onImportar, preSelectedNfId }: Props) {
  const [busca, setBusca] = useState('')
  const [nfSelecionada, setNfSelecionada] = useState<NFResumida | null>(null)
  const [incluirImpostos, setIncluirImpostos] = useState(true)

  // Buscar NFs recebidas (produto ou misto, validadas, com itens)
  const { data: nfs, isLoading } = useQuery<NFResumida[]>({
    queryKey: ['nfs-para-importar'],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await db
        .from('notas_fiscais')
        .select(`
          id, numero_nf, emitente_razao, emitente_cnpj, fornecedor_id,
          valor, data_emissao, tipo_nf,
          icms_valor, pis_valor, cofins_valor, iss_valor,
          itens_json,
          fornecedores(razao_social)
        `)
        .in('tipo_nf', ['produto', 'misto'])
        .in('status', ['pendente', 'validada', 'programada'])
        .not('itens_json', 'is', null)
        .order('data_emissao', { ascending: false })
        .limit(100)

      if (error) throw error
      return (data ?? []).filter((nf: any) => {
        const itens = nf.itens_json as NFItem[] | null
        return itens && itens.length > 0
      })
    },
  })

  // Auto-selecionar NF quando preSelectedNfId é fornecido
  useEffect(() => {
    if (open && preSelectedNfId && nfs && nfs.length > 0) {
      const found = nfs.find((nf) => nf.id === preSelectedNfId)
      if (found) {
        setNfSelecionada(found)
      }
    }
  }, [open, preSelectedNfId, nfs])

  // Reset quando o dialog fecha
  useEffect(() => {
    if (!open) {
      setNfSelecionada(null)
      setBusca('')
    }
  }, [open])

  if (!open) return null

  const nfsFiltradas = (nfs ?? []).filter((nf) => {
    const termo = busca.toLowerCase()
    return (
      !termo ||
      nf.numero_nf?.toLowerCase().includes(termo) ||
      nf.emitente_razao?.toLowerCase().includes(termo) ||
      nf.emitente_cnpj?.includes(termo)
    )
  })

  const handleConfirmar = () => {
    if (!nfSelecionada || !nfSelecionada.itens_json) return

    const itens = nfSelecionada.itens_json as NFItem[]
    const valorTotalItens = itens.reduce((acc, it) => acc + it.valor, 0)

    // Total de impostos da NF
    const totalImpostos =
      (nfSelecionada.icms_valor ?? 0) +
      (nfSelecionada.pis_valor ?? 0) +
      (nfSelecionada.cofins_valor ?? 0) +
      (nfSelecionada.iss_valor ?? 0)

    const resultado: ResultadoImportacao = {
      nota_fiscal: nfSelecionada.numero_nf ?? '',
      fornecedor_id: nfSelecionada.fornecedor_id ?? null,
      itens: itens.map((item) => {
        const proporcao = valorTotalItens > 0 ? item.valor / valorTotalItens : 0
        const impostosRateados = Math.round(totalImpostos * proporcao)
        const custoComImposto = item.valor + impostosRateados
        const custoUnitSemImposto =
          item.quantidade > 0 ? Math.round(item.valor / item.quantidade) : 0
        const custoUnitComImposto =
          item.quantidade > 0 ? Math.round(custoComImposto / item.quantidade) : 0

        return {
          produto_nome: item.descricao,
          quantidade: item.quantidade,
          custo_unitario: incluirImpostos ? custoUnitComImposto : custoUnitSemImposto,
          custo_sem_imposto: custoUnitSemImposto,
          impostos_rateados: impostosRateados,
        }
      }),
    }

    onImportar(resultado)
    onClose()
  }

  // Preview dos itens da NF selecionada
  const itensPreview = nfSelecionada?.itens_json as NFItem[] | undefined
  const totalImpostos = nfSelecionada
    ? (nfSelecionada.icms_valor ?? 0) +
      (nfSelecionada.pis_valor ?? 0) +
      (nfSelecionada.cofins_valor ?? 0) +
      (nfSelecionada.iss_valor ?? 0)
    : 0

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-800">Importar de Nota Fiscal</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6">
          {!nfSelecionada ? (
            /* Lista de NFs */
            <>
              <div className="relative mb-4">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  placeholder="Buscar por numero, emitente ou CNPJ..."
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  className="pl-9"
                />
              </div>

              {isLoading ? (
                <div className="py-8 text-center text-sm text-slate-400">Carregando NFs...</div>
              ) : nfsFiltradas.length === 0 ? (
                <div className="py-8 text-center text-sm text-slate-400">
                  Nenhuma NF com itens encontrada
                </div>
              ) : (
                <div className="max-h-[400px] space-y-2 overflow-y-auto">
                  {nfsFiltradas.map((nf) => {
                    const itens = nf.itens_json as NFItem[]
                    return (
                      <button
                        key={nf.id}
                        type="button"
                        onClick={() => setNfSelecionada(nf)}
                        className="flex w-full items-center gap-4 rounded-lg border border-slate-200 p-4 text-left transition-all hover:border-blue-300 hover:bg-blue-50/50"
                      >
                        <FileText className="h-8 w-8 shrink-0 text-slate-400" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-800">
                              NF {nf.numero_nf || 'S/N'}
                            </span>
                            <Badge variant="secondary" className="text-xs">
                              {itens.length} {itens.length === 1 ? 'item' : 'itens'}
                            </Badge>
                          </div>
                          <p className="truncate text-sm text-slate-500">
                            {nf.fornecedores?.razao_social ?? nf.emitente_razao ?? 'Sem emitente'}
                          </p>
                          <p className="text-xs text-slate-400">
                            {nf.data_emissao
                              ? new Date(nf.data_emissao).toLocaleDateString('pt-BR')
                              : ''}{' '}
                            — {formatBRL(nf.valor)}
                          </p>
                        </div>
                        <ArrowRight className="h-4 w-4 shrink-0 text-slate-300" />
                      </button>
                    )
                  })}
                </div>
              )}
            </>
          ) : (
            /* Preview dos itens */
            <>
              {!preSelectedNfId && (
                <button
                  type="button"
                  onClick={() => setNfSelecionada(null)}
                  className="mb-4 text-sm text-blue-600 hover:underline"
                >
                  ← Voltar para lista
                </button>
              )}

              <div className="mb-4 rounded-lg bg-slate-50 p-4">
                <p className="font-semibold text-slate-800">
                  NF {nfSelecionada.numero_nf || 'S/N'} —{' '}
                  {nfSelecionada.fornecedores?.razao_social ?? nfSelecionada.emitente_razao}
                </p>
                <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-500">
                  <span>Valor: {formatBRL(nfSelecionada.valor)}</span>
                  {totalImpostos > 0 && (
                    <span>
                      Impostos: {formatBRL(totalImpostos)}
                      {nfSelecionada.icms_valor ? ` (ICMS: ${formatBRL(nfSelecionada.icms_valor)})` : ''}
                      {nfSelecionada.pis_valor ? ` (PIS: ${formatBRL(nfSelecionada.pis_valor)})` : ''}
                      {nfSelecionada.cofins_valor ? ` (COFINS: ${formatBRL(nfSelecionada.cofins_valor)})` : ''}
                    </span>
                  )}
                </div>
              </div>

              {/* Toggle impostos */}
              <label className="mb-4 flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={incluirImpostos}
                  onChange={(e) => setIncluirImpostos(e.target.checked)}
                  className="rounded"
                />
                Incluir impostos no custo unitario (ratear proporcionalmente)
              </label>

              {/* Tabela de itens */}
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50">
                      <th className="px-4 py-2 text-left font-medium text-slate-600">Descricao</th>
                      <th className="px-4 py-2 text-right font-medium text-slate-600">Qtd</th>
                      <th className="px-4 py-2 text-right font-medium text-slate-600">Valor Item</th>
                      <th className="px-4 py-2 text-right font-medium text-slate-600">Impostos</th>
                      <th className="px-4 py-2 text-right font-medium text-slate-600">Custo Unit.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {itensPreview?.map((item, i) => {
                      const valorTotalItens = itensPreview.reduce((a, it) => a + it.valor, 0)
                      const proporcao = valorTotalItens > 0 ? item.valor / valorTotalItens : 0
                      const impostosRateados = Math.round(totalImpostos * proporcao)
                      const custoUnit = incluirImpostos
                        ? item.quantidade > 0
                          ? Math.round((item.valor + impostosRateados) / item.quantidade)
                          : 0
                        : item.quantidade > 0
                          ? Math.round(item.valor / item.quantidade)
                          : 0

                      return (
                        <tr key={i} className="border-b border-slate-100">
                          <td className="max-w-[200px] truncate px-4 py-2 text-slate-700">
                            {item.descricao}
                          </td>
                          <td className="px-4 py-2 text-right text-slate-600">
                            {item.quantidade}
                          </td>
                          <td className="px-4 py-2 text-right text-slate-600">
                            {formatBRL(item.valor)}
                          </td>
                          <td className="px-4 py-2 text-right text-slate-500">
                            {impostosRateados > 0 ? formatBRL(impostosRateados) : '-'}
                          </td>
                          <td className="px-4 py-2 text-right font-medium text-slate-800">
                            {formatBRL(custoUnit)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 border-t border-slate-200 px-6 py-4">
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          {nfSelecionada && (
            <Button onClick={handleConfirmar}>
              <Check className="mr-1.5 h-4 w-4" />
              Importar {itensPreview?.length ?? 0} itens
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
