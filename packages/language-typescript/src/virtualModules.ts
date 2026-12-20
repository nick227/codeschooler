/**
 * Types for the built-in project modules, so a TypeScript file may import
 * them. They describe the JavaScript in @code-trainer/project-runtime
 * (virtualServer.ts); keep the two in step.
 */
export const VIRTUAL_MODULE_DECLARATIONS = `
declare module 'virtual:server' {
  export interface ServerRequest {
    method: string
    url: string
    path: string
    query: Record<string, string | undefined>
    headers: Record<string, string | undefined>
    params: Record<string, string>
    body: unknown
    get(name: string): string | undefined
  }
  export interface ServerResponse {
    status(code: number): ServerResponse
    set(name: string, value: string): ServerResponse
    json(body: unknown): ServerResponse
    send(body?: unknown): ServerResponse
    end(): ServerResponse
  }
  export type Handler = (req: ServerRequest, res: ServerResponse, next: (error?: unknown) => unknown) => unknown
  export interface ServerApp {
    get(path: string, ...handlers: Handler[]): ServerApp
    post(path: string, ...handlers: Handler[]): ServerApp
    put(path: string, ...handlers: Handler[]): ServerApp
    patch(path: string, ...handlers: Handler[]): ServerApp
    delete(path: string, ...handlers: Handler[]): ServerApp
    use(pathOrHandler: string | Handler, ...handlers: Handler[]): ServerApp
    routes(): string[]
  }
  export function createServer(): ServerApp
  export function connect(app: ServerApp, options?: { latencyMs?: number; log?: boolean }): void
  export function disconnect(): void
  export function serverLogs(): string[]
  export function request(app: ServerApp, method: string, url: string, body?: unknown, headers?: Record<string, string>): Promise<{ status: number; body: unknown; headers: Record<string, string> }>
}
`
