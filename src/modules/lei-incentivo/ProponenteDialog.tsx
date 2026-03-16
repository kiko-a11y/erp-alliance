import { useState, useEffect } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'

import { useProponente, useCreateProponente, useUpdateProponente } from './useProponentes'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  editId?: string
}

export default function ProponenteDialog({ open, onOpenChange, editId }: Props) {
  const isEdit = !!editId

  const { data: proponente } = useProponente(editId)
  const createMut = useCreateProponente()
  const updateMut = useUpdateProponente()

  const [nome, setNome] = useState('')
  const [cnpj, setCnpj] = useState('')
  const [telefone, setTelefone] = useState('')
  const [email, setEmail] = useState('')
  const [responsavel, setResponsavel] = useState('')
  const [erro, setErro] = useState('')

  // Reset on open
  useEffect(() => {
    if (open) {
      if (proponente && isEdit) {
        setNome(proponente.nome)
        setCnpj(proponente.cnpj || '')
        setTelefone(proponente.contato?.telefone || '')
        setEmail(proponente.contato?.email || '')
        setResponsavel(proponente.contato?.responsavel || '')
      } else if (!isEdit) {
        setNome('')
        setCnpj('')
        setTelefone('')
        setEmail('')
        setResponsavel('')
      }
      setErro('')
    }
  }, [open, proponente, isEdit])

  async function handleSubmit() {
    setErro('')
    if (!nome.trim()) return setErro('Nome e obrigatorio')

    const payload = {
      nome: nome.trim(),
      cnpj: cnpj.replace(/\D/g, '') || undefined,
      contato: {
        telefone: telefone.trim() || undefined,
        email: email.trim() || undefined,
        responsavel: responsavel.trim() || undefined,
      },
    }

    try {
      if (isEdit) {
        await updateMut.mutateAsync({ id: editId!, ...payload })
      } else {
        await createMut.mutateAsync(payload)
      }
      onOpenChange(false)
    } catch (err: unknown) {
      setErro(err instanceof Error ? err.message : 'Erro ao salvar')
    }
  }

  const isPending = createMut.isPending || updateMut.isPending

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Editar Proponente' : 'Novo Proponente'}</DialogTitle>
          <DialogDescription>
            {isEdit ? 'Altere os dados do proponente.' : 'Cadastre um novo proponente.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div>
            <Label htmlFor="prop-nome">Nome *</Label>
            <Input
              id="prop-nome"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex: Praca dos Amores"
            />
          </div>
          <div>
            <Label htmlFor="prop-cnpj">CNPJ</Label>
            <Input
              id="prop-cnpj"
              value={cnpj}
              onChange={(e) => setCnpj(e.target.value)}
              placeholder="00.000.000/0000-00"
            />
          </div>
          <div>
            <Label htmlFor="prop-responsavel">Responsavel</Label>
            <Input
              id="prop-responsavel"
              value={responsavel}
              onChange={(e) => setResponsavel(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="prop-telefone">Telefone</Label>
              <Input
                id="prop-telefone"
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="prop-email">Email</Label>
              <Input
                id="prop-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          {erro && (
            <p className="text-sm text-red-600">{erro}</p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleSubmit} disabled={isPending}>
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEdit ? 'Salvar' : 'Criar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
