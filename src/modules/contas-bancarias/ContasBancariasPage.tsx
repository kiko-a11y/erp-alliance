import { useNavigate } from 'react-router-dom'
import { Plus, Pencil, Landmark, Loader2 } from 'lucide-react'
import HelpButton from '@/components/HelpButton'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useContasBancarias, TIPO_CONTA_LABELS } from './useContasBancarias'
import TransferenciasSection from './TransferenciasSection'

export default function ContasBancariasPage() {
  const navigate = useNavigate()
  const { data: contas, isLoading, error } = useContasBancarias()

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Contas Bancarias</h1>
          <p className="text-sm text-slate-500">
            Domicilios bancarios da empresa
          </p>
        </div>
        <div className="flex items-center gap-2">
          <HelpButton pageId="contas-bancarias" />
          <Button onClick={() => navigate('/contas-bancarias/nova')}>
            <Plus className="h-4 w-4" />
            Nova Conta
          </Button>
        </div>
      </div>

      {/* Erro */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Erro ao carregar contas bancarias: {error.message}
        </div>
      )}

      {/* Tabela */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Landmark className="h-4 w-4" />
            Contas Cadastradas
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!contas || contas.length === 0 ? (
            <div className="py-12 text-center">
              <Landmark className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 text-sm text-slate-500">
                Nenhuma conta bancaria cadastrada ainda.
              </p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => navigate('/contas-bancarias/nova')}
              >
                <Plus className="h-4 w-4 mr-1" />
                Cadastrar Conta
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Banco</TableHead>
                  <TableHead>Agencia</TableHead>
                  <TableHead>Conta</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>PIX</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-[80px]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {contas.map((cb) => (
                  <TableRow key={cb.id}>
                    <TableCell className="font-medium text-slate-800">
                      {cb.nome}
                    </TableCell>
                    <TableCell className="text-sm text-slate-600">
                      {cb.banco_codigo} - {cb.banco_nome}
                    </TableCell>
                    <TableCell className="text-sm font-mono text-slate-600">
                      {cb.agencia}
                    </TableCell>
                    <TableCell className="text-sm font-mono text-slate-600">
                      {cb.conta}
                    </TableCell>
                    <TableCell className="text-sm text-slate-600">
                      {TIPO_CONTA_LABELS[cb.tipo_conta] || cb.tipo_conta}
                    </TableCell>
                    <TableCell className="text-sm text-slate-500">
                      {cb.pix || '-'}
                    </TableCell>
                    <TableCell>
                      <Badge variant={cb.ativa ? 'success' : 'secondary'}>
                        {cb.ativa ? 'Ativa' : 'Inativa'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => navigate(`/contas-bancarias/${cb.id}/editar`)}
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

      {/* Transferencias entre contas */}
      <TransferenciasSection />
    </div>
  )
}
