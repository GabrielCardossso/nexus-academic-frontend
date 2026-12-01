/**
 * Colaboradores: back real (/colaboradores) ou dados locais, conforme USAR_DADOS_LOCAIS.
 * Listar é aberto; cadastrar, editar, desativar e reativar exigem o login de um GERENTE (SecurityConf do
 * back): 401 = usuário ou senha errados, 403 = não é da Gerência.
 */
import { ENDPOINTS, USAR_DADOS_LOCAIS } from '../../config/api';
import type { Colaborador, ColaboradorCriarRequest, ColaboradorEditarRequest, Credencial, TipoColaborador } from '../../types';
import {
  cadastrarColaboradorLocal,
  editarColaboradorLocal,
  excluirColaboradorLocal,
  listarColaboradoresLocal,
  reativarColaboradorLocal,
} from '../dadosLocais';
import { del, getLista, post, put } from './http';

/** dtos/ColaboradorCriarRequest.java (no editar, tudo opcional: o que não vier, o back mantém). */
interface ColaboradorBackRequest {
  name: string;
  cpf: string;
  email: string;
  username: string;
  password?: string;
  tipoColaborador: TipoColaborador;
}
/** dtos/ColaboradorListarResponse.java (a senha nunca vem). */
interface ColaboradorBackListar {
  id: number;
  name: string;
  cpf: string;
  email: string;
  username: string;
  tipoColaborador: TipoColaborador;
}

const paraBack = (c: ColaboradorEditarRequest): ColaboradorBackRequest => ({
  name: c.nome.trim(),
  cpf: c.cpf.replace(/\D/g, ''),
  email: c.email.trim(),
  username: c.username.trim(),
  tipoColaborador: c.setor,
  // A senha não é aparada: espaço pode fazer parte dela. Vazia = não troca (não vai no corpo).
  ...(c.password ? { password: c.password } : {}),
});

/** GET /colaboradores (ativos) + GET /colaboradores/desativados (com ativo: false, para poder reativar). */
export async function listarColaboradores(): Promise<Colaborador[]> {
  if (USAR_DADOS_LOCAIS) return listarColaboradoresLocal();
  const [lista, desativados] = await Promise.all([
    getLista<ColaboradorBackListar>(ENDPOINTS.colaboradores),
    getLista<ColaboradorBackListar>(ENDPOINTS.colaboradoresDesativados).catch((): ColaboradorBackListar[] => []),
  ]);
  const doBack = (c: ColaboradorBackListar, ativo: boolean): Colaborador => ({
    id: c.id,
    nome: c.name,
    cpf: c.cpf,
    email: c.email,
    username: c.username,
    setor: c.tipoColaborador,
    ativo,
  });
  const ids = new Set(lista.map((c) => c.id));
  return [...lista.map((c) => doBack(c, true)), ...desativados.filter((c) => !ids.has(c.id)).map((c) => doBack(c, false))];
}

/** POST /colaboradores (login de GERENTE). */
export async function cadastrarColaborador(colaborador: ColaboradorCriarRequest, gerente: Credencial): Promise<void> {
  if (USAR_DADOS_LOCAIS) {
    await cadastrarColaboradorLocal(colaborador, gerente);
    return;
  }
  await post(ENDPOINTS.colaboradores, paraBack(colaborador), gerente);
}

/** PUT /colaboradores/{id}/editar (senha só se for trocar; login de GERENTE). */
export async function editarColaborador(id: number, colaborador: ColaboradorEditarRequest, gerente: Credencial): Promise<void> {
  if (USAR_DADOS_LOCAIS) {
    await editarColaboradorLocal(id, colaborador, gerente);
    return;
  }
  await put(ENDPOINTS.colaboradorEditar(id), paraBack(colaborador), gerente);
}

/** DELETE /colaboradores/{id} (soft delete: some da listagem e não entra mais; login de GERENTE). */
export async function excluirColaborador(id: number, gerente: Credencial): Promise<void> {
  if (USAR_DADOS_LOCAIS) {
    await excluirColaboradorLocal(id, gerente);
    return;
  }
  await del(ENDPOINTS.colaborador(id), gerente);
}

/** PUT /colaboradores/{id}/reativar (login de GERENTE). */
export async function reativarColaborador(id: number, gerente: Credencial): Promise<void> {
  if (USAR_DADOS_LOCAIS) {
    await reativarColaboradorLocal(id, gerente);
    return;
  }
  await put(ENDPOINTS.colaboradorReativar(id), undefined, gerente);
}
