import { useState, useEffect } from 'react'
import { Loader2, Eye, EyeOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { useUpdateUserMenus, type ConfigUser } from '../useConfiguracoes'

// ---------- Definicao dos menus (espelha Sidebar.tsx) ----------

interface MenuItem {
  label: string
  href: string
}

interface MenuSection {
  title: string
  items: MenuItem[]
}

const MENU_SECTIONS: MenuSection[] = [
  {
    title: 'Principal',
    items: [
      { label: 'Dashboard', href: '/dashboard' },
      { label: 'Meu Painel', href: '/meu-painel' },
      { label: 'Fluxos', href: '/operacoes' },
      { label: 'Programar Pagamento', href: '/contas-a-pagar/nova' },
      { label: 'Calendario', href: '/calendario-projetos' },
      { label: 'Formularios', href: '/formularios' },
    ],
  },
  {
    title: 'Cadastros',
    items: [
      { label: 'Fornecedores', href: '/fornecedores' },
      { label: 'Clientes', href: '/clientes' },
      { label: 'Projetos', href: '/projetos' },
      { label: 'Lei de Incentivo', href: '/lei-incentivo' },
      { label: 'Solicitacoes NF', href: '/solicitacoes-nf' },
    ],
  },
  {
    title: 'Eventos (BETA)',
    items: [
      { label: 'Sympla', href: '/sympla' },
      { label: 'CRM Publico', href: '/crm-eventos' },
    ],
  },
  {
    title: 'Financeiro',
    items: [
      { label: 'Contas a Pagar', href: '/contas-a-pagar' },
      { label: 'Gestao de Pagamentos', href: '/painel-financeiro' },
      { label: 'Contas a Receber', href: '/contas-a-receber' },
      { label: 'Gestao de Recebiveis', href: '/dashboard-recebiveis' },
      { label: 'Fiscal / NF-e', href: '/fiscal' },
      { label: 'Boletos DDA', href: '/boletos-dda' },
      { label: 'Creditos Fornecedores', href: '/creditos-fornecedores' },
      { label: 'Patrocinios Anuais', href: '/patrocinios-anuais' },
      { label: 'Cartoes Corporativos', href: '/cartoes' },
      { label: 'Fluxo de Caixa', href: '/fluxo-de-caixa' },
    ],
  },
  {
    title: 'Processamento',
    items: [
      { label: 'Remessas CNAB', href: '/remessas' },
      { label: 'Conciliacao', href: '/conciliacao' },
    ],
  },
  {
    title: 'Administrativo',
    items: [
      { label: 'Desp. Administrativas', href: '/despesas-recorrentes' },
      { label: 'Funcionarios', href: '/funcionarios' },
      { label: 'Folha de Pagamento', href: '/folha-pagamento' },
    ],
  },
  {
    title: 'Relatorios',
    items: [
      { label: 'DRE', href: '/dre' },
      { label: 'Dashboards', href: '/dashboards' },
      { label: 'BI Pagamentos', href: '/bi-pagamentos' },
      { label: 'Relatorio Competencia', href: '/relatorio-competencia' },
    ],
  },
  {
    title: 'Estoque',
    items: [
      { label: 'Produtos', href: '/produtos' },
      { label: 'Estoque Central', href: '/estoque' },
      { label: 'CMV por Projeto', href: '/cmv' },
    ],
  },
  {
    title: 'Gestao',
    items: [
      { label: 'Empresas / CNPJs', href: '/empresas' },
      { label: 'Relacao de Contas', href: '/contas-bancarias' },
      { label: 'Historico', href: '/atividades' },
      { label: 'Templates Orcamento', href: '/configuracoes/templates-orcamento' },
      { label: 'Configuracoes', href: '/configuracoes' },
    ],
  },
]

// Total de itens de menu
const TOTAL_ITEMS = MENU_SECTIONS.reduce((acc, s) => acc + s.items.length, 0)

// ---------- Component ----------

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: ConfigUser | null
}

export default function UserMenusDialog({ open, onOpenChange, user }: Props) {
  const updateMenusMut = useUpdateUserMenus()
  const [ocultos, setOcultos] = useState<Set<string>>(new Set())
  const [hasChanges, setHasChanges] = useState(false)

  // Sincronizar estado local quando o dialog abre ou muda de usuario
  useEffect(() => {
    if (user) {
      setOcultos(new Set(user.menus_ocultos ?? []))
      setHasChanges(false)
    }
  }, [user, open])

  if (!user) return null

  const totalOcultos = ocultos.size
  const totalVisiveis = TOTAL_ITEMS - totalOcultos

  function toggleItem(href: string) {
    setOcultos((prev) => {
      const next = new Set(prev)
      if (next.has(href)) {
        next.delete(href)
      } else {
        next.add(href)
      }
      return next
    })
    setHasChanges(true)
  }

  function toggleSection(section: MenuSection) {
    const sectionHrefs = section.items.map((i) => i.href)
    const allHidden = sectionHrefs.every((h) => ocultos.has(h))

    setOcultos((prev) => {
      const next = new Set(prev)
      if (allHidden) {
        // Mostrar todos da secao
        sectionHrefs.forEach((h) => next.delete(h))
      } else {
        // Ocultar todos da secao
        sectionHrefs.forEach((h) => next.add(h))
      }
      return next
    })
    setHasChanges(true)
  }

  function showAll() {
    setOcultos(new Set())
    setHasChanges(true)
  }

  function hideAll() {
    const allHrefs = MENU_SECTIONS.flatMap((s) => s.items.map((i) => i.href))
    setOcultos(new Set(allHrefs))
    setHasChanges(true)
  }

  async function save() {
    if (!user) return
    await updateMenusMut.mutateAsync({
      userId: user.id,
      menusOcultos: Array.from(ocultos),
    })
    setHasChanges(false)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="text-base">Menus de {user.nome}</DialogTitle>
          <p className="text-xs text-slate-500 mt-1">
            Escolha quais menus este usuario pode ver. Items ocultos aqui nao aparecem na barra lateral.
          </p>
        </DialogHeader>

        {/* Resumo + acoes em massa */}
        <div className="flex items-center justify-between py-2 border-b">
          <div className="flex items-center gap-2">
            <Badge variant="success" className="text-[10px]">
              <Eye className="h-3 w-3 mr-1" />
              {totalVisiveis} visiveis
            </Badge>
            {totalOcultos > 0 && (
              <Badge variant="secondary" className="text-[10px]">
                <EyeOff className="h-3 w-3 mr-1" />
                {totalOcultos} ocultos
              </Badge>
            )}
          </div>
          <div className="flex gap-1">
            <Button variant="ghost" size="sm" className="text-[11px] h-7" onClick={showAll}>
              Mostrar todos
            </Button>
            <Button variant="ghost" size="sm" className="text-[11px] h-7" onClick={hideAll}>
              Ocultar todos
            </Button>
          </div>
        </div>

        {/* Lista de menus por secao */}
        <div className="flex-1 overflow-y-auto space-y-3 py-2">
          {MENU_SECTIONS.map((section) => {
            const sectionHrefs = section.items.map((i) => i.href)
            const allHidden = sectionHrefs.every((h) => ocultos.has(h))
            const someHidden = sectionHrefs.some((h) => ocultos.has(h))

            return (
              <div key={section.title}>
                {/* Header da secao com toggle de grupo */}
                <button
                  onClick={() => toggleSection(section)}
                  className="flex w-full items-center gap-2 px-2 py-1 rounded hover:bg-slate-50 transition-colors"
                >
                  <div
                    className={cn(
                      'h-3 w-3 rounded-sm border flex items-center justify-center transition-colors',
                      allHidden
                        ? 'bg-slate-200 border-slate-300'
                        : someHidden
                          ? 'bg-blue-100 border-blue-400'
                          : 'bg-blue-500 border-blue-500'
                    )}
                  >
                    {!allHidden && (
                      <span className="text-white text-[8px] font-bold">
                        {someHidden ? '–' : '✓'}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    {section.title}
                  </span>
                  <span className="text-[10px] text-slate-400 ml-auto">
                    {sectionHrefs.filter((h) => !ocultos.has(h)).length}/{sectionHrefs.length}
                  </span>
                </button>

                {/* Itens */}
                <div className="ml-2 mt-1 space-y-0.5">
                  {section.items.map((item) => {
                    const isHidden = ocultos.has(item.href)
                    return (
                      <label
                        key={item.href}
                        className={cn(
                          'flex items-center gap-3 rounded-lg px-3 py-2 text-sm cursor-pointer transition-colors',
                          isHidden
                            ? 'bg-slate-50 text-slate-400'
                            : 'hover:bg-blue-50/50 text-slate-700'
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={!isHidden}
                          onChange={() => toggleItem(item.href)}
                          className="h-4 w-4 rounded border-slate-300 text-blue-600"
                        />
                        <span className={cn('flex-1', isHidden && 'line-through')}>
                          {item.label}
                        </span>
                        {isHidden ? (
                          <EyeOff className="h-3.5 w-3.5 text-slate-300" />
                        ) : (
                          <Eye className="h-3.5 w-3.5 text-blue-400" />
                        )}
                      </label>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>

        {/* Footer com botao salvar */}
        <div className="flex items-center justify-end gap-2 border-t pt-3">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            size="sm"
            onClick={save}
            disabled={!hasChanges || updateMenusMut.isPending}
          >
            {updateMenusMut.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin mr-1" />
            ) : null}
            Salvar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
