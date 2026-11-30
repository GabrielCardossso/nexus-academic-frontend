/** Decisão de desconto nos dados locais, igual ao PedidoService.resolverSolicitacaoDesconto do back. */
import { descontoAutorizadoNaDecisao, hojeAAAAMMDD, subtotalDe, totalComDesconto, valorReservado } from '../../regras';
import type { Credencial, Decisao } from '../../types';
import { arredondar } from '../../utils';
import { ativos, falha } from './armazenamento';
import { autenticarLocal } from './colaboradores';
import { carregarTudo, gravar, pedidoNaoExiste, validarEstado } from './pedidos';

/**
 * PUT /pedidos/{id}/desconto { statusAprovacaoDesconto: APROVADO | REPROVADO }, com usuário e senha de um
 * GERENTE (401 sem login válido, 403 de outro setor). Quem decide é o dono do usuário.
 */
export async function resolverDescontoLocal(
  pedidoId: number,
  decisao: Decisao,
  credencial: Credencial,
): Promise<{ nomeColaborador: string; valorTotal: number }> {
  const colaborador = autenticarLocal(credencial, 'GERENTE');
  const { pedidos, clientes, produtos } = carregarTudo();
  const pedido = ativos(pedidos).find((p) => p.id === pedidoId) ?? pedidoNaoExiste(pedidoId);
  if (pedido.statusAprovacaoDesconto !== 'PENDENTE') {
    falha(
      `A solicitacao de desconto nao pode ser resolvida pois nao esta pendente, status atual: ${pedido.statusAprovacaoDesconto}`,
      409,
    );
  }
  if (decisao !== 'APROVADO' && decisao !== 'REPROVADO') {
    falha('A solicitacao de desconto so pode ser resolvida como APROVADO ou REPROVADO', 409);
  }

  const cliente = clientes.find((c) => c.id === pedido.clienteId)!;
  const reservaAntes = valorReservado(pedido);
  pedido.colaboradorDescontoId = colaborador.id;
  pedido.statusAprovacaoDesconto = decisao;
  pedido.dataAtualizacaoDesconto = hojeAAAAMMDD();

  pedido.descontoAutorizado = descontoAutorizadoNaDecisao(pedido, decisao === 'APROVADO', cliente.categoria);
  pedido.valorTotal = totalComDesconto(subtotalDe(pedido.itens), pedido.descontoAutorizado);
  // A prazo: o limite passa a segurar o total novo no lugar do antigo. Com o crédito pendente nada estava
  // reservado (reservaAntes = 0) e nada muda no limite. O back hoje devolve a diferença mesmo assim e o
  // limite sobe sem motivo (bug avisado ao Lucas); aqui fica a regra pretendida.
  if (reservaAntes > 0) cliente.limiteCredito = arredondar(cliente.limiteCredito + (reservaAntes - pedido.valorTotal));
  validarEstado(pedido);

  gravar(pedidos, clientes, produtos);
  return { valorTotal: pedido.valorTotal, nomeColaborador: colaborador.nome };
}
