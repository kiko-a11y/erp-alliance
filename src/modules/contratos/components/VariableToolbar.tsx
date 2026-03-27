import { Plus, Trash2 } from 'lucide-react'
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
import type { CampoVariavel } from '@/types'

interface VariableToolbarProps {
  variables: CampoVariavel[]
  onChange: (variables: CampoVariavel[]) => void
}

const TIPO_OPTIONS: { value: CampoVariavel['tipo']; label: string }[] = [
  { value: 'text', label: 'Texto' },
  { value: 'date', label: 'Data' },
  { value: 'number', label: 'Numero' },
  { value: 'cpf_cnpj', label: 'CPF/CNPJ' },
  { value: 'currency', label: 'Moeda (R$)' },
  { value: 'textarea', label: 'Texto longo' },
]

function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
}

export default function VariableToolbar({ variables, onChange }: VariableToolbarProps) {
  function handleAdd() {
    onChange([
      ...variables,
      { nome: '', label: '', tipo: 'text', obrigatorio: true },
    ])
  }

  function handleUpdate(index: number, field: keyof CampoVariavel, value: string | boolean) {
    const updated = variables.map((v, i) => {
      if (i !== index) return v

      const next = { ...v, [field]: value }

      // Auto-generate nome from label
      if (field === 'label' && typeof value === 'string') {
        next.nome = slugify(value)
      }

      return next
    })
    onChange(updated)
  }

  function handleRemove(index: number) {
    onChange(variables.filter((_, i) => i !== index))
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label className="text-sm font-medium text-slate-700">
          Campos Variaveis ({variables.length})
        </Label>
        <Button type="button" variant="outline" size="sm" onClick={handleAdd}>
          <Plus className="h-4 w-4" />
          Adicionar Campo
        </Button>
      </div>

      {variables.length === 0 && (
        <p className="text-sm text-slate-400 py-2">
          Nenhum campo variavel definido. Adicione campos para permitir preenchimento dinamico no contrato.
        </p>
      )}

      {variables.map((variable, index) => (
        <div
          key={index}
          className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3"
        >
          {/* Label */}
          <div className="min-w-[180px] flex-1 space-y-1">
            <Label className="text-xs text-slate-500">Label</Label>
            <Input
              value={variable.label}
              onChange={(e) => handleUpdate(index, 'label', e.target.value)}
              placeholder="Ex: Nome do Cliente"
            />
          </div>

          {/* Nome (key) - auto-generated */}
          <div className="min-w-[160px] flex-1 space-y-1">
            <Label className="text-xs text-slate-500">Chave (auto)</Label>
            <Input
              value={variable.nome}
              onChange={(e) => handleUpdate(index, 'nome', e.target.value)}
              placeholder="nome_do_cliente"
              className="font-mono text-xs"
            />
          </div>

          {/* Tipo */}
          <div className="min-w-[140px] space-y-1">
            <Label className="text-xs text-slate-500">Tipo</Label>
            <Select
              value={variable.tipo}
              onValueChange={(v) => handleUpdate(index, 'tipo', v)}
            >
              <SelectTrigger className="w-[140px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIPO_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Obrigatorio */}
          <div className="flex items-center gap-2 pb-1">
            <input
              type="checkbox"
              id={`obrigatorio-${index}`}
              checked={variable.obrigatorio}
              onChange={(e) => handleUpdate(index, 'obrigatorio', e.target.checked)}
              className="accent-slate-800"
            />
            <label htmlFor={`obrigatorio-${index}`} className="text-xs text-slate-600 cursor-pointer">
              Obrigatorio
            </label>
          </div>

          {/* Delete */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-red-500 hover:bg-red-50 hover:text-red-600"
            onClick={() => handleRemove(index)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ))}
    </div>
  )
}
