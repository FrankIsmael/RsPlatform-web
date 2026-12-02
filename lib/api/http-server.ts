import 'server-only'
import type { AxiosInstance } from 'axios'
import { createServerHttp } from './http.ts'

// Solo servidor: importarlo desde un componente cliente rompe el build (server-only).
let instance: AxiosInstance | null = null

// Perezosa: las variables de entorno se leen al primer uso. Sin cookies: solo endpoints públicos.
export function serverHttp(): AxiosInstance {
  instance ??= createServerHttp()
  return instance
}
