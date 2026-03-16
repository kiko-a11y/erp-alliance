import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { parseBRL } from '@/lib/formatters'
import { useAuth } from '@/contexts/AuthContext'
import { useBusinessUnitsSelect, useProjetosSelect } from '@/modules/contas-a-pagar/useContasPagar'
import { useEmpresasSelect } from '@/modules/empresas/useEmpresas'
import { useClientesSelect } from '@/modules/contas-a-receber/useContasReceber'
import {
  useCreateNFEmitida,
  useUpdateNFEmitida,
  useContasReceberSemNF,
  useUploadFiscalFile,
  type NFEmitidaInsert,
} from './useFiscal'
import type { TipoNFEmitida } from '@/types'

// ---------- Helpers ----------

function maskBRL(value: string): string {
  const digits = value.replace(/\D/g, '')
  if (!digits) return ''
  const num = parseInt(digits, 10) / 100
  return num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function deriveCompetencia(dataEmissao: string): string {
  if (!dataEmissao) return ''
  const [year, month] = dataEmissao.split('-')
  return `${year}-${month}`
}

// ---------- Component ----------

interface NFEmitidaDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export default function NFEmitidaDialog({ open, onOpenChange }: NFEmitidaDialogProps) {
  const { user } = useAuth()
  const { data: bus } = useBusinessUnitsSelect()
  const { data: clientes } = useClientesSelect()
  const { data: projetos } = useProjetosSelect()
  const { data: empresas } = useEmpresasSelect()

  const [buId, setBuId] = useState('')
  const [empresaId, setEmpresaId] = useState('')
  const contasReceber = useContasReceberSemNF(buId || undefined)

  const createNF = useCreateNFEmitida()
  const updateNF = useUpdateNFEmitida()
  const uploadFile = useUploadFiscalFile()

  // Form state
  const [numeroNf, setNumeroNf] = useState('')
  const [serie, setSerie] = useState('1')
  const [tipo, setTipo] = useState<TipoNFEmitida>('NFS-e')
  const [valor, setValor] = useState('')
  const [dataEmissao, setDataEmissao] = useState(new Date().toISOString().split('T')[0])
  const [clienteId, setClienteId] = useState('')
  const [projetoId, setProjetoId] = useState('')
  const [contaReceberId, setContaReceberId] = useState('')
  const [observacao, setObservacao] = useState('')

  // Files
  const [filePdf, setFilePdf] = useState<File | null>(null)
  const [fileXml, setFileXml] = useState<File | null>(null)

  // Estado
  const [submitting, setSubmitting] = useState(false)
  const [erro, setErro] = useState('')

  function resetForm() {
    setNumeroNf('')
    setSerie('1')
    setTipo('NFS-e')
    setValor('')
    setDataEmissao(new Date().toISOString().split('T')[0])
    setBuId('')
    setEmpresaId('')
    setClienteId('')
    setProjetoId('')
    setContaReceberId('')
    setObservacao('')
    setFilePdf(null)
    setFileXml(null)
    setErro('')
  }

  async function handleSubmit() {
    setErro('')

    // Validacao
    if (!numeroNf.trim()) return setErro('Numero da NF e obrigatorio')
    if (!buId) return setErro('Selecione a BU')

    const valorCentavos = parseBRL(valor)
    if (valorCentavos <= 0) return setErro('Valor deve ser maior que zero')
    if (!dataEmissao) return setErro('Data de emissao e obrigatoria')

    const competencia = deriveCompetencia(dataEmissao)

    setSubmitting(true)

    try {
      const payload: NFEmitidaInsert = {
        numero_nf: numeroNf.trim(),
        serie: serie.trim() || '1',
        tipo,
        valor: valorCentavos,
        data_emissao: dataEmissao,
        competencia,
        empresa_id: empresaId && empresaId !== 'nenhum' ? empresaId : undefined,
        bu_id: buId,
        cliente_id: clienteId && clienteId !== 'nenhum' ? clienteId : undefined,
        projeto_id: projetoId && projetoId !== 'nenhum' ? projetoId : undefined,
        conta_receber_id: contaReceberId && contaReceberId !== 'nenhum' ? contaReceberId : undefined,
        observacao: observacao.trim() || undefined,
        created_by: user?.id,
      }

      const created = await createNF.mutateAsync(payload)

      // Upload files and save paths back to NF record
      const updateFields: Record<string, string> = {}

      if (filePdf) {
        const pdfPath = await uploadFile.mutateAsync({
          tipo: 'emitidas',
          nfId: created.id,
          file: filePdf,
          fileType: 'pdf',
        })
        updateFields.pdf_url = pdfPath
      }
      if (fileXml) {
        const xmlPath = await uploadFile.mutateAsync({
          tipo: 'emitidas',
          nfId: created.id,
          file: fileXml,
          fileType: 'xml',
        })
        updateFields.xml_url = xmlPath
      }

      // Save file paths to NF record
      if (Object.keys(updateFields).length > 0) {
        await updateNF.mutateAsync({ id: created.id, ...updateFields } as { id: string } & Partial<NFEmitidaInsert>)
      }

      resetForm()
      onOpenChange(false)
    } catch (err: unknown) {
      setErro(err instanceof Error ? err.message : 'Erro ao registrar NF')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) resetForm(); onOpenChange(v) }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Registrar NF Emitida</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Empresa */}
          <div>
            <Label>Empresa</Label>
            <Select value={empresaId} onValueChange={setEmpresaId}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="nenhum">Nenhuma</SelectItem>
                {empresas?.map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.razao_social} ({e.cnpj})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* BU + Tipo */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>BU *</Label>
              <Select value={buId} onValueChange={setBuId}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  {bus?.map((b: { id: string; nome: string }) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Tipo *</Label>
              <Select value={tipo} onValueChange={(v) => setTipo(v as TipoNFEmitida)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NFS-e">NFS-e (Servico)</SelectItem>
                  <SelectItem value="NF-e">NF-e (Mercadoria)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Numero + Serie */}
          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-2">
              <Label>Numero da NF *</Label>
              <Input
                value={numeroNf}
                onChange={(e) => setNumeroNf(e.target.value)}
                placeholder="Ex: 001234"
              />
            </div>
            <div>
              <Label>Serie</Label>
              <Input
                value={serie}
                onChange={(e) => setSerie(e.target.value)}
                placeholder="1"
              />
            </div>
          </div>

          {/* Valor + Data */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Valor (R$) *</Label>
              <Input
                value={valor}
                onChange={(e) => setValor(maskBRL(e.target.value))}
                placeholder="0,00"
              />
            </div>
            <div>
              <Label>Data de Emissao *</Label>
              <Input
                type="date"
                value={dataEmissao}
                onChange={(e) => setDataEmissao(e.target.value)}
              />
              {dataEmissao && (
                <p className="mt-1 text-xs text-slate-500">
                  Competencia: {deriveCompetencia(dataEmissao)}
                </p>
              )}
            </div>
          </div>

          {/* Cliente + Projeto */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Cliente</Label>
              <Select value={clienteId} onValueChange={setClienteId}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="nenhum">Nenhum</SelectItem>
                  {clientes?.map((c: { id: string; razao_social: string }) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.razao_social}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Projeto</Label>
              <Select value={projetoId} onValueChange={setProjetoId}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="nenhum">Nenhum</SelectItem>
                  {projetos?.map((p: { id: string; nome: string }) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Vincular Conta a Receber */}
          <div>
            <Label>Vincular a Conta a Receber</Label>
            <Select value={contaReceberId} onValueChange={setContaReceberId}>
              <SelectTrigger>
                <SelectValue placeholder="Opcional — vincular a uma conta a receber" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="nenhum">Nenhuma</SelectItem>
                {contasReceber.data?.map((cr) => (
                  <SelectItem key={cr.id} value={cr.id}>
                    {cr.descricao} — R$ {(cr.valor / 100).toFixed(2)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="mt-1 text-xs text-slate-500">
              Ao vincular, a conta a receber sera marcada como &quot;NF Emitida&quot;
            </p>
          </div>

          {/* Observacao */}
          <div>
            <Label>Observacao</Label>
            <Textarea
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Observacao opcional..."
              rows={2}
            />
          </div>

          {/* Arquivos */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>PDF da NF</Label>
              <Input
                type="file"
                accept=".pdf"
                onChange={(e) => setFilePdf(e.target.files?.[0] || null)}
                className="text-sm"
              />
            </div>
            <div>
              <Label>XML da NF</Label>
              <Input
                type="file"
                accept=".xml"
                onChange={(e) => setFileXml(e.target.files?.[0] || null)}
                className="text-sm"
              />
            </div>
          </div>

          {/* Erro */}
          {erro && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {erro}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => { resetForm(); onOpenChange(false) }}>
            Cancelar
          </Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Registrar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
