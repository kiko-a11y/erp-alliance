import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useFormularioPublico, enviarRespostaPublica } from './useFormularios'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { CheckCircle, Send, AlertCircle } from 'lucide-react'
import type { FormularioCampo } from '@/types'
import { cn } from '@/lib/utils'

export default function PublicFormPage() {
  const { slug } = useParams<{ slug: string }>()
  const { data: formulario, isLoading, error } = useFormularioPublico(slug)
  const [valores, setValores] = useState<Record<string, string>>({})
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [enviado, setEnviado] = useState(false)
  const [erroValidacao, setErroValidacao] = useState<string | null>(null)

  const setValor = (campoId: string, valor: string) => {
    setValores((prev) => ({ ...prev, [campoId]: valor }))
  }

  // Toggle para checkbox
  const toggleCheckbox = (campoId: string, opcao: string) => {
    const atual = valores[campoId] ? valores[campoId].split('|||') : []
    const novo = atual.includes(opcao)
      ? atual.filter((v) => v !== opcao)
      : [...atual, opcao]
    setValor(campoId, novo.join('|||'))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formulario) return

    // Validar obrigatorios
    const campoObrigatorioVazio = formulario.campos?.find(
      (c) => c.obrigatorio && !valores[c.id]?.trim()
    )
    if (campoObrigatorioVazio) {
      setErroValidacao(`O campo "${campoObrigatorioVazio.rotulo}" e obrigatorio`)
      return
    }
    setErroValidacao(null)

    setEnviando(true)
    try {
      await enviarRespostaPublica({
        formularioId: formulario.id,
        respondente_nome: nome || undefined,
        respondente_email: email || undefined,
        valores: Object.entries(valores)
          .filter(([_, v]) => v.trim())
          .map(([campo_id, valor]) => ({ campo_id, valor })),
      })
      setEnviado(true)
    } catch (err: any) {
      console.error('Erro envio formulario:', err)
      setErroValidacao(`Erro ao enviar: ${err?.message || 'Tente novamente.'}`)
    } finally {
      setEnviando(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <p className="text-sm text-slate-400">Carregando formulario...</p>
      </div>
    )
  }

  if (error || !formulario) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50">
        <AlertCircle className="h-12 w-12 text-slate-300" />
        <p className="text-lg font-medium text-slate-600">Formulario nao encontrado</p>
        <p className="text-sm text-slate-400">Este formulario pode ter sido encerrado ou o link esta incorreto.</p>
      </div>
    )
  }

  if (enviado) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
          <CheckCircle className="h-8 w-8 text-green-600" />
        </div>
        <h2 className="text-xl font-semibold text-slate-800">Resposta enviada!</h2>
        <p className="text-sm text-slate-500">Obrigado por responder ao formulario.</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 py-8">
      <form onSubmit={handleSubmit} className="mx-auto max-w-2xl space-y-4 px-4">
        {/* Header */}
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <h1 className="text-2xl font-bold text-slate-900">{formulario.titulo}</h1>
          {formulario.descricao && (
            <p className="mt-2 text-sm text-slate-600">{formulario.descricao}</p>
          )}
        </div>

        {/* Identificacao (opcional) */}
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <p className="mb-3 text-sm font-medium text-slate-600">Identificacao (opcional)</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              placeholder="Seu nome"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
            />
            <Input
              placeholder="Seu e-mail"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        </div>

        {/* Campos */}
        {formulario.campos?.map((campo) => (
          <div key={campo.id} className="rounded-lg border border-slate-200 bg-white p-6">
            <label className="mb-1 block text-sm font-medium text-slate-800">
              {campo.rotulo}
              {campo.obrigatorio && <span className="ml-1 text-red-500">*</span>}
            </label>
            {campo.descricao && (
              <p className="mb-3 text-xs text-slate-400">{campo.descricao}</p>
            )}
            <CampoInput campo={campo} valor={valores[campo.id] ?? ''} onChange={setValor} onToggleCheckbox={toggleCheckbox} />
          </div>
        ))}

        {/* Erro */}
        {erroValidacao && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-600">
            {erroValidacao}
          </div>
        )}

        {/* Submit */}
        <div className="flex justify-end">
          <Button type="submit" disabled={enviando} size="lg">
            <Send className="mr-2 h-4 w-4" />
            {enviando ? 'Enviando...' : 'Enviar resposta'}
          </Button>
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-slate-400">
          Formulario criado com naSala ERP
        </p>
      </form>
    </div>
  )
}

// ---------- Componente de campo ----------

function CampoInput({
  campo,
  valor,
  onChange,
  onToggleCheckbox,
}: {
  campo: FormularioCampo
  valor: string
  onChange: (id: string, valor: string) => void
  onToggleCheckbox: (id: string, opcao: string) => void
}) {
  const selecionados = valor ? valor.split('|||') : []

  switch (campo.tipo) {
    case 'texto_curto':
      return (
        <Input
          value={valor}
          onChange={(e) => onChange(campo.id, e.target.value)}
          placeholder="Sua resposta"
        />
      )

    case 'texto_longo':
      return (
        <textarea
          value={valor}
          onChange={(e) => onChange(campo.id, e.target.value)}
          placeholder="Sua resposta"
          rows={4}
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
      )

    case 'multipla_escolha':
      return (
        <div className="space-y-2">
          {campo.opcoes?.map((opcao, i) => (
            <label key={i} className="flex items-center gap-3 cursor-pointer">
              <input
                type="radio"
                name={`campo_${campo.id}`}
                checked={valor === opcao}
                onChange={() => onChange(campo.id, opcao)}
                className="h-4 w-4 text-blue-600"
              />
              <span className="text-sm text-slate-700">{opcao}</span>
            </label>
          ))}
        </div>
      )

    case 'checkbox':
      return (
        <div className="space-y-2">
          {campo.opcoes?.map((opcao, i) => (
            <label key={i} className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={selecionados.includes(opcao)}
                onChange={() => onToggleCheckbox(campo.id, opcao)}
                className="h-4 w-4 rounded text-blue-600"
              />
              <span className="text-sm text-slate-700">{opcao}</span>
            </label>
          ))}
        </div>
      )

    case 'nota': {
      const min = campo.nota_min ?? 1
      const max = campo.nota_max ?? 5
      const notas = Array.from({ length: max - min + 1 }, (_, i) => min + i)
      return (
        <div className="flex flex-wrap gap-2">
          {notas.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => onChange(campo.id, String(n))}
              className={cn(
                'flex h-10 w-10 items-center justify-center rounded-lg border text-sm font-medium transition-all',
                valor === String(n)
                  ? 'border-blue-500 bg-blue-500 text-white'
                  : 'border-slate-300 text-slate-600 hover:border-blue-400'
              )}
            >
              {n}
            </button>
          ))}
        </div>
      )
    }

    case 'sim_nao':
      return (
        <div className="flex gap-3">
          {['Sim', 'Nao'].map((opcao) => (
            <button
              key={opcao}
              type="button"
              onClick={() => onChange(campo.id, opcao)}
              className={cn(
                'rounded-lg border px-6 py-2 text-sm font-medium transition-all',
                valor === opcao
                  ? 'border-blue-500 bg-blue-500 text-white'
                  : 'border-slate-300 text-slate-600 hover:border-blue-400'
              )}
            >
              {opcao}
            </button>
          ))}
        </div>
      )

    case 'data':
      return (
        <Input
          type="date"
          value={valor}
          onChange={(e) => onChange(campo.id, e.target.value)}
        />
      )

    case 'email':
      return (
        <Input
          type="email"
          value={valor}
          onChange={(e) => onChange(campo.id, e.target.value)}
          placeholder="email@exemplo.com"
        />
      )

    case 'telefone':
      return (
        <Input
          type="tel"
          value={valor}
          onChange={(e) => onChange(campo.id, e.target.value)}
          placeholder="(11) 99999-9999"
        />
      )

    default:
      return null
  }
}
