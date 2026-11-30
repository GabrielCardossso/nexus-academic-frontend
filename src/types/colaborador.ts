/** Tipos de colaborador (quem decide descontos e créditos). Espelham dtos/Colaborador*.java. */

/**
 * enums/TipoColaborador.java: o setor do colaborador. Cada um tem um setor só.
 * GERENTE decide os descontos (PUT /pedidos/{id}/desconto); FINANCEIRO decide os créditos (PUT /pedidos/{id}/credito).
 */
export type TipoColaborador = 'GERENTE' | 'FINANCEIRO';

/** POST /colaboradores ("name" e "tipoColaborador" no back). Tudo obrigatório no cadastro. */
export interface ColaboradorCriarRequest {
  nome: string;
  cpf: string; // só dígitos
  email: string;
  username: string;
  password: string;
  setor: TipoColaborador;
}

/** PUT /colaboradores/{id}/editar: a senha só vai se for trocar (sem ela, o back mantém a atual). */
export type ColaboradorEditarRequest = Omit<ColaboradorCriarRequest, 'password'> & { password?: string };

/**
 * GET /colaboradores devolve id, name, cpf, email, username e tipoColaborador (a senha nunca vem).
 * O `ativo` só os dados locais preenchem (o back não lista desativados).
 */
export interface Colaborador {
  id: number;
  nome: string;
  cpf: string;
  email: string;
  username: string;
  setor: TipoColaborador;
  ativo?: boolean; // false = desativado (soft delete no back). Ausente = ativo.
}

/**
 * Usuário e senha de um colaborador, pedidos na hora de decidir um desconto ou um crédito. O back usa
 * HTTP Basic por requisição (não tem login nem sessão). Fica só na memória da tela, nunca no localStorage.
 */
export interface Credencial {
  username: string;
  password: string;
}
