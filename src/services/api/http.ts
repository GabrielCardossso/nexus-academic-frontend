/** Chamadas HTTP ao back-end (GET/POST/PUT/DELETE) e leitura do erro do Spring (ProblemDetail). */
import { API_BASE_URL } from '../../config/api';
import type { Credencial } from '../../types';

/**
 * Erro devolvido pelo back (ou pelos dados locais, que imitam o back). O `status` deixa a tela tratar
 * cada caso: 401 = usuário ou senha errados, 403 = colaborador sem permissão (setor errado).
 */
export class ErroApi extends Error {
  readonly status?: number;
  constructor(mensagem: string, status?: number) {
    super(mensagem);
    this.name = 'ErroApi';
    this.status = status;
  }
}

/** Status HTTP de um erro qualquer (undefined quando não veio do back, ex.: rede fora do ar). */
export const statusDoErro = (err: unknown): number | undefined => (err instanceof ErroApi ? err.status : undefined);

/**
 * Autenticação (Spring Security, HTTP Basic). O back não tem login nem sessão: as decisões de desconto
 * (GERENTE), as de crédito (FINANCEIRO) e o cadastro, a edição, a desativação e a reativação de colaboradores
 * (GERENTE) exigem usuário e senha, enviados a cada requisição.
 * O back não manda "WWW-Authenticate" no 401, então o navegador não abre a janela de senha dele.
 */
function cabecalhoBasic(credencial: Credencial): Record<string, string> {
  // btoa só aceita Latin-1: passa por UTF-8 antes, para senha com acento não quebrar.
  const bytes = new TextEncoder().encode(`${credencial.username}:${credencial.password}`);
  const base64 = btoa(String.fromCharCode(...bytes));
  return { Authorization: `Basic ${base64}` };
}

interface ProblemDetail {
  title?: string;
  detail?: string;
  /** Erros de validação (@Valid): GlobalExceptionHandler.criarErro. */
  errors?: { field?: string; rejectedValue?: string; message?: string }[];
  /** Valor inválido num enum: GlobalExceptionHandler.handleHttpMessageNotReadable. */
  field?: string;
  allowedValues?: string[];
}

/** Monta a mensagem do erro a partir do ProblemDetail do back (detail, errors e allowedValues). */
async function erroDaResposta(response: Response): Promise<ErroApi> {
  const texto = await response.text();
  try {
    const p = JSON.parse(texto) as ProblemDetail;
    const campos = p.errors?.map((e) => [e.field, e.message].filter(Boolean).join(': ')).join('; ');
    const enumInvalido = p.field && p.allowedValues ? `${p.field}: use ${p.allowedValues.join(', ')}` : '';
    const msg = [p.detail, campos, enumInvalido].filter(Boolean).join(' — ') || p.title;
    if (msg) return new ErroApi(msg, response.status);
  } catch {
    // não é JSON: usa o texto puro
  }
  return new ErroApi(`Erro ${response.status}: ${texto || response.statusText}`, response.status);
}

async function requisicao<T>(metodo: string, endpoint: string, body?: unknown, credencial?: Credencial): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: metodo,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(credencial ? cabecalhoBasic(credencial) : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ErroApi(
      'Não foi possível falar com o back-end. Confira se ele está rodando (porta 8080) e se o front está em http://localhost:5173, que é a origem liberada no CORS do back.',
    );
  }
  if (!response.ok) throw await erroDaResposta(response);
  const texto = await response.text();
  return (texto ? JSON.parse(texto) : null) as T;
}

export const get = <T>(endpoint: string) => requisicao<T>('GET', endpoint);
export const post = <T>(endpoint: string, body: unknown, credencial?: Credencial) =>
  requisicao<T>('POST', endpoint, body, credencial);
export const put = <T>(endpoint: string, body?: unknown, credencial?: Credencial) =>
  requisicao<T>('PUT', endpoint, body, credencial);
export const del = <T>(endpoint: string, credencial?: Credencial) => requisicao<T>('DELETE', endpoint, undefined, credencial);

/** Lista do back (array simples; se um dia vier paginado, lê o "content" do Page<T>). */
export async function getLista<T>(endpoint: string): Promise<T[]> {
  const dados = await get<unknown>(endpoint);
  if (Array.isArray(dados)) return dados as T[];
  const content = (dados as { content?: unknown } | null)?.content;
  return Array.isArray(content) ? (content as T[]) : [];
}
