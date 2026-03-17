import { useState, useRef, useMemo } from 'react'
import { FolderPlus, Upload, Trash2, FileText, ExternalLink, FolderOpen, Loader2, Copy, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/contexts/AuthContext'
import { useProjetoArquivos, useUploadProjetoArquivo, useDeleteProjetoArquivo, useCreatePasta, type ProjetoArquivo } from '../useProjetoArquivos'

function formatSize(bytes: number): string {
  if (bytes === 0) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR')
}

export default function ProjetoArquivosSection({ projetoId }: { projetoId: string }) {
  const { user } = useAuth()
  const { data: arquivos, isLoading } = useProjetoArquivos(projetoId)
  const uploadMut = useUploadProjetoArquivo()
  const deleteMut = useDeleteProjetoArquivo()
  const createPastaMut = useCreatePasta()

  const fileInputRef = useRef<HTMLInputElement>(null)
  const [pastaAtual, setPastaAtual] = useState('')
  const [novaPasta, setNovaPasta] = useState('')
  const [showNovaPasta, setShowNovaPasta] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  // Listar pastas únicas
  const pastas = useMemo(() => {
    if (!arquivos) return []
    const set = new Set<string>()
    for (const a of arquivos) {
      if (a.pasta) set.add(a.pasta)
    }
    return [...set].sort()
  }, [arquivos])

  // Arquivos da pasta atual
  const arquivosFiltrados = useMemo(() => {
    if (!arquivos) return []
    return arquivos.filter((a) => a.pasta === pastaAtual && a.nome !== '.pasta')
  }, [arquivos, pastaAtual])

  const handleUpload = async (files: FileList | null) => {
    if (!files || !user) return
    for (const file of Array.from(files)) {
      try {
        await uploadMut.mutateAsync({
          projetoId,
          pasta: pastaAtual,
          file,
          userId: user.id,
        })
      } catch (err: any) {
        alert(`Erro ao enviar ${file.name}: ${err?.message || 'Erro desconhecido'}`)
      }
    }
  }

  const handleCriarPasta = async () => {
    if (!novaPasta.trim() || !user) return
    await createPastaMut.mutateAsync({ projetoId, pasta: novaPasta.trim().toLowerCase(), userId: user.id })
    setNovaPasta('')
    setShowNovaPasta(false)
  }

  const handleDelete = async (arquivo: ProjetoArquivo) => {
    if (!confirm(`Excluir "${arquivo.nome}"?`)) return
    await deleteMut.mutateAsync({ id: arquivo.id, projetoId, url: arquivo.url })
  }

  const handleCopyLink = (url: string, id: string) => {
    navigator.clipboard.writeText(url)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <FolderOpen className="h-4 w-4" />
            Arquivos do Projeto
          </CardTitle>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowNovaPasta(!showNovaPasta)}
            >
              <FolderPlus className="h-3.5 w-3.5 mr-1" />
              Nova Pasta
            </Button>
            <Button
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadMut.isPending}
            >
              {uploadMut.isPending ? (
                <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5 mr-1" />
              )}
              Upload
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => handleUpload(e.target.files)}
            />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Nova pasta input */}
        {showNovaPasta && (
          <div className="flex items-center gap-2">
            <Input
              placeholder="Nome da pasta (ex: producao, marketing)"
              value={novaPasta}
              onChange={(e) => setNovaPasta(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleCriarPasta()}
            />
            <Button size="sm" onClick={handleCriarPasta} disabled={!novaPasta.trim()}>
              Criar
            </Button>
          </div>
        )}

        {/* Navegação por pastas */}
        <div className="flex flex-wrap gap-2">
          <Button
            variant={pastaAtual === '' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setPastaAtual('')}
          >
            Raiz
          </Button>
          {pastas.map((p) => (
            <Button
              key={p}
              variant={pastaAtual === p ? 'default' : 'outline'}
              size="sm"
              onClick={() => setPastaAtual(p)}
            >
              <FolderOpen className="h-3 w-3 mr-1" />
              {p}
            </Button>
          ))}
        </div>

        {/* Lista de arquivos */}
        {arquivosFiltrados.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground py-4">
            Nenhum arquivo {pastaAtual ? `na pasta "${pastaAtual}"` : 'na raiz'}. Clique em Upload para adicionar.
          </p>
        ) : (
          <div className="space-y-1">
            {arquivosFiltrados.map((arq) => (
              <div
                key={arq.id}
                className="flex items-center gap-3 rounded-md border px-3 py-2 hover:bg-slate-50"
              >
                <FileText className="h-4 w-4 text-slate-400 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{arq.nome}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatSize(arq.tamanho)} • {formatDate(arq.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => handleCopyLink(arq.url, arq.id)}
                    title="Copiar link"
                  >
                    {copiedId === arq.id ? (
                      <Check className="h-3.5 w-3.5 text-green-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => window.open(arq.url, '_blank')}
                    title="Abrir"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-red-400 hover:text-red-600"
                    onClick={() => handleDelete(arq)}
                    title="Excluir"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
