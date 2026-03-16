import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Card, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { useEmpresasSelect } from '@/modules/empresas/useEmpresas'
import {
  useContaBancaria,
  useCreateContaBancaria,
  useUpdateContaBancaria,
  BANCOS_COMUNS,
  TIPO_PIX_LABELS,
  type ContaBancariaInsert,
} from './useContasBancarias'

// ---------- Form ----------

interface FormData {
  empresa_id: string
  nome: string
  banco_selecionado: string // codigo do banco selecionado
  banco_codigo: string
  banco_nome: string
  agencia: string
  conta: string
  tipo_conta: string
  pix: string
  tipo_pix: string
  saldo_inicial: string
  data_saldo_inicial: string
  ativa: boolean
}

const INITIAL_FORM: FormData = {
  empresa_id: '',
  nome: '',
  banco_selecionado: '',
  banco_codigo: '',
  banco_nome: '',
  agencia: '',
  conta: '',
  tipo_conta: 'corrente',
  pix: '',
  tipo_pix: '',
  saldo_inicial: '',
  data_saldo_inicial: '',
  ativa: true,
}

export default function ContaBancariaForm() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const isEditing = !!id

  const { data: contaExistente, isLoading: loadingConta } = useContaBancaria(id)
  const createMutation = useCreateContaBancaria()
  const updateMutation = useUpdateContaBancaria()
  const { data: empresas } = useEmpresasSelect()

  const [form, setForm] = useState<FormData>(INITIAL_FORM)
  const [saving, setSaving] = useState(false)
  const [erro, setErro] = useState('')

  // Carregar dados da conta existente
  useEffect(() => {
    if (contaExistente && isEditing) {
      const bancoMatch = BANCOS_COMUNS.find((b) => b.codigo === contaExistente.banco_codigo)
      setForm({
        empresa_id: (contaExistente as any).empresa_id || '',
        nome: contaExistente.nome || '',
        banco_selecionado: bancoMatch ? contaExistente.banco_codigo : 'outro',
        banco_codigo: contaExistente.banco_codigo || '',
        banco_nome: contaExistente.banco_nome || '',
        agencia: contaExistente.agencia || '',
        conta: contaExistente.conta || '',
        tipo_conta: contaExistente.tipo_conta || 'corrente',
        pix: contaExistente.pix || '',
        tipo_pix: contaExistente.tipo_pix || '',
        saldo_inicial: contaExistente.saldo_inicial
          ? (contaExistente.saldo_inicial / 100).toFixed(2).replace('.', ',')
          : '',
        data_saldo_inicial: contaExistente.data_saldo_inicial || '',
        ativa: contaExistente.ativa ?? true,
      })
    }
  }, [contaExistente, isEditing])

  function updateField(field: keyof FormData, value: string | boolean) {
    setForm((prev) => {
      const next = { ...prev, [field]: value }

      // Auto-preencher banco_codigo e banco_nome ao selecionar banco
      if (field === 'banco_selecionado' && typeof value === 'string') {
        const banco = BANCOS_COMUNS.find((b) => b.codigo === value)
        if (banco) {
          next.banco_codigo = banco.codigo
          next.banco_nome = banco.nome
        } else if (value === 'outro') {
          next.banco_codigo = ''
          next.banco_nome = ''
        }
      }

      // Limpar tipo_pix se pix for removido
      if (field === 'pix' && !value) {
        next.tipo_pix = ''
      }

      return next
    })
  }

  async function handleSubmit() {
    setErro('')

    if (!form.nome.trim()) { setErro('Informe o nome/apelido da conta.'); return }
    if (!form.banco_codigo.trim()) { setErro('Informe o codigo do banco.'); return }
    if (!form.banco_nome.trim()) { setErro('Informe o nome do banco.'); return }
    if (!form.agencia.trim()) { setErro('Informe a agencia.'); return }
    if (!form.conta.trim()) { setErro('Informe o numero da conta.'); return }

    setSaving(true)

    try {
      // Converter saldo_inicial de BRL string para centavos
      let saldoInicialCentavos: number | undefined
      if (form.saldo_inicial.trim()) {
        const cleaned = form.saldo_inicial.replace(/[^\d,.-]/g, '').replace(',', '.')
        const parsed = parseFloat(cleaned)
        if (!isNaN(parsed)) saldoInicialCentavos = Math.round(parsed * 100)
      }

      const input: ContaBancariaInsert = {
        empresa_id: form.empresa_id || undefined,
        nome: form.nome.trim(),
        banco_codigo: form.banco_codigo.trim(),
        banco_nome: form.banco_nome.trim(),
        agencia: form.agencia.trim(),
        conta: form.conta.trim(),
        tipo_conta: (form.tipo_conta as 'corrente' | 'poupanca') || 'corrente',
        pix: form.pix.trim() || undefined,
        tipo_pix: form.pix.trim() && form.tipo_pix
          ? (form.tipo_pix as ContaBancariaInsert['tipo_pix'])
          : undefined,
        saldo_inicial: saldoInicialCentavos ?? 0,
        data_saldo_inicial: form.data_saldo_inicial || undefined,
        ativa: form.ativa,
      }

      if (isEditing) {
        await updateMutation.mutateAsync({ id: id!, ...input })
      } else {
        await createMutation.mutateAsync(input)
      }

      navigate('/contas-bancarias')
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
    <div className="space-y-6 max-w-2xl">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <h1 className="text-2xl font-bold text-slate-800">
          {isEditing ? 'Editar Conta Bancaria' : 'Nova Conta Bancaria'}
        </h1>
      </div>

      {/* Formulario */}
      <Card>
        <CardContent className="pt-6 space-y-5">
          {/* Empresa (opcional) */}
          <div className="space-y-1.5">
            <Label>Empresa (opcional)</Label>
            <Select
              value={form.empresa_id}
              onValueChange={(v) => updateField('empresa_id', v === '_none' ? '' : v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Compartilhada (todas)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="_none">Compartilhada (todas)</SelectItem>
                {empresas?.map((e) => (
                  <SelectItem key={e.id} value={e.id}>{e.razao_social} ({e.cnpj})</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Nome/Apelido */}
          <div className="space-y-1.5">
            <Label>Nome / Apelido *</Label>
            <Input
              value={form.nome}
              onChange={(e) => updateField('nome', e.target.value)}
              placeholder="Ex: Santander Principal, Bradesco Operacional..."
            />
            <p className="text-xs text-slate-400">
              Um nome facil para identificar essa conta no dia a dia.
            </p>
          </div>

          <Separator />

          {/* Banco */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Banco *</Label>
              <Select
                value={form.banco_selecionado}
                onValueChange={(v) => updateField('banco_selecionado', v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecionar banco..." />
                </SelectTrigger>
                <SelectContent>
                  {BANCOS_COMUNS.map((b) => (
                    <SelectItem key={b.codigo} value={b.codigo}>
                      {b.codigo} - {b.nome}
                    </SelectItem>
                  ))}
                  <SelectItem value="outro">Outro banco</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {form.banco_selecionado === 'outro' && (
              <>
                <div className="space-y-1.5">
                  <Label>Codigo FEBRABAN *</Label>
                  <Input
                    value={form.banco_codigo}
                    onChange={(e) => updateField('banco_codigo', e.target.value)}
                    placeholder="Ex: 033"
                    maxLength={5}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Nome do Banco *</Label>
                  <Input
                    value={form.banco_nome}
                    onChange={(e) => updateField('banco_nome', e.target.value)}
                    placeholder="Ex: Santander"
                  />
                </div>
              </>
            )}
          </div>

          {/* Agencia + Conta + Tipo */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Agencia *</Label>
              <Input
                value={form.agencia}
                onChange={(e) => updateField('agencia', e.target.value)}
                placeholder="Ex: 1234"
                className="font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Conta *</Label>
              <Input
                value={form.conta}
                onChange={(e) => updateField('conta', e.target.value)}
                placeholder="Ex: 12345-6"
                className="font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Tipo de Conta</Label>
              <Select
                value={form.tipo_conta}
                onValueChange={(v) => updateField('tipo_conta', v)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="corrente">Conta Corrente</SelectItem>
                  <SelectItem value="poupanca">Conta Poupanca</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Separator />

          {/* Saldo Inicial */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Saldo Inicial (R$)</Label>
              <Input
                value={form.saldo_inicial}
                onChange={(e) => updateField('saldo_inicial', e.target.value)}
                placeholder="Ex: 15.000,00"
                className="font-mono"
              />
              <p className="text-xs text-slate-400">
                Saldo que a conta ja tinha antes de usar o sistema.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label>Data de Referencia</Label>
              <Input
                type="date"
                value={form.data_saldo_inicial}
                onChange={(e) => updateField('data_saldo_inicial', e.target.value)}
              />
              <p className="text-xs text-slate-400">
                Data em que o saldo era esse valor.
              </p>
            </div>
          </div>

          <Separator />

          {/* PIX */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Chave PIX</Label>
              <Input
                value={form.pix}
                onChange={(e) => updateField('pix', e.target.value)}
                placeholder="Opcional"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Tipo da Chave PIX</Label>
              <Select
                value={form.tipo_pix || '_none'}
                onValueChange={(v) => updateField('tipo_pix', v === '_none' ? '' : v)}
                disabled={!form.pix}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none">-</SelectItem>
                  {Object.entries(TIPO_PIX_LABELS).map(([key, label]) => (
                    <SelectItem key={key} value={key}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <Separator />

          {/* Ativa */}
          <div className="flex items-center gap-2">
            <Checkbox
              id="ativa"
              checked={form.ativa}
              onCheckedChange={(v) => updateField('ativa', !!v)}
            />
            <Label htmlFor="ativa" className="cursor-pointer">
              Conta ativa
            </Label>
          </div>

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
              ) : (
                'Criar Conta Bancaria'
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
