/**
 * Pedido: valores e o que cada pedido pode fazer, iguais ao back (entity/Pedido.java,
 * entity/ItemPedido.java e PedidoService.java).
 */
import type { ItemPedido, Pedido, ProdutoListarResponse } from '../types';
import { aguardaCredito } from './credito';
import { aguardaDesconto } from './descontos';
import { estaVencido } from './inadimplencia';

/** ItemPedido.calcularValorItem: preço (aluguel ou venda) × quantidade. O aluguel não multiplica por tempo. */
export function valorItem(produto: Pick<ProdutoListarResponse, 'precoVenda' | 'precoAluguel'>, quantidade: number, isAluguel: boolean) {
  return centavos(Number(isAluguel ? produto.precoAluguel : produto.precoVenda) * quantidade);
}

/** Soma dos itens, antes do desconto. */
export const subtotalDe = (itens: Pick<ItemPedido, 'valorItem'>[]) => centavos(itens.reduce((s, i) => s + i.valorItem, 0));

/** Pedido.calcularEsetarValorTotal: soma × (1 − desconto), 2 casas, arredondando metade para cima. */
export function totalComDesconto(subtotal: number, desconto: number): number {
  return centavos(subtotal * (1 - desconto));
}

/** Arredonda para centavos como o RoundingMode.HALF_UP do back (com folga para erro de ponto flutuante). */
function centavos(n: number): number {
  return Math.round((n + Math.sign(n) * 1e-9) * 100) / 100;
}

/** "Venda", "Aluguel" ou "Venda e aluguel" (o back marca aluguel por item). */
export function tipoDoPedido(itens: Pick<ItemPedido, 'isAluguel'>[] | undefined): string | null {
  if (!itens?.length) return null;
  const aluguel = itens.some((i) => i.isAluguel);
  const venda = itens.some((i) => !i.isAluguel);
  return aluguel && venda ? 'Venda e aluguel' : aluguel ? 'Aluguel' : 'Venda';
}

// ---------------- O que o pedido pode fazer ----------------

/**
 * "Finalizar" (PUT /pedidos/{id}/finalizar) marca como PAGO: só pendente e sem desconto nem crédito
 * aguardando decisão (o back responde 409 nesses casos).
 */
export const podeFinalizar = (p: Pick<Pedido, 'statusPedido' | 'statusAprovacaoDesconto' | 'statusAprovacaoCredito'>) =>
  p.statusPedido === 'PENDENTE' && !aguardaDesconto(p) && !aguardaCredito(p);

/**
 * Editar e excluir: o back aceita pedido PENDENTE (excluir vencido ele já recusa).
 * TRAVA DO FRONT (o back ainda não tem na edição): pedido vencido não edita, senão o cliente sairia da
 * inadimplência sem pagar (trocando para à vista, o back apaga o vencimento).
 */
export const podeEditar = (p: Pick<Pedido, 'statusPedido' | 'dataVencimento'>) =>
  p.statusPedido === 'PENDENTE' && !estaVencido(p);
export const podeExcluir = podeEditar;

/**
 * Devolução (PUT /pedidos/{id}/devolucao): o back aceita qualquer pedido com item de aluguel ainda
 * não devolvido. Sem os itens (detalhe não carregou), não dá para saber: o botão aparece e o back responde.
 * TRAVA DO FRONT: pedido REJEITADO não devolve. Ao reprovar o crédito o back já devolveu o estoque, mas não
 * marca os itens como devolvidos; devolver de novo somaria o estoque duas vezes (bug do back, avisado).
 */
export function podeDevolver(p: Pick<Pedido, 'itens' | 'statusPedido'>): boolean {
  if (p.statusPedido === 'REJEITADO') return false;
  if (!p.itens) return true;
  return p.itens.some((i) => i.isAluguel && !i.dataDevolucao);
}
