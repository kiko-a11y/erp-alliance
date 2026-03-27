import { useState, useEffect, useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Loader2, Upload, FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatBRL, parseBRL } from '@/lib/formatters'
import { parseNFeXML } from '@/lib/parseNFeXML'
import type { NFData } from '@/lib/parseNFeXML'
import { useAuth } from '@/contexts/AuthContext'
import { useEmpresasSelect } from '@/modules/empresas/useEmpresas'
import { useBusinessUnitsSelect, useProjetosFiltered, useClientesByBU } from '@/modules/contas-a-pagar/useContasPagar'
import { usePlanoContasAdmin } from '@/modules/configuracoes/useConfiguracoes'
import {
  useContaReceber,
  useCreateContaReceber,
  useCreateContasReceberBatch,
  useUpdateContaReceber,
  useReceitaTipos,
  insertNotaFiscal,
  type ContaReceberInsert,
} from './useContasReceber'

// ---------- Mask helper ----------

function maskBRL(value: string): string {
  const digits = value.replace(/\D/g, '')
  if (!digits) return ''
  const num = parseInt(digits, 10) / 100
  return num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// ---------- Tipos de receita padrao ----------

const TIPOS_RECEITA_PADRAO = [
  'Pagamento cliente',
  'Bilheteria',
  'Venda Bar',
  'Venda Food',
  'Camarotes',
  'Patrocinio Verba Direta',
  'Patrocinio Lei ICMS',
  'Patrocinio Lei IR',
  'Bonificacao',
  'Rebate',
  'Estacionamento',
  'Baleiro',
  'Lojinha',
  'Brincadeiras',
  'Outras receitas',
]

// ---------- Form ----------

interface FormData {
  tipo_lancamento: 'projeto' | 'administrativa'
  empresa_id: string
  bu_id: string
  projeto_id: string
  cliente_id: string
  plano_contas_admin_id: string
  tipo_receita: string
  tipo_receita_detalhe: string
  descricao: string
  valor: string
  data_prevista: string
  nf_emitida: boolean
  numero_nf: string
  observacao: string
  parcelar: boolean
  num_parcelas: string
  intervalo_dias: string
  // Retenções
  iss_retido: boolean
  iss_valor: string
  irrf_retido: boolean
  irrf_valor: string
  pis_retido: boolean
  pis_valor: string
  cofins_retido: boolean
  cofins_valor: string
  csll_retido: boolean
  csll_valor: string
}

const INITIAL_FORM: FormData = {
  tipo_lancamento: 'projeto',
  empresa_id: '',
  bu_id: '',
  projeto_id: '',
  cliente_id: '',
  plano_contas_admin_id: '',
  tipo_receita: '',
  tipo_receita_detalhe: '',
  descricao: '',
  valor: '',
  data_prevista: '',
  nf_emitida: false,
  numero_nf: '',
  observacao: '',
  parcelar: false,
  num_parcelas: '2',
  intervalo_dias: '30',
  iss_retido: false,
  iss_valor: '',
  irrf_retido: false,
  irrf_valor: '',
  pis_retido: false,
  pis_valor: '',
  cofins_retido: false,
  cofins_valor: '',
  csll_retido: false,
  csll_valor: '',
}

export default function ContaReceberForm() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const isEditing = !!id

  const { data: contaExistente, isLoading: loadingConta } = useContaReceber(id)
  const createMutation = useCreateContaReceber()
  const createBatchMutation = useCreateContasReceberBatch()
  const updateMutation = useUpdateContaReceber()

  const [form, setForm] = useState<FormData>(INITIAL_FORM)
  const [saving, setSaving] = useState(false)
  const [erro, setErro] = useState('')
  const [nfData, setNfData] = useState<NFData | null>(null)

  // Dados de referencia
  const { data: bus } = useBusinessUnitsSelect()
  const { data: clientes } = useClientesByBU(form.bu_id || undefined)
  const { data: empresas } = useEmpresasSelect()
  const { data: projetos } = useProjetosFiltered(form.bu_id || undefined, form.cliente_id || undefined)
  const { data: receitaTipos } = useReceitaTipos(form.projeto_id || undefined)
  const { data: planoContas } = usePlanoContasAdmin()
  const planoContasReceita = (planoContas ?? []).filter((p: any) => p.tipo === 'receita')

  // Carregar dados da conta existente
  useEffect(() => {
    if (contaExistente && isEditing) {
      const tipoConhecido = TIPOS_RECEITA_PADRAO.some(
        (t) => t.toLowerCase() === (contaExistente.tipo_receita || '').toLowerCase()
      )
      setForm({
        tipo_lancamento: (contaExistente as any).tipo_lancamento || (contaExistente.projeto_id ? 'projeto' : 'administrativa'),
        empresa_id: (contaExistente as any).empresa_id || '',
        bu_id: contaExistente.bu_id || '',
        projeto_id: contaExistente.projeto_id || '',
        cliente_id: contaExistente.cliente_id || '',
        plano_contas_admin_id: (contaExistente as any).plano_contas_admin_id || '',
        tipo_receita: tipoConhecido ? contaExistente.tipo_receita : 'Outras receitas',
        tipo_receita_detalhe: tipoConhecido ? '' : contaExistente.tipo_receita || '',
        descricao: contaExistente.descricao || '',
        valor: contaExistente.valor ? maskBRL(contaExistente.valor.toString()) : '',
        data_prevista: contaExistente.data_prevista || '',
        nf_emitida: contaExistente.nf_emitida || false,
        numero_nf: contaExistente.numero_nf || '',
        observacao: contaExistente.observacao || '',
        parcelar: false,
        num_parcelas: '2',
        intervalo_dias: '30',
        iss_retido: contaExistente.iss_retido ?? false,
        iss_valor: contaExistente.iss_valor ? maskBRL(contaExistente.iss_valor.toString()) : '',
        irrf_retido: contaExistente.irrf_retido ?? false,
        irrf_valor: contaExistente.irrf_valor ? maskBRL(contaExistente.irrf_valor.toString()) : '',
        pis_retido: contaExistente.pis_retido ?? false,
        pis_valor: contaExistente.pis_valor ? maskBRL(contaExistente.pis_valor.toString()) : '',
        cofins_retido: contaExistente.cofins_retido ?? false,
        cofins_valor: contaExistente.cofins_valor ? maskBRL(contaExistente.cofins_valor.toString()) : '',
        csll_retido: contaExistente.csll_retido ?? false,
        csll_valor: contaExistente.csll_valor ? maskBRL(contaExistente.csll_valor.toString()) : '',
      })
    }
  }, [contaExistente, isEditing])

  // Opcoes de tipo de receita: padrao + do projeto (se selecionado)
  const tipoReceitaOptions = useMemo(() => {
    const doProjeto = (receitaTipos ?? []).map((r) => r.tipo_receita)
    // Merge sem duplicatas, priorizando os do projeto
    const merged = [...doProjeto]
    for (const p of TIPOS_RECEITA_PADRAO) {
      if (!merged.some((m) => m.toLowerCase() === p.toLowerCase())) {
        merged.push(p)
      }
    }
    return merged
  }, [receitaTipos])

  // Reset cascading
  function updateField(field: keyof FormData, value: string | boolean) {
    setForm((prev) => {
      const next = { ...prev, [field]: value }

      if (field === 'bu_id') {
        next.cliente_id = ''
        next.projeto_id = ''
      }
      if (field === 'cliente_id') {
        next.projeto_id = ''
      }

      return next
    })
  }

  // Gerar preview de parcelas
  const parcelasPreview = useMemo(() => {
    if (!form.parcelar || !form.valor || !form.data_prevista) return []

    const numParcelas = parseInt(form.num_parcelas) || 2
    const intervaloDias = parseInt(form.intervalo_dias) || 30
    const valorTotal = parseBRL(form.valor)
    const valorParcela = Math.floor(valorTotal / numParcelas)
    const resto = valorTotal - valorParcela * numParcelas

    const parcelas: Array<{ numero: number; valor: number; data: string }> = []
    const dataBase = new Date(form.data_prevista + 'T00:00:00')

    for (let i = 0; i < numParcelas; i++) {
      const data = new Date(dataBase)
      data.setDate(data.getDate() + i * intervaloDias)

      parcelas.push({
        numero: i + 1,
        valor: valorParcela + (i === 0 ? resto : 0), // resto vai na primeira parcela
        data: data.toISOString().split('T')[0],
      })
    }

    return parcelas
  }, [form.parcelar, form.valor, form.data_prevista, form.num_parcelas, form.intervalo_dias])

  // Importar XML
  async function handleImportXML(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      const text = await file.text()
      const parsed = parseNFeXML(text)

      if (!parsed) {
        setErro('Nao foi possivel ler o XML da NF-e.')
        return
      }

      setNfData(parsed)

      // Preencher campos do form incluindo retenções
      const ext = parsed as import('@/lib/parseNFeXML').NFDataExtended
      setForm((prev) => ({
        ...prev,
        nf_emitida: true,
        numero_nf: parsed.numero_nf || prev.numero_nf,
        valor: parsed.valor ? maskBRL(parsed.valor.toString()) : prev.valor,
        data_prevista: parsed.data_emissao || prev.data_prevista,
        descricao: ext.descricao_servico?.slice(0, 200) || prev.descricao,
        // Retenções
        iss_retido: ext.iss_retido ?? prev.iss_retido,
        iss_valor: ext.iss_valor ? maskBRL(ext.iss_valor.toString()) : prev.iss_valor,
        irrf_retido: !!(ext.irrf_valor && ext.irrf_valor > 0),
        irrf_valor: ext.irrf_valor ? maskBRL(ext.irrf_valor.toString()) : prev.irrf_valor,
        pis_retido: !!(ext.pis_valor && ext.pis_valor > 0),
        pis_valor: ext.pis_valor ? maskBRL(ext.pis_valor.toString()) : prev.pis_valor,
        cofins_retido: !!(ext.cofins_valor && ext.cofins_valor > 0),
        cofins_valor: ext.cofins_valor ? maskBRL(ext.cofins_valor.toString()) : prev.cofins_valor,
        csll_retido: !!(ext.csll_valor && ext.csll_valor > 0),
        csll_valor: ext.csll_valor ? maskBRL(ext.csll_valor.toString()) : prev.csll_valor,
      }))

      setErro('')
    } catch {
      setErro('Erro ao ler arquivo XML.')
    }
  }

  // Salvar
  async function handleSubmit() {
    setErro('')

    if (!form.bu_id) { setErro('Selecione a BU.'); return }
    if (form.tipo_lancamento === 'administrativa' && !form.plano_contas_admin_id) {
      setErro('Selecione o plano de contas.'); return
    }
    if (form.tipo_lancamento === 'projeto' && !form.tipo_receita) { setErro('Selecione o tipo de receita.'); return }
    if (form.tipo_receita === 'Outras receitas' && !form.tipo_receita_detalhe.trim()) {
      setErro('Descreva o tipo de receita em "Outras receitas".'); return
    }
    if (!form.valor) { setErro('Informe o valor.'); return }
    if (!form.data_prevista) { setErro('Informe a data prevista.'); return }

    const valorCentavos = parseBRL(form.valor)
    if (valorCentavos <= 0) { setErro('Valor deve ser maior que zero.'); return }

    // Resolver tipo de receita final
    const tipoReceitaFinal = form.tipo_receita === 'Outras receitas'
      ? form.tipo_receita_detalhe.trim()
      : form.tipo_receita

    setSaving(true)

    try {
      if (isEditing) {
        // Atualizar
        const input: Partial<ContaReceberInsert> & { id: string } = {
          id: id!,
          empresa_id: form.empresa_id || undefined,
          bu_id: form.bu_id,
          tipo_lancamento: form.tipo_lancamento,
          projeto_id: form.tipo_lancamento === 'projeto' ? form.projeto_id || undefined : undefined,
          cliente_id: form.tipo_lancamento === 'projeto' && form.cliente_id && form.cliente_id !== 'interno' ? form.cliente_id : undefined,
          plano_contas_admin_id: form.tipo_lancamento === 'administrativa' ? form.plano_contas_admin_id || undefined : undefined,
          tipo_receita: tipoReceitaFinal,
          descricao: form.descricao,
          valor: valorCentavos,
          data_prevista: form.data_prevista,
          nf_emitida: form.nf_emitida,
          numero_nf: form.nf_emitida ? form.numero_nf || undefined : undefined,
          observacao: form.observacao || undefined,
        }

        await updateMutation.mutateAsync(input)
        navigate(`/contas-a-receber/${id}`)
      } else if (form.parcelar && parcelasPreview.length > 1) {
        // Criar parcelas em batch
        const inputs: ContaReceberInsert[] = parcelasPreview.map((p) => ({
          empresa_id: form.empresa_id || undefined,
          bu_id: form.bu_id,
          tipo_lancamento: form.tipo_lancamento,
          projeto_id: form.tipo_lancamento === 'projeto' ? form.projeto_id || undefined : undefined,
          cliente_id: form.tipo_lancamento === 'projeto' && form.cliente_id && form.cliente_id !== 'interno' ? form.cliente_id : undefined,
          plano_contas_admin_id: form.tipo_lancamento === 'administrativa' ? form.plano_contas_admin_id || undefined : undefined,
          tipo_receita: tipoReceitaFinal,
          descricao: form.descricao,
          valor: p.valor,
          data_prevista: p.data,
          nf_emitida: form.nf_emitida,
          numero_nf: form.nf_emitida ? form.numero_nf || undefined : undefined,
          observacao: form.observacao || undefined,
          parcela_numero: p.numero,
          parcela_total: parcelasPreview.length,
          created_by: user?.id,
        }))

        const created = await createBatchMutation.mutateAsync(inputs)

        // Se tiver NF-e importada, vincular ao primeiro registro
        if (nfData && created.length > 0) {
          await insertNotaFiscal({
            chave_acesso: nfData.chave_acesso,
            emitente_cnpj: nfData.emitente_cnpj,
            emitente_razao: nfData.emitente_razao,
            destinatario_cnpj: nfData.destinatario_cnpj,
            valor: nfData.valor,
            data_emissao: nfData.data_emissao,
            conta_receber_id: created[0].id,
          })
        }

        navigate('/contas-a-receber')
      } else {
        // Criar unica
        const input: ContaReceberInsert = {
          empresa_id: form.empresa_id || undefined,
          bu_id: form.bu_id,
          tipo_lancamento: form.tipo_lancamento,
          projeto_id: form.tipo_lancamento === 'projeto' ? form.projeto_id || undefined : undefined,
          cliente_id: form.tipo_lancamento === 'projeto' && form.cliente_id && form.cliente_id !== 'interno' ? form.cliente_id : undefined,
          plano_contas_admin_id: form.tipo_lancamento === 'administrativa' ? form.plano_contas_admin_id || undefined : undefined,
          tipo_receita: tipoReceitaFinal,
          descricao: form.descricao,
          valor: valorCentavos,
          data_prevista: form.data_prevista,
          nf_emitida: form.nf_emitida,
          numero_nf: form.nf_emitida ? form.numero_nf || undefined : undefined,
          observacao: form.observacao || undefined,
          iss_retido: form.iss_retido || undefined,
          iss_valor: form.iss_retido ? parseBRL(form.iss_valor) : undefined,
          irrf_retido: form.irrf_retido || undefined,
          irrf_valor: form.irrf_retido ? parseBRL(form.irrf_valor) : undefined,
          pis_retido: form.pis_retido || undefined,
          pis_valor: form.pis_retido ? parseBRL(form.pis_valor) : undefined,
          cofins_retido: form.cofins_retido || undefined,
          cofins_valor: form.cofins_retido ? parseBRL(form.cofins_valor) : undefined,
          csll_retido: form.csll_retido || undefined,
          csll_valor: form.csll_retido ? parseBRL(form.csll_valor) : undefined,
          created_by: user?.id,
        }

        const created = await createMutation.mutateAsync(input)

        // Se tiver NF-e importada, vincular
        if (nfData) {
          await insertNotaFiscal({
            chave_acesso: nfData.chave_acesso,
            emitente_cnpj: nfData.emitente_cnpj,
            emitente_razao: nfData.emitente_razao,
            destinatario_cnpj: nfData.destinatario_cnpj,
            valor: nfData.valor,
            data_emissao: nfData.data_emissao,
            conta_receber_id: created.id,
          })
        }

        navigate(`/contas-a-receber/${created.id}`)
      }
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao salvar.')
    } finally {
      setSaving(false)
    }
  }

  if (isEditing && loadingConta) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <h1 className="text-2xl font-bold text-slate-800">
          {isEditing ? 'Editar Conta a Receber' : 'Nova Conta a Receber'}
        </h1>
      </div>

      {/* Importar XML */}
      {!isEditing && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Upload className="h-4 w-4" />
              Importar NF-e (XML)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <Input
                type="file"
                accept=".xml"
                onChange={handleImportXML}
                className="max-w-sm"
              />
              {nfData && (
                <div className="flex items-center gap-2 text-sm text-green-600">
                  <FileText className="h-4 w-4" />
                  NF {nfData.numero_nf || 'importada'} — {nfData.emitente_razao || 'Emitente'}
                </div>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-1.5">
              Opcional. Importe o XML da NF-e para pre-preencher os campos.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Formulario */}
      <Card>
        <CardContent className="pt-6 space-y-5">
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

          {/* Tipo de lançamento */}
          <div className="flex gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="tipo_lancamento"
                checked={form.tipo_lancamento === 'projeto'}
                onChange={() => {
                  updateField('tipo_lancamento', 'projeto')
                  setForm((prev) => ({ ...prev, plano_contas_admin_id: '' }))
                }}
                className="accent-slate-800"
              />
              <span className="text-sm">Receita de Projeto</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="tipo_lancamento"
                checked={form.tipo_lancamento === 'administrativa'}
                onChange={() => {
                  updateField('tipo_lancamento', 'administrativa')
                  setForm((prev) => ({ ...prev, projeto_id: '', cliente_id: '' }))
                }}
                className="accent-slate-800"
              />
              <span className="text-sm">Receita Administrativa</span>
            </label>
          </div>

          {/* BU + Cliente + Projeto (cascading) — só pra receita de projeto */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>BU *</Label>
              <Select value={form.bu_id} onValueChange={(v) => updateField('bu_id', v)}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecionar..." />
                </SelectTrigger>
                <SelectContent>
                  {bus?.map((bu) => (
                    <SelectItem key={bu.id} value={bu.id}>{bu.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {form.tipo_lancamento === 'projeto' ? (
              <>
                <div className="space-y-1.5">
                  <Label>Cliente</Label>
                  <Select
                    value={form.cliente_id}
                    onValueChange={(v) => updateField('cliente_id', v)}
                    disabled={!form.bu_id}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecionar..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="interno">Cliente Interno</SelectItem>
                      {clientes?.map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.razao_social}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Projeto</Label>
                  <Select
                    value={form.projeto_id || 'nenhum'}
                    onValueChange={(v) => updateField('projeto_id', v === 'nenhum' ? '' : v)}
                    disabled={!form.bu_id}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecionar..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="nenhum">Sem projeto (receita geral)</SelectItem>
                      {projetos?.map((p) => (
                        <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            ) : (
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Plano de Contas *</Label>
                <Select
                  value={form.plano_contas_admin_id}
                  onValueChange={(v) => updateField('plano_contas_admin_id', v)}
                  disabled={!form.bu_id}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecionar categoria..." />
                  </SelectTrigger>
                  <SelectContent>
                    {planoContasReceita.map((p: any) => (
                      <SelectItem key={p.id} value={p.id}>{p.codigo} — {p.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {/* Tipo receita */}
          <div className="space-y-1.5">
            <Label>Tipo de Receita *</Label>
            <Select
              value={form.tipo_receita === 'Outras receitas' || tipoReceitaOptions.includes(form.tipo_receita) || !form.tipo_receita
                ? form.tipo_receita
                : 'Outras receitas'}
              onValueChange={(v) => updateField('tipo_receita', v)}
              disabled={!form.bu_id}
            >
              <SelectTrigger className="w-[300px]">
                <SelectValue placeholder="Selecionar..." />
              </SelectTrigger>
              <SelectContent>
                {tipoReceitaOptions.map((tipo) => (
                  <SelectItem key={tipo} value={tipo}>
                    {tipo}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {form.tipo_receita === 'Outras receitas' && (
              <Input
                value={form.tipo_receita_detalhe}
                onChange={(e) => updateField('tipo_receita_detalhe', e.target.value)}
                placeholder="Descreva o tipo de receita..."
                className="mt-2"
              />
            )}
          </div>

          <Separator />

          {/* Descricao */}
          <div className="space-y-1.5">
            <Label>Descricao</Label>
            <Textarea
              value={form.descricao}
              onChange={(e) => updateField('descricao', e.target.value)}
              rows={2}
              placeholder="Descricao da receita..."
            />
          </div>

          {/* Valor + Data */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Valor Total *</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">R$</span>
                <Input
                  value={form.valor}
                  onChange={(e) => updateField('valor', maskBRL(e.target.value))}
                  className="pl-10 font-mono"
                  placeholder="0,00"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Data Prevista *</Label>
              <Input
                type="date"
                value={form.data_prevista}
                onChange={(e) => updateField('data_prevista', e.target.value)}
              />
            </div>
          </div>

          {/* NF */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Checkbox
                id="nf-emitida"
                checked={form.nf_emitida}
                onCheckedChange={(v) => updateField('nf_emitida', !!v)}
              />
              <Label htmlFor="nf-emitida" className="cursor-pointer">NF Emitida</Label>
            </div>

            {form.nf_emitida && (
              <div className="flex-1">
                <Input
                  value={form.numero_nf}
                  onChange={(e) => updateField('numero_nf', e.target.value)}
                  placeholder="Numero da NF"
                  className="max-w-[200px]"
                />
              </div>
            )}
          </div>

          {/* Retenções Tributárias */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Checkbox
                id="tem_retencoes"
                checked={form.iss_retido || form.irrf_retido || form.pis_retido || form.cofins_retido || form.csll_retido}
                onCheckedChange={(v) => {
                  if (!v) {
                    updateField('iss_retido', false)
                    updateField('irrf_retido', false)
                    updateField('pis_retido', false)
                    updateField('cofins_retido', false)
                    updateField('csll_retido', false)
                  }
                }}
              />
              <Label htmlFor="tem_retencoes" className="cursor-pointer text-sm font-medium">
                Cliente retém impostos nesta receita
              </Label>
            </div>

            {(form.iss_retido || form.irrf_retido || form.pis_retido || form.cofins_retido || form.csll_retido) && (
              <div className="rounded-lg border p-4 space-y-3 bg-amber-50/50">
                {/* ISS */}
                <div className="flex items-center gap-3">
                  <Checkbox id="iss_ret" checked={form.iss_retido} onCheckedChange={(v) => updateField('iss_retido', !!v)} />
                  <Label htmlFor="iss_ret" className="cursor-pointer text-sm w-20">ISS</Label>
                  {form.iss_retido && (
                    <div className="flex items-center gap-1 flex-1 max-w-[200px]">
                      <span className="text-xs text-slate-400">R$</span>
                      <Input value={form.iss_valor} onChange={(e) => updateField('iss_valor', maskBRL(e.target.value))} placeholder="0,00" className="h-8 text-sm" />
                    </div>
                  )}
                </div>
                {/* IRRF */}
                <div className="flex items-center gap-3">
                  <Checkbox id="irrf_ret" checked={form.irrf_retido} onCheckedChange={(v) => updateField('irrf_retido', !!v)} />
                  <Label htmlFor="irrf_ret" className="cursor-pointer text-sm w-20">IRRF</Label>
                  {form.irrf_retido && (
                    <div className="flex items-center gap-1 flex-1 max-w-[200px]">
                      <span className="text-xs text-slate-400">R$</span>
                      <Input value={form.irrf_valor} onChange={(e) => updateField('irrf_valor', maskBRL(e.target.value))} placeholder="0,00" className="h-8 text-sm" />
                    </div>
                  )}
                </div>
                {/* PIS */}
                <div className="flex items-center gap-3">
                  <Checkbox id="pis_ret" checked={form.pis_retido} onCheckedChange={(v) => updateField('pis_retido', !!v)} />
                  <Label htmlFor="pis_ret" className="cursor-pointer text-sm w-20">PIS</Label>
                  {form.pis_retido && (
                    <div className="flex items-center gap-1 flex-1 max-w-[200px]">
                      <span className="text-xs text-slate-400">R$</span>
                      <Input value={form.pis_valor} onChange={(e) => updateField('pis_valor', maskBRL(e.target.value))} placeholder="0,00" className="h-8 text-sm" />
                    </div>
                  )}
                </div>
                {/* COFINS */}
                <div className="flex items-center gap-3">
                  <Checkbox id="cofins_ret" checked={form.cofins_retido} onCheckedChange={(v) => updateField('cofins_retido', !!v)} />
                  <Label htmlFor="cofins_ret" className="cursor-pointer text-sm w-20">COFINS</Label>
                  {form.cofins_retido && (
                    <div className="flex items-center gap-1 flex-1 max-w-[200px]">
                      <span className="text-xs text-slate-400">R$</span>
                      <Input value={form.cofins_valor} onChange={(e) => updateField('cofins_valor', maskBRL(e.target.value))} placeholder="0,00" className="h-8 text-sm" />
                    </div>
                  )}
                </div>
                {/* CSLL */}
                <div className="flex items-center gap-3">
                  <Checkbox id="csll_ret" checked={form.csll_retido} onCheckedChange={(v) => updateField('csll_retido', !!v)} />
                  <Label htmlFor="csll_ret" className="cursor-pointer text-sm w-20">CSLL</Label>
                  {form.csll_retido && (
                    <div className="flex items-center gap-1 flex-1 max-w-[200px]">
                      <span className="text-xs text-slate-400">R$</span>
                      <Input value={form.csll_valor} onChange={(e) => updateField('csll_valor', maskBRL(e.target.value))} placeholder="0,00" className="h-8 text-sm" />
                    </div>
                  )}
                </div>

                {/* Resumo */}
                {(() => {
                  const totalRet = (form.iss_retido ? parseBRL(form.iss_valor) : 0) + (form.irrf_retido ? parseBRL(form.irrf_valor) : 0) + (form.pis_retido ? parseBRL(form.pis_valor) : 0) + (form.cofins_retido ? parseBRL(form.cofins_valor) : 0) + (form.csll_retido ? parseBRL(form.csll_valor) : 0)
                  const valorBruto = parseBRL(form.valor)
                  return totalRet > 0 ? (
                    <div className="border-t pt-2 text-xs text-amber-700">
                      Retenções: {formatBRL(totalRet)} → Valor líquido: <strong>{formatBRL(Math.max(0, valorBruto - totalRet))}</strong>
                    </div>
                  ) : null
                })()}
              </div>
            )}

            {/* Botão para abrir/iniciar retenções se nenhuma marcada */}
            {!form.iss_retido && !form.irrf_retido && !form.pis_retido && !form.cofins_retido && !form.csll_retido && (
              <Button type="button" variant="ghost" size="sm" className="text-xs text-amber-600" onClick={() => updateField('irrf_retido', true)}>
                + Adicionar retenções (ISS, IRRF, PIS, COFINS, CSLL)
              </Button>
            )}
          </div>

          {/* Observacao */}
          <div className="space-y-1.5">
            <Label>Observacao</Label>
            <Textarea
              value={form.observacao}
              onChange={(e) => updateField('observacao', e.target.value)}
              rows={2}
              placeholder="Observacoes adicionais..."
            />
          </div>

          {/* Parcelamento (somente criacao) */}
          {!isEditing && (
            <>
              <Separator />
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="parcelar"
                    checked={form.parcelar}
                    onCheckedChange={(v) => updateField('parcelar', !!v)}
                  />
                  <Label htmlFor="parcelar" className="cursor-pointer">Parcelar</Label>
                </div>

                {form.parcelar && (
                  <div className="space-y-4 pl-6 border-l-2 border-slate-200">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label>Numero de Parcelas</Label>
                        <Input
                          type="number"
                          min="2"
                          max="48"
                          value={form.num_parcelas}
                          onChange={(e) => updateField('num_parcelas', e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Intervalo (dias)</Label>
                        <Select
                          value={form.intervalo_dias}
                          onValueChange={(v) => updateField('intervalo_dias', v)}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="15">15 dias</SelectItem>
                            <SelectItem value="30">30 dias</SelectItem>
                            <SelectItem value="60">60 dias</SelectItem>
                            <SelectItem value="90">90 dias</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    {/* Preview parcelas */}
                    {parcelasPreview.length > 0 && (
                      <div className="rounded-lg border border-slate-200">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Parcela</TableHead>
                              <TableHead className="text-right">Valor</TableHead>
                              <TableHead>Vencimento</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {parcelasPreview.map((p) => (
                              <TableRow key={p.numero}>
                                <TableCell className="text-sm">{p.numero}/{parcelasPreview.length}</TableCell>
                                <TableCell className="text-right font-mono text-sm">{formatBRL(p.valor)}</TableCell>
                                <TableCell className="text-sm">
                                  {new Date(p.data + 'T00:00:00').toLocaleDateString('pt-BR')}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}

          {/* Erro */}
          {erro && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {erro}
            </div>
          )}

          {/* Botoes */}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => navigate(-1)} disabled={saving}>
              Cancelar
            </Button>
            <Button onClick={handleSubmit} disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                  Salvando...
                </>
              ) : isEditing ? (
                'Salvar Alteracoes'
              ) : form.parcelar && parcelasPreview.length > 1 ? (
                `Criar ${parcelasPreview.length} Parcelas`
              ) : (
                'Criar Conta a Receber'
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
