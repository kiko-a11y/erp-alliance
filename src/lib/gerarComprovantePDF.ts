import { jsPDF } from 'jspdf'
import { formatBRL, formatDate, formatCNPJ } from './formatters'

export interface DadosComprovante {
  // Pagador
  empresaNome: string
  // Fornecedor
  fornecedorNome: string
  fornecedorDoc?: string // CNPJ ou CPF
  // Pagamento
  descricao: string
  valorPago: number // centavos
  dataPagamento: string // YYYY-MM-DD
  banco?: string
  nossoNumero?: string
  numeroProgramacao?: string
  // Projeto (opcional)
  projetoNome?: string
  buNome?: string
  // NF
  numeroNF?: string
}

/**
 * Gera PDF "Aviso de Pagamento" com os dados da conta paga.
 * Retorna Blob para upload ao Supabase Storage.
 */
export function gerarComprovantePDF(dados: DadosComprovante): Blob {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const margin = 20
  const contentWidth = pageWidth - margin * 2
  let y = margin

  // ─── Cabeçalho ──────────────────────────
  doc.setFillColor(30, 41, 59) // slate-800
  doc.rect(0, 0, pageWidth, 35, 'F')

  doc.setTextColor(255, 255, 255)
  doc.setFontSize(18)
  doc.setFont('helvetica', 'bold')
  doc.text('AVISO DE PAGAMENTO', margin, 16)

  doc.setFontSize(10)
  doc.setFont('helvetica', 'normal')
  doc.text(dados.empresaNome, margin, 25)

  if (dados.numeroProgramacao) {
    doc.setFontSize(9)
    doc.text(dados.numeroProgramacao, pageWidth - margin, 16, { align: 'right' })
  }

  const dataGeracao = new Date()
  doc.setFontSize(8)
  doc.text(
    `Emitido em ${dataGeracao.toLocaleDateString('pt-BR')} as ${dataGeracao.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`,
    pageWidth - margin,
    25,
    { align: 'right' }
  )

  y = 50

  // ─── Dados do Beneficiário ──────────────
  doc.setTextColor(30, 41, 59)
  doc.setFontSize(11)
  doc.setFont('helvetica', 'bold')
  doc.text('BENEFICIARIO', margin, y)
  y += 8

  doc.setFontSize(10)
  doc.setFont('helvetica', 'normal')
  doc.text(dados.fornecedorNome, margin, y)
  y += 6

  if (dados.fornecedorDoc) {
    const docFormatado = dados.fornecedorDoc.length === 14
      ? formatCNPJ(dados.fornecedorDoc)
      : dados.fornecedorDoc
    doc.setTextColor(100, 116, 139) // slate-500
    doc.text(`CNPJ/CPF: ${docFormatado}`, margin, y)
    y += 6
  }

  y += 6

  // ─── Linha separadora ──────────────────
  doc.setDrawColor(203, 213, 225) // slate-300
  doc.setLineWidth(0.3)
  doc.line(margin, y, pageWidth - margin, y)
  y += 10

  // ─── Dados do Pagamento ─────────────────
  doc.setTextColor(30, 41, 59)
  doc.setFontSize(11)
  doc.setFont('helvetica', 'bold')
  doc.text('DADOS DO PAGAMENTO', margin, y)
  y += 10

  const linhas: Array<{ label: string; valor: string }> = [
    { label: 'Descricao', valor: dados.descricao },
    { label: 'Valor Pago', valor: formatBRL(dados.valorPago) },
    { label: 'Data do Pagamento', valor: formatDate(dados.dataPagamento) },
  ]

  if (dados.banco) {
    linhas.push({ label: 'Banco', valor: dados.banco.charAt(0).toUpperCase() + dados.banco.slice(1) })
  }
  if (dados.nossoNumero) {
    linhas.push({ label: 'Nosso Numero', valor: dados.nossoNumero })
  }
  if (dados.numeroNF) {
    linhas.push({ label: 'Nota Fiscal', valor: dados.numeroNF })
  }
  if (dados.projetoNome) {
    linhas.push({ label: 'Projeto', valor: dados.projetoNome })
  }
  if (dados.buNome) {
    linhas.push({ label: 'Unidade de Negocio', valor: dados.buNome })
  }

  for (const linha of linhas) {
    doc.setFontSize(9)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(100, 116, 139) // slate-500
    doc.text(linha.label, margin, y)

    doc.setFontSize(10)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(30, 41, 59) // slate-800

    // Valor pago em destaque
    if (linha.label === 'Valor Pago') {
      doc.setFontSize(13)
      doc.setTextColor(5, 150, 105) // emerald-600
    }

    // Quebra texto longo
    const textLines = doc.splitTextToSize(linha.valor, contentWidth - 50)
    doc.text(textLines, margin + 50, y)
    y += textLines.length * 5 + 3
  }

  y += 6

  // ─── Linha separadora ──────────────────
  doc.setDrawColor(203, 213, 225)
  doc.setLineWidth(0.3)
  doc.line(margin, y, pageWidth - margin, y)
  y += 10

  // ─── Nota ──────────────────────────────
  doc.setFontSize(8)
  doc.setFont('helvetica', 'italic')
  doc.setTextColor(148, 163, 184) // slate-400
  doc.text(
    'Este documento e um aviso de pagamento gerado automaticamente pelo sistema.',
    margin,
    y
  )
  y += 4
  doc.text(
    'Nao constitui comprovante bancario oficial.',
    margin,
    y
  )

  // ─── Rodapé ────────────────────────────
  const footerY = doc.internal.pageSize.getHeight() - 10
  doc.setFontSize(7)
  doc.setTextColor(148, 163, 184)
  doc.text(
    `ERP naSala — ${dados.empresaNome}`,
    margin,
    footerY
  )
  doc.text(
    `Pagina 1 de 1`,
    pageWidth - margin,
    footerY,
    { align: 'right' }
  )

  return doc.output('blob')
}
