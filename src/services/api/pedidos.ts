/** Pedidos, descontos e créditos: back real (/pedidos) ou dados locais, conforme USAR_DADOS_LOCAIS. */
import { ENDPOINTS, USAR_DADOS_LOCAIS } from '../../config/api';
import { estaVencido } from '../../regras';
import type {
  ClienteCategoria,
  Credencial,
  Decisao,
  ModalidadePagamento,
  Pedido,
  PedidoCriarRequest,
  PedidoEditarRequest,
  StatusAprovacaoCredito,
  StatusAprovacaoDesconto,
  StatusPedido,
  TipoColaborador,
} from '../../types';
import {
  criarPedidoLocal,
  devolverPedidoLocal,
  editarPedidoLocal,
  excluirPedidoLocal,
  finalizarPedidoLocal,
  listarPedidosDoClienteLocal,
  listarPedidosLocal,
  resolverCreditoLocal,
  resolverDescontoLocal,
} from '../dadosLocais';
import { del, get, getLista, post, put } from './http';

// DTOs do back (records Java) — nomes exatamente como lá
/** dtos/PedidoListarResponse.java */
interface PedidoBackListar {
  codigoPedido: number;
  valorTotal: number;
  nomeCliente: string;
  statusAprovacaoDesconto: StatusAprovacaoDesconto;
  statusAprovacaoCredito: StatusAprovacaoCredito;
  statusPedido: StatusPedido;
}
/** dtos/ItemPedidoDetailResponse.java */
interface ItemBackDetalhe {
  id: number;
  codigoIdProduto: number;
  nomeProduto: string;
  quantidade: number;
  valorItem: number;
  isAluguel: boolean;
  dataVencimentoAluguel: string | null;
  dataDevolucao: string | null;
}
/** dtos/ColaboradorCriarResponse.java (como vem dentro do detalhe do pedido). */
interface ColaboradorBackResumo {
  id: number;
  name: string;
  cpf: string;
  email: string;
  username: string;
  tipoColaborador: TipoColaborador;
}
/** dtos/PedidoDetailResponse.java (as datas das decisões vêm desde o back 5b42a8d). */
interface PedidoBackDetalhe {
  id: number;
  descricao: string | null;
  valorTotal: number;
  descontoSolicitado: number;
  descontoAutorizado: number;
  valorCreditoSolicitado: number | null;
  dataCriacao: string;
  dataVencimento: string | null;
  dataAtualizacaoDesconto?: string | null;
  dataAtualizacaoCredito?: string | null;
  statusPedido: StatusPedido;
  statusAprovacaoDesconto: StatusAprovacaoDesconto;
  statusAprovacaoCredito: StatusAprovacaoCredito;
  modalidadePagamento: ModalidadePagamento;
  cliente: { id: number; name: string; email: string; classificacao: ClienteCategoria } | null;
  colaboradorDesconto: ColaboradorBackResumo | null;
  colaboradorCredito: ColaboradorBackResumo | null;
  itensPedido: ItemBackDetalhe[] | null;
}
/** dtos/SolicitacaoDescontoListarResponse.java e SolicitacaoCreditoListarResponse.java (só contamos). */
type SolicitacaoBack = { id: number };
/** dtos/PedidoCriarResponse.java */
interface PedidoBackCriarResponse {
  codigoPedido: number;
  valorTotal: number;
  nomeCliente: string;
}
/** dtos/ResolverSolicitacaoDescontoResponse.java e ResolverSolicitacaoCreditoResponse.java (o que a tela usa). */
interface ResolverBackResponse {
  id: number;
  nomeColaborador: string;
  valorTotal: number;
}

function doDetalhe(d: PedidoBackDetalhe): Pedido {
  return {
    id: d.id,
    descricao: d.descricao,
    valorTotal: Number(d.valorTotal),
    dataCriacao: d.dataCriacao,
    dataVencimento: d.dataVencimento,
    dataAtualizacaoDesconto: d.dataAtualizacaoDesconto ?? null,
    dataAtualizacaoCredito: d.dataAtualizacaoCredito ?? null,
    statusPedido: d.statusPedido,
    statusAprovacaoDesconto: d.statusAprovacaoDesconto,
    modalidadePagamento: d.modalidadePagamento,
    descontoSolicitado: Number(d.descontoSolicitado),
    descontoAutorizado: Number(d.descontoAutorizado),
    clienteId: d.cliente?.id,
    clienteNome: d.cliente?.name ?? '',
    clienteEmail: d.cliente?.email,
    clienteClassificacao: d.cliente?.classificacao,
    colaboradorDescontoId: d.colaboradorDesconto?.id,
    colaboradorDescontoNome: d.colaboradorDesconto?.name ?? null,
    statusAprovacaoCredito: d.statusAprovacaoCredito,
    valorCreditoSolicitado: d.valorCreditoSolicitado == null ? null : Number(d.valorCreditoSolicitado),
    colaboradorCreditoId: d.colaboradorCredito?.id,
    colaboradorCreditoNome: d.colaboradorCredito?.name ?? null,
    // Sem itensPedido, fica undefined: a edição cai no caminho "itens não carregados" e não mexe nos produtos.
    itens: d.itensPedido?.map((i) => ({
      produtoId: i.codigoIdProduto,
      nomeProduto: i.nomeProduto,
      quantidade: Number(i.quantidade),
      valorItem: Number(i.valorItem),
      isAluguel: i.isAluguel,
      dataVencimentoAluguel: i.dataVencimentoAluguel,
      dataDevolucao: i.dataDevolucao,
    })),
  };
}

/** Pedido só com o resumo da listagem (usado quando o detalhe de um pedido falha). */
const doResumo = (p: PedidoBackListar): Pedido => ({
  id: p.codigoPedido,
  valorTotal: Number(p.valorTotal),
  clienteNome: p.nomeCliente,
  statusPedido: p.statusPedido,
  statusAprovacaoDesconto: p.statusAprovacaoDesconto,
  statusAprovacaoCredito: p.statusAprovacaoCredito,
  dataCriacao: '',
});

/**
 * GET /pedidos/{id} para cada pedido da lista (a listagem do back traz só o resumo). Se o detalhe de
 * um pedido falhar, ele aparece só com o resumo, em vez de a lista inteira dar erro.
 */
async function detalhar(lista: PedidoBackListar[]): Promise<Pedido[]> {
  const detalhes = await Promise.allSettled(lista.map((p) => get<PedidoBackDetalhe>(ENDPOINTS.pedido(p.codigoPedido))));
  return detalhes.map((r, i) => (r.status === 'fulfilled' ? doDetalhe(r.value) : doResumo(lista[i])));
}

/** GET /pedidos (+ detalhe de cada um). Pedido excluído não aparece; o REJEITADO aparece. */
export async function listarPedidos(): Promise<Pedido[]> {
  if (USAR_DADOS_LOCAIS) return listarPedidosLocal();
  const lista = await getLista<PedidoBackListar>(ENDPOINTS.pedidos);
  const pedidos = await detalhar(lista);
  return pedidos.sort((a, b) => b.id - a.id);
}

/** GET /pedidos/vencidosEmAberto: pedidos PENDENTES com vencimento antes de hoje (definem o inadimplente). */
export async function listarPedidosVencidos(): Promise<Pedido[]> {
  if (USAR_DADOS_LOCAIS) return (await listarPedidosLocal()).filter((p) => estaVencido(p));
  const lista = await getLista<PedidoBackListar>(ENDPOINTS.pedidosVencidos);
  if (lista.length === 0) return [];
  return detalhar(lista);
}

/** Como identificar o cliente em GET /pedidos/cliente (o back aceita um dos três). */
export type ClienteDoPedido = { idCliente: number } | { cnpjCliente: string } | { emailCliente: string };

/** GET /pedidos/cliente?idCliente= | cnpjCliente= | emailCliente=: pedidos de um cliente. */
export async function listarPedidosDoCliente(cliente: ClienteDoPedido): Promise<Pedido[]> {
  if (USAR_DADOS_LOCAIS) return listarPedidosDoClienteLocal(cliente);
  const [chave, valor] = Object.entries(cliente)[0];
  const lista = await getLista<PedidoBackListar>(`${ENDPOINTS.pedidosDoCliente}?${chave}=${encodeURIComponent(String(valor))}`);
  return lista.length === 0 ? [] : detalhar(lista);
}

/** Quantas solicitações aguardam decisão: desconto (gerente) e crédito (financeiro). Contador do menu. */
export async function contarSolicitacoesPendentes(): Promise<{ descontos: number; creditos: number }> {
  if (USAR_DADOS_LOCAIS) {
    const pendentes = (await listarPedidosLocal()).filter((p) => p.statusPedido === 'PENDENTE');
    return {
      descontos: pendentes.filter((p) => p.statusAprovacaoDesconto === 'PENDENTE').length,
      creditos: pendentes.filter((p) => p.statusAprovacaoCredito === 'PENDENTE').length,
    };
  }
  const [descontos, creditos] = await Promise.all([
    getLista<SolicitacaoBack>(ENDPOINTS.pedidosSolicitacoesDesconto),
    getLista<SolicitacaoBack>(ENDPOINTS.pedidosSolicitacoesCredito),
  ]);
  return { descontos: descontos.length, creditos: creditos.length };
}

/** POST /pedidos */
export async function criarPedido(pedido: PedidoCriarRequest): Promise<{ id: number; valorTotal: number }> {
  if (USAR_DADOS_LOCAIS) return criarPedidoLocal(pedido);
  const r = await post<PedidoBackCriarResponse>(ENDPOINTS.pedidos, pedido);
  return { id: r.codigoPedido, valorTotal: Number(r.valorTotal) };
}

/** PUT /pedidos/{id}/editar (só o que vier no corpo muda). */
export async function editarPedido(id: number, pedido: PedidoEditarRequest): Promise<void> {
  if (USAR_DADOS_LOCAIS) {
    await editarPedidoLocal(id, pedido);
    return;
  }
  await put(ENDPOINTS.pedidoEditar(id), pedido);
}

/** PUT /pedidos/{id}/finalizar: marca o pedido como PAGO. */
export async function finalizarPedido(id: number): Promise<void> {
  if (USAR_DADOS_LOCAIS) {
    await finalizarPedidoLocal(id);
    return;
  }
  await put(ENDPOINTS.pedidoFinalizar(id));
}

/** PUT /pedidos/{id}/devolucao: devolve os itens de aluguel ainda não devolvidos. */
export async function devolverPedido(id: number): Promise<void> {
  if (USAR_DADOS_LOCAIS) {
    await devolverPedidoLocal(id);
    return;
  }
  await put(ENDPOINTS.pedidoDevolucao(id));
}

/** DELETE /pedidos/{id}: só pendente e não vencido; o pedido some da listagem. */
export async function excluirPedido(id: number): Promise<void> {
  if (USAR_DADOS_LOCAIS) {
    await excluirPedidoLocal(id);
    return;
  }
  await del(ENDPOINTS.pedido(id));
}

/** Resultado de uma decisão: quem decidiu (o dono do usuário informado) e o total do pedido depois. */
export interface ResultadoDecisao {
  nomeColaborador: string;
  valorTotal: number;
}

/**
 * PUT /pedidos/{id}/desconto { statusAprovacaoDesconto }, com usuário e senha de um GERENTE (HTTP Basic).
 * Quem decidiu é o dono do usuário: o back grava ele em colaboradorDesconto. 401 = usuário/senha errados,
 * 403 = não é gerente.
 */
export async function resolverDesconto(pedidoId: number, decisao: Decisao, credencial: Credencial): Promise<ResultadoDecisao> {
  if (USAR_DADOS_LOCAIS) return resolverDescontoLocal(pedidoId, decisao, credencial);
  const r = await put<ResolverBackResponse>(ENDPOINTS.pedidoDesconto(pedidoId), { statusAprovacaoDesconto: decisao }, credencial);
  return { nomeColaborador: r.nomeColaborador, valorTotal: Number(r.valorTotal) };
}

/**
 * PUT /pedidos/{id}/credito { statusAprovacaoCredito }, com usuário e senha de alguém do FINANCEIRO.
 * Aprovado: o pedido segue e o limite disponível do cliente vai a 0. Reprovado: o pedido vira REJEITADO
 * e os produtos voltam ao estoque.
 */
export async function resolverCredito(pedidoId: number, decisao: Decisao, credencial: Credencial): Promise<ResultadoDecisao> {
  if (USAR_DADOS_LOCAIS) return resolverCreditoLocal(pedidoId, decisao, credencial);
  const r = await put<ResolverBackResponse>(ENDPOINTS.pedidoCredito(pedidoId), { statusAprovacaoCredito: decisao }, credencial);
  return { nomeColaborador: r.nomeColaborador, valorTotal: Number(r.valorTotal) };
}
