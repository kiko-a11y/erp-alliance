import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useFormulario, useAtualizarFormulario, useSalvarCampos } from './useFormularios'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Plus,
  GripVertical,
  Trash2,
  Save,
  ArrowLeft,
  Copy,
  CheckCircle,
  Eye,
  Send,
  Pause,
} from 'lucide-react'
import type { TipoCampoFormulario, StatusFormulario } from '@/types'
import { cn } from '@/lib/utils'

// ---------- Tipos de campo ----------

const TIPOS_CAMPO: { value: TipoCampoFormulario; label: string }[] = [
  { value: 'texto_curto', label: 'Texto curto' },
  { value: 'texto_longo', label: 'Texto longo' },
  { value: 'multipla_escolha', label: 'Multipla escolha' },
  { value: 'checkbox', label: 'Caixas de selecao' },
  { value: 'nota', label: 'Nota (escala)' },
  { value: 'sim_nao', label: 'Sim / Nao' },
  { value: 'data', label: 'Data' },
  { value: 'email', label: 'E-mail' },
  { value: 'telefone', label: 'Telefone' },
]

interface CampoLocal {
  _key: string
  tipo: TipoCampoFormulario
  rotulo: string
  descricao: string
  obrigatorio: boolean
  opcoes: string[]
  nota_min: number
  nota_max: number
}

function novoCampo(): CampoLocal {
  return {
    _key: crypto.randomUUID(),
    tipo: 'texto_curto',
    rotulo: '',
    descricao: '',
    obrigatorio: false,
    opcoes: [''],
    nota_min: 1,
    nota_max: 5,
  }
}

export default function FormularioEditor() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: formulario, isLoading } = useFormulario(id)
  const atualizarMut = useAtualizarFormulario()
  const salvarCamposMut = useSalvarCampos()

  const [titulo, setTitulo] = useState('')
  const [descricao, setDescricao] = useState('')
  const [campos, setCampos] = useState<CampoLocal[]>([])
  const [salvando, setSalvando] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)
  const [dragIndex, setDragIndex] = useState<number | null>(null)

  // Carregar dados do formulario
  useEffect(() => {
    if (formulario) {
      setTitulo(formulario.titulo)
      setDescricao(formulario.descricao ?? '')
      if (formulario.campos && formulario.campos.length > 0) {
        setCampos(
          formulario.campos.map((c) => ({
            _key: c.id,
            tipo: c.tipo,
            rotulo: c.rotulo,
            descricao: c.descricao ?? '',
            obrigatorio: c.obrigatorio,
            opcoes: (c.opcoes && c.opcoes.length > 0) ? c.opcoes : [''],
            nota_min: c.nota_min ?? 1,
            nota_max: c.nota_max ?? 5,
          }))
        )
      } else {
        setCampos([novoCampo()])
      }
    }
  }, [formulario])

  // Adicionar campo
  const adicionarCampo = () => setCampos((prev) => [...prev, novoCampo()])

  // Remover campo
  const removerCampo = (index: number) => {
    setCampos((prev) => prev.filter((_, i) => i !== index))
  }

  // Atualizar campo
  const atualizarCampo = (index: number, updates: Partial<CampoLocal>) => {
    setCampos((prev) =>
      prev.map((c, i) => (i === index ? { ...c, ...updates } : c))
    )
  }

  // Adicionar opcao
  const adicionarOpcao = (campoIndex: number) => {
    setCampos((prev) =>
      prev.map((c, i) =>
        i === campoIndex ? { ...c, opcoes: [...c.opcoes, ''] } : c
      )
    )
  }

  // Atualizar opcao
  const atualizarOpcao = (campoIndex: number, opcaoIndex: number, valor: string) => {
    setCampos((prev) =>
      prev.map((c, i) =>
        i === campoIndex
          ? { ...c, opcoes: c.opcoes.map((o, j) => (j === opcaoIndex ? valor : o)) }
          : c
      )
    )
  }

  // Remover opcao
  const removerOpcao = (campoIndex: number, opcaoIndex: number) => {
    setCampos((prev) =>
      prev.map((c, i) =>
        i === campoIndex
          ? { ...c, opcoes: c.opcoes.filter((_, j) => j !== opcaoIndex) }
          : c
      )
    )
  }

  // Drag and drop
  const handleDragStart = (index: number) => setDragIndex(index)

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault()
    if (dragIndex === null || dragIndex === index) return
    setCampos((prev) => {
      const updated = [...prev]
      const [moved] = updated.splice(dragIndex, 1)
      updated.splice(index, 0, moved)
      return updated
    })
    setDragIndex(index)
  }

  const handleDragEnd = () => setDragIndex(null)

  // Salvar
  const handleSalvar = async () => {
    if (!id) return
    setSalvando(true)
    try {
      await atualizarMut.mutateAsync({ id, titulo, descricao: descricao || null })
      await salvarCamposMut.mutateAsync({
        formularioId: id,
        campos: campos
          .filter((c) => c.rotulo.trim())
          .map((c, i) => ({
            formulario_id: id,
            tipo: c.tipo,
            rotulo: c.rotulo,
            descricao: c.descricao || null,
            obrigatorio: c.obrigatorio,
            opcoes: c.opcoes.filter((o) => o.trim()),
            nota_min: c.nota_min,
            nota_max: c.nota_max,
            ordem: i,
          })),
      })
    } catch (err: any) {
      alert(`Erro ao salvar formulário: ${err?.message || 'Erro desconhecido'}`)
    } finally {
      setSalvando(false)
    }
  }

  // Mudar status
  const handleMudarStatus = async (novoStatus: StatusFormulario) => {
    if (!id) return
    await handleSalvar()
    await atualizarMut.mutateAsync({ id, status: novoStatus })
  }

  // Copiar link
  const handleCopiarLink = () => {
    if (!formulario) return
    const url = `${window.location.origin}/forms/${formulario.slug}`
    navigator.clipboard.writeText(url)
    setCopiedLink(true)
    setTimeout(() => setCopiedLink(false), 2000)
  }

  if (isLoading) {
    return <div className="py-12 text-center text-sm text-slate-400">Carregando...</div>
  }

  if (!formulario) {
    return <div className="py-12 text-center text-sm text-red-500">Formulario nao encontrado</div>
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate('/formularios')}>
          <ArrowLeft className="mr-1 h-4 w-4" />
          Voltar
        </Button>
        <Badge variant={formulario.status === 'ativo' ? 'default' : 'secondary'}>
          {formulario.status === 'rascunho' ? 'Rascunho' : formulario.status === 'ativo' ? 'Ativo' : 'Encerrado'}
        </Badge>
      </div>

      {/* Titulo e descricao */}
      <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-6">
        <Input
          placeholder="Titulo do formulario"
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          className="border-0 p-0 text-2xl font-bold text-slate-900 shadow-none focus-visible:ring-0"
        />
        <textarea
          placeholder="Descricao (opcional)"
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          rows={2}
          className="w-full resize-none rounded-md border-0 p-0 text-sm text-slate-600 placeholder:text-slate-400 focus:outline-none"
        />
      </div>

      {/* Campos */}
      <div className="space-y-3">
        {campos.map((campo, index) => (
          <div
            key={campo._key}
            draggable
            onDragStart={() => handleDragStart(index)}
            onDragOver={(e) => handleDragOver(e, index)}
            onDragEnd={handleDragEnd}
            className={cn(
              'rounded-lg border border-slate-200 bg-white p-5 transition-all',
              dragIndex === index && 'border-blue-400 shadow-md'
            )}
          >
            <div className="mb-4 flex items-start gap-3">
              {/* Drag handle */}
              <button
                type="button"
                className="mt-1 cursor-grab text-slate-300 hover:text-slate-500 active:cursor-grabbing"
              >
                <GripVertical className="h-5 w-5" />
              </button>

              {/* Rotulo */}
              <div className="flex-1 space-y-3">
                <Input
                  placeholder="Pergunta"
                  value={campo.rotulo}
                  onChange={(e) => atualizarCampo(index, { rotulo: e.target.value })}
                  className="font-medium"
                />

                <Input
                  placeholder="Descricao da pergunta (opcional)"
                  value={campo.descricao}
                  onChange={(e) => atualizarCampo(index, { descricao: e.target.value })}
                  className="text-sm"
                />

                {/* Tipo do campo */}
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={campo.tipo}
                    onChange={(e) =>
                      atualizarCampo(index, { tipo: e.target.value as TipoCampoFormulario })
                    }
                    className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                  >
                    {TIPOS_CAMPO.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>

                  <label className="flex items-center gap-2 text-sm text-slate-600">
                    <input
                      type="checkbox"
                      checked={campo.obrigatorio}
                      onChange={(e) => atualizarCampo(index, { obrigatorio: e.target.checked })}
                      className="rounded"
                    />
                    Obrigatorio
                  </label>
                </div>

                {/* Opcoes (multipla escolha e checkbox) */}
                {(campo.tipo === 'multipla_escolha' || campo.tipo === 'checkbox') && (
                  <div className="ml-1 space-y-2">
                    {campo.opcoes.map((opcao, oi) => (
                      <div key={oi} className="flex items-center gap-2">
                        <div
                          className={cn(
                            'h-4 w-4 shrink-0 border border-slate-300',
                            campo.tipo === 'multipla_escolha' ? 'rounded-full' : 'rounded'
                          )}
                        />
                        <Input
                          placeholder={`Opcao ${oi + 1}`}
                          value={opcao}
                          onChange={(e) => atualizarOpcao(index, oi, e.target.value)}
                          className="h-8 text-sm"
                        />
                        {campo.opcoes.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removerOpcao(index, oi)}
                            className="text-slate-300 hover:text-red-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => adicionarOpcao(index)}
                      className="text-xs"
                    >
                      <Plus className="mr-1 h-3 w-3" />
                      Adicionar opcao
                    </Button>
                  </div>
                )}

                {/* Nota (escala) */}
                {campo.tipo === 'nota' && (
                  <div className="flex items-center gap-3">
                    <label className="text-sm text-slate-500">De</label>
                    <Input
                      type="number"
                      value={campo.nota_min}
                      onChange={(e) => atualizarCampo(index, { nota_min: Number(e.target.value) })}
                      className="h-8 w-16 text-sm"
                    />
                    <label className="text-sm text-slate-500">ate</label>
                    <Input
                      type="number"
                      value={campo.nota_max}
                      onChange={(e) => atualizarCampo(index, { nota_max: Number(e.target.value) })}
                      className="h-8 w-16 text-sm"
                    />
                  </div>
                )}
              </div>

              {/* Remover campo */}
              <button
                type="button"
                onClick={() => removerCampo(index)}
                className="mt-1 text-slate-300 hover:text-red-500"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}

        <Button variant="outline" onClick={adicionarCampo} className="w-full border-dashed">
          <Plus className="mr-2 h-4 w-4" />
          Adicionar pergunta
        </Button>
      </div>

      {/* Acoes */}
      <div className="flex flex-wrap gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <Button onClick={handleSalvar} disabled={salvando}>
          <Save className="mr-2 h-4 w-4" />
          {salvando ? 'Salvando...' : 'Salvar'}
        </Button>

        {formulario.status === 'rascunho' && (
          <Button variant="outline" onClick={() => handleMudarStatus('ativo')}>
            <Send className="mr-2 h-4 w-4" />
            Publicar
          </Button>
        )}

        {formulario.status === 'ativo' && (
          <>
            <Button variant="outline" onClick={handleCopiarLink}>
              {copiedLink ? (
                <>
                  <CheckCircle className="mr-2 h-4 w-4 text-green-500" />
                  Link copiado!
                </>
              ) : (
                <>
                  <Copy className="mr-2 h-4 w-4" />
                  Copiar link
                </>
              )}
            </Button>

            <Button
              variant="outline"
              onClick={() => window.open(`/forms/${formulario.slug}`, '_blank')}
            >
              <Eye className="mr-2 h-4 w-4" />
              Visualizar
            </Button>

            <Button variant="outline" onClick={() => handleMudarStatus('encerrado')}>
              <Pause className="mr-2 h-4 w-4" />
              Encerrar
            </Button>
          </>
        )}

        {formulario.status === 'encerrado' && (
          <Button variant="outline" onClick={() => handleMudarStatus('ativo')}>
            <Send className="mr-2 h-4 w-4" />
            Reativar
          </Button>
        )}

        <Button
          variant="outline"
          onClick={() => navigate(`/formularios/${id}/respostas`)}
        >
          <Eye className="mr-2 h-4 w-4" />
          Ver respostas
        </Button>
      </div>
    </div>
  )
}
