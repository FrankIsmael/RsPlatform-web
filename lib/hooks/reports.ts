'use client'

import { useMutation } from '@tanstack/react-query'
import { createErrorReport } from '../api/inventory.api.ts'
import type { ErrorReportInput } from '../api/types.ts'

export const useCreateErrorReport = (assetId: string) =>
  useMutation({
    mutationFn: (input: ErrorReportInput) => createErrorReport(assetId, input),
  })
