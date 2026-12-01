/**
 * Colaboradores nos dados locais, iguais ao ColaboradorService do back 5b42a8d: cadastrar, listar, editar,
 * excluir e reativar. Também o "login" (ColaboradorUserDetailsService + SecurityConf do back): as decisões
 * e as alterações de colaboradores (cadastrar, editar, desativar e reativar, só GERENTE).
 */
import { MSG_LOGIN_401, MSG_LOGIN_403, MSG_SENHA_CURTA, SENHA_MINIMA } from '../../regras';
import type { Colaborador, ColaboradorCriarRequest, ColaboradorEditarRequest, Credencial, TipoColaborador } from '../../types';
import {
  ativos,
  CHAVE_COLABORADORES,
  falha,
  ler,
  proximoId,
  salvar,
  substituir,
  type ColaboradorSalvo,
} from './armazenamento';
import { cpfValido } from './validacao';

const MSG_ULTIMO_GERENTE = 'A operação deixaria o sistema sem nenhum gerente ativo. Cadastre ou reative outro gerente antes';
/** O sistema não pode ficar sem gerente: só ele cadastra, edita e reativa colaboradores (back 72fd757). */
const ehUltimoGerente = (colaboradores: ColaboradorSalvo[]) => ativos(colaboradores).filter((c) => c.setor === 'GERENTE').length <= 1;

/** Algum gerente ativo consegue entrar (tem senha)? */
const gerenteComSenha = () =>
  ativos(ler<ColaboradorSalvo>(CHAVE_COLABORADORES)).some((c) => c.setor === 'GERENTE' && !!c.password);

const naoExiste = (id: number): never =>
  falha(`A operação não foi executada pois colaborador com id informado: ${id} não existe`, 404);

/** O que a listagem devolve: sem a senha (o back também não devolve). */
const semSenha = ({ excluido, password: _senha, ...c }: ColaboradorSalvo): Colaborador => ({ ...c, ativo: !excluido });

/** Listagem. O back devolve só os ativos; aqui vêm também os desativados (para reativar). */
export async function listarColaboradoresLocal(): Promise<Colaborador[]> {
  return ler<ColaboradorSalvo>(CHAVE_COLABORADORES).map(semSenha);
}

/** Validações dos records (@NotBlank, @CPF, @Email, @NotNull no setor) e da entidade (nome de 3 a 60). */
function validarCampos(dados: ColaboradorEditarRequest, exigirSenha: boolean) {
  const nome = dados.nome.trim();
  const cpf = dados.cpf.replace(/\D/g, '');
  const email = dados.email.trim();
  const username = dados.username.trim();
  if (nome.length < 3 || nome.length > 60) falha('O nome deve ter entre 3 e 60 caracteres.', 400);
  if (!cpfValido(cpf)) falha('CPF inválido.', 400);
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) falha('E-mail inválido.', 400);
  if (!username) falha('username: não deve estar em branco', 400);
  if (exigirSenha && !dados.password?.trim()) falha('password: não deve estar em branco', 400);
  // @Size(min = 8) no criar e no editar (no editar, só quando a senha vem).
  if (dados.password && dados.password.length < SENHA_MINIMA) falha(`password: ${MSG_SENHA_CURTA}`, 400);
  if (dados.setor !== 'GERENTE' && dados.setor !== 'FINANCEIRO') falha('tipoColaborador: use GERENTE, FINANCEIRO', 400);
  return { nome, cpf, email, username, setor: dados.setor };
}

/**
 * POST /colaboradores (só GERENTE). O back não deixa repetir nome, CPF, e-mail nem usuário entre os ativos;
 * nome, e-mail ou CPF de um desativado pede para reativar.
 */
export async function cadastrarColaboradorLocal(entrada: ColaboradorCriarRequest, gerente?: Credencial): Promise<Colaborador> {
  // O Spring Security confere o login antes de validar o corpo. Só no modo local: sem VITE_SENHA_MOCK os
  // colaboradores de exemplo não têm senha e ninguém conseguiria entrar; enquanto nenhum gerente ativo tiver
  // senha, o cadastro fica liberado para criar o primeiro.
  if (gerenteComSenha()) autenticarLocal(gerente, 'GERENTE');
  const dados = validarCampos(entrada, true);
  const colaboradores = ler<ColaboradorSalvo>(CHAVE_COLABORADORES);
  // O usuário também (no back desde o 72fd757): reativar o antigo criaria dois iguais.
  const desativado = colaboradores.find(
    (c) =>
      c.excluido && (c.nome === dados.nome || c.email === dados.email || c.cpf === dados.cpf || c.username === dados.username),
  );
  if (desativado) {
    falha(
      `O colaborador informado está desativado. Utilize o endpoint PUT /colaboradores/${desativado.id}/reativar para reativá-lo`,
      409,
    );
  }
  const ativosAgora = ativos(colaboradores);
  if (ativosAgora.some((c) => c.nome === dados.nome)) {
    falha(`A operação não foi executada pois o colaborador: ${dados.nome} ja esta cadastrado no sistema`, 409);
  }
  if (ativosAgora.some((c) => c.cpf === dados.cpf)) {
    falha(`O cpf informado já está cadastrado em outro colaborador. CPF:  ${dados.cpf}`, 409);
  }
  if (ativosAgora.some((c) => c.email === dados.email)) {
    falha(`O email informado já está cadastrado em outro colaborador. Email:  ${dados.email}`, 409);
  }
  if (ativosAgora.some((c) => c.username === dados.username)) {
    falha(`O username informado: ${dados.username} já está cadastrado em outro colaborador`, 409);
  }
  const novo: ColaboradorSalvo = { id: proximoId(colaboradores), ...dados, password: entrada.password };
  salvar(CHAVE_COLABORADORES, [...colaboradores, novo]);
  return semSenha(novo);
}

/**
 * PUT /colaboradores/{id}/editar (só GERENTE). Nome, CPF, e-mail e usuário não podem estar em outro
 * colaborador ativo. Senha vazia = mantém a atual. Trocar o setor muda na hora o que ele pode fazer.
 */
export async function editarColaboradorLocal(
  id: number,
  entrada: ColaboradorEditarRequest,
  gerente?: Credencial,
): Promise<Colaborador> {
  autenticarLocal(gerente, 'GERENTE');
  const colaboradores = ler<ColaboradorSalvo>(CHAVE_COLABORADORES);
  const atual = ativos(colaboradores).find((c) => c.id === id) ?? naoExiste(id);
  if (atual.setor === 'GERENTE' && entrada.setor !== 'GERENTE' && ehUltimoGerente(colaboradores)) falha(MSG_ULTIMO_GERENTE, 409);
  const dados = validarCampos(entrada, false);
  // Nome, e-mail ou usuário de um desativado (diferente do atual) pede para reativar.
  const desativado = colaboradores.find(
    (c) =>
      c.excluido &&
      ((dados.nome !== atual.nome && c.nome === dados.nome) ||
        (dados.email !== atual.email && c.email === dados.email) ||
        (dados.username !== atual.username && c.username === dados.username)),
  );
  if (desativado) {
    falha(`O colaborador informado está desativado. Utilize o endpoint PUT /colaboradores/${desativado.id}/reativar para reativá-lo`, 409);
  }
  const outros = ativos(colaboradores).filter((c) => c.id !== id);
  if (outros.some((c) => c.nome === dados.nome)) {
    falha(`A operação não foi executada pois o colaborador: ${dados.nome} ja esta cadastrado no sistema`, 409);
  }
  if (outros.some((c) => c.cpf === dados.cpf)) falha(`O cpf informado já está cadastrado em outro colaborador. CPF:  ${dados.cpf}`, 409);
  if (outros.some((c) => c.email === dados.email)) {
    falha(`O email informado já está cadastrado em outro colaborador. Email:  ${dados.email}`, 409);
  }
  if (colaboradores.some((c) => c.id !== id && c.username === dados.username)) {
    falha(`O username informado: ${dados.username} já está cadastrado em outro colaborador`, 409);
  }
  if (entrada.password !== undefined && entrada.password !== '' && !entrada.password.trim()) {
    falha('password: não deve estar em branco', 400);
  }
  const password = entrada.password ? entrada.password : atual.password;
  return semSenha(substituir(CHAVE_COLABORADORES, colaboradores, { ...atual, ...dados, password }));
}

/** DELETE /colaboradores/{id} (só GERENTE): soft delete. As decisões antigas continuam com o nome dele; ele não entra mais. */
export async function excluirColaboradorLocal(id: number, gerente?: Credencial): Promise<Colaborador> {
  const logado = autenticarLocal(gerente, 'GERENTE');
  const colaboradores = ler<ColaboradorSalvo>(CHAVE_COLABORADORES);
  const atual = ativos(colaboradores).find((c) => c.id === id) ?? naoExiste(id);
  if (atual.username === logado.username) falha('O colaborador não pode desativar a si mesmo', 409);
  if (atual.setor === 'GERENTE' && ehUltimoGerente(colaboradores)) falha(MSG_ULTIMO_GERENTE, 409);
  return semSenha(substituir(CHAVE_COLABORADORES, colaboradores, { ...atual, excluido: true }));
}

/** PUT /colaboradores/{id}/reativar (só GERENTE). */
export async function reativarColaboradorLocal(id: number, gerente?: Credencial): Promise<Colaborador> {
  autenticarLocal(gerente, 'GERENTE');
  const colaboradores = ler<ColaboradorSalvo>(CHAVE_COLABORADORES);
  const atual = colaboradores.find((c) => c.id === id) ?? naoExiste(id);
  return semSenha(substituir(CHAVE_COLABORADORES, colaboradores, { ...atual, excluido: false }));
}

/**
 * HTTP Basic + hasRole do SecurityConf: usuário de um colaborador ativo com a senha certa (senão 401) e do
 * setor exigido (senão 403). As mensagens são as mesmas do back.
 */
export function autenticarLocal(credencial: Credencial | undefined, setor: TipoColaborador): ColaboradorSalvo {
  const colaborador = ativos(ler<ColaboradorSalvo>(CHAVE_COLABORADORES)).find(
    (c) => !!credencial && c.username === credencial.username && c.password === credencial.password,
  );
  if (!colaborador) return falha(MSG_LOGIN_401, 401);
  if (colaborador.setor !== setor) return falha(MSG_LOGIN_403, 403);
  return colaborador;
}
