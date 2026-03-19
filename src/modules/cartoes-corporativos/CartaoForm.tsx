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
  useCartao,
  useCreateCartao,
  useUpdateCartao,
  useUsersSelect,
  BANDEIRAS,
  type CartaoInsert,
} from './useCartoesCorporativos'

// ---------- Form ----------

interface FormData {
  nome: string
  ultimos_digitos: string
  bandeira: string
  responsavel_id: string
  empresa_id: string
  limite: string
  ativo: boolean
}

const INITIAL_FORM: FormData = {
  nome: '',
  ultimos_digitos: '',
  bandeira: 'mastercard',
  responsavel_id: '',
  empresa_id: '',
  limite: '',
  ativo: true,
}

export default function CartaoForm() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const isEditing = !!id

  const { data: cartaoExistente, isLoading: loadingCartao } = useCartao(id)
  const createMutation = useCreateCartao()
  const updateMutation = useUpdateCartao()
  const { data: empresas } = useEmpresasSelect()
  const { data: users } = useUsersSelect()

  const [form, setForm] = useState<FormData>(INITIAL_FORM)
  const [saving, setSaving] = useState(false)
  const [erro, setErro] = useState('')

  // Load existing card data
  useEffect(() => {
    if (cartaoExistente && isEditing) {
      setForm({
        nome: cartaoExistente.nome || '',
        ultimos_digitos: cartaoExistente.ultimos_digitos || '',
        bandeira: cartaoExistente.bandeira || 'mastercard',
        responsavel_id: cartaoExistente.responsavel_id || '',
        empresa_id: cartaoExistente.empresa_id || '',
        limite: cartaoExistente.limite
          ? (cartaoExistente.limite / 100).toFixed(2).replace('.', ',')
          : '',
        ativo: cartaoExistente.ativo ?? true,
      })
    }
  }, [cartaoExistente, isEditing])

  function updateField(field: keyof FormData, value: string | boolean) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  async function handleSubmit() {
    setErro('')

    if (!form.nome.trim()) { setErro('Informe o nome do cartao.'); return }

    setSaving(true)

    try {
      // Parse limite from BRL string to centavos
      let limiteCentavos = 0
      if (form.limite.trim()) {
        const cleaned = form.limite.replace(/[^\d,.-]/g, '').replace(',', '.')
        const parsed = parseFloat(cleaned)
        if (!isNaN(parsed)) limiteCentavos = Math.round(parsed * 100)
      }

      const input: CartaoInsert = {
        nome: form.nome.trim(),
        ultimos_digitos: form.ultimos_digitos.trim() || undefined,
        bandeira: form.bandeira,
        responsavel_id: form.responsavel_id || null,
        empresa_id: form.empresa_id || null,
        limite: limiteCentavos,
        ativo: form.ativo,
      }

      if (isEditing) {
        await updateMutation.mutateAsync({ id: id!, ...input })
      } else {
        await createMutation.mutateAsync(input)
      }

      navigate('/cartoes')
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao salvar.')
    } finally {
      setSaving(false)
    }
  }

  if (isEditing && loadingCartao) {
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
          {isEditing ? 'Editar Cartao' : 'Novo Cartao Corporativo'}
        </h1>
      </div>

      {/* Form */}
      <Card>
        <CardContent className="pt-6 space-y-5">
          {/* Nome */}
          <div className="space-y-1.5">
            <Label>Nome / Apelido *</Label>
            <Input
              value={form.nome}
              onChange={(e) => updateField('nome', e.target.value)}
              placeholder="Ex: Santander Corporativo, Visa Diretoria..."
            />
            <p className="text-xs text-slate-400">
              Um nome facil para identificar esse cartao no dia a dia.
            </p>
          </div>

          {/* Ultimos digitos + Bandeira */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Ultimos 4 Digitos</Label>
              <Input
                value={form.ultimos_digitos}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, '').slice(0, 4)
                  updateField('ultimos_digitos', v)
                }}
                placeholder="Ex: 1234"
                maxLength={4}
                className="font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Bandeira</Label>
              <Select
                value={form.bandeira}
                onValueChange={(v) => updateField('bandeira', v)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BANDEIRAS.map((b) => (
                    <SelectItem key={b.value} value={b.value}>
                      {b.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <Separator />

          {/* Responsavel */}
          <div className="space-y-1.5">
            <Label>Responsavel</Label>
            <Select
              value={form.responsavel_id || '_none'}
              onValueChange={(v) => updateField('responsavel_id', v === '_none' ? '' : v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecione o responsavel..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="_none">Nenhum</SelectItem>
                {users?.map((u) => (
                  <SelectItem key={u.id} value={u.id}>{u.nome}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Empresa */}
          <div className="space-y-1.5">
            <Label>Empresa (opcional)</Label>
            <Select
              value={form.empresa_id || '_none'}
              onValueChange={(v) => updateField('empresa_id', v === '_none' ? '' : v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Compartilhado (todas)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="_none">Compartilhado (todas)</SelectItem>
                {empresas?.map((e) => (
                  <SelectItem key={e.id} value={e.id}>{e.razao_social} ({e.cnpj})</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Separator />

          {/* Limite */}
          <div className="space-y-1.5">
            <Label>Limite (R$)</Label>
            <Input
              value={form.limite}
              onChange={(e) => updateField('limite', e.target.value)}
              placeholder="Ex: 10.000,00"
              className="font-mono"
            />
          </div>

          <Separator />

          {/* Ativo */}
          <div className="flex items-center gap-2">
            <Checkbox
              id="ativo"
              checked={form.ativo}
              onCheckedChange={(v) => updateField('ativo', !!v)}
            />
            <Label htmlFor="ativo" className="cursor-pointer">
              Cartao ativo
            </Label>
          </div>

          {/* Erro */}
          {erro && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {erro}
            </div>
          )}

          {/* Buttons */}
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
                'Criar Cartao'
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
