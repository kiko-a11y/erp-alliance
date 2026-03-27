import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Loader2, Upload, FileText } from 'lucide-react'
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
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useToast } from '@/components/ui/use-toast'
import { useAuth } from '@/contexts/AuthContext'
import {
  useContratoModelo,
  useCreateContratoModelo,
  useUpdateContratoModelo,
  type ContratoModeloInsert,
} from './useContratoModelos'
import { useBusinessUnits } from '@/modules/projetos/useProjetos'
import ContratoEditor from './components/ContratoEditor'
import VariableToolbar from './components/VariableToolbar'
import type { CampoVariavel, TipoContratoDoc } from '@/types'

const TIPO_OPTIONS: { value: TipoContratoDoc; label: string }[] = [
  { value: 'fornecedor', label: 'Fornecedor' },
  { value: 'cliente', label: 'Cliente' },
  { value: 'prestacao_servico', label: 'Prestacao de Servico' },
  { value: 'outro', label: 'Outro' },
]

export default function ContratoModeloForm() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const { toast } = useToast()
  const isEditing = !!id

  // Form state
  const [nome, setNome] = useState('')
  const [descricao, setDescricao] = useState('')
  const [tipo, setTipo] = useState<TipoContratoDoc>('fornecedor')
  const [buId, setBuId] = useState<string>('')
  const [conteudoHtml, setConteudoHtml] = useState('')
  const [camposVariaveis, setCamposVariaveis] = useState<CampoVariavel[]>([])
  const [modoConteudo, setModoConteudo] = useState<'editor' | 'docx'>('editor')
  const [docxFile, setDocxFile] = useState<File | null>(null)
  const [docxPreviewHtml, setDocxPreviewHtml] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Queries
  const { data: modelo, isLoading: loadingModelo } = useContratoModelo(id)
  const createMutation = useCreateContratoModelo()
  const updateMutation = useUpdateContratoModelo()
  const { data: bus } = useBusinessUnits()

  // Populate form when editing
  useEffect(() => {
    if (modelo) {
      setNome(modelo.nome || '')
      setDescricao(modelo.descricao || '')
      setTipo(modelo.tipo)
      setBuId(modelo.bu_id || '')
      setConteudoHtml(modelo.conteudo_html || '')
      setCamposVariaveis(modelo.campos_variaveis || [])
      if (modelo.arquivo_docx_url) {
        setModoConteudo('docx')
      }
    }
  }, [modelo])

  // Auto-detect variables from HTML content
  const syncVariablesFromHtml = useCallback(
    (html: string) => {
      const regex = /\{\{([^}]+)\}\}/g
      const found = new Set<string>()
      let match
      while ((match = regex.exec(html)) !== null) {
        found.add(match[1].trim())
      }

      // Add any new variables not already in the list
      setCamposVariaveis((prev) => {
        const existingNomes = new Set(prev.map((v) => v.nome))
        const toAdd: CampoVariavel[] = []

        for (const nome of found) {
          if (!existingNomes.has(nome)) {
            toAdd.push({
              nome,
              label: nome
                .replace(/_/g, ' ')
                .replace(/\b\w/g, (c) => c.toUpperCase()),
              tipo: 'text',
              obrigatorio: true,
            })
          }
        }

        if (toAdd.length === 0) return prev
        return [...prev, ...toAdd]
      })
    },
    []
  )

  function handleHtmlChange(html: string) {
    setConteudoHtml(html)
    syncVariablesFromHtml(html)
  }

  // Handle DOCX upload
  async function handleDocxUpload(file: File) {
    setDocxFile(file)

    try {
      const mammoth = await import('mammoth')
      const arrayBuffer = await file.arrayBuffer()
      const result = await mammoth.convertToHtml({ arrayBuffer })
      setDocxPreviewHtml(result.value)
      setConteudoHtml(result.value)
      syncVariablesFromHtml(result.value)
    } catch (err) {
      toast({
        title: 'Erro ao processar DOCX',
        description: 'Nao foi possivel converter o arquivo. Verifique se e um .docx valido.',
        variant: 'destructive',
      })
    }
  }

  function validate(): boolean {
    const newErrors: Record<string, string> = {}

    if (!nome.trim()) {
      newErrors.nome = 'Nome e obrigatorio'
    }

    if (!tipo) {
      newErrors.tipo = 'Tipo e obrigatorio'
    }

    if (!conteudoHtml.trim() && !docxFile && !modelo?.arquivo_docx_url) {
      newErrors.conteudo = 'Conteudo do contrato e obrigatorio (editor ou DOCX)'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    if (!validate()) return

    const payload: ContratoModeloInsert = {
      nome: nome.trim(),
      descricao: descricao.trim() || undefined,
      tipo,
      conteudo_html: conteudoHtml || undefined,
      campos_variaveis: camposVariaveis,
      bu_id: buId || null,
      created_by: user?.id,
    }

    // TODO: If docxFile, upload to Supabase Storage and set arquivo_docx_url
    // For now we use converted HTML

    if (isEditing) {
      updateMutation.mutate(
        { id, ...payload },
        {
          onSuccess: () => {
            toast({ title: 'Modelo atualizado com sucesso' })
            navigate('/contratos/modelos')
          },
          onError: (err) => {
            toast({
              title: 'Erro ao atualizar modelo',
              description: err.message,
              variant: 'destructive',
            })
          },
        }
      )
    } else {
      createMutation.mutate(payload, {
        onSuccess: () => {
          toast({ title: 'Modelo criado com sucesso' })
          navigate('/contratos/modelos')
        },
        onError: (err) => {
          toast({
            title: 'Erro ao criar modelo',
            description: err.message,
            variant: 'destructive',
          })
        },
      })
    }
  }

  const saving = createMutation.isPending || updateMutation.isPending

  if (isEditing && loadingModelo) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/contratos/modelos')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            {isEditing ? 'Editar Modelo de Contrato' : 'Novo Modelo de Contrato'}
          </h1>
          <p className="text-sm text-slate-500">
            {isEditing
              ? 'Atualize os dados do modelo'
              : 'Configure o template para gerar contratos'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Dados basicos */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Dados do Modelo</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Nome *</Label>
                <Input
                  value={nome}
                  onChange={(e) => {
                    setNome(e.target.value)
                    if (errors.nome) setErrors((prev) => ({ ...prev, nome: '' }))
                  }}
                  placeholder="Ex: Contrato de Prestacao de Servico"
                  error={!!errors.nome}
                />
                {errors.nome && (
                  <p className="text-xs text-red-600">{errors.nome}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label>Tipo *</Label>
                <Select
                  value={tipo}
                  onValueChange={(v) => {
                    setTipo(v as TipoContratoDoc)
                    if (errors.tipo) setErrors((prev) => ({ ...prev, tipo: '' }))
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    {TIPO_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.tipo && (
                  <p className="text-xs text-red-600">{errors.tipo}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Descricao</Label>
                <textarea
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder="Descricao opcional do modelo..."
                  rows={3}
                  className="flex w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Business Unit (opcional)</Label>
                <Select
                  value={buId || '_none'}
                  onValueChange={(v) => setBuId(v === '_none' ? '' : v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Todas as BUs" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">Todas as BUs</SelectItem>
                    {bus?.map((bu) => (
                      <SelectItem key={bu.id} value={bu.id}>
                        {bu.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-slate-400">
                  Se definida, o modelo so aparece para projetos desta BU
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Conteudo */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Conteudo do Contrato</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {errors.conteudo && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {errors.conteudo}
              </div>
            )}

            <Tabs
              value={modoConteudo}
              onValueChange={(v) => setModoConteudo(v as 'editor' | 'docx')}
            >
              <TabsList>
                <TabsTrigger value="editor">
                  <FileText className="mr-1.5 h-4 w-4" />
                  Editor Visual
                </TabsTrigger>
                <TabsTrigger value="docx">
                  <Upload className="mr-1.5 h-4 w-4" />
                  Upload DOCX
                </TabsTrigger>
              </TabsList>

              <TabsContent value="editor" className="mt-4">
                <ContratoEditor
                  content={conteudoHtml}
                  onChange={handleHtmlChange}
                  variables={camposVariaveis.map((v) => ({
                    nome: v.nome,
                    label: v.label,
                  }))}
                />
                <p className="mt-2 text-xs text-slate-400">
                  Use o botao "Inserir Variavel" na barra de ferramentas para adicionar campos
                  dinamicos como {'{{nome_cliente}}'} ou {'{{data_inicio}}'}.
                </p>
              </TabsContent>

              <TabsContent value="docx" className="mt-4">
                <div className="space-y-4">
                  <div
                    className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 p-8 text-center cursor-pointer hover:border-slate-400 transition-colors"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="h-8 w-8 text-slate-400 mb-2" />
                    <p className="text-sm font-medium text-slate-700">
                      {docxFile
                        ? docxFile.name
                        : modelo?.arquivo_docx_url
                          ? 'Arquivo DOCX ja enviado (clique para substituir)'
                          : 'Clique para selecionar um arquivo .docx'}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      O arquivo sera convertido para visualizacao e as variaveis {'{{...}}'} serao detectadas automaticamente
                    </p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) handleDocxUpload(file)
                      }}
                    />
                  </div>

                  {docxPreviewHtml && (
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-slate-700">Pre-visualizacao</Label>
                      <div
                        className="prose prose-sm max-w-none rounded-lg border border-slate-200 bg-white p-4 max-h-[400px] overflow-y-auto"
                        dangerouslySetInnerHTML={{ __html: docxPreviewHtml }}
                      />
                    </div>
                  )}
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Campos Variaveis */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Campos Variaveis</CardTitle>
          </CardHeader>
          <CardContent>
            <VariableToolbar
              variables={camposVariaveis}
              onChange={setCamposVariaveis}
            />
          </CardContent>
        </Card>

        <Separator />

        {/* Acoes */}
        <div className="flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/contratos/modelos')}
          >
            Cancelar
          </Button>
          <Button type="submit" disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEditing ? 'Salvar Alteracoes' : 'Criar Modelo'}
          </Button>
        </div>
      </form>
    </div>
  )
}
