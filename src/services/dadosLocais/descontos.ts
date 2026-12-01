/** Decisão de desconto nos dados locais, igual ao PedidoService.resolverSolicitacaoDesconto do back. */
import { descontoAutorizadoNaDecisao, hojeAAAAMMDD, subtotalDe, totalComDesconto } from '../../regras';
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
  if (pedido.statusPedido !== 'PENDENTE') {
    falha(`A solicitacao de desconto nao pode ser resolvida pois o pedido nao esta pendente, status atual: ${pedido.statusPedido}`, 409);
  }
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
  const totalAntes = pedido.valorTotal;
  pedido.colaboradorDescontoId = colaborador.id;
  pedido.statusAprovacaoDesconto = decisao;
  pedido.dataAtualizacaoDesconto = hojeAAAAMMDD();

  pedido.descontoAutorizado = descontoAutorizadoNaDecisao(pedido, decisao === 'APROVADO', cliente.categoria);
  pedido.valorTotal = totalComDesconto(subtotalDe(pedido.itens), pedido.descontoAutorizado);
  // ajustarLimiteAposMudancaDeValor do back (só a prazo, e só quando o total muda: APROVADO ou REPROVADO de VIP):
  //  - sem crédito pendente: o limite passa a segurar o total novo no lugar do antigo;
  //  - com crédito pendente (nada estava reservado): se o total novo ainda passa do limite, o crédito pedido
  //    acompanha o total; se passou a caber, a solicitação sai do Financeiro e o total é reservado.
  if (pedido.modalidadePagamento === 'A_PRAZO' && (decisao === 'APROVADO' || cliente.categoria === 'VIP')) {
    if (pedido.statusAprovacaoCredito !== 'PENDENTE') {
      cliente.limiteCredito = arredondar(cliente.limiteCredito + (totalAntes - pedido.valorTotal));
    } else if (pedido.valorTotal > cliente.limiteCredito) {
      pedido.valorCreditoSolicitado = arredondar(pedido.valorTotal - cliente.limiteCredito);
    } else {
      pedido.statusAprovacaoCredito = 'NAO_SOLICITADO';
      pedido.valorCreditoSolicitado = null;
      cliente.limiteCredito = arredondar(cliente.limiteCredito - pedido.valorTotal);
    }
  }
  validarEstado(pedido);

  gravar(pedidos, clientes, produtos);
  return { valorTotal: pedido.valorTotal, nomeColaborador: colaborador.nome };
}
