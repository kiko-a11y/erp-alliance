import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { useProdutos, useCriarMovimentacao } from './useEstoque'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ArrowLeft, Check, Plus, Trash2, FileDown } from 'lucide-react'
import { formatBRL } from '@/lib/formatters'
import type { TipoMovimentacaoEstoque } from '@/types'
import ImportarNFDialog, { type ResultadoImportacao } from './ImportarNFDialog'
import { useCriarProduto } from './useEstoque'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

interface ItemLinha {
  _key: string
  produto_id: string
  quantidade: string
  custo_unitario: string
}

function novaLinha(): ItemLinha {
  return { _key: crypto.randomUUID(), produto_id: '', quantidade: '', custo_unitario: '' }
}

export default function MovimentacaoForm() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuth()
  const tipo: TipoMovimentacaoEstoque = location.pathname.includes('entrada') ? 'entrada' : 'saida'

  const { data: produtos } = useProdutos()
  const criarMut = useCriarMovimentacao()
  const criarProdutoMut = useCriarProduto()

  const [showImportNF, setShowImportNF] = useState(false)
  const routeState = location.state as { preSelectedNfId?: string; autoOpenImportNF?: boolean } | null
  const preSelectedNfId = routeState?.preSelectedNfId

  // Auto-abrir importação de NF quando vindo da página fiscal ou estoque
  useEffect(() => {
    if (preSelectedNfId || routeState?.autoOpenImportNF) {
      setShowImportNF(true)
    }
  }, [preSelectedNfId, routeState?.autoOpenImportNF])

  // Fornecedores (entrada)
  const { data: fornecedores } = useQuery({
    queryKey: ['fornecedores-select'],
    enabled: tipo === 'entrada',
    queryFn: async () => {
      const { data, error } = await db
        .from('fornecedores')
        .select('id, razao_social')
        .eq('status', 'aprovado')
        .order('razao_social')
      if (error) throw error
      return data ?? []
    },
  })

  // Projetos (saida)
  const { data: projetos } = useQuery({
    queryKey: ['projetos-select'],
    enabled: tipo === 'saida',
    queryFn: async () => {
      const { data, error } = await db
        .from('projetos')
        .select('id, nome')
        .order('nome')
      if (error) throw error
      return data ?? []
    },
  })

  // Saldos do estoque (para puxar custo médio na saída)
  const { data: saldos } = useQuery({
    queryKey: ['estoque-saldos'],
    enabled: tipo === 'saida',
    queryFn: async () => {
      const { data, error } = await db.from('estoque_saldos').select('*')
      if (error) throw error
      return (data ?? []) as Array<{ produto_id: string; saldo_quantidade: number; custo_medio: number }>
    },
  })

  const [nota_fiscal, setNotaFiscal] = useState('')
  const [fornecedor_id, setFornecedorId] = useState('')
  const [projeto_id, setProjetoId] = useState('')
  const [observacao, setObservacao] = useState('')
  const [linhas, setLinhas] = useState<ItemLinha[]>([novaLinha()])
  const [salvando, setSalvando] = useState(false)

  const adicionarLinha = () => setLinhas((prev) => [...prev, novaLinha()])

  const removerLinha = (index: number) => {
    if (linhas.length <= 1) return
    setLinhas((prev) => prev.filter((_, i) => i !== index))
  }

  const atualizarLinha = (index: number, updates: Partial<ItemLinha>) => {
    // Se mudou o produto numa saída, preencher custo médio automaticamente
    if (tipo === 'saida' && updates.produto_id && saldos) {
      const saldo = saldos.find(s => s.produto_id === updates.produto_id)
      if (saldo && saldo.custo_medio > 0) {
        updates.custo_unitario = (saldo.custo_medio / 100).toFixed(2)
      }
    }
    setLinhas((prev) => prev.map((l, i) => (i === index ? { ...l, ...updates } : l)))
  }

  const custoTotalLinha = (l: ItemLinha) => {
    const qtd = Number(l.quantidade) || 0
    const custo = Math.round((Number(l.custo_unitario) || 0) * 100) // centavos
    return qtd * custo
  }

  const totalGeral = linhas.reduce((acc, l) => acc + custoTotalLinha(l), 0)

  const handleImportarNF = async (resultado: ResultadoImportacao) => {
    // Preencher NF e fornecedor
    setNotaFiscal(resultado.nota_fiscal)
    if (resultado.fornecedor_id) setFornecedorId(resultado.fornecedor_id)

    const novasLinhas: ItemLinha[] = []

    for (const item of resultado.itens) {
      // Tentar encontrar produto existente pelo nome
      const produtoExistente = (produtos ?? []).find(
        (p) => p.nome.toLowerCase() === item.produto_nome.toLowerCase()
      )

      let produtoId = produtoExistente?.id ?? ''

      // Se nao encontrou, criar o produto automaticamente
      if (!produtoId) {
        try {
          const novoProduto = await criarProdutoMut.mutateAsync({
            nome: item.produto_nome,
            unidade: 'un',
            created_by: user?.id,
          })
          produtoId = novoProduto.id
        } catch {
          // Se falhar ao criar, deixa sem produto para o usuario selecionar manualmente
        }
      }

      novasLinhas.push({
        _key: crypto.randomUUID(),
        produto_id: produtoId,
        quantidade: String(item.quantidade),
        custo_unitario: String((item.custo_unitario / 100).toFixed(2)),
      })
    }

    setLinhas(novasLinhas.length > 0 ? novasLinhas : [novaLinha()])
  }

  const handleSalvar = async () => {
    const linhasValidas = linhas.filter((l) => l.produto_id && Number(l.quantidade) > 0)
    if (linhasValidas.length === 0) return

    setSalvando(true)
    try {
      for (const l of linhasValidas) {
        const qtd = Number(l.quantidade)
        const custoUnit = Math.round((Number(l.custo_unitario) || 0) * 100)
        const custoTotal = qtd * custoUnit

        await criarMut.mutateAsync({
          produto_id: l.produto_id,
          tipo,
          quantidade: qtd,
          custo_unitario: custoUnit,
          custo_total: custoTotal,
          nota_fiscal: nota_fiscal || null,
          fornecedor_id: fornecedor_id || null,
          projeto_id: projeto_id || null,
          observacao: observacao || null,
          created_by: user?.id,
        })
      }
      navigate('/estoque')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate('/estoque')}>
          <ArrowLeft className="mr-1 h-4 w-4" />
          Voltar
        </Button>
        <h1 className="text-2xl font-bold text-slate-900">
          {tipo === 'entrada' ? 'Entrada de Estoque' : 'Saida de Estoque'}
        </h1>
        {tipo === 'entrada' && (
          <Button variant="outline" size="sm" onClick={() => setShowImportNF(true)} className="ml-auto">
            <FileDown className="mr-1.5 h-4 w-4" />
            Importar de NF
          </Button>
        )}
      </div>

      {/* Dados gerais */}
      <div className="grid gap-4 rounded-lg border border-slate-200 bg-white p-5 sm:grid-cols-2">
        {tipo === 'entrada' && (
          <>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Nota Fiscal</label>
              <Input value={nota_fiscal} onChange={(e) => setNotaFiscal(e.target.value)} placeholder="Numero da NF" />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Fornecedor</label>
              <select
                value={fornecedor_id}
                onChange={(e) => setFornecedorId(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Selecione...</option>
                {(fornecedores ?? []).map((f: any) => (
                  <option key={f.id} value={f.id}>{f.razao_social}</option>
                ))}
              </select>
            </div>
          </>
        )}

        {tipo === 'saida' && (
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Projeto *</label>
            <select
              value={projeto_id}
              onChange={(e) => setProjetoId(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Selecione o projeto...</option>
              {(projetos ?? []).map((p: any) => (
                <option key={p.id} value={p.id}>{p.nome}</option>
              ))}
            </select>
          </div>
        )}

        <div className={tipo === 'saida' ? '' : 'sm:col-span-2'}>
          <label className="mb-1 block text-sm font-medium text-slate-700">Observacao</label>
          <Input value={observacao} onChange={(e) => setObservacao(e.target.value)} placeholder="Observacao (opcional)" />
        </div>
      </div>

      {/* Itens */}
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <h3 className="mb-4 font-semibold text-slate-800">Itens</h3>

        <div className="space-y-3">
          {linhas.map((linha, i) => (
            <div key={linha._key} className="flex flex-wrap items-end gap-3">
              <div className="min-w-[200px] flex-1">
                {i === 0 && <label className="mb-1 block text-xs font-medium text-slate-500">Produto</label>}
                <select
                  value={linha.produto_id}
                  onChange={(e) => atualizarLinha(i, { produto_id: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Selecione...</option>
                  {(produtos ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.codigo ? `${p.codigo} - ` : ''}{p.nome} ({p.unidade})
                    </option>
                  ))}
                </select>
              </div>

              <div className="w-24">
                {i === 0 && <label className="mb-1 block text-xs font-medium text-slate-500">Qtd</label>}
                <Input
                  type="number"
                  placeholder="0"
                  value={linha.quantidade}
                  onChange={(e) => atualizarLinha(i, { quantidade: e.target.value })}
                />
              </div>

              <div className="w-32">
                {i === 0 && <label className="mb-1 block text-xs font-medium text-slate-500">Custo Unit. (R$)</label>}
                <Input
                  type="number"
                  step="0.01"
                  placeholder="0,00"
                  value={linha.custo_unitario}
                  onChange={(e) => atualizarLinha(i, { custo_unitario: e.target.value })}
                />
              </div>

              <div className="w-28">
                {i === 0 && <label className="mb-1 block text-xs font-medium text-slate-500">Total</label>}
                <div className="flex h-10 items-center rounded-md bg-slate-100 px-3 text-sm font-medium text-slate-700">
                  {formatBRL(custoTotalLinha(linha))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => removerLinha(i)}
                className="mb-0.5 text-slate-300 hover:text-red-500"
                disabled={linhas.length <= 1}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        <Button variant="outline" size="sm" onClick={adicionarLinha} className="mt-4">
          <Plus className="mr-1.5 h-3.5 w-3.5" />
          Adicionar item
        </Button>
      </div>

      {/* Rodape */}
      <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-5">
        <div>
          <p className="text-sm text-slate-500">Total Geral</p>
          <p className="text-xl font-bold text-slate-800">{formatBRL(totalGeral)}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => navigate('/estoque')}>Cancelar</Button>
          <Button onClick={handleSalvar} disabled={salvando}>
            <Check className="mr-1.5 h-4 w-4" />
            {salvando ? 'Salvando...' : tipo === 'entrada' ? 'Registrar Entrada' : 'Registrar Saida'}
          </Button>
        </div>
      </div>
      <ImportarNFDialog
        open={showImportNF}
        onClose={() => setShowImportNF(false)}
        onImportar={handleImportarNF}
        preSelectedNfId={preSelectedNfId}
      />
    </div>
  )
}
