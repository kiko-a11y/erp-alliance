import { useState, useEffect, useMemo, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Loader2, AlertTriangle, Upload, FileText, Search, ExternalLink, Copy, Check, CheckCircle2, Receipt, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { formatBRL, parseBRL, formatCNPJ, formatCPF } from '@/lib/formatters'
import { useAuth } from '@/contexts/AuthContext'
import { useEmpresasSelect } from '@/modules/empresas/useEmpresas'
import {
  useContaPagar,
  useCreateContaPagar,
  useUpdateContaPagar,
  useUploadNF,
  useBusinessUnitsWithType,
  useClientesByBU,
  useProjetosFiltered,
  useSearchFornecedores,
  useProjetoGruposSelect,
  usePlanoContasAdmin,
  useFaixaPreco,
  FORMA_PAGAMENTO_LABELS,
  type ContaPagarInsert,
} from './useContasPagar'
import type { Fornecedor } from '@/types'
import { useNFsPendentesByFornecedor } from '@/modules/fiscal/useFiscal'
import { Badge } from '@/components/ui/badge'
import HelpButton from '@/components/HelpButton'

// ---------- Mask helper ----------

function maskBRL(value: string): string {
  const digits = value.replace(/\D/g, '')
  if (!digits) return ''
  const num = parseInt(digits, 10) / 100
  return num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// ---------- Types ----------

type TipoDespesa = 'projeto' | 'administrativa'

// BUs que auto-selecionam "Cliente Interno"
const BU_TIPOS_CLIENTE_INTERNO = ['eventos_cidade', 'complex']

type TipoItem = 'produto' | 'servico'

interface FormData {
  empresa_id: string
  tipo_despesa: TipoDespesa
  tipo_item: TipoItem
  bu_id: string
  cliente_id: string
  projeto_id: string
  grupo_id: string
  subgrupo_id: string
  plano_contas_admin_id: string
  fornecedor_id: string
  descricao: string
  numero_nf: string
  quantidade: string
  valor_unitario: string
  data_pagamento_desejada: string
  forma_pagamento: string
}

const INITIAL_FORM: FormData = {
  empresa_id: '',
  tipo_despesa: 'projeto',
  tipo_item: 'servico',
  bu_id: '',
  cliente_id: '',
  projeto_id: '',
  grupo_id: '',
  subgrupo_id: '',
  plano_contas_admin_id: '',
  fornecedor_id: '',
  descricao: '',
  numero_nf: '',
  quantidade: '1',
  valor_unitario: '',
  data_pagamento_desejada: '',
  forma_pagamento: '',
}

// ---------- Component ----------

export default function ContaPagarForm({ standalone = false }: { standalone?: boolean }) {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const isEditing = !!id
  const { user } = useAuth()

  const [form, setForm] = useState<FormData>(INITIAL_FORM)
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({})
  const [nfFile, setNfFile] = useState<File | null>(null)
  const [semNF, setSemNF] = useState(false)
  const [successData, setSuccessData] = useState<{ id: string; numero_programacao: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const [datasExtras, setDatasExtras] = useState<{ data: string; valor: string }[]>([])

  // Fornecedor autocomplete state
  const [fornecedorSearch, setFornecedorSearch] = useState('')
  const [fornecedorSearchDebounced, setFornecedorSearchDebounced] = useState('')
  const [showFornecedorDropdown, setShowFornecedorDropdown] = useState(false)
  const [selectedFornecedor, setSelectedFornecedor] = useState<{
    id: string
    razao_social: string
    dados_bancarios: Fornecedor['dados_bancarios']
  } | null>(null)
  const fornecedorRef = useRef<HTMLDivElement>(null)
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Queries
  const { data: conta, isLoading: loadingConta } = useContaPagar(id)
  const { data: businessUnits } = useBusinessUnitsWithType()
  const { data: clientes } = useClientesByBU(form.bu_id || undefined)
  const { data: projetos } = useProjetosFiltered(form.bu_id || undefined, form.cliente_id || undefined)
  const { data: grupos } = useProjetoGruposSelect(form.projeto_id || undefined)
  const { data: planoContas } = usePlanoContasAdmin()
  const { data: faixaPreco } = useFaixaPreco(form.subgrupo_id || undefined)
  const { data: empresas } = useEmpresasSelect()
  const { data: fornecedoresResults } = useSearchFornecedores(fornecedorSearchDebounced)
  const { data: nfsPendentes } = useNFsPendentesByFornecedor(form.fornecedor_id || undefined)

  // Mutations
  const createMutation = useCreateContaPagar()
  const updateMutation = useUpdateContaPagar()
  const uploadNFMutation = useUploadNF()

  // Subgrupos do grupo selecionado
  const subgrupos = useMemo(() => {
    if (!grupos || !form.grupo_id) return []
    const grupo = grupos.find((g) => g.id === form.grupo_id)
    return grupo?.subgrupos ?? []
  }, [grupos, form.grupo_id])

  // BU selecionada (para checar tipo_bu)
  const buSelecionada = useMemo(() => {
    if (!businessUnits || !form.bu_id) return null
    return businessUnits.find((bu) => bu.id === form.bu_id) ?? null
  }, [businessUnits, form.bu_id])

  // Auto-selecionar "Cliente Interno" para BUs de eventos
  useEffect(() => {
    if (!buSelecionada || !clientes || clientes.length === 0) return
    if (BU_TIPOS_CLIENTE_INTERNO.includes(buSelecionada.tipo_bu)) {
      const clienteInterno = clientes.find(
        (c) => c.razao_social.toLowerCase().includes('interno') || c.razao_social.toLowerCase().includes('nasala')
      )
      if (clienteInterno) {
        setForm((prev) => ({ ...prev, cliente_id: clienteInterno.id }))
      }
    }
  }, [buSelecionada, clientes])

  // Preencher form ao editar
  useEffect(() => {
    if (conta && isEditing) {
      setForm({
        empresa_id: (conta as any).empresa_id ?? '',
        tipo_despesa: conta.projeto_id ? 'projeto' : 'administrativa',
        tipo_item: (conta as any).tipo_item === 'produto' ? 'produto' : 'servico',
        bu_id: conta.bu_id,
        cliente_id: '', // sera resolvido quando clientes carregar
        projeto_id: conta.projeto_id ?? '',
        grupo_id: '',
        subgrupo_id: conta.projeto_subgrupo_id ?? '',
        plano_contas_admin_id: conta.plano_contas_admin_id ?? '',
        fornecedor_id: conta.fornecedor_id,
        descricao: conta.descricao,
        numero_nf: conta.numero_nf ?? '',
        quantidade: conta.quantidade?.toString() ?? '1',
        valor_unitario: conta.valor_unitario ? maskBRL((conta.valor_unitario).toString()) : '',
        data_pagamento_desejada: conta.data_pagamento_desejada,
        forma_pagamento: conta.forma_pagamento,
      })

      // Setar fornecedor selecionado
      if (conta.fornecedores) {
        setSelectedFornecedor({
          id: conta.fornecedor_id,
          razao_social: conta.fornecedores.razao_social,
          dados_bancarios: conta.fornecedores.dados_bancarios ?? {},
        })
        setFornecedorSearch(conta.fornecedores.razao_social)
      }
    }
  }, [conta, isEditing])

  // Ao carregar grupos do projeto, encontrar o grupo do subgrupo selecionado
  useEffect(() => {
    if (grupos && form.subgrupo_id && !form.grupo_id) {
      for (const grupo of grupos) {
        if (grupo.subgrupos?.some((s) => s.id === form.subgrupo_id)) {
          setForm((prev) => ({ ...prev, grupo_id: grupo.id }))
          break
        }
      }
    }
  }, [grupos, form.subgrupo_id, form.grupo_id])

  // Fechar dropdown do fornecedor ao clicar fora
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (fornecedorRef.current && !fornecedorRef.current.contains(e.target as Node)) {
        setShowFornecedorDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  function updateField(field: keyof FormData, value: string | boolean) {
    setForm((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }))
    }
  }

  // Debounce da busca de fornecedor
  function handleFornecedorSearchChange(value: string) {
    setFornecedorSearch(value)
    setShowFornecedorDropdown(true)

    // Se o usuario apagou o texto, limpar selecao
    if (!value.trim()) {
      setSelectedFornecedor(null)
      updateField('fornecedor_id', '')
    }

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)
    debounceTimerRef.current = setTimeout(() => {
      setFornecedorSearchDebounced(value.trim())
    }, 400)
  }

  function handleSelectFornecedor(f: {
    id: string
    razao_social: string
    dados_bancarios: Fornecedor['dados_bancarios']
  }) {
    setSelectedFornecedor(f)
    setFornecedorSearch(f.razao_social)
    updateField('fornecedor_id', f.id)
    setShowFornecedorDropdown(false)
  }

  // Calculo do valor total
  const valorTotal = useMemo(() => {
    const qtd = parseInt(form.quantidade, 10) || 0
    const unit = parseBRL(form.valor_unitario)
    return Math.round(qtd * unit)
  }, [form.quantidade, form.valor_unitario])

  // Alerta de preco
  const alertaPreco = useMemo(() => {
    if (!faixaPreco || !form.valor_unitario) return null
    const valorUnit = parseBRL(form.valor_unitario)
    if (valorUnit <= 0) return null
    if (valorUnit < faixaPreco.valor_minimo || valorUnit > faixaPreco.valor_maximo) {
      return {
        mensagem: `Valor fora da faixa esperada (${formatBRL(faixaPreco.valor_minimo)} - ${formatBRL(faixaPreco.valor_maximo)})`,
        descricao: faixaPreco.descricao,
      }
    }
    return null
  }, [faixaPreco, form.valor_unitario])

  function validate(): boolean {
    const newErrors: Partial<Record<string, string>> = {}

    if (form.tipo_despesa === 'projeto') {
      if (!form.projeto_id) newErrors.projeto_id = 'Selecione um projeto'
      if (!form.subgrupo_id) newErrors.subgrupo_id = 'Selecione um subgrupo de custo'
    } else {
      if (!form.plano_contas_admin_id) newErrors.plano_contas_admin_id = 'Selecione uma conta administrativa'
    }

    if (!form.bu_id) newErrors.bu_id = 'Selecione a BU'
    if (!form.fornecedor_id) newErrors.fornecedor_id = 'Selecione um fornecedor'
    if (!form.descricao.trim()) newErrors.descricao = 'Descricao e obrigatoria'
    if (!form.valor_unitario || parseBRL(form.valor_unitario) <= 0) {
      newErrors.valor_unitario = 'Valor unitario deve ser maior que zero'
    }
    if (!form.data_pagamento_desejada) {
      newErrors.data_pagamento_desejada = 'Data de pagamento e obrigatoria'
    } else if (!isEditing && form.data_pagamento_desejada < new Date().toISOString().split('T')[0]) {
      newErrors.data_pagamento_desejada = 'Data nao pode ser anterior a hoje'
    }
    if (!form.forma_pagamento) newErrors.forma_pagamento = 'Forma de pagamento e obrigatoria'

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const [submitError, setSubmitError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitError(null)
    if (!validate() || !user) return

    const quantidade = parseInt(form.quantidade, 10) || 1
    const valorUnitario = parseBRL(form.valor_unitario)
    const valor = Math.round(quantidade * valorUnitario)

    const payload: ContaPagarInsert = {
      empresa_id: form.empresa_id || undefined,
      fornecedor_id: form.fornecedor_id,
      bu_id: form.bu_id,
      tipo_item: form.tipo_item,
      projeto_id: form.tipo_despesa === 'projeto' ? form.projeto_id : undefined,
      projeto_subgrupo_id: form.tipo_despesa === 'projeto' ? form.subgrupo_id : undefined,
      plano_contas_admin_id: form.tipo_despesa === 'administrativa' ? form.plano_contas_admin_id : undefined,
      descricao: form.descricao.trim(),
      valor,
      numero_nf: form.numero_nf.trim() || undefined,
      quantidade,
      valor_unitario: valorUnitario,
      data_pagamento_desejada: form.data_pagamento_desejada,
      forma_pagamento: form.forma_pagamento,
      created_by: user.id,
    }

    // Timeout de 30s para evitar botao girando infinitamente
    const timeout = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Timeout: a requisicao demorou mais de 30 segundos. Verifique sua conexao e tente novamente.')), 30000)
    )

    try {
      if (isEditing) {
        await Promise.race([updateMutation.mutateAsync({ id, ...payload }), timeout])
        if (nfFile) {
          await uploadNFMutation.mutateAsync({ contaId: id, file: nfFile })
        }
        navigate(`/contas-a-pagar/${id}`)
      } else {
        // Se tem datas extras, criar uma programação para cada data
        const parcelasCompletas = [
          { data: form.data_pagamento_desejada, valor: '' },
          ...datasExtras.filter((d) => d.data),
        ]
        const qtdParcelas = parcelasCompletas.length

        if (qtdParcelas > 1) {
          // Verificar se alguma parcela tem valor customizado
          const temValoresCustom = parcelasCompletas.some((p) => p.valor && parseBRL(p.valor) > 0)
          let ultimaConta: any = null

          for (let i = 0; i < qtdParcelas; i++) {
            let vParcela: number
            let vuParcela: number

            if (temValoresCustom) {
              const valCustom = parseBRL(parcelasCompletas[i].valor)
              vParcela = valCustom > 0 ? valCustom : 0
              vuParcela = quantidade > 0 ? Math.round(vParcela / quantidade) : vParcela
            } else {
              const valorParcela = Math.round(valor / qtdParcelas)
              const valorUnitParcela = Math.round(valorUnitario / qtdParcelas)
              vParcela = i === qtdParcelas - 1 ? valor - valorParcela * (qtdParcelas - 1) : valorParcela
              vuParcela = i === qtdParcelas - 1 ? valorUnitario - valorUnitParcela * (qtdParcelas - 1) : valorUnitParcela
            }

            const parcelaPayload = {
              ...payload,
              valor: vParcela,
              valor_unitario: vuParcela,
              data_pagamento_desejada: parcelasCompletas[i].data,
              descricao: `${payload.descricao} (${i + 1}/${qtdParcelas})`,
            }

            const novaConta = await Promise.race([createMutation.mutateAsync(parcelaPayload), timeout])
            if (i === 0 && nfFile) {
              await uploadNFMutation.mutateAsync({ contaId: novaConta.id, file: nfFile })
            }
            ultimaConta = novaConta
          }

          if (standalone) {
            setSuccessData({ id: ultimaConta.id, numero_programacao: (ultimaConta as any).numero_programacao ?? '' })
          } else {
            navigate('/contas-a-pagar')
          }
        } else {
          const novaConta = await Promise.race([createMutation.mutateAsync(payload), timeout])
          if (nfFile) {
            await uploadNFMutation.mutateAsync({ contaId: novaConta.id, file: nfFile })
          }
          if (standalone) {
            setSuccessData({ id: novaConta.id, numero_programacao: (novaConta as any).numero_programacao ?? '' })
          } else {
            navigate(`/contas-a-pagar/${novaConta.id}`)
          }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido ao salvar'
      setSubmitError(msg)
      console.error('Erro ao salvar conta a pagar:', err)
    }
  }

  const saving = createMutation.isPending || updateMutation.isPending || uploadNFMutation.isPending
  const mutationError = createMutation.error || updateMutation.error || uploadNFMutation.error

  if (isEditing && loadingConta) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    )
  }

  if (successData) {
    return (
      <div className="mx-auto max-w-md py-12 text-center space-y-6">
        <div className="flex justify-center">
          <div className="rounded-full bg-emerald-100 p-4">
            <CheckCircle2 className="h-12 w-12 text-emerald-600" />
          </div>
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-800">Pagamento programado!</h2>
          <p className="text-sm text-slate-500 mt-1">Sua programacao foi criada com sucesso.</p>
        </div>
        {successData.numero_programacao && (
          <div className="flex items-center justify-center">
            <div className="inline-flex items-center gap-2 bg-slate-100 rounded-lg px-5 py-3">
              <span className="font-mono text-lg font-bold text-slate-800">{successData.numero_programacao}</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(successData.numero_programacao)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 2000)
                }}
                className="p-1.5 rounded-md hover:bg-slate-200 transition-colors"
                title="Copiar codigo"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4 text-slate-500" />}
              </button>
            </div>
          </div>
        )}
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Button
            onClick={() => {
              setSuccessData(null)
              setForm(INITIAL_FORM)
              setNfFile(null)
              setSemNF(false)
              setSelectedFornecedor(null)
              setFornecedorSearch('')
              setFornecedorSearchDebounced('')
            }}
            className="w-full sm:w-auto"
          >
            Programar outro pagamento
          </Button>
          <Button variant="outline" onClick={() => navigate(`/contas-a-pagar/${successData.id}`)} className="w-full sm:w-auto">
            Ver detalhes
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        {!standalone && (
          <Button variant="ghost" size="icon" onClick={() => navigate('/contas-a-pagar')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
        )}
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-slate-800">
            {isEditing ? 'Editar Programacao' : 'Nova Programacao de Pagamento'}
          </h1>
          <p className="text-sm text-slate-500">
            {isEditing ? 'Atualize os dados da programacao' : 'Programe um novo pagamento'}
          </p>
        </div>
        <HelpButton pageId="programar-pagamento" />
      </div>

      {(mutationError || submitError) && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <p className="font-medium">Erro ao salvar</p>
          <p className="mt-1">{submitError || mutationError?.message}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Secao 1: Vinculacao */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Vinculacao</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Empresa */}
            <div className="space-y-1.5">
              <Label>Empresa</Label>
              <Select
                value={form.empresa_id}
                onValueChange={(v) => updateField('empresa_id', v === '_none' ? '' : v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione a empresa..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none">Nenhuma</SelectItem>
                  {empresas?.map((e) => (
                    <SelectItem key={e.id} value={e.id}>{e.razao_social} ({e.cnpj})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Tipo de despesa */}
            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="tipo_despesa"
                  checked={form.tipo_despesa === 'projeto'}
                  onChange={() => {
                    updateField('tipo_despesa', 'projeto')
                    setForm((prev) => ({ ...prev, plano_contas_admin_id: '' }))
                  }}
                  className="accent-slate-800"
                />
                <span className="text-sm">Projeto / Evento</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="tipo_despesa"
                  checked={form.tipo_despesa === 'administrativa'}
                  onChange={() => {
                    updateField('tipo_despesa', 'administrativa')
                    setForm((prev) => ({ ...prev, projeto_id: '', grupo_id: '', subgrupo_id: '', cliente_id: '' }))
                  }}
                  className="accent-slate-800"
                />
                <span className="text-sm">Administrativa</span>
              </label>
            </div>

            {/* BU — sempre primeiro */}
            <div className="space-y-1.5">
              <Label>Business Unit *</Label>
              <Select
                value={form.bu_id}
                onValueChange={(v) => {
                  const val = v === '_none' ? '' : v
                  updateField('bu_id', val)
                  // Resetar cascading
                  setForm((prev) => ({ ...prev, bu_id: val, cliente_id: '', projeto_id: '', grupo_id: '', subgrupo_id: '' }))
                }}
              >
                <SelectTrigger className={errors.bu_id ? 'border-red-500' : ''}>
                  <SelectValue placeholder="Selecione a BU..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none">Selecione...</SelectItem>
                  {businessUnits?.map((bu) => (
                    <SelectItem key={bu.id} value={bu.id}>{bu.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.bu_id && <p className="text-xs text-red-600">{errors.bu_id}</p>}
            </div>

            {form.tipo_despesa === 'projeto' && form.bu_id ? (
              <>
                {/* Cliente */}
                <div className="space-y-1.5">
                  <Label>Cliente</Label>
                  <Select
                    value={form.cliente_id}
                    onValueChange={(v) => {
                      const val = v === '_none' ? '' : v
                      updateField('cliente_id', val)
                      setForm((prev) => ({ ...prev, cliente_id: val, projeto_id: '', grupo_id: '', subgrupo_id: '' }))
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione o cliente..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_none">Todos os clientes</SelectItem>
                      {clientes?.map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.razao_social}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Projeto */}
                <div className="space-y-1.5">
                  <Label>Projeto *</Label>
                  <Select
                    value={form.projeto_id}
                    onValueChange={(v) => {
                      updateField('projeto_id', v === '_none' ? '' : v)
                      setForm((prev) => ({ ...prev, projeto_id: v === '_none' ? '' : v, grupo_id: '', subgrupo_id: '' }))
                    }}
                  >
                    <SelectTrigger className={errors.projeto_id ? 'border-red-500' : ''}>
                      <SelectValue placeholder="Selecione o projeto..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_none">Selecione...</SelectItem>
                      {projetos?.map((p) => (
                        <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.projeto_id && <p className="text-xs text-red-600">{errors.projeto_id}</p>}
                </div>

                {/* Grupo + Subgrupo */}
                {form.projeto_id && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Grupo de Custo</Label>
                      <Select
                        value={form.grupo_id}
                        onValueChange={(v) => {
                          updateField('grupo_id', v === '_none' ? '' : v)
                          setForm((prev) => ({ ...prev, grupo_id: v === '_none' ? '' : v, subgrupo_id: '' }))
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Selecione o grupo..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="_none">Selecione...</SelectItem>
                          {grupos?.map((g) => (
                            <SelectItem key={g.id} value={g.id}>
                              {g.numero}. {g.nome}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label>Subgrupo (Tipo de Custo) *</Label>
                      <Select
                        value={form.subgrupo_id}
                        onValueChange={(v) => updateField('subgrupo_id', v === '_none' ? '' : v)}
                      >
                        <SelectTrigger className={errors.subgrupo_id ? 'border-red-500' : ''}>
                          <SelectValue placeholder="Selecione o subgrupo..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="_none">Selecione...</SelectItem>
                          {subgrupos.map((s) => (
                            <SelectItem key={s.id} value={s.id}>{s.nome}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {errors.subgrupo_id && <p className="text-xs text-red-600">{errors.subgrupo_id}</p>}
                    </div>
                  </div>
                )}
              </>
            ) : form.tipo_despesa === 'administrativa' && form.bu_id ? (
              <div className="space-y-1.5">
                <Label>Conta Administrativa *</Label>
                <Select
                  value={form.plano_contas_admin_id}
                  onValueChange={(v) => updateField('plano_contas_admin_id', v === '_none' ? '' : v)}
                >
                  <SelectTrigger className={errors.plano_contas_admin_id ? 'border-red-500' : ''}>
                    <SelectValue placeholder="Selecione a conta..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">Selecione...</SelectItem>
                    {planoContas?.map((pc) => (
                      <SelectItem key={pc.id} value={pc.id}>
                        {pc.codigo} - {pc.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.plano_contas_admin_id && <p className="text-xs text-red-600">{errors.plano_contas_admin_id}</p>}
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* Secao 2: Fornecedor — Autocomplete */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Fornecedor</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5" ref={fornecedorRef}>
              <Label>Fornecedor *</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  value={fornecedorSearch}
                  onChange={(e) => handleFornecedorSearchChange(e.target.value)}
                  onFocus={() => { if (fornecedorSearch.length >= 2) setShowFornecedorDropdown(true) }}
                  placeholder="Digite o nome ou CNPJ do fornecedor..."
                  className={`pl-9 ${errors.fornecedor_id ? 'border-red-500' : ''}`}
                />

                {/* Dropdown de resultados */}
                {showFornecedorDropdown && fornecedorSearchDebounced.length >= 2 && (
                  <div className="absolute z-50 mt-1 w-full rounded-md border border-slate-200 bg-white shadow-lg max-h-60 overflow-y-auto">
                    {fornecedoresResults && fornecedoresResults.length > 0 ? (
                      <>
                        {fornecedoresResults.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            className="flex w-full items-center justify-between px-3 py-2.5 text-left hover:bg-slate-50 border-b border-slate-100 last:border-0"
                            onClick={() => handleSelectFornecedor(f)}
                          >
                            <div>
                              <p className="text-sm font-medium text-slate-800">{f.razao_social}</p>
                              {f.nome_fantasia && (
                                <p className="text-xs text-slate-500">{f.nome_fantasia}</p>
                              )}
                            </div>
                            <span className="text-xs text-slate-400 font-mono shrink-0 ml-2">
                              {f.cnpj ? formatCNPJ(f.cnpj) : f.cpf ? formatCPF(f.cpf) : ''}
                            </span>
                          </button>
                        ))}
                      </>
                    ) : (
                      <div className="px-3 py-3 text-sm text-slate-500">
                        Nenhum fornecedor encontrado.
                      </div>
                    )}

                    {/* Link para cadastrar novo */}
                    <a
                      href="/fornecedores/novo"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 px-3 py-2.5 text-sm font-medium text-blue-600 hover:bg-blue-50 border-t border-slate-200"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Cadastrar novo fornecedor
                    </a>
                  </div>
                )}
              </div>
              {errors.fornecedor_id && <p className="text-xs text-red-600">{errors.fornecedor_id}</p>}
            </div>

            {/* Dados bancarios do fornecedor */}
            {selectedFornecedor?.dados_bancarios && (
              <DadosBancariosCard dados={selectedFornecedor.dados_bancarios} />
            )}
          </CardContent>
        </Card>

        {/* NFs pendentes do fornecedor */}
        {nfsPendentes && nfsPendentes.length > 0 && !isEditing && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Receipt className="h-4 w-4" />
                NFs pendentes deste fornecedor
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground mb-3">
                Existem {nfsPendentes.length} nota(s) fiscal(is) sem pagamento vinculado.
                Clique para preencher automaticamente.
              </p>
              <div className="space-y-2">
                {nfsPendentes.map((nfp: any) => (
                  <button
                    key={nfp.id}
                    type="button"
                    className="w-full flex items-center justify-between rounded-md border border-slate-200 px-3 py-2.5 text-left hover:bg-blue-50 hover:border-blue-300 transition-colors"
                    onClick={() => {
                      // Preencher valor e descrição da NF
                      const valorCentavos = nfp.valor || 0
                      updateField('valor_unitario', maskBRL(valorCentavos.toString()))
                      updateField('numero_nf', nfp.numero_nf || '')
                      updateField('descricao', nfp.descricao_servico || `NF ${nfp.numero_nf || ''} - ${nfp.emitente_razao || ''}`.trim())
                      if (nfp.tipo_nf === 'servico') {
                        updateField('tipo_item', 'servico')
                      } else if (nfp.tipo_nf === 'produto') {
                        updateField('tipo_item', 'produto')
                      }
                    }}
                  >
                    <div>
                      <p className="text-sm font-medium">NF {nfp.numero_nf || '—'}</p>
                      <p className="text-xs text-muted-foreground">
                        {nfp.data_emissao || ''} {nfp.cfop ? `• CFOP ${nfp.cfop}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-xs">
                        {nfp.tipo_nf === 'servico' ? 'Serviço' : 'Produto'}
                      </Badge>
                      <span className="font-mono text-sm font-bold text-slate-700">
                        {formatBRL(nfp.valor || 0)}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Secao 3: Detalhes */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Detalhes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Tipo de item (fiscal) */}
            <div className="space-y-1.5">
              <Label>Tipo</Label>
              <div className="flex gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="tipo_item"
                    checked={form.tipo_item === 'servico'}
                    onChange={() => updateField('tipo_item', 'servico')}
                    className="accent-slate-800"
                  />
                  <span className="text-sm">Servico</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="tipo_item"
                    checked={form.tipo_item === 'produto'}
                    onChange={() => updateField('tipo_item', 'produto')}
                    className="accent-slate-800"
                  />
                  <span className="text-sm">Produto</span>
                </label>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Descricao *</Label>
              <Textarea
                value={form.descricao}
                onChange={(e) => updateField('descricao', e.target.value)}
                placeholder="Descreva o servico prestado..."
                rows={3}
                className={errors.descricao ? 'border-red-500' : ''}
              />
              {errors.descricao && <p className="text-xs text-red-600">{errors.descricao}</p>}
            </div>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={semNF}
                onChange={(e) => {
                  setSemNF(e.target.checked)
                  if (e.target.checked) {
                    updateField('numero_nf', '')
                    setNfFile(null)
                  }
                }}
                className="accent-slate-800 h-4 w-4"
              />
              <span className="text-sm text-slate-600">Sem nota fiscal</span>
            </label>

            {!semNF && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Numero da NF</Label>
                  <Input
                    value={form.numero_nf}
                    onChange={(e) => updateField('numero_nf', e.target.value)}
                    placeholder="Ex: 12345"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Upload da NF</Label>
                  <div className="flex items-center gap-2">
                    <label className="flex-1">
                      <div className="flex items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-sm cursor-pointer hover:bg-slate-50">
                        <Upload className="h-4 w-4 text-slate-400" />
                        <span className="text-slate-600">
                          {nfFile ? nfFile.name : conta?.arquivo_nf_url ? 'Arquivo existente' : 'Selecionar arquivo...'}
                        </span>
                      </div>
                      <input
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0]
                          if (file) setNfFile(file)
                        }}
                      />
                    </label>
                    {(nfFile || conta?.arquivo_nf_url) && (
                      <FileText className="h-4 w-4 text-emerald-600" />
                    )}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Secao 4: Valores */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Valores</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Quantidade</Label>
                <Input
                  type="number"
                  min="1"
                  step="1"
                  value={form.quantidade}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '')
                    updateField('quantidade', val || '')
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Valor Unitario *</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">R$</span>
                  <Input
                    value={form.valor_unitario}
                    onChange={(e) => updateField('valor_unitario', maskBRL(e.target.value))}
                    placeholder="0,00"
                    className={`pl-10 ${errors.valor_unitario ? 'border-red-500' : ''}`}
                  />
                </div>
                {errors.valor_unitario && <p className="text-xs text-red-600">{errors.valor_unitario}</p>}
              </div>

              <div className="space-y-1.5">
                <Label>Valor Total</Label>
                <div className="flex h-9 items-center rounded-md border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700">
                  {formatBRL(valorTotal)}
                </div>
              </div>
            </div>

            {/* Alerta de preco */}
            {alertaPreco && (
              <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3">
                <AlertTriangle className="mt-0.5 h-4 w-4 text-amber-600 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-amber-800">{alertaPreco.mensagem}</p>
                  {alertaPreco.descricao && (
                    <p className="text-xs text-amber-600 mt-0.5">{alertaPreco.descricao}</p>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Secao 5: Pagamento */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pagamento</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Data de Pagamento Desejada *</Label>
                <Input
                  type="date"
                  value={form.data_pagamento_desejada}
                  onChange={(e) => updateField('data_pagamento_desejada', e.target.value)}
                  min={isEditing ? undefined : new Date().toISOString().split('T')[0]}
                  className={errors.data_pagamento_desejada ? 'border-red-500' : ''}
                />
                {errors.data_pagamento_desejada && <p className="text-xs text-red-600">{errors.data_pagamento_desejada}</p>}
              </div>

              <div className="space-y-1.5">
                <Label>Forma de Pagamento *</Label>
                <Select
                  value={form.forma_pagamento}
                  onValueChange={(v) => updateField('forma_pagamento', v === '_none' ? '' : v)}
                >
                  <SelectTrigger className={errors.forma_pagamento ? 'border-red-500' : ''}>
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">Selecione...</SelectItem>
                    {Object.entries(FORMA_PAGAMENTO_LABELS).map(([key, label]) => (
                      <SelectItem key={key} value={key}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.forma_pagamento && <p className="text-xs text-red-600">{errors.forma_pagamento}</p>}
              </div>
            </div>

            {/* Datas extras de pagamento */}
            {!isEditing && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-slate-500">
                    Precisa parcelar em datas diferentes? Adicione mais datas abaixo.
                    Informe o valor de cada parcela ou deixe em branco para dividir igualmente.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setDatasExtras((prev) => [...prev, { data: '', valor: '' }])}
                    className="shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Adicionar data
                  </Button>
                </div>

                {datasExtras.map((parcela, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="text-xs text-slate-400 w-6 text-right">{idx + 2}.</span>
                    <Input
                      type="date"
                      value={parcela.data}
                      onChange={(e) => {
                        const newDatas = [...datasExtras]
                        newDatas[idx] = { ...newDatas[idx], data: e.target.value }
                        setDatasExtras(newDatas)
                      }}
                      min={new Date().toISOString().split('T')[0]}
                      className="flex-1"
                    />
                    <div className="flex items-center gap-1 flex-1">
                      <span className="text-xs text-slate-400">R$</span>
                      <Input
                        value={parcela.valor}
                        onChange={(e) => {
                          const newDatas = [...datasExtras]
                          newDatas[idx] = { ...newDatas[idx], valor: e.target.value }
                          setDatasExtras(newDatas)
                        }}
                        placeholder="Dividir igual"
                        className="flex-1"
                      />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-red-400 hover:text-red-600"
                      onClick={() => setDatasExtras((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}

                {datasExtras.length > 0 && valorTotal > 0 && (
                  <div className="rounded-md bg-blue-50 border border-blue-200 p-2.5 text-xs text-blue-700">
                    {datasExtras.some((p) => p.valor && parseBRL(p.valor) > 0)
                      ? `Sera criada ${datasExtras.length + 1} programacao(oes) com valores customizados`
                      : `Sera criada ${datasExtras.length + 1} programacao(oes) de ${formatBRL(Math.round(valorTotal / (datasExtras.length + 1)))} cada`
                    }
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Separator />

        {/* Acoes */}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
          <Button
            type="button"
            variant="outline"
            className="w-full sm:w-auto"
            onClick={() => navigate(isEditing ? `/contas-a-pagar/${id}` : '/contas-a-pagar')}
          >
            Cancelar
          </Button>
          <Button type="submit" disabled={saving} className="w-full sm:w-auto">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEditing ? 'Salvar Alteracoes' : 'Programar Pagamento'}
          </Button>
        </div>
      </form>
    </div>
  )
}

// ---------- Subcomponent: Dados Bancarios ----------

function DadosBancariosCard({ dados }: { dados: Fornecedor['dados_bancarios'] }) {
  if (!dados.banco && !dados.pix) return null

  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-1">
      <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Dados Bancarios</p>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
        {dados.banco && (
          <>
            <span className="text-slate-500">Banco:</span>
            <span className="text-slate-700">{dados.banco}</span>
          </>
        )}
        {dados.agencia && (
          <>
            <span className="text-slate-500">Agencia:</span>
            <span className="text-slate-700">{dados.agencia}</span>
          </>
        )}
        {dados.conta && (
          <>
            <span className="text-slate-500">Conta:</span>
            <span className="text-slate-700">{dados.conta} ({dados.tipo_conta ?? 'corrente'})</span>
          </>
        )}
        {dados.pix && (
          <>
            <span className="text-slate-500">PIX ({dados.tipo_pix ?? 'chave'}):</span>
            <span className="text-slate-700">{dados.pix}</span>
          </>
        )}
      </div>
    </div>
  )
}
