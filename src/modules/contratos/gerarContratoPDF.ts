import { jsPDF } from 'jspdf'

export interface AssinaturaPDF {
  nome: string
  tipo: string
  assinado_em?: string
  assinatura_img_url?: string
}

export interface DadosContratoPDF {
  numero: string
  assunto: string
  bu_nome: string
  conteudo_html: string
  assinaturas: AssinaturaPDF[]
}

/**
 * Converte HTML basico em texto puro para uso no jsPDF.
 * Remove tags HTML e converte entidades basicas.
 */
function htmlToText(html: string): string {
  // Replace common block elements with line breaks
  let text = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<\/div>/gi, '\n')
    .replace(/<\/h[1-6]>/gi, '\n\n')
    .replace(/<\/li>/gi, '\n')
    .replace(/<\/tr>/gi, '\n')
    .replace(/<hr\s*\/?>/gi, '\n---\n')

  // Remove remaining HTML tags
  text = text.replace(/<[^>]+>/g, '')

  // Decode common HTML entities
  text = text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&aacute;/g, 'a')
    .replace(/&eacute;/g, 'e')
    .replace(/&iacute;/g, 'i')
    .replace(/&oacute;/g, 'o')
    .replace(/&uacute;/g, 'u')
    .replace(/&atilde;/g, 'a')
    .replace(/&otilde;/g, 'o')
    .replace(/&ccedil;/g, 'c')
    .replace(/&Aacute;/g, 'A')
    .replace(/&Eacute;/g, 'E')
    .replace(/&Iacute;/g, 'I')
    .replace(/&Oacute;/g, 'O')
    .replace(/&Uacute;/g, 'U')
    .replace(/&Atilde;/g, 'A')
    .replace(/&Otilde;/g, 'O')
    .replace(/&Ccedil;/g, 'C')

  // Collapse multiple newlines
  text = text.replace(/\n{3,}/g, '\n\n')

  return text.trim()
}

/**
 * Gera PDF do contrato com cabecalho, corpo (texto convertido de HTML) e rodape de assinaturas.
 * Segue o mesmo padrao de gerarComprovantePDF.ts.
 */
export function gerarContratoPDF(dados: DadosContratoPDF): Blob {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 20
  const contentWidth = pageWidth - margin * 2
  let y = margin

  // ─── Cabecalho ──────────────────────────
  doc.setFillColor(30, 41, 59) // slate-800
  doc.rect(0, 0, pageWidth, 35, 'F')

  doc.setTextColor(255, 255, 255)
  doc.setFontSize(16)
  doc.setFont('helvetica', 'bold')
  doc.text('CONTRATO', margin, 14)

  doc.setFontSize(10)
  doc.setFont('helvetica', 'normal')
  doc.text(dados.assunto, margin, 22, { maxWidth: contentWidth - 40 })

  doc.setFontSize(9)
  doc.text(dados.numero, pageWidth - margin, 14, { align: 'right' })

  if (dados.bu_nome) {
    doc.setFontSize(8)
    doc.text(dados.bu_nome, pageWidth - margin, 22, { align: 'right' })
  }

  const dataGeracao = new Date()
  doc.setFontSize(7)
  doc.text(
    `Gerado em ${dataGeracao.toLocaleDateString('pt-BR')} as ${dataGeracao.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`,
    pageWidth - margin,
    30,
    { align: 'right' }
  )

  y = 45

  // ─── Corpo do Contrato ──────────────────
  const plainText = htmlToText(dados.conteudo_html)
  const paragraphs = plainText.split('\n')

  doc.setTextColor(30, 41, 59) // slate-800
  doc.setFontSize(10)
  doc.setFont('helvetica', 'normal')

  for (const paragraph of paragraphs) {
    if (!paragraph.trim()) {
      y += 3
      continue
    }

    // Check if it looks like a heading (all caps, short)
    const isHeading = paragraph.trim().length < 60 && paragraph.trim() === paragraph.trim().toUpperCase() && paragraph.trim().length > 2

    if (isHeading) {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(11)
    } else {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(10)
    }

    const lines = doc.splitTextToSize(paragraph.trim(), contentWidth)

    // Check if we need a new page
    const lineHeight = isHeading ? 5.5 : 4.5
    const blockHeight = lines.length * lineHeight

    if (y + blockHeight > pageHeight - 30) {
      doc.addPage()
      y = margin
    }

    for (const line of lines) {
      doc.text(line, margin, y)
      y += lineHeight
    }

    y += 2 // Spacing between paragraphs
  }

  // ─── Secao de Assinaturas ───────────────
  if (dados.assinaturas.length > 0) {
    // Check if we need a new page for signatures
    const signaturesHeight = dados.assinaturas.length * 35 + 20
    if (y + signaturesHeight > pageHeight - 20) {
      doc.addPage()
      y = margin
    }

    y += 10

    doc.setDrawColor(203, 213, 225)
    doc.setLineWidth(0.3)
    doc.line(margin, y, pageWidth - margin, y)
    y += 10

    doc.setTextColor(30, 41, 59)
    doc.setFontSize(11)
    doc.setFont('helvetica', 'bold')
    doc.text('ASSINATURAS', margin, y)
    y += 12

    for (const assinatura of dados.assinaturas) {
      // Check for page break
      if (y + 30 > pageHeight - 20) {
        doc.addPage()
        y = margin
      }

      // Signature line
      doc.setDrawColor(100, 116, 139)
      doc.setLineWidth(0.2)
      doc.line(margin, y, margin + 70, y)

      y += 5

      doc.setFontSize(10)
      doc.setFont('helvetica', 'bold')
      doc.setTextColor(30, 41, 59)
      doc.text(assinatura.nome, margin, y)

      doc.setFontSize(8)
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(100, 116, 139)
      doc.text(assinatura.tipo, margin, y + 4)

      if (assinatura.assinado_em) {
        const date = new Date(assinatura.assinado_em)
        doc.text(
          `Assinado em ${date.toLocaleDateString('pt-BR')} as ${date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`,
          margin,
          y + 8
        )
      } else {
        doc.text('Pendente', margin, y + 8)
      }

      y += 20
    }
  }

  // ─── Rodape ─────────────────────────────
  const footerY = pageHeight - 10
  doc.setFontSize(7)
  doc.setTextColor(148, 163, 184) // slate-400
  doc.text('ERP naSala', margin, footerY)
  doc.text(
    `Pagina 1 de ${(doc as any).internal.getNumberOfPages()}`,
    pageWidth - margin,
    footerY,
    { align: 'right' }
  )

  return doc.output('blob')
}
