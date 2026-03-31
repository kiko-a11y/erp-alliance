import { useState, useEffect } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatCentavosInput } from '@/lib/formatters'
import { useCreateAluno, useUpdateAluno, useCreateParcelas } from './useAlunos'
import type { Aluno, TipoParcela } from '@/types'
import { addMonths, format } from 'date-fns'

interface Props {
  open: boolean
  onClose: () => void
  turmaId: string
  aluno?: Aluno // se presente, modo edição
}

interface FormState {
  nome: string; cpf: string; rg: string; email: string; telefone: string
  data_nascimento: string; endereco: string; cidade: string; estado: string; cep: string
  responsavel_nome: string; responsavel_cpf: string; responsavel_email: string; responsavel_telefone: string
  valor_pacote_display: string; valor_pacote: number
  desconto_display: string; desconto: number
  status: string
  observacoes: string
  // Parcelas
  gerar_parcelas: boolean
  qtd_parcelas: string
  primeiro_vencimento: string
  tipo_parcela: TipoParcela
}

const EMPTY: FormState = {
  nome: '', cpf: '', rg: '', email: '', telefone: '', data_nascimento: '',
  endereco: '', cidade: '', estado: '', cep: '',
  responsavel_nome: '', responsavel_cpf: '', responsavel_email: '', responsavel_telefone: '',
  valor_pacote_display: '', valor_pacote: 0,
  desconto_display: '', desconto: 0,
  status: 'ativo', observacoes: '',
  gerar_parcelas: true, qtd_parcelas: '12',
  primeiro_vencimento: format(addMonths(new Date(), 1), 'yyyy-MM-dd'),
  tipo_parcela: 'mensalidade',
}

const ESTADOS = ['AC','AL','AM','AP','BA','CE','DF','ES','GO','MA','MG','MS','MT','PA','PB','PE','PI','PR','RJ','RN','RO','RR','RS','SC','SE','SP','TO']

export default function AlunoFormDialog({ open, onClose, turmaId, aluno }: Props) {
  const createAluno = useCreateAluno()
  const updateAluno = useUpdateAluno()
  const createParcelas = useCreateParcelas()
  const [form, setForm] = useState<FormState>(EMPTY)

  useEffect(() => {
    if (aluno) {
      const { display: vpDisplay } = formatCentavosInput(aluno.valor_pacote)
      const { display: dcDisplay } = formatCentavosInput(aluno.desconto)
      setForm({
        ...EMPTY,
        nome: aluno.nome, cpf: aluno.cpf ?? '', rg: aluno.rg ?? '',
        email: aluno.email ?? '', telefone: aluno.telefone ?? '',
        data_nascimento: aluno.data_nascimento ?? '',
        endereco: aluno.endereco ?? '', cidade: aluno.cidade ?? '',
        estado: aluno.estado ?? '', cep: aluno.cep ?? '',
        responsavel_nome: aluno.responsavel_nome ?? '',
        responsavel_cpf: aluno.responsavel_cpf ?? '',
        responsavel_email: aluno.responsavel_email ?? '',
        responsavel_telefone: aluno.responsavel_telefone ?? '',
        valor_pacote_display: vpDisplay, valor_pacote: aluno.valor_pacote,
        desconto_display: dcDisplay, desconto: aluno.desconto,
        status: aluno.status, observacoes: aluno.observacoes ?? '',
        gerar_parcelas: false, qtd_parcelas: '12',
        primeiro_vencimento: EMPTY.primeiro_vencimento,
        tipo_parcela: 'mensalidade',
      })
    } else {
      setForm(EMPTY)
    }
  }, [aluno, open])

  function setValorPacote(raw: string) {
    const { display, centavos } = formatCentavosInput(raw)
    setForm(f => ({ ...f, valor_pacote_display: display, valor_pacote: centavos }))
  }

  function setDesconto(raw: string) {
    const { display, centavos } = formatCentavosInput(raw)
    setForm(f => ({ ...f, desconto_display: display, desconto: centavos }))
  }

  const valorFinal = Math.max(0, form.valor_pacote - form.desconto)

  async function handleSubmit() {
    if (!form.nome.trim()) return
    const payload = {
      turma_id: turmaId,
      nome: form.nome, cpf: form.cpf || undefined, rg: form.rg || undefined,
      email: form.email || undefined, telefone: form.telefone || undefined,
      data_nascimento: form.data_nascimento || undefined,
      endereco: form.endereco || undefined, cidade: form.cidade || undefined,
      estado: form.estado || undefined, cep: form.cep || undefined,
      responsavel_nome: form.responsavel_nome || undefined,
      responsavel_cpf: form.responsavel_cpf || undefined,
      responsavel_email: form.responsavel_email || undefined,
      responsavel_telefone: form.responsavel_telefone || undefined,
      valor_pacote: form.valor_pacote,
      desconto: form.desconto,
      valor_final: valorFinal,
      status: form.status as any,
      observacoes: form.observacoes || undefined,
    }

    let savedAluno: Aluno
    if (aluno) {
      savedAluno = await updateAluno.mutateAsync({ id: aluno.id, ...payload })
    } else {
      savedAluno = await createAluno.mutateAsync(payload)
    }

    // Gerar parcelas se novo aluno e opção marcada
    if (!aluno && form.gerar_parcelas && form.qtd_parcelas && valorFinal > 0) {
      const qtd = parseInt(form.qtd_parcelas)
      const valorParcela = Math.floor(valorFinal / qtd)
      const resto = valorFinal - valorParcela * qtd
      const parcelas = Array.from({ length: qtd }, (_, i) => {
        const venc = addMonths(new Date(form.primeiro_vencimento + 'T12:00:00'), i)
        return {
          aluno_id: savedAluno.id,
          numero: i + 1,
          descricao: `Parcela ${i + 1}/${qtd}`,
          tipo: form.tipo_parcela,
          valor: i === qtd - 1 ? valorParcela + resto : valorParcela,
          data_vencimento: format(venc, 'yyyy-MM-dd'),
        }
      })
      await createParcelas.mutateAsync(parcelas)
    }

    onClose()
  }

  const isPending = createAluno.isPending || updateAluno.isPending || createParcelas.isPending

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{aluno ? 'Editar Aluno' : 'Novo Aluno'}</DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="dados" className="mt-2">
          <TabsList className="grid grid-cols-3 mb-4">
            <TabsTrigger value="dados">Dados Pessoais</TabsTrigger>
            <TabsTrigger value="responsavel">Responsável</TabsTrigger>
            <TabsTrigger value="contrato">Contrato{!aluno ? ' & Parcelas' : ''}</TabsTrigger>
          </TabsList>

          <TabsContent value="dados" className="space-y-4">
            <div className="space-y-2">
              <Label>Nome completo *</Label>
              <Input value={form.nome} onChange={e => setForm(f => ({ ...f, nome: e.target.value }))} placeholder="Nome do aluno" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>CPF</Label>
                <Input value={form.cpf} onChange={e => setForm(f => ({ ...f, cpf: e.target.value }))} placeholder="000.000.000-00" />
              </div>
              <div className="space-y-2">
                <Label>RG</Label>
                <Input value={form.rg} onChange={e => setForm(f => ({ ...f, rg: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>E-mail</Label>
                <Input value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} type="email" />
              </div>
              <div className="space-y-2">
                <Label>Telefone</Label>
                <Input value={form.telefone} onChange={e => setForm(f => ({ ...f, telefone: e.target.value }))} placeholder="(31) 99999-9999" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Data de nascimento</Label>
                <Input value={form.data_nascimento} onChange={e => setForm(f => ({ ...f, data_nascimento: e.target.value }))} type="date" />
              </div>
              <div className="space-y-2">
                <Label>CEP</Label>
                <Input value={form.cep} onChange={e => setForm(f => ({ ...f, cep: e.target.value }))} placeholder="00000-000" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Endereço</Label>
              <Input value={form.endereco} onChange={e => setForm(f => ({ ...f, endereco: e.target.value }))} placeholder="Rua, número, complemento" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Cidade</Label>
                <Input value={form.cidade} onChange={e => setForm(f => ({ ...f, cidade: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Estado</Label>
                <Select value={form.estado} onValueChange={v => setForm(f => ({ ...f, estado: v }))}>
                  <SelectTrigger><SelectValue placeholder="UF" /></SelectTrigger>
                  <SelectContent>{ESTADOS.map(uf => <SelectItem key={uf} value={uf}>{uf}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="responsavel" className="space-y-4">
            <p className="text-sm text-slate-500">Preencha se o responsável financeiro for diferente do aluno.</p>
            <div className="space-y-2">
              <Label>Nome do responsável</Label>
              <Input value={form.responsavel_nome} onChange={e => setForm(f => ({ ...f, responsavel_nome: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>CPF do responsável</Label>
                <Input value={form.responsavel_cpf} onChange={e => setForm(f => ({ ...f, responsavel_cpf: e.target.value }))} placeholder="000.000.000-00" />
              </div>
              <div className="space-y-2">
                <Label>Telefone do responsável</Label>
                <Input value={form.responsavel_telefone} onChange={e => setForm(f => ({ ...f, responsavel_telefone: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>E-mail do responsável</Label>
              <Input value={form.responsavel_email} onChange={e => setForm(f => ({ ...f, responsavel_email: e.target.value }))} type="email" />
            </div>
          </TabsContent>

          <TabsContent value="contrato" className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-2">
                <Label>Valor do pacote</Label>
                <Input
                  value={form.valor_pacote_display}
                  onChange={e => setValorPacote(e.target.value)}
                  placeholder="R$ 0,00"
                />
              </div>
              <div className="space-y-2">
                <Label>Desconto</Label>
                <Input
                  value={form.desconto_display}
                  onChange={e => setDesconto(e.target.value)}
                  placeholder="R$ 0,00"
                />
              </div>
              <div className="space-y-2">
                <Label>Valor final</Label>
                <Input
                  value={valorFinal > 0 ? formatCentavosInput(valorFinal).display : ''}
                  readOnly
                  className="bg-slate-50 font-semibold text-orange-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={v => setForm(f => ({ ...f, status: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ativo">Ativo</SelectItem>
                    <SelectItem value="inativo">Inativo</SelectItem>
                    <SelectItem value="cancelado">Cancelado</SelectItem>
                    <SelectItem value="formado">Formado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Observações</Label>
                <Input value={form.observacoes} onChange={e => setForm(f => ({ ...f, observacoes: e.target.value }))} />
              </div>
            </div>

            {!aluno && (
              <div className="border rounded-lg p-4 space-y-4 bg-orange-50/50">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="gerar_parcelas"
                    checked={form.gerar_parcelas}
                    onChange={e => setForm(f => ({ ...f, gerar_parcelas: e.target.checked }))}
                    className="h-4 w-4 accent-orange-500"
                  />
                  <label htmlFor="gerar_parcelas" className="text-sm font-medium text-slate-700">
                    Gerar plano de parcelas automaticamente
                  </label>
                </div>

                {form.gerar_parcelas && (
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-2">
                      <Label>Quantidade</Label>
                      <Input
                        value={form.qtd_parcelas}
                        onChange={e => setForm(f => ({ ...f, qtd_parcelas: e.target.value }))}
                        type="number" min="1" max="60"
                        placeholder="12"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>1º vencimento</Label>
                      <Input
                        value={form.primeiro_vencimento}
                        onChange={e => setForm(f => ({ ...f, primeiro_vencimento: e.target.value }))}
                        type="date"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Tipo</Label>
                      <Select value={form.tipo_parcela} onValueChange={v => setForm(f => ({ ...f, tipo_parcela: v as TipoParcela }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="mensalidade">Mensalidade</SelectItem>
                          <SelectItem value="entrada">Entrada</SelectItem>
                          <SelectItem value="acessoria">Acessória</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}

                {form.gerar_parcelas && form.qtd_parcelas && valorFinal > 0 && (
                  <p className="text-xs text-slate-500">
                    {form.qtd_parcelas}x de aprox.{' '}
                    <strong>{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valorFinal / parseInt(form.qtd_parcelas) / 100)}</strong>
                  </p>
                )}
              </div>
            )}
          </TabsContent>
        </Tabs>

        <DialogFooter className="mt-4">
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button
            onClick={handleSubmit}
            disabled={!form.nome.trim() || isPending}
            className="bg-orange-500 hover:bg-orange-600 text-white"
          >
            {isPending ? 'Salvando...' : aluno ? 'Salvar' : 'Cadastrar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
