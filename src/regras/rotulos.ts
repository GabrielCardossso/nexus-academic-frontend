/** Textos que aparecem na tela para cada valor dos enums do back. */
import type {
  ModalidadePagamento,
  ProdutoStatus,
  StatusAprovacaoCredito,
  StatusAprovacaoDesconto,
  StatusPedido,
  TipoColaborador,
} from '../types';

export const ROTULO_PAGAMENTO: Record<ModalidadePagamento, string> = {
  A_VISTA: 'À vista',
  A_PRAZO: 'A prazo',
};

export const ROTULO_STATUS_PEDIDO: Record<StatusPedido, string> = {
  PENDENTE: 'Pendente',
  PAGO: 'Pago',
  REJEITADO: 'Rejeitado',
};

export const ROTULO_STATUS_DESCONTO: Record<StatusAprovacaoDesconto, string> = {
  NAO_SOLICITADO: 'Sem desconto',
  PENDENTE: 'Desconto aguardando decisão',
  APROVADO: 'Desconto aprovado',
  APROVADO_AUTOMATICAMENTE: 'Desconto VIP automático',
  REPROVADO: 'Desconto reprovado',
  REPROVADO_INADIPLENCIA: 'Reprovado por inadimplência',
};

export const ROTULO_STATUS_CREDITO: Record<StatusAprovacaoCredito, string> = {
  NAO_SOLICITADO: 'Sem solicitação de crédito',
  PENDENTE: 'Crédito aguardando o Financeiro',
  APROVADO: 'Crédito aprovado',
  REPROVADO: 'Crédito reprovado',
};

export const ROTULO_STATUS_PRODUTO: Record<ProdutoStatus, string> = {
  DISPONIVEL: 'Disponível',
  INDISPONIVEL: 'Indisponível',
  DESATIVADO: 'Desativado',
};

/** Setor do colaborador (enums/TipoColaborador.java) e o que ele decide. */
export const ROTULO_SETOR: Record<TipoColaborador, string> = {
  GERENTE: 'Gerência',
  FINANCEIRO: 'Financeiro',
};
/** "da Gerência" / "do Financeiro" (para frases como "alguém do Financeiro"). */
export const DO_SETOR: Record<TipoColaborador, string> = {
  GERENTE: 'da Gerência',
  FINANCEIRO: 'do Financeiro',
};
export const DECIDE_SETOR: Record<TipoColaborador, string> = {
  GERENTE: 'decide os descontos',
  FINANCEIRO: 'decide as solicitações de crédito',
};

/** Classe CSS do selo de cada status (cores em estilos/App.css). */
export const CLASSE_STATUS_DESCONTO: Record<StatusAprovacaoDesconto, string> = {
  NAO_SOLICITADO: 'neutro',
  PENDENTE: 'pendente',
  APROVADO: 'aprovada',
  APROVADO_AUTOMATICAMENTE: 'aprovada',
  REPROVADO: 'rejeitada',
  REPROVADO_INADIPLENCIA: 'rejeitada',
};

export const CLASSE_STATUS_CREDITO: Record<StatusAprovacaoCredito, string> = {
  NAO_SOLICITADO: 'neutro',
  PENDENTE: 'pendente',
  APROVADO: 'aprovada',
  REPROVADO: 'rejeitada',
};
