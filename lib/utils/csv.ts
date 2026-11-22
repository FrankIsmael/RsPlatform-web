// Parser CSV mínimo (RFC 4180): comillas dobles, comas y saltos de línea dentro de comillas.
export interface CsvRecord {
  // Renglón del archivo donde empieza el registro (1 = primer renglón).
  line: number
  fields: string[]
  raw: string
}

export function parseCsv(text: string): CsvRecord[] {
  const src = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n')
  const records: CsvRecord[] = []
  let fields: string[] = []
  let field = ''
  let quoted = false
  let line = 1
  let startLine = 1
  let startIdx = 0

  const pushRecord = (end: number) => {
    fields.push(field)
    const raw = src.slice(startIdx, end)
    if (raw.trim() !== '') records.push({ line: startLine, fields, raw })
    fields = []
    field = ''
  }

  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { field += '"'; i++ }
      else if (ch === '"') quoted = false
      else { if (ch === '\n') line++; field += ch }
    } else if (ch === '"' && field === '') quoted = true
    else if (ch === ',') { fields.push(field); field = '' }
    else if (ch === '\n') {
      pushRecord(i)
      line++
      startLine = line
      startIdx = i + 1
    } else field += ch
  }
  if (field !== '' || fields.length > 0 || startIdx < src.length) pushRecord(src.length)
  return records
}
