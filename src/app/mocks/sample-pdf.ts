/**
 * 목 API 7번(공고 원문 PDF)이 주는 견본 PDF를 만든다 (phase 08). 쪽마다 큰 글자로 문서 id와 쪽 번호를 적어
 * 패널이 `#page=N` 쪽을 열었는지 눈으로 확인할 수 있게 한다.
 * 내장 글꼴(Helvetica)은 한글이 없어서 영문·숫자만 쓴다. 글자가 모두 ASCII라 바이트 위치 = 글자 위치다.
 */
export function samplePdf(docId: string, pageCount = 40) {
  const safeId = docId.replace(/[^\w-]/g, '?')
  const objects: string[] = []
  const add = (body: string) => objects.push(body) // 번호는 1부터, 넣은 순서

  add('<< /Type /Catalog /Pages 2 0 R >>')
  const pageIds = Array.from({ length: pageCount }, (_, i) => 4 + i * 2)
  add(
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageCount} >>`,
  )
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>')
  for (let page = 1; page <= pageCount; page += 1) {
    const content = [
      'BT /F1 48 Tf 72 700 Td',
      `(${safeId}) Tj`,
      '0 -72 Td',
      `(Page ${page} / ${pageCount}) Tj`,
      '/F1 14 Tf 0 -48 Td',
      '(Mock RFP document for the source panel) Tj',
      'ET',
    ].join('\n')
    add(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${4 + (page - 1) * 2 + 1} 0 R >>`,
    )
    add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`)
  }

  let pdf = '%PDF-1.4\n'
  const offsets: number[] = []
  objects.forEach((body, i) => {
    offsets.push(pdf.length)
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`
  })
  const xref = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  pdf += offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return new TextEncoder().encode(pdf)
}
