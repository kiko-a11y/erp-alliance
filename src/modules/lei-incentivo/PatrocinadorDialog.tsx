import { useState, useEffect } from 'react'
import { Loader2 } from 'lucide-react'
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'

import { usePatrocinador, useCreatePatrocinador, useUpdatePatrocinador } from './usePatrocinadores'
import { useClientes } from '@/modules/clientes/useClientes'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  editId?: string
}

export default function PatrocinadorDialog({ open, onOpenChange, editId }: Props) {
  const isEdit = !!editId

  const { data: patrocinador } = usePatrocinador(editId)
  const createMut = useCreatePatrocinador()
  const updateMut = useUpdatePatrocinador()

  // Clientes para vinculo
  const { data: clientesData } = useClientes({ page: 1, pageSize: 200, ativo: true })

  const [razaoSocial, setRazaoSocial] = useState('')
  const [cnpj, setCnpj] = useState('')
  const [telefone, setTelefone] = useState('')
  const [email, setEmail] = useState('')
  const [responsavel, setResponsavel] = useState('')
  const [clienteId, setClienteId] = useState<string>('')
  const [erro, setErro] = useState('')

  // Reset on open
  useEffect(() => {
    if (open) {
      if (patrocinador && isEdit) {
        setRazaoSocial(patrocinador.razao_social)
        setCnpj(patrocinador.cnpj || '')
        setTelefone(patrocinador.contato?.telefone || '')
        setEmail(patrocinador.contato?.email || '')
        setResponsavel(patrocinador.contato?.responsavel || '')
        setClienteId(patrocinador.cliente_id || '')
      } else if (!isEdit) {
        setRazaoSocial('')
        setCnpj('')
        setTelefone('')
        setEmail('')
        setResponsavel('')
        setClienteId('')
      }
      setErro('')
    }
  }, [open, patrocinador, isEdit])

  async function handleSubmit() {
    setErro('')
    if (!razaoSocial.trim()) return setErro('Razao Social e obrigatoria')

    const payload = {
      razao_social: razaoSocial.trim(),
      cnpj: cnpj.replace(/\D/g, '') || undefined,
      contato: {
        telefone: telefone.trim() || undefined,
        email: email.trim() || undefined,
        responsavel: responsavel.trim() || undefined,
      },
      cliente_id: clienteId && clienteId !== 'nenhum' ? clienteId : undefined,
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
          <DialogTitle>{isEdit ? 'Editar Patrocinador' : 'Novo Patrocinador'}</DialogTitle>
          <DialogDescription>
            {isEdit ? 'Altere os dados do patrocinador.' : 'Cadastre um novo patrocinador.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div>
            <Label htmlFor="pat-razao">Razao Social *</Label>
            <Input
              id="pat-razao"
              value={razaoSocial}
              onChange={(e) => setRazaoSocial(e.target.value)}
              placeholder="Ex: Vivo S.A."
            />
          </div>
          <div>
            <Label htmlFor="pat-cnpj">CNPJ</Label>
            <Input
              id="pat-cnpj"
              value={cnpj}
              onChange={(e) => setCnpj(e.target.value)}
              placeholder="00.000.000/0000-00"
            />
          </div>
          <div>
            <Label htmlFor="pat-responsavel">Responsavel</Label>
            <Input
              id="pat-responsavel"
              value={responsavel}
              onChange={(e) => setResponsavel(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="pat-telefone">Telefone</Label>
              <Input
                id="pat-telefone"
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="pat-email">Email</Label>
              <Input
                id="pat-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div>
            <Label>Vincular a Cliente (opcional)</Label>
            <Select value={clienteId} onValueChange={setClienteId}>
              <SelectTrigger>
                <SelectValue placeholder="Nenhum" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="nenhum">Nenhum</SelectItem>
                {clientesData?.data.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.razao_social}</SelectItem>
                ))}
              </SelectContent>
            </Select>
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
