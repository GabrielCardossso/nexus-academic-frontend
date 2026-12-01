/** Decisão de crédito nos dados locais, igual ao PedidoService.resolverSolicitacaoCredito do back (5b42a8d). */
import { hojeAAAAMMDD } from '../../regras';
import type { Credencial, Decisao } from '../../types';
import { ativos, falha } from './armazenamento';
import { autenticarLocal } from './colaboradores';
import { carregarTudo, devolverEstoque, gravar, pedidoNaoExiste, validarEstado } from './pedidos';

/**
 * PUT /pedidos/{id}/credito { statusAprovacaoCredito: APROVADO | REPROVADO }, com usuário e senha de alguém
 * do FINANCEIRO (401 sem login válido, 403 de outro setor).
 *  - APROVADO: o limite cobre o total e o limite disponível do cliente fica em 0; o pedido segue PENDENTE.
 *  - REPROVADO: o pedido vira REJEITADO e os produtos voltam ao estoque.
 */
export async function resolverCreditoLocal(
  pedidoId: number,
  decisao: Decisao,
  credencial: Credencial,
): Promise<{ nomeColaborador: string; valorTotal: number }> {
  const colaborador = autenticarLocal(credencial, 'FINANCEIRO');
  const { pedidos, clientes, produtos } = carregarTudo();
  const pedido = ativos(pedidos).find((p) => p.id === pedidoId) ?? pedidoNaoExiste(pedidoId);
  if (pedido.statusAprovacaoCredito !== 'PENDENTE') {
    falha(
      `A solicitacao de credito nao pode ser resolvida pois nao esta pendente, status atual: ${pedido.statusAprovacaoCredito}`,
      409,
    );
  }
  if (decisao !== 'APROVADO' && decisao !== 'REPROVADO') {
    falha('A solicitacao de credito so pode ser resolvida como APROVADO ou REPROVADO', 409);
  }

  pedido.colaboradorCreditoId = colaborador.id;
  pedido.statusAprovacaoCredito = decisao;
  pedido.dataAtualizacaoCredito = hojeAAAAMMDD();

  if (decisao === 'APROVADO') {
    // O back sobe o limite até o total e reserva o total: o disponível termina em 0 (ou fica como estava,
    // se o total já coubesse).
    const cliente = clientes.find((c) => c.id === pedido.clienteId)!;
    cliente.limiteCredito = Math.max(cliente.limiteCredito, pedido.valorTotal) - pedido.valorTotal;
    validarEstado(pedido);
  } else {
    pedido.statusPedido = 'REJEITADO';
    devolverEstoque(pedido.itens, produtos);
    // marcarAlugueisComoDevolvidos (back 72fd757): o estoque já voltou, então o aluguel conta como devolvido.
    for (const i of pedido.itens) if (i.isAluguel && !i.dataDevolucao) i.dataDevolucao = hojeAAAAMMDD();
  }

  gravar(pedidos, clientes, produtos);
  return { valorTotal: pedido.valorTotal, nomeColaborador: colaborador.nome };
}
