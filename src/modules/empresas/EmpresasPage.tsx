import { useState, useCallback } from 'react'
import { Building2, Plus, Pencil, Loader2, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from '@/components/ui/dialog'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { useEmpresas, useCreateEmpresa, useUpdateEmpresa, REGIME_LABELS } from './useEmpresas'
import HelpButton from '@/components/HelpButton'
import type { Empresa, RegimeTributario } from '@/types'

const EMPTY_FORM = {
  razao_social: '',
  nome_fantasia: '',
  cnpj: '',
  inscricao_estadual: '',
  inscricao_municipal: '',
  regime_tributario: '' as RegimeTributario | '',
  ativa: true,
}

export default function EmpresasPage() {
  const { data: empresas, isLoading } = useEmpresas()
  const createMutation = useCreateEmpresa()
  const updateMutation = useUpdateEmpresa()

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)

  function openCreate() {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setDialogOpen(true)
  }

  function openEdit(e: Empresa) {
    setEditingId(e.id)
    setForm({
      razao_social: e.razao_social,
      nome_fantasia: e.nome_fantasia || '',
      cnpj: e.cnpj,
      inscricao_estadual: e.inscricao_estadual || '',
      inscricao_municipal: e.inscricao_municipal || '',
      regime_tributario: e.regime_tributario,
      ativa: e.ativa,
    })
    setDialogOpen(true)
  }

  async function handleSubmit() {
    if (!form.razao_social || !form.cnpj || !form.regime_tributario) return

    const payload = {
      razao_social: form.razao_social,
      nome_fantasia: form.nome_fantasia || undefined,
      cnpj: form.cnpj,
      inscricao_estadual: form.inscricao_estadual || undefined,
      inscricao_municipal: form.inscricao_municipal || undefined,
      regime_tributario: form.regime_tributario as RegimeTributario,
      ativa: form.ativa,
    }

    if (editingId) {
      await updateMutation.mutateAsync({ id: editingId, ...payload })
    } else {
      await createMutation.mutateAsync(payload as any)
    }

    setDialogOpen(false)
  }

  const [buscandoCnpj, setBuscandoCnpj] = useState(false)
  const [erroCnpj, setErroCnpj] = useState('')

  const buscarCNPJ = useCallback(async () => {
    const digits = form.cnpj.replace(/\D/g, '')
    if (digits.length !== 14) {
      setErroCnpj('CNPJ deve ter 14 digitos.')
      return
    }
    setErroCnpj('')
    setBuscandoCnpj(true)
    try {
      const res = await fetch(`https://publica.cnpj.ws/cnpj/${digits}`)
      if (!res.ok) throw new Error('CNPJ nao encontrado')
      const data = await res.json()
      setForm((f) => ({
        ...f,
        razao_social: data.razao_social || f.razao_social,
        nome_fantasia: data.estabelecimento?.nome_fantasia || f.nome_fantasia,
        inscricao_estadual: data.estabelecimento?.inscricoes_estaduais?.[0]?.inscricao_estadual || f.inscricao_estadual,
      }))
    } catch {
      setErroCnpj('Nao foi possivel consultar o CNPJ. Verifique e tente novamente.')
    } finally {
      setBuscandoCnpj(false)
    }
  }, [form.cnpj])

  const saving = createMutation.isPending || updateMutation.isPending
  const canSubmit = !!form.razao_social && !!form.cnpj && !!form.regime_tributario

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Empresas</h1>
          <p className="text-sm text-slate-500">
            CNPJs do grupo e seus regimes tributarios
          </p>
        </div>
        <div className="flex items-center gap-2">
          <HelpButton pageId="empresas" />
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Nova Empresa
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Building2 className="h-4 w-4" />
            Empresas Cadastradas
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!empresas || empresas.length === 0 ? (
            <div className="py-12 text-center">
              <Building2 className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 text-sm text-slate-500">
                Nenhuma empresa cadastrada ainda.
              </p>
              <Button variant="outline" className="mt-4" onClick={openCreate}>
                <Plus className="h-4 w-4 mr-1" />
                Cadastrar Empresa
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Razao Social</TableHead>
                  <TableHead>CNPJ</TableHead>
                  <TableHead>Regime Tributario</TableHead>
                  <TableHead>IE</TableHead>
                  <TableHead>IM</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-[80px]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {empresas.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="font-medium text-slate-800">
                      <div>
                        {e.razao_social}
                        {e.nome_fantasia && (
                          <span className="block text-xs text-slate-400">{e.nome_fantasia}</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm font-mono text-slate-600">
                      {e.cnpj}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">
                        {REGIME_LABELS[e.regime_tributario] || e.regime_tributario}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-slate-500">
                      {e.inscricao_estadual || '-'}
                    </TableCell>
                    <TableCell className="text-sm text-slate-500">
                      {e.inscricao_municipal || '-'}
                    </TableCell>
                    <TableCell>
                      <Badge variant={e.ativa ? 'success' : 'secondary'}>
                        {e.ativa ? 'Ativa' : 'Inativa'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => openEdit(e)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Dialog criar/editar */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingId ? 'Editar Empresa' : 'Nova Empresa'}</DialogTitle>
            <DialogDescription>
              Cadastre os dados do CNPJ e regime tributario.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Razao Social *</Label>
              <Input
                value={form.razao_social}
                onChange={(e) => setForm((f) => ({ ...f, razao_social: e.target.value }))}
                placeholder="Razao social da empresa"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Nome Fantasia</Label>
              <Input
                value={form.nome_fantasia}
                onChange={(e) => setForm((f) => ({ ...f, nome_fantasia: e.target.value }))}
                placeholder="Nome fantasia (opcional)"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>CNPJ *</Label>
                <div className="flex gap-2">
                  <Input
                    value={form.cnpj}
                    onChange={(e) => setForm((f) => ({ ...f, cnpj: e.target.value }))}
                    placeholder="00.000.000/0000-00"
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={buscarCNPJ}
                    disabled={buscandoCnpj}
                    title="Buscar dados do CNPJ"
                  >
                    {buscandoCnpj ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                  </Button>
                </div>
                {erroCnpj && <p className="text-xs text-red-500">{erroCnpj}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Regime Tributario *</Label>
                <Select
                  value={form.regime_tributario}
                  onValueChange={(v) => setForm((f) => ({ ...f, regime_tributario: v as RegimeTributario }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="simples">Simples Nacional</SelectItem>
                    <SelectItem value="presumido">Lucro Presumido</SelectItem>
                    <SelectItem value="lucro_real">Lucro Real</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Inscricao Estadual</Label>
                <Input
                  value={form.inscricao_estadual}
                  onChange={(e) => setForm((f) => ({ ...f, inscricao_estadual: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Inscricao Municipal</Label>
                <Input
                  value={form.inscricao_municipal}
                  onChange={(e) => setForm((f) => ({ ...f, inscricao_municipal: e.target.value }))}
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSubmit} disabled={!canSubmit || saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              {editingId ? 'Salvar' : 'Cadastrar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
