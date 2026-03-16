// ============================================================
// BulkImportDialog — Importação de múltiplos XMLs de NF
// Permite arrastar/selecionar vários XMLs, preview dos dados,
// deduplicação por chave_acesso, auto-match de fornecedor por CNPJ
// ============================================================

import { useState, useCallback, useRef } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { useToast } from '@/components/ui/use-toast'
import {
  Upload,
  FileText,
  CheckCircle2,
  AlertTriangle,
  X,
  Loader2,
} from 'lucide-react'
import JSZip from 'jszip'
import { parseNFeXML, type NFDataExtended } from '@/lib/parseNFeXML'
import { formatBRL } from '@/lib/formatters'
import {
  useBulkCreateNFsRecebidas,
  useCheckChaveAcesso,
  useUploadFiscalFile,
  type NFRecebidaInsert,
} from './useFiscal'

interface ParsedNF {
  id: string // temp id
  file: File
  xmlString: string
  data: NFDataExtended
  fornecedorMatch: boolean
  fornecedorNome?: string
  empresaMatchId?: string
  duplicata: boolean
  selecionado: boolean
}

interface BulkImportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function BulkImportDialog({ open, onOpenChange }: BulkImportDialogProps) {
  const [parsedNFs, setParsedNFs] = useState<ParsedNF[]>([])
  const [parsing, setParsing] = useState(false)
  const [importing, setImporting] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const { toast } = useToast()
  const bulkCreate = useBulkCreateNFsRecebidas()
  const checkChave = useCheckChaveAcesso()
  const uploadFile = useUploadFiscalFile()

  // ---------- Parse de arquivos ----------

  const processFiles = useCallback(async (files: File[]) => {
    setParsing(true)

    try {
      // Separar XMLs e ZIPs
      const xmlFiles: File[] = []
      const zipFiles = files.filter(
        (f) => f.name.endsWith('.zip') || f.type === 'application/zip' || f.type === 'application/x-zip-compressed'
      )

      // Extrair XMLs de dentro dos ZIPs
      for (const zipFile of zipFiles) {
        try {
          console.log(`[BulkImport] Extraindo ZIP: ${zipFile.name}`)
          const zip = await JSZip.loadAsync(zipFile)
          const entries = Object.values(zip.files).filter(
            (e) => !e.dir && e.name.toLowerCase().endsWith('.xml')
          )
          for (const entry of entries) {
            const content = await entry.async('blob')
            const file = new File([content], entry.name, { type: 'text/xml' })
            xmlFiles.push(file)
          }
          console.log(`[BulkImport] ${entries.length} XMLs extraídos de ${zipFile.name}`)
        } catch (err) {
          console.error(`[BulkImport] Erro ao abrir ZIP ${zipFile.name}:`, err)
        }
      }

      // Adicionar XMLs soltos
      xmlFiles.push(
        ...files.filter(
          (f) => f.name.endsWith('.xml') || f.type === 'text/xml' || f.type === 'application/xml'
        )
      )

      if (xmlFiles.length === 0) {
        toast({
          title: 'Nenhum XML encontrado',
          description: 'Selecione arquivos .xml ou .zip contendo XMLs de notas fiscais.',
          variant: 'destructive',
        })
        return
      }

      console.log(`[BulkImport] Processando ${xmlFiles.length} XMLs...`)

      const results: ParsedNF[] = []
      let errosParser = 0

      for (const file of xmlFiles) {
        try {
          const xmlString = await file.text()
          const data = parseNFeXML(xmlString)

          if (!data || !data.valor) {
            errosParser++
            console.warn(`[BulkImport] Falha ao parsear: ${file.name}`)
            continue
          }

          results.push({
            id: crypto.randomUUID(),
            file,
            xmlString,
            data,
            fornecedorMatch: false,
            duplicata: false,
            selecionado: true,
          })
        } catch (err) {
          errosParser++
          console.error(`[BulkImport] Erro no XML ${file.name}:`, err)
        }
      }

      if (errosParser > 0) {
        toast({
          title: `${errosParser} XML(s) não reconhecido(s)`,
          description: 'Alguns arquivos não puderam ser lidos. Verifique se são NF-e ou NFS-e válidos.',
          variant: 'destructive',
        })
      }

      console.log(`[BulkImport] ${results.length} NFs parseadas com sucesso`)

      // Verificar duplicatas por chave_acesso (em lotes de 50 para evitar limite de URL)
      const chaves = results
        .map((r) => r.data.chave_acesso)
        .filter((c): c is string => !!c)

      if (chaves.length > 0) {
        try {
          const BATCH_SIZE = 50
          const existentes = new Set<string>()
          for (let i = 0; i < chaves.length; i += BATCH_SIZE) {
            const lote = chaves.slice(i, i + BATCH_SIZE)
            const found = await checkChave.mutateAsync(lote)
            found.forEach((c) => existentes.add(c))
          }
          for (const nf of results) {
            if (nf.data.chave_acesso && existentes.has(nf.data.chave_acesso)) {
              nf.duplicata = true
              nf.selecionado = false
            }
          }
          console.log(`[BulkImport] ${existentes.size} duplicata(s) encontrada(s)`)
        } catch (err) {
          console.warn('[BulkImport] Erro ao verificar duplicatas:', err)
        }
      }

      // Verificar match de fornecedor por CNPJ (consulta simples)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const db = (await import('@/lib/supabase')).supabase as any
      const cnpjs = [...new Set(results.map((r) => r.data.emitente_cnpj).filter(Boolean))]

      if (cnpjs.length > 0) {
        try {
          const { data: fornecedores } = await db
            .from('fornecedores')
            .select('cnpj, razao_social')
            .in('cnpj', cnpjs.map((c) => c!.replace(/\D/g, '')))
            .eq('ativo', true)

          const fornecedorMap = new Map<string, string>(
            (fornecedores ?? []).map((f: { cnpj: string; razao_social: string }) => [f.cnpj, f.razao_social])
          )

          for (const nf of results) {
            const cnpjLimpo = nf.data.emitente_cnpj?.replace(/\D/g, '')
            if (cnpjLimpo && fornecedorMap.has(cnpjLimpo)) {
              nf.fornecedorMatch = true
              nf.fornecedorNome = fornecedorMap.get(cnpjLimpo)
            }
          }
          console.log(`[BulkImport] Match de fornecedores concluído`)
        } catch (err) {
          console.warn('[BulkImport] Erro ao verificar fornecedores:', err)
        }
      }

      // Auto-match empresa pelo CNPJ do destinatário
      const destCnpjs = [...new Set(results.map((r) => r.data.destinatario_cnpj?.replace(/\D/g, '')).filter(Boolean))]
      if (destCnpjs.length > 0) {
        try {
          const { data: empresasData } = await db
            .from('empresas')
            .select('id, cnpj')
            .eq('ativa', true)

          if (empresasData) {
            const empresaMap = new Map(
              (empresasData as { id: string; cnpj: string }[]).map((e) => [e.cnpj.replace(/\D/g, ''), e.id])
            )
            for (const nf of results) {
              const cnpjDest = nf.data.destinatario_cnpj?.replace(/\D/g, '')
              if (cnpjDest && empresaMap.has(cnpjDest)) {
                nf.empresaMatchId = empresaMap.get(cnpjDest)
              }
            }
          }
        } catch (err) {
          console.warn('[BulkImport] Erro ao verificar empresas:', err)
        }
      }

      if (results.length === 0) {
        toast({
          title: 'Nenhuma NF encontrada',
          description: 'Nenhum dos XMLs contém dados de NF-e ou NFS-e reconhecíveis.',
          variant: 'destructive',
        })
        return
      }

      setParsedNFs((prev) => [...prev, ...results])
      console.log(`[BulkImport] Pronto! ${results.length} NFs adicionadas à lista`)
    } catch (err) {
      console.error('[BulkImport] Erro fatal:', err)
      toast({
        title: 'Erro ao processar arquivos',
        description: err instanceof Error ? err.message : 'Erro desconhecido',
        variant: 'destructive',
      })
    } finally {
      setParsing(false)
    }
  }, [toast, checkChave])

  // ---------- Drag & Drop ----------

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      const files = Array.from(e.dataTransfer.files)
      processFiles(files)
    },
    [processFiles]
  )

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files || [])
      processFiles(files)
      // Reset input
      if (fileInputRef.current) fileInputRef.current.value = ''
    },
    [processFiles]
  )

  // ---------- Toggle seleção ----------

  const toggleNF = (id: string) => {
    setParsedNFs((prev) =>
      prev.map((nf) =>
        nf.id === id ? { ...nf, selecionado: !nf.selecionado } : nf
      )
    )
  }

  const toggleAll = (checked: boolean) => {
    setParsedNFs((prev) =>
      prev.map((nf) => (nf.duplicata ? nf : { ...nf, selecionado: checked }))
    )
  }

  const removeNF = (id: string) => {
    setParsedNFs((prev) => prev.filter((nf) => nf.id !== id))
  }

  // ---------- Importar ----------

  const handleImport = async () => {
    console.log('[BulkImport] handleImport chamado')
    const selecionados = parsedNFs.filter((nf) => nf.selecionado && !nf.duplicata)
    console.log(`[BulkImport] ${selecionados.length} NFs selecionadas para importar`)
    if (selecionados.length === 0) return

    setImporting(true)

    try {
      // Preparar inserts
      const inserts: NFRecebidaInsert[] = selecionados.map((nf) => {
        const d = nf.data
        const competencia = d.data_emissao ? d.data_emissao.slice(0, 7) : undefined

        return {
          chave_acesso: d.chave_acesso,
          numero_nf: d.numero_nf,
          serie: d.serie,
          emitente_cnpj: d.emitente_cnpj?.replace(/\D/g, ''),
          emitente_razao: d.emitente_razao,
          destinatario_cnpj: d.destinatario_cnpj?.replace(/\D/g, ''),
          valor: d.valor || 0,
          data_emissao: d.data_emissao,
          competencia,
          status: 'pendente' as const,
          tipo_nf: d.tipo_nf,
          municipio_emitente: d.municipio_emitente,
          uf_emitente: d.uf_emitente,
          iss_aliquota: d.iss_aliquota,
          iss_valor: d.iss_valor,
          iss_retido: d.iss_retido,
          icms_valor: d.icms_valor,
          pis_valor: d.pis_valor,
          cofins_valor: d.cofins_valor,
          valor_liquido: d.valor_liquido,
          descricao_servico: d.descricao_servico,
          cfop: d.cfop,
          itens_json: d.itens ? JSON.parse(JSON.stringify(d.itens)) : undefined,
          empresa_id: nf.empresaMatchId || undefined,
        }
      })

      // Bulk insert
      console.log(`[BulkImport] Inserindo ${inserts.length} NFs no banco...`, inserts[0])
      const criados = await bulkCreate.mutateAsync(inserts)
      console.log(`[BulkImport] ${criados.length} NFs inseridas com sucesso`)

      // Upload XMLs em paralelo
      const uploadPromises = criados.map(async (nfCriada, index) => {
        const parsedNF = selecionados[index]
        if (!parsedNF) return

        try {
          const xmlBlob = new Blob([parsedNF.xmlString], { type: 'text/xml' })
          const xmlFile = new File([xmlBlob], parsedNF.file.name, { type: 'text/xml' })

          await uploadFile.mutateAsync({
            tipo: 'recebidas',
            nfId: nfCriada.id,
            file: xmlFile,
            fileType: 'xml',
          })
        } catch {
          // Upload individual falhou, mas NF já foi criada
        }
      })

      await Promise.allSettled(uploadPromises)

      toast({
        title: 'Importação concluída!',
        description: `${criados.length} NF(s) importada(s) com sucesso.`,
      })

      // Limpar e fechar
      setParsedNFs([])
      onOpenChange(false)
    } catch (err) {
      console.error('[BulkImport] Erro na importação:', err)
      toast({
        title: 'Erro na importação',
        description: err instanceof Error ? err.message : 'Erro desconhecido',
        variant: 'destructive',
      })
    } finally {
      setImporting(false)
    }
  }

  // ---------- Contadores ----------

  const totalSelecionados = parsedNFs.filter((nf) => nf.selecionado && !nf.duplicata).length
  const totalDuplicatas = parsedNFs.filter((nf) => nf.duplicata).length

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Importar XMLs de Notas Fiscais</DialogTitle>
          <DialogDescription>
            Arraste ou selecione arquivos XML de NF-e ou NFS-e. O sistema detecta automaticamente o tipo,
            extrai impostos e identifica o fornecedor.
          </DialogDescription>
        </DialogHeader>

        {/* Dropzone */}
        <div
          className="border-2 border-dashed rounded-lg p-6 text-center hover:border-primary/50 transition-colors cursor-pointer"
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xml,.zip"
            multiple
            className="hidden"
            onChange={handleFileSelect}
          />
          {parsing ? (
            <div className="flex flex-col items-center gap-2">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Processando XMLs...</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <Upload className="h-8 w-8 text-muted-foreground" />
              <p className="text-sm font-medium">
                Arraste XMLs aqui ou clique para selecionar
              </p>
              <p className="text-xs text-muted-foreground">
                Aceita XML, ZIP com XMLs | NF-e e NFS-e
              </p>
            </div>
          )}
        </div>

        {/* Lista de NFs parseadas */}
        {parsedNFs.length > 0 && (
          <div className="flex-1 overflow-auto space-y-2">
            {/* Header com checkbox global */}
            <div className="flex items-center justify-between px-2">
              <div className="flex items-center gap-2">
                <Checkbox
                  checked={totalSelecionados === parsedNFs.filter((n) => !n.duplicata).length && totalSelecionados > 0}
                  onCheckedChange={(checked) => toggleAll(!!checked)}
                />
                <span className="text-sm font-medium">
                  {totalSelecionados} de {parsedNFs.length} selecionado(s)
                </span>
                {totalDuplicatas > 0 && (
                  <Badge variant="outline" className="text-amber-600">
                    {totalDuplicatas} duplicata(s)
                  </Badge>
                )}
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setParsedNFs([])}
              >
                Limpar tudo
              </Button>
            </div>

            {/* Tabela de NFs */}
            <div className="border rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="w-8 p-2" />
                    <th className="text-left p-2">Emitente</th>
                    <th className="text-left p-2">NF</th>
                    <th className="text-left p-2">Tipo</th>
                    <th className="text-right p-2">Valor</th>
                    <th className="text-right p-2">ISS</th>
                    <th className="text-left p-2">Fornecedor</th>
                    <th className="text-left p-2">Data</th>
                    <th className="w-8 p-2" />
                  </tr>
                </thead>
                <tbody>
                  {parsedNFs.map((nf) => (
                    <tr
                      key={nf.id}
                      className={`border-t ${nf.duplicata ? 'opacity-50 bg-amber-50' : ''}`}
                    >
                      <td className="p-2">
                        <Checkbox
                          checked={nf.selecionado}
                          disabled={nf.duplicata}
                          onCheckedChange={() => toggleNF(nf.id)}
                        />
                      </td>
                      <td className="p-2">
                        <div className="font-medium truncate max-w-[200px]">
                          {nf.data.emitente_razao || 'N/A'}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {nf.data.emitente_cnpj || ''}
                        </div>
                      </td>
                      <td className="p-2">
                        {nf.data.numero_nf || '—'}
                        {nf.duplicata && (
                          <Badge variant="outline" className="ml-1 text-amber-600 text-[10px]">
                            Duplicata
                          </Badge>
                        )}
                      </td>
                      <td className="p-2">
                        <Badge
                          variant={nf.data.tipo_nf === 'servico' ? 'default' : 'secondary'}
                          className="text-[10px]"
                        >
                          {nf.data.tipo_nf === 'servico'
                            ? 'Serviço'
                            : nf.data.tipo_nf === 'misto'
                              ? 'Misto'
                              : 'Produto'}
                        </Badge>
                      </td>
                      <td className="p-2 text-right font-mono">
                        {nf.data.valor ? formatBRL(nf.data.valor) : '—'}
                      </td>
                      <td className="p-2 text-right font-mono">
                        {nf.data.iss_valor ? (
                          <span className="text-amber-600">
                            {formatBRL(nf.data.iss_valor)}
                            {nf.data.iss_aliquota && (
                              <span className="text-[10px] ml-1">
                                ({nf.data.iss_aliquota}%)
                              </span>
                            )}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="p-2">
                        {nf.fornecedorMatch ? (
                          <div className="flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                            <span className="text-xs truncate max-w-[120px]">
                              {nf.fornecedorNome}
                            </span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1">
                            <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                            <span className="text-xs text-amber-600">Não cadastrado</span>
                          </div>
                        )}
                      </td>
                      <td className="p-2 text-xs">
                        {nf.data.data_emissao || '—'}
                      </td>
                      <td className="p-2">
                        <button
                          onClick={() => removeNF(nf.id)}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Rodapé com botão de importar */}
        {parsedNFs.length > 0 && (
          <div className="flex items-center justify-between pt-4 border-t">
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <div className="flex items-center gap-1">
                <FileText className="h-4 w-4" />
                {parsedNFs.length} arquivo(s)
              </div>
              {totalSelecionados > 0 && (
                <div>
                  Total:{' '}
                  <span className="font-mono font-medium text-foreground">
                    {formatBRL(
                      parsedNFs
                        .filter((nf) => nf.selecionado && !nf.duplicata)
                        .reduce((sum, nf) => sum + (nf.data.valor || 0), 0)
                    )}
                  </span>
                </div>
              )}
            </div>
            <Button
              onClick={handleImport}
              disabled={totalSelecionados === 0 || importing}
            >
              {importing ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Importando...
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4 mr-2" />
                  Importar {totalSelecionados} NF(s)
                </>
              )}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
