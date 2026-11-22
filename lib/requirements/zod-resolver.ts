import type { FieldErrors, FieldValues, Resolver } from 'react-hook-form'
import type { ZodType } from 'zod'

// @hookform/resolvers no está instalado; este resolver cubre lo que necesita el formulario.
export function zodResolver<T extends FieldValues>(schema: ZodType<T>): Resolver<T> {
  return async (values) => {
    const result = schema.safeParse(values)
    if (result.success) return { values: result.data, errors: {} }
    const errors: Record<string, unknown> = {}
    for (const issue of result.error.issues) {
      const path = issue.path.join('.')
      if (!(path in errors)) errors[path] = { type: issue.code, message: issue.message }
    }
    return { values: {}, errors: unflatten(errors) as FieldErrors<T> }
  }
}

function unflatten(flat: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [path, leaf] of Object.entries(flat)) {
    const parts = path.split('.')
    let cursor = out
    parts.slice(0, -1).forEach((p) => {
      cursor = (cursor[p] ??= {}) as Record<string, unknown>
    })
    cursor[parts[parts.length - 1]] = leaf
  }
  return out
}
