import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Loader2, Save, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { parseBRL } from '@/lib/formatters'
import type { StatusProjetoLei, ModalidadeLei } from '@/types'

import {
  useProjetoLei,
  useCreateProjetoLei,
  useUpdateProjetoLei,
  useUploadProjetoLeiFile,
} from './useLeiIncentivo'
import { useProponentesSelect } from './useProponentes'
import { useProjetosSelect, useBusinessUnitsSelect } from '@/modules/contas-a-pagar/useContasPagar'
import ProponenteDialog from './ProponenteDialog'

function maskBRL(value: string): string {
  const digits = value.replace(/\D/g, '')
  if (!digits) return ''
  const num = parseInt(digits, 10) / 100
  return num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export default function ProjetoLeiForm() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const isEdit = !!id

  // Data
  const { data: projetoLei, isLoading: loadingPL } = useProjetoLei(id)
  const { data: proponentes } = useProponentesSelect()
  const { data: projetos } = useProjetosSelect()
  const { data: bus } = useBusinessUnitsSelect()

  // Mutations
  const createPL = useCreateProjetoLei()
  const updatePL = useUpdateProjetoLei()
  const uploadFile = useUploadProjetoLeiFile()

  // Form state
  const [nome, setNome] = useState('')
  const [numeroCa, setNumeroCa] = useState('')
  const [proponenteId, setProponenteId] = useState('')
  const [projetoId, setProjetoId] = useState('')
  const [buId, setBuId] = useState('')
  const [modalidade, setModalidade] = useState<ModalidadeLei>('ICMS')
  const [status, setStatus] = useState<StatusProjetoLei>('inscrito')
  const [valorInscrito, setValorInscrito] = useState('')

  // Files
  const [filePlanilha, setFilePlanilha] = useState<File | null>(null)
  const [filePdf, setFilePdf] = useState<File | null>(null)
  const [filePrestacao, setFilePrestacao] = useState<File | null>(null)

  // Dialog
  const [proponenteDialogOpen, setProponenteDialogOpen] = useState(false)

  // Submitting
  const [submitting, setSubmitting] = useState(false)
  const [erro, setErro] = useState('')

  // Load on edit
  useEffect(() => {
    if (projetoLei) {
      setNome(projetoLei.nome)
      setNumeroCa(projetoLei.numero_ca || '')
      setProponenteId(projetoLei.proponente_id)
      setProjetoId(projetoLei.projeto_id)
      setBuId(projetoLei.bu_id)
      setModalidade(projetoLei.modalidade)
      setStatus(projetoLei.status)
      setValorInscrito(maskBRL(projetoLei.valor_inscrito.toString()))
    }
  }, [projetoLei])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErro('')

    // Validacao
    if (!nome.trim()) return setErro('Nome e obrigatorio')
    if (!proponenteId) return setErro('Selecione um proponente')
    if (!projetoId) return setErro('Selecione o projeto vinculado')
    if (!buId) return setErro('Selecione a BU')

    const valorCentavos = parseBRL(valorInscrito)
    if (valorCentavos <= 0) return setErro('Valor inscrito deve ser maior que zero')

    setSubmitting(true)

    try {
      const payload = {
        nome: nome.trim(),
        numero_ca: numeroCa.trim() || undefined,
        proponente_id: proponenteId,
        projeto_id: projetoId,
        bu_id: buId,
        modalidade,
        status,
        valor_inscrito: valorCentavos,
      }

      let savedId = id

      if (isEdit) {
        await updatePL.mutateAsync({ id: id!, ...payload })
      } else {
        const created = await createPL.mutateAsync(payload)
        savedId = created.id
      }

      // Upload files if selected
      if (savedId) {
        if (filePlanilha) {
          await uploadFile.mutateAsync({ id: savedId, file: filePlanilha, tipo: 'planilha' })
        }
        if (filePdf) {
          await uploadFile.mutateAsync({ id: savedId, file: filePdf, tipo: 'pdf' })
        }
        if (filePrestacao) {
          await uploadFile.mutateAsync({ id: savedId, file: filePrestacao, tipo: 'prestacao' })
        }
      }

      navigate(`/lei-incentivo/${savedId}`)
    } catch (err: unknown) {
      setErro(err instanceof Error ? err.message : 'Erro ao salvar')
    } finally {
      setSubmitting(false)
    }
  }

  if (isEdit && loadingPL) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            {isEdit ? 'Editar Projeto de Lei' : 'Novo Projeto de Lei'}
          </h1>
          <p className="text-sm text-slate-500">
            {isEdit ? `Editando: ${projetoLei?.nome}` : 'Cadastrar novo projeto de lei de incentivo'}
          </p>
        </div>
      </div>

      {erro && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {erro}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Dados principais */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Dados do Projeto de Lei</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label htmlFor="nome">Nome *</Label>
                <Input
                  id="nome"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex: Praca dos Amores"
                />
              </div>

              <div>
                <Label htmlFor="numeroCa">Numero CA</Label>
                <Input
                  id="numeroCa"
                  value={numeroCa}
                  onChange={(e) => setNumeroCa(e.target.value)}
                  placeholder="Ex: 123456"
                />
              </div>

              <div>
                <Label htmlFor="modalidade">Modalidade *</Label>
                <Select value={modalidade} onValueChange={(v) => setModalidade(v as ModalidadeLei)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ICMS">ICMS</SelectItem>
                    <SelectItem value="IR">IR (Rouanet)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="valorInscrito">Valor Inscrito (R$) *</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">R$</span>
                  <Input
                    id="valorInscrito"
                    value={valorInscrito}
                    onChange={(e) => setValorInscrito(maskBRL(e.target.value))}
                    placeholder="500.000,00"
                    className="pl-10"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="status">Status</Label>
                <Select value={status} onValueChange={(v) => setStatus(v as StatusProjetoLei)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="inscrito">Inscrito</SelectItem>
                    <SelectItem value="aprovado">Aprovado</SelectItem>
                    <SelectItem value="prestacao_contas">Prestacao de Contas</SelectItem>
                    <SelectItem value="finalizado">Finalizado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Vinculos */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Vinculos</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label>Proponente *</Label>
                <div className="flex gap-2">
                  <Select value={proponenteId} onValueChange={setProponenteId}>
                    <SelectTrigger className="flex-1">
                      <SelectValue placeholder="Selecione..." />
                    </SelectTrigger>
                    <SelectContent>
                      {proponentes?.map((p) => (
                        <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => setProponenteDialogOpen(true)}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div>
                <Label>BU *</Label>
                <Select value={buId} onValueChange={setBuId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    {bus?.map((b: { id: string; nome: string }) => (
                      <SelectItem key={b.id} value={b.id}>{b.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="sm:col-span-2">
                <Label>Projeto Vinculado *</Label>
                <Select value={projetoId} onValueChange={setProjetoId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione o projeto..." />
                  </SelectTrigger>
                  <SelectContent>
                    {projetos
                      ?.filter((p: { id: string; nome: string; bu_id: string }) => !buId || p.bu_id === buId)
                      .map((p: { id: string; nome: string }) => (
                        <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Arquivos */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Arquivos</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <Label htmlFor="filePlanilha">Planilha</Label>
                <Input
                  id="filePlanilha"
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={(e) => setFilePlanilha(e.target.files?.[0] || null)}
                  className="text-sm"
                />
                {isEdit && projetoLei?.arquivo_planilha_url && !filePlanilha && (
                  <p className="mt-1 text-xs text-emerald-600">Arquivo ja enviado</p>
                )}
              </div>

              <div>
                <Label htmlFor="filePdf">PDF do Projeto</Label>
                <Input
                  id="filePdf"
                  type="file"
                  accept=".pdf"
                  onChange={(e) => setFilePdf(e.target.files?.[0] || null)}
                  className="text-sm"
                />
                {isEdit && projetoLei?.arquivo_pdf_url && !filePdf && (
                  <p className="mt-1 text-xs text-emerald-600">Arquivo ja enviado</p>
                )}
              </div>

              <div>
                <Label htmlFor="filePrestacao">Prestacao de Contas</Label>
                <Input
                  id="filePrestacao"
                  type="file"
                  accept=".pdf,.xlsx,.xls"
                  onChange={(e) => setFilePrestacao(e.target.files?.[0] || null)}
                  className="text-sm"
                />
                {isEdit && projetoLei?.arquivo_prestacao_url && !filePrestacao && (
                  <p className="mt-1 text-xs text-emerald-600">Arquivo ja enviado</p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Submit */}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => navigate(-1)}>
            Cancelar
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {isEdit ? 'Salvar Alteracoes' : 'Criar Projeto de Lei'}
          </Button>
        </div>
      </form>

      <ProponenteDialog
        open={proponenteDialogOpen}
        onOpenChange={setProponenteDialogOpen}
      />
    </div>
  )
}
