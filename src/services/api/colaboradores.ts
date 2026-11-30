/** Colaboradores: back real (/colaboradores) ou dados locais, conforme USAR_DADOS_LOCAIS. */
import { ENDPOINTS, USAR_DADOS_LOCAIS } from '../../config/api';
import type { Colaborador, ColaboradorCriarRequest, ColaboradorEditarRequest, TipoColaborador } from '../../types';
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

/** GET /colaboradores (só os ativos no back). */
export async function listarColaboradores(): Promise<Colaborador[]> {
  if (USAR_DADOS_LOCAIS) return listarColaboradoresLocal();
  const lista = await getLista<ColaboradorBackListar>(ENDPOINTS.colaboradores);
  return lista.map((c) => ({ id: c.id, nome: c.name, cpf: c.cpf, email: c.email, username: c.username, setor: c.tipoColaborador }));
}

/** POST /colaboradores */
export async function cadastrarColaborador(colaborador: ColaboradorCriarRequest): Promise<void> {
  if (USAR_DADOS_LOCAIS) {
    await cadastrarColaboradorLocal(colaborador);
    return;
  }
  await post(ENDPOINTS.colaboradores, paraBack(colaborador));
}

/** PUT /colaboradores/{id}/editar (senha só se for trocar). */
export async function editarColaborador(id: number, colaborador: ColaboradorEditarRequest): Promise<void> {
  if (USAR_DADOS_LOCAIS) {
    await editarColaboradorLocal(id, colaborador);
    return;
  }
  await put(ENDPOINTS.colaboradorEditar(id), paraBack(colaborador));
}

/** DELETE /colaboradores/{id} (soft delete: some da listagem e não consegue mais entrar para decidir). */
export async function excluirColaborador(id: number): Promise<void> {
  if (USAR_DADOS_LOCAIS) {
    await excluirColaboradorLocal(id);
    return;
  }
  await del(ENDPOINTS.colaborador(id));
}

/** PUT /colaboradores/{id}/reativar */
export async function reativarColaborador(id: number): Promise<void> {
  if (USAR_DADOS_LOCAIS) {
    await reativarColaboradorLocal(id);
    return;
  }
  await put(ENDPOINTS.colaboradorReativar(id));
}
