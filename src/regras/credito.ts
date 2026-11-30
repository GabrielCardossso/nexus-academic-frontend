/**
 * Solicitação de crédito, igual ao PedidoService do back (criar, editarPedido, resolverSolicitacaoCredito,
 * finalizarPedido e deletar), commit 0e59624.
 *
 * Pedido a prazo com total acima do limite disponível do cliente não é recusado: nasce com o crédito
 * PENDENTE e `valorCreditoSolicitado` = total − limite, e espera o Financeiro. Enquanto pende, nada fica
 * reservado no limite e o pedido não pode ser finalizado. Aprovado: o limite disponível do cliente vai a 0.
 * Reprovado: o pedido vira REJEITADO e os produtos voltam ao estoque.
 */
import type { Pedido, StatusAprovacaoCredito } from '../types';
import { arredondar } from '../utils';

/** Resultado da conferência do limite num pedido a prazo (criar ou editar). */
export interface EstadoCredito {
  statusAprovacaoCredito: StatusAprovacaoCredito;
  /** Quanto passa do limite (só com o crédito PENDENTE). */
  valorCreditoSolicitado: number | null;
  /** Quanto sai do limite disponível do cliente agora (0 quando o crédito fica pendente). */
  reserva: number;
}

/** Pedido a prazo: cabe no limite (reserva o total) ou vira solicitação de crédito (não reserva nada). */
export function creditoParaPrazo(total: number, limiteDisponivel: number): EstadoCredito {
  if (total > limiteDisponivel) {
    return {
      statusAprovacaoCredito: 'PENDENTE',
      valorCreditoSolicitado: arredondar(total - limiteDisponivel),
      reserva: 0,
    };
  }
  return { statusAprovacaoCredito: 'NAO_SOLICITADO', valorCreditoSolicitado: null, reserva: total };
}

/** Crédito aguardando o Financeiro (bloqueia "Finalizar", como o validarPedidoNumEstadoValido do back). */
export const aguardaCredito = (p: Pick<Pedido, 'statusAprovacaoCredito'>) => p.statusAprovacaoCredito === 'PENDENTE';

/** Crédito decidido por um colaborador do Financeiro (aba "Decididas"). */
export const creditoDecidido = (s: StatusAprovacaoCredito | undefined) => s === 'APROVADO' || s === 'REPROVADO';

/**
 * Quanto um pedido segura hoje no limite disponível do cliente: o total, se for a prazo, pendente e
 * sem crédito aguardando decisão. É o que volta ao limite ao finalizar, excluir ou editar.
 */
export function valorReservado(
  p: Pick<Pedido, 'modalidadePagamento' | 'statusPedido' | 'valorTotal' | 'statusAprovacaoCredito'>,
): number {
  return p.modalidadePagamento === 'A_PRAZO' && p.statusPedido === 'PENDENTE' && !aguardaCredito(p) ? p.valorTotal : 0;
}
