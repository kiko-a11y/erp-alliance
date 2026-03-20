import { useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { useProdutos, useCriarProduto, useAtualizarProduto, useCategorias, useCriarCategoria } from './useEstoque'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Plus, Package, Search, Edit2, X, Check, Trash2, Power } from 'lucide-react'
import type { UnidadeMedida } from '@/types'
import HelpButton from '@/components/HelpButton'

const UNIDADES: { value: UnidadeMedida; label: string }[] = [
  { value: 'un', label: 'Unidade' },
  { value: 'cx', label: 'Caixa' },
  { value: 'pc', label: 'Peca' },
  { value: 'kg', label: 'Kg' },
  { value: 'g', label: 'Gramas' },
  { value: 'lt', label: 'Litro' },
  { value: 'ml', label: 'mL' },
  { value: 'mt', label: 'Metro' },
  { value: 'mt2', label: 'm2' },
  { value: 'par', label: 'Par' },
  { value: 'kit', label: 'Kit' },
  { value: 'rl', label: 'Rolo' },
  { value: 'fl', label: 'Folha' },
  { value: 'pct', label: 'Pacote' },
]

interface FormState {
  nome: string
  descricao: string
  codigo: string
  categoria_id: string
  unidade: UnidadeMedida
  estoque_minimo: string
}

const EMPTY_FORM: FormState = {
  nome: '',
  descricao: '',
  codigo: '',
  categoria_id: '',
  unidade: 'un',
  estoque_minimo: '0',
}

export default function ProdutosPage() {
  const { user } = useAuth()
  const { data: produtos, isLoading } = useProdutos(false)
  const { data: categorias } = useCategorias()
  const criarMut = useCriarProduto()
  const atualizarMut = useAtualizarProduto()
  const criarCategoriaMut = useCriarCategoria()

  const [busca, setBusca] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [novaCategoria, setNovaCategoria] = useState('')

  const filtrados = (produtos ?? []).filter(
    (p) =>
      p.nome.toLowerCase().includes(busca.toLowerCase()) ||
      (p.codigo && p.codigo.toLowerCase().includes(busca.toLowerCase()))
  )

  const handleNovo = () => {
    setForm(EMPTY_FORM)
    setEditId(null)
    setShowForm(true)
  }

  const handleEditar = (prod: typeof filtrados[0]) => {
    setForm({
      nome: prod.nome,
      descricao: prod.descricao ?? '',
      codigo: prod.codigo ?? '',
      categoria_id: prod.categoria_id ?? '',
      unidade: prod.unidade,
      estoque_minimo: String(prod.estoque_minimo ?? 0),
    })
    setEditId(prod.id)
    setShowForm(true)
  }

  const handleSalvar = async () => {
    const payload = {
      nome: form.nome,
      descricao: form.descricao || null,
      codigo: form.codigo || null,
      categoria_id: form.categoria_id || null,
      unidade: form.unidade,
      estoque_minimo: Number(form.estoque_minimo) || 0,
      created_by: user?.id,
    }

    if (editId) {
      await atualizarMut.mutateAsync({ id: editId, ...payload })
    } else {
      await criarMut.mutateAsync(payload)
    }

    setShowForm(false)
    setEditId(null)
  }

  const handleCriarCategoria = async () => {
    if (!novaCategoria.trim()) return
    const cat = await criarCategoriaMut.mutateAsync(novaCategoria.trim())
    setForm((prev) => ({ ...prev, categoria_id: cat.id }))
    setNovaCategoria('')
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Produtos</h1>
          <p className="mt-1 text-sm text-slate-500">Cadastro de produtos do estoque</p>
        </div>
        <div className="flex items-center gap-2">
          <HelpButton pageId="produtos" />
          <Button onClick={handleNovo}>
            <Plus className="mr-2 h-4 w-4" />
            Novo Produto
          </Button>
        </div>
      </div>

      {/* Busca */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input
          placeholder="Buscar por nome ou codigo..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Modal Form */}
      {showForm && (
        <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-slate-800">
              {editId ? 'Editar Produto' : 'Novo Produto'}
            </h3>
            <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-slate-600">
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Nome *</label>
              <Input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Codigo</label>
              <Input value={form.codigo} onChange={(e) => setForm({ ...form, codigo: e.target.value })} placeholder="Ex: MAT-001" />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Unidade</label>
              <select
                value={form.unidade}
                onChange={(e) => setForm({ ...form, unidade: e.target.value as UnidadeMedida })}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              >
                {UNIDADES.map((u) => (
                  <option key={u.value} value={u.value}>{u.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Estoque Minimo</label>
              <Input type="number" value={form.estoque_minimo} onChange={(e) => setForm({ ...form, estoque_minimo: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Categoria</label>
              <select
                value={form.categoria_id}
                onChange={(e) => setForm({ ...form, categoria_id: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Sem categoria</option>
                {categorias?.map((c) => (
                  <option key={c.id} value={c.id}>{c.nome}</option>
                ))}
              </select>
              <div className="mt-2 flex gap-2">
                <Input
                  placeholder="Nova categoria..."
                  value={novaCategoria}
                  onChange={(e) => setNovaCategoria(e.target.value)}
                  className="h-8 text-xs"
                />
                <Button size="sm" variant="outline" onClick={handleCriarCategoria} disabled={!novaCategoria.trim()}>
                  <Plus className="h-3 w-3" />
                </Button>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Descricao</label>
              <Input value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowForm(false)}>Cancelar</Button>
            <Button onClick={handleSalvar} disabled={!form.nome.trim() || criarMut.isPending || atualizarMut.isPending}>
              <Check className="mr-1.5 h-4 w-4" />
              {editId ? 'Salvar' : 'Criar'}
            </Button>
          </div>
        </div>
      )}

      {/* Tabela */}
      {isLoading ? (
        <div className="py-12 text-center text-sm text-slate-400">Carregando...</div>
      ) : filtrados.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-200 py-16">
          <Package className="mb-3 h-12 w-12 text-slate-300" />
          <p className="text-sm font-medium text-slate-500">Nenhum produto cadastrado</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="px-4 py-3 text-left font-medium text-slate-600">Codigo</th>
                <th className="px-4 py-3 text-left font-medium text-slate-600">Nome</th>
                <th className="px-4 py-3 text-left font-medium text-slate-600">Categoria</th>
                <th className="px-4 py-3 text-left font-medium text-slate-600">Unidade</th>
                <th className="px-4 py-3 text-left font-medium text-slate-600">Est. Min.</th>
                <th className="px-4 py-3 text-left font-medium text-slate-600">Status</th>
                <th className="px-4 py-3 text-left font-medium text-slate-600">Acoes</th>
              </tr>
            </thead>
            <tbody>
              {filtrados.map((p) => (
                <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{p.codigo || '-'}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">{p.nome}</td>
                  <td className="px-4 py-3 text-slate-600">{p.produto_categorias?.nome ?? '-'}</td>
                  <td className="px-4 py-3 text-slate-600">{p.unidade}</td>
                  <td className="px-4 py-3 text-slate-600">{p.estoque_minimo}</td>
                  <td className="px-4 py-3">
                    <Badge variant={p.ativo ? 'default' : 'secondary'}>
                      {p.ativo ? 'Ativo' : 'Inativo'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="sm" onClick={() => handleEditar(p)}>
                        <Edit2 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className={p.ativo ? 'text-amber-500 hover:text-amber-700' : 'text-green-500 hover:text-green-700'}
                        onClick={async () => {
                          await atualizarMut.mutateAsync({ id: p.id, ativo: !p.ativo })
                        }}
                        title={p.ativo ? 'Desativar' : 'Ativar'}
                      >
                        <Power className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-400 hover:text-red-600"
                        onClick={async () => {
                          if (!confirm(`Excluir "${p.nome}"? Essa acao nao pode ser desfeita.`)) return
                          try {
                            const db = (await import('@/lib/supabase')).supabase as any
                            const { error } = await db.from('produtos').delete().eq('id', p.id)
                            if (error) throw error
                            // Invalidar cache
                            window.location.reload()
                          } catch (err: any) {
                            alert(`Erro ao excluir: ${err?.message || 'Produto pode ter movimentacoes vinculadas'}`)
                          }
                        }}
                        title="Excluir"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
