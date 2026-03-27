interface ContratoPreviewProps {
  html: string
}

/**
 * Renderiza o conteudo HTML do contrato em um container estilizado (A4-like).
 * Usa dangerouslySetInnerHTML para renderizar o HTML do template preenchido.
 */
export default function ContratoPreview({ html }: ContratoPreviewProps) {
  if (!html) {
    return (
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-8 text-center">
        <p className="text-sm text-slate-400">Nenhum conteudo para exibir.</p>
      </div>
    )
  }

  return (
    <div className="rounded-lg border border-slate-300 bg-white shadow-sm">
      <div
        className="contrato-preview mx-auto max-w-[210mm] min-h-[297mm] p-12"
        dangerouslySetInnerHTML={{ __html: html }}
        style={{
          fontFamily: "'Times New Roman', 'Georgia', serif",
          fontSize: '12pt',
          lineHeight: '1.6',
          color: '#1e293b',
        }}
      />

      {/* Print-friendly and base styles */}
      <style>{`
        .contrato-preview h1 {
          font-size: 18pt;
          font-weight: bold;
          margin-bottom: 16px;
          text-align: center;
        }
        .contrato-preview h2 {
          font-size: 14pt;
          font-weight: bold;
          margin-top: 20px;
          margin-bottom: 8px;
        }
        .contrato-preview h3 {
          font-size: 12pt;
          font-weight: bold;
          margin-top: 16px;
          margin-bottom: 6px;
        }
        .contrato-preview p {
          margin-bottom: 8px;
          text-align: justify;
        }
        .contrato-preview ul, .contrato-preview ol {
          margin-left: 24px;
          margin-bottom: 8px;
        }
        .contrato-preview table {
          width: 100%;
          border-collapse: collapse;
          margin: 12px 0;
        }
        .contrato-preview table th,
        .contrato-preview table td {
          border: 1px solid #cbd5e1;
          padding: 6px 8px;
          font-size: 10pt;
        }
        .contrato-preview table th {
          background-color: #f1f5f9;
          font-weight: bold;
        }
        .contrato-preview strong {
          font-weight: bold;
        }
        .contrato-preview em {
          font-style: italic;
        }
        .contrato-preview hr {
          border: none;
          border-top: 1px solid #cbd5e1;
          margin: 16px 0;
        }

        @media print {
          .contrato-preview {
            box-shadow: none;
            border: none;
            padding: 0;
          }
        }
      `}</style>
    </div>
  )
}
