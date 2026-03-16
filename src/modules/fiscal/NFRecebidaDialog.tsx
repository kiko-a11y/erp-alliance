import { useState, useCallback } from 'react'
import { Loader2, Upload, FileText, CheckCircle2, AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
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
import { parseBRL, formatBRL } from '@/lib/formatters'
import { parseNFeXML, type NFDataExtended } from '@/lib/parseNFeXML'
import { useBusinessUnitsSelect, useProjetosSelect } from '@/modules/contas-a-pagar/useContasPagar'
import { useEmpresasSelect } from '@/modules/empresas/useEmpresas'
import {
  useCreateNFRecebida,
  useUpdateNFRecebida,
  useUploadFiscalFile,
  useMatchFornecedorByCNPJ,
  type NFRecebidaInsert,
} from './useFiscal'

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

function formatCentavos(centavos: number | undefined): string {
  if (!centavos) return 'R$ 0,00'
  return formatBRL(centavos)
}

// ---------- Component ----------

interface NFRecebidaDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export default function NFRecebidaDialog({ open, onOpenChange }: NFRecebidaDialogProps) {
  const { data: bus } = useBusinessUnitsSelect()
  const { data: projetos } = useProjetosSelect()
  const { data: empresas } = useEmpresasSelect()

  const createNF = useCreateNFRecebida()
  const updateNF = useUpdateNFRecebida()
  const uploadFile = useUploadFiscalFile()

  // Form state
  const [chaveAcesso, setChaveAcesso] = useState('')
  const [numeroNf, setNumeroNf] = useState('')
  const [serie, setSerie] = useState('')
  const [emitenteCnpj, setEmitenteCnpj] = useState('')
  const [emitenteRazao, setEmitenteRazao] = useState('')
  const [destinatarioCnpj, setDestinatarioCnpj] = useState('')
  const [valor, setValor] = useState('')
  const [dataEmissao, setDataEmissao] = useState('')
  const [buId, setBuId] = useState('')
  const [projetoId, setProjetoId] = useState('')
  const [empresaId, setEmpresaId] = useState('')

  // Campos de impostos (vindos do XML)
  const [parsedData, setParsedData] = useState<NFDataExtended | null>(null)

  // Files
  const [fileXml, setFileXml] = useState<File | null>(null)
  const [filePdf, setFilePdf] = useState<File | null>(null)
  const [xmlParsed, setXmlParsed] = useState(false)

  // Estado
  const [submitting, setSubmitting] = useState(false)
  const [erro, setErro] = useState('')

  // Auto-match fornecedor por CNPJ
  const cnpjParaBusca = xmlParsed && emitenteCnpj ? emitenteCnpj : undefined
  const { data: fornecedorMatch, isLoading: matchLoading } = useMatchFornecedorByCNPJ(cnpjParaBusca)

  function resetForm() {
    setChaveAcesso('')
    setNumeroNf('')
    setSerie('')
    setEmitenteCnpj('')
    setEmitenteRazao('')
    setDestinatarioCnpj('')
    setValor('')
    setDataEmissao('')
    setBuId('')
    setProjetoId('')
    setEmpresaId('')
    setParsedData(null)
    setFileXml(null)
    setFilePdf(null)
    setXmlParsed(false)
    setErro('')
  }

  // Importar XML
  const handleXmlImport = useCallback(async (file: File) => {
    setFileXml(file)
    try {
      const text = await file.text()
      const nfData = parseNFeXML(text)
      if (!nfData) {
        setErro('Não foi possível ler o XML. Verifique se é um XML de NF-e ou NFS-e válido.')
        return
      }

      // Guardar dados completos do parse
      setParsedData(nfData)

      // Auto-preencher campos básicos
      if (nfData.chave_acesso) setChaveAcesso(nfData.chave_acesso)
      if (nfData.numero_nf) setNumeroNf(nfData.numero_nf)
      if (nfData.serie) setSerie(nfData.serie)
      if (nfData.emitente_cnpj) setEmitenteCnpj(nfData.emitente_cnpj)
      if (nfData.emitente_razao) setEmitenteRazao(nfData.emitente_razao)
      if (nfData.destinatario_cnpj) setDestinatarioCnpj(nfData.destinatario_cnpj)
      if (nfData.valor) {
        setValor((nfData.valor / 100).toLocaleString('pt-BR', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }))
      }
      if (nfData.data_emissao) setDataEmissao(nfData.data_emissao)

      // Auto-match empresa pelo CNPJ do destinatário
      if (nfData.destinatario_cnpj && empresas) {
        const cnpjLimpo = nfData.destinatario_cnpj.replace(/\D/g, '')
        const empresaMatch = empresas.find((e) => e.cnpj.replace(/\D/g, '') === cnpjLimpo)
        if (empresaMatch) setEmpresaId(empresaMatch.id)
      }

      setXmlParsed(true)
      setErro('')
    } catch {
      setErro('Erro ao ler arquivo XML')
    }
  }, [empresas])

  // Drag & drop
  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (file && file.name.endsWith('.xml')) {
      handleXmlImport(file)
    }
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault()
  }

  async function handleSubmit() {
    setErro('')

    const valorCentavos = parseBRL(valor)
    if (valorCentavos <= 0) return setErro('Valor deve ser maior que zero')

    const competencia = deriveCompetencia(dataEmissao)

    setSubmitting(true)

    try {
      const payload: NFRecebidaInsert = {
        chave_acesso: chaveAcesso.trim() || undefined,
        numero_nf: numeroNf.trim() || undefined,
        serie: serie.trim() || undefined,
        emitente_cnpj: emitenteCnpj.trim() || undefined,
        emitente_razao: emitenteRazao.trim() || undefined,
        destinatario_cnpj: destinatarioCnpj.trim() || undefined,
        valor: valorCentavos,
        data_emissao: dataEmissao || undefined,
        competencia: competencia || undefined,
        status: 'pendente',
        empresa_id: empresaId && empresaId !== 'nenhum' ? empresaId : undefined,
        bu_id: buId && buId !== 'nenhum' ? buId : undefined,
        projeto_id: projetoId && projetoId !== 'nenhum' ? projetoId : undefined,
        // Campos de impostos do XML
        tipo_nf: parsedData?.tipo_nf || undefined,
        municipio_emitente: parsedData?.municipio_emitente || undefined,
        uf_emitente: parsedData?.uf_emitente || undefined,
        iss_aliquota: parsedData?.iss_aliquota || undefined,
        iss_valor: parsedData?.iss_valor || undefined,
        iss_retido: parsedData?.iss_retido || undefined,
        icms_valor: parsedData?.icms_valor || undefined,
        pis_valor: parsedData?.pis_valor || undefined,
        cofins_valor: parsedData?.cofins_valor || undefined,
        valor_liquido: parsedData?.valor_liquido || undefined,
        descricao_servico: parsedData?.descricao_servico || undefined,
        fornecedor_id: fornecedorMatch?.id || undefined,
        itens_json: parsedData?.itens || undefined,
      }

      const created = await createNF.mutateAsync(payload)

      // Upload files and save paths back to NF record
      const updateFields: Record<string, string> = {}

      if (fileXml) {
        const xmlPath = await uploadFile.mutateAsync({
          tipo: 'recebidas',
          nfId: created.id,
          file: fileXml,
          fileType: 'xml',
        })
        updateFields.xml_url = xmlPath
      }
      if (filePdf) {
        const pdfPath = await uploadFile.mutateAsync({
          tipo: 'recebidas',
          nfId: created.id,
          file: filePdf,
          fileType: 'pdf',
        })
        updateFields.pdf_url = pdfPath
      }

      // Save file paths to NF record
      if (Object.keys(updateFields).length > 0) {
        await updateNF.mutateAsync({ id: created.id, ...updateFields } as { id: string } & Partial<NFRecebidaInsert>)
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
          <DialogTitle>Registrar NF Recebida</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Drag & drop XML */}
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            className="rounded-lg border-2 border-dashed border-slate-200 bg-slate-50/50 p-6 text-center hover:border-blue-300 transition-colors"
          >
            {xmlParsed ? (
              <div className="flex items-center justify-center gap-2 text-emerald-600">
                <FileText className="h-5 w-5" />
                <span className="text-sm font-medium">XML importado — campos preenchidos automaticamente</span>
              </div>
            ) : (
              <>
                <Upload className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                <p className="text-sm text-slate-500">
                  Arraste um XML de NF-e ou NFS-e aqui para preencher automaticamente
                </p>
                <p className="text-xs text-slate-400 mt-1">ou selecione abaixo</p>
                <Input
                  type="file"
                  accept=".xml"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) handleXmlImport(file)
                  }}
                  className="mt-2 mx-auto max-w-xs text-sm"
                />
              </>
            )}
          </div>

          {/* Preview de impostos + fornecedor (só aparece após XML importado) */}
          {xmlParsed && parsedData && (
            <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-blue-900">Dados extraídos do XML</span>
                {parsedData.tipo_nf && (
                  <Badge variant={parsedData.tipo_nf === 'servico' ? 'default' : 'secondary'}>
                    {parsedData.tipo_nf === 'servico' ? 'Serviço' : parsedData.tipo_nf === 'produto' ? 'Produto' : 'Misto'}
                  </Badge>
                )}
              </div>

              {/* Fornecedor match */}
              <div className="flex items-center gap-2 text-sm">
                {matchLoading ? (
                  <span className="text-slate-500 flex items-center gap-1">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Buscando fornecedor...
                  </span>
                ) : fornecedorMatch ? (
                  <span className="text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="h-4 w-4" />
                    Fornecedor: {fornecedorMatch.razao_social}
                  </span>
                ) : emitenteCnpj ? (
                  <span className="text-amber-700 flex items-center gap-1">
                    <AlertTriangle className="h-4 w-4" />
                    Fornecedor não cadastrado (CNPJ: {emitenteCnpj})
                  </span>
                ) : null}
              </div>

              {/* Município / UF */}
              {(parsedData.municipio_emitente || parsedData.uf_emitente) && (
                <p className="text-xs text-slate-600">
                  Município: {parsedData.municipio_emitente || '—'} / {parsedData.uf_emitente || '—'}
                </p>
              )}

              {/* Grid de impostos */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                {parsedData.iss_valor != null && parsedData.iss_valor > 0 && (
                  <div className="rounded bg-white/70 p-2 border border-blue-100">
                    <p className="text-slate-500">ISS</p>
                    <p className="font-medium text-slate-800">{formatCentavos(parsedData.iss_valor)}</p>
                    {parsedData.iss_aliquota != null && (
                      <p className="text-slate-400">{parsedData.iss_aliquota.toFixed(2)}%</p>
                    )}
                    {parsedData.iss_retido && (
                      <Badge variant="outline" className="mt-1 text-[10px] px-1 py-0">Retido</Badge>
                    )}
                  </div>
                )}
                {parsedData.icms_valor != null && parsedData.icms_valor > 0 && (
                  <div className="rounded bg-white/70 p-2 border border-blue-100">
                    <p className="text-slate-500">ICMS</p>
                    <p className="font-medium text-slate-800">{formatCentavos(parsedData.icms_valor)}</p>
                  </div>
                )}
                {parsedData.pis_valor != null && parsedData.pis_valor > 0 && (
                  <div className="rounded bg-white/70 p-2 border border-blue-100">
                    <p className="text-slate-500">PIS</p>
                    <p className="font-medium text-slate-800">{formatCentavos(parsedData.pis_valor)}</p>
                  </div>
                )}
                {parsedData.cofins_valor != null && parsedData.cofins_valor > 0 && (
                  <div className="rounded bg-white/70 p-2 border border-blue-100">
                    <p className="text-slate-500">COFINS</p>
                    <p className="font-medium text-slate-800">{formatCentavos(parsedData.cofins_valor)}</p>
                  </div>
                )}
              </div>

              {/* Valor líquido */}
              {parsedData.valor_liquido != null && parsedData.valor_liquido !== parsedData.valor && (
                <div className="flex items-center justify-between text-sm pt-1 border-t border-blue-100">
                  <span className="text-slate-600">Valor líquido (após retenções):</span>
                  <span className="font-semibold text-slate-800">{formatCentavos(parsedData.valor_liquido)}</span>
                </div>
              )}

              {/* Descrição do serviço */}
              {parsedData.descricao_servico && (
                <div className="text-xs text-slate-600 pt-1 border-t border-blue-100">
                  <p className="text-slate-500 mb-0.5">Descrição:</p>
                  <p className="line-clamp-3">{parsedData.descricao_servico}</p>
                </div>
              )}
            </div>
          )}

          {/* Chave de acesso */}
          <div>
            <Label>Chave de Acesso</Label>
            <Input
              value={chaveAcesso}
              onChange={(e) => setChaveAcesso(e.target.value)}
              placeholder="44 dígitos"
              className="font-mono text-xs"
            />
          </div>

          {/* Emitente */}
          <div className="grid grid-cols-3 gap-4">
            <div>
              <Label>CNPJ Emitente</Label>
              <Input
                value={emitenteCnpj}
                onChange={(e) => setEmitenteCnpj(e.target.value)}
                placeholder="00.000.000/0000-00"
              />
            </div>
            <div className="col-span-2">
              <Label>Razão Social Emitente</Label>
              <Input
                value={emitenteRazao}
                onChange={(e) => setEmitenteRazao(e.target.value)}
                placeholder="Razão social do emitente"
              />
            </div>
          </div>

          {/* Número + Valor + Data */}
          <div className="grid grid-cols-3 gap-4">
            <div>
              <Label>Número NF</Label>
              <Input
                value={numeroNf}
                onChange={(e) => setNumeroNf(e.target.value)}
                placeholder="001234"
              />
            </div>
            <div>
              <Label>Valor (R$) *</Label>
              <Input
                value={valor}
                onChange={(e) => setValor(maskBRL(e.target.value))}
                placeholder="0,00"
              />
            </div>
            <div>
              <Label>Data de Emissão</Label>
              <Input
                type="date"
                value={dataEmissao}
                onChange={(e) => setDataEmissao(e.target.value)}
              />
              {dataEmissao && (
                <p className="mt-1 text-xs text-slate-500">
                  Competência: {deriveCompetencia(dataEmissao)}
                </p>
              )}
            </div>
          </div>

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

          {/* BU + Projeto */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>BU</Label>
              <Select value={buId} onValueChange={setBuId}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="nenhum">Nenhuma</SelectItem>
                  {bus?.map((b: { id: string; nome: string }) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.nome}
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

          {/* PDF */}
          <div>
            <Label>PDF da NF (DANFE)</Label>
            <Input
              type="file"
              accept=".pdf"
              onChange={(e) => setFilePdf(e.target.files?.[0] || null)}
              className="text-sm"
            />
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
