/**
 * Pedidos nos dados locais, iguais ao PedidoService do back 5b42a8d (mesmas validações, mesma ordem e as
 * mesmas mensagens): criar, editar, listar, finalizar, devolver e excluir.
 * As travas que só o front tem ficam na tela (regras/pedido.ts e mensagens.ts), não aqui.
 * Os bugs do back que o front contornava (limite barrando à vista, 500 ao excluir à vista, edição sem
 * vencimento) foram corrigidos no 5b42a8d e no 72fd757; o que ainda falta está em "Ainda falta no back" no README.
 */
import {
  creditoParaPrazo,
  descontoNaCriacao,
  descontoNaEdicao,
  descontoPermitido,
  hojeAAAAMMDD,
  estaVencido,
  MSG_INADIMPLENTE_SEM_PRAZO,
  MSG_PRAZO_SEM_VENCIMENTO,
  subtotalDe,
  totalComDesconto,
  valorItem,
  valorReservado,
} from '../../regras';
import type {
  ClienteSalvo,
  ItemAlugado,
  ItemPedidoCriarRequest,
  Pedido,
  PedidoCriarRequest,
  PedidoEditarRequest,
} from '../../types';
import { arredondar } from '../../utils';
import {
  ativos,
  CHAVE_CLIENTES,
  CHAVE_COLABORADORES,
  CHAVE_PEDIDOS,
  CHAVE_PRODUTOS,
  falha,
  ler,
  proximoId,
  salvar,
  type ColaboradorSalvo,
  type ItemSalvo,
  type PedidoSalvo,
  type ProdutoSalvo,
} from './armazenamento';
import { cnpjValido } from './validacao';

// ---------------- Leitura ----------------

/** Junta o pedido com os dados atuais do cliente, dos colaboradores e dos produtos (como o JPA faz). */
function montar(p: PedidoSalvo, clientes: ClienteSalvo[], colaboradores: ColaboradorSalvo[], produtos: ProdutoSalvo[]): Pedido {
  const cliente = clientes.find((c) => c.id === p.clienteId);
  const colaboradorDesconto = colaboradores.find((c) => c.id === p.colaboradorDescontoId);
  const colaboradorCredito = colaboradores.find((c) => c.id === p.colaboradorCreditoId);
  return {
    id: p.id,
    descricao: p.descricao,
    valorTotal: p.valorTotal,
    dataCriacao: p.dataCriacao,
    dataVencimento: p.dataVencimento,
    dataAtualizacaoDesconto: p.dataAtualizacaoDesconto,
    statusPedido: p.statusPedido,
    statusAprovacaoDesconto: p.statusAprovacaoDesconto,
    modalidadePagamento: p.modalidadePagamento,
    descontoSolicitado: p.descontoSolicitado,
    descontoAutorizado: p.descontoAutorizado,
    clienteId: p.clienteId,
    clienteNome: cliente?.name ?? '(cliente removido)',
    clienteEmail: cliente?.email,
    clienteClassificacao: cliente?.categoria,
    colaboradorDescontoId: colaboradorDesconto?.id,
    colaboradorDescontoNome: colaboradorDesconto?.nome ?? null,
    statusAprovacaoCredito: p.statusAprovacaoCredito,
    valorCreditoSolicitado: p.valorCreditoSolicitado,
    dataAtualizacaoCredito: p.dataAtualizacaoCredito,
    colaboradorCreditoId: colaboradorCredito?.id,
    colaboradorCreditoNome: colaboradorCredito?.nome ?? null,
    itens: p.itens.map((i) => ({ ...i, nomeProduto: produtos.find((x) => x.id === i.produtoId)?.nome ?? '(produto)' })),
  };
}

/** GET /pedidos (excluídos não aparecem), já com o detalhe de cada um (como o GET /pedidos/{id}). */
export async function listarPedidosLocal(): Promise<Pedido[]> {
  const clientes = ler<ClienteSalvo>(CHAVE_CLIENTES);
  const colaboradores = ler<ColaboradorSalvo>(CHAVE_COLABORADORES);
  const produtos = ler<ProdutoSalvo>(CHAVE_PRODUTOS);
  return ativos(ler<PedidoSalvo>(CHAVE_PEDIDOS))
    .map((p) => montar(p, clientes, colaboradores, produtos))
    .sort((a, b) => b.id - a.id);
}

/**
 * GET /pedidos/cliente (PedidoService.listarPedidosDoCliente): pelo id, CNPJ ou e-mail do cliente.
 * Cliente que não existe dá erro, como no back.
 */
export async function listarPedidosDoClienteLocal(
  filtro: { idCliente: number } | { cnpjCliente: string } | { emailCliente: string },
): Promise<Pedido[]> {
  const clientes = ativos(ler<ClienteSalvo>(CHAVE_CLIENTES));
  let cliente: ClienteSalvo | undefined;
  if ('idCliente' in filtro) {
    cliente = clientes.find((c) => c.id === filtro.idCliente);
    if (!cliente) falha(`A operação não foi executada pois o cliente informado id: ${filtro.idCliente} não existe`, 404);
  } else if ('cnpjCliente' in filtro) {
    cliente = clientes.find((c) => c.cnpj === filtro.cnpjCliente);
    if (!cliente) falha(`A operação não foi executada pois o cliente informado CNPJ: ${filtro.cnpjCliente} não existe`, 404);
  } else {
    cliente = clientes.find((c) => c.email === filtro.emailCliente);
    if (!cliente) falha(`A operação não foi executada pois o cliente informado email: ${filtro.emailCliente} não existe`, 404);
  }
  return (await listarPedidosLocal()).filter((p) => p.clienteId === cliente!.id);
}

/** GET /produtos/listarAlugados (ProdutoService.listarAlugados): itens de aluguel dos pedidos não excluídos. */
export async function listarAlugadosLocal(): Promise<ItemAlugado[]> {
  const produtos = ler<ProdutoSalvo>(CHAVE_PRODUTOS);
  return ativos(ler<PedidoSalvo>(CHAVE_PEDIDOS)).flatMap((p) =>
    p.itens
      .filter((i) => i.isAluguel)
      .map((i) => ({
        nomeProduto: produtos.find((x) => x.id === i.produtoId)?.nome ?? '(produto)',
        quantidade: i.quantidade,
        dataVencimentoAluguel: i.dataVencimentoAluguel,
        dataDevolucao: i.dataDevolucao,
      })),
  );
}

// ---------------- Ajudantes (iguais aos métodos privados do PedidoService) ----------------

export const pedidoNaoExiste = (id: number): never =>
  falha(`A operação não foi executada pois o pedido de id: ${id} não existe`, 404);

/** validarSeClienteEhInadiplente: pedido PENDENTE do cliente com vencimento antes de hoje. */
export function clienteEhInadimplente(clienteId: number, pedidos: PedidoSalvo[]): boolean {
  const hoje = hojeAAAAMMDD();
  return ativos(pedidos).some(
    (p) => p.clienteId === clienteId && p.statusPedido === 'PENDENTE' && !!p.dataVencimento && p.dataVencimento < hoje,
  );
}

/** @Future do back: a data, se vier, precisa ser depois de hoje. */
function validarFutura(data: string | undefined | null, campo: string) {
  if (data && data <= hojeAAAAMMDD()) falha(`${campo}: deve ser uma data futura`, 400);
}

/** Validações do ItemPedidoCriarRequest (@NotNull, @Min(1), @Future). */
function validarItensRequest(itens: ItemPedidoCriarRequest[]) {
  for (const i of itens) {
    if (i.codigoIdProduto == null) falha('codigoIdProduto: não deve ser nulo', 400);
    if (!Number.isInteger(i.quantidade) || i.quantidade < 1) falha('quantidade: deve ser maior que ou igual à 1', 400);
    validarFutura(i.dataVencimentoAluguel, 'dataVencimentoAluguel');
  }
}

/** @DecimalMin/@DecimalMax do record e a DescontoSolicitadoNaoSuportadoException (só 0, 5, 10 ou 15%). */
function validarDesconto(d: number | undefined) {
  if (d === undefined) return;
  if (!Number.isFinite(d) || d < 0 || d > 0.15) falha('descontoSolicitado: deve ser de 0 a 0.15', 400);
  if (!descontoPermitido(d)) {
    falha(`O valor requisitado para desconto foi inválido. Solicitado : ${d} \nValores válidos: 0.0, 0.05, 0.10, 0.15`, 400);
  }
}

/** criarItemPedidos: confere os produtos, baixa o estoque e calcula o valor de cada item. */
function criarItens(req: ItemPedidoCriarRequest[], produtos: ProdutoSalvo[]): ItemSalvo[] {
  const ids = new Set(req.map((i) => i.codigoIdProduto));
  const encontrados = ativos(produtos).filter((p) => ids.has(p.id));
  if (encontrados.length !== ids.size) falha('Nao foram encontrados produtos para os codigos informados no pedido', 404);
  return req.map((i) => {
    const produto = encontrados.find((p) => p.id === i.codigoIdProduto)!;
    // Só produto DISPONIVEL entra em pedido (back 72fd757).
    if (produto.status !== 'DISPONIVEL') {
      falha(`O produto ${produto.nome} não está disponível para pedidos. Status atual: ${produto.status}`, 409);
    }
    if (produto.estoque - i.quantidade < 0) {
      falha(
        `A operação não foi executada pois o estoque disponível: ${produto.estoque} não é suficiente. Quantidade requisitada para baixa: ${i.quantidade}`,
        400,
      );
    }
    produto.estoque -= i.quantidade;
    if (i.isAluguel && !i.dataVencimentoAluguel) falha('Para alugueis, e necessario informar a data de vencimento do aluguel', 400);
    return {
      produtoId: produto.id,
      quantidade: i.quantidade,
      valorItem: valorItem(produto, i.quantidade, i.isAluguel),
      isAluguel: i.isAluguel,
      dataVencimentoAluguel: i.isAluguel ? i.dataVencimentoAluguel! : null,
      dataDevolucao: null,
    };
  });
}

/** devolverEstoqueItens: tudo volta ao estoque, menos aluguel já devolvido (já voltou antes). */
export function devolverEstoque(itens: ItemSalvo[], produtos: ProdutoSalvo[]) {
  for (const i of itens) {
    if (i.isAluguel && i.dataDevolucao) continue;
    const produto = produtos.find((p) => p.id === i.produtoId);
    if (produto) produto.estoque += i.quantidade;
  }
}

/** validarPedidoNumEstadoValido (o back não recusa mais por limite desde o 5b42a8d). */
function validarEstado(p: PedidoSalvo) {
  if (p.statusPedido !== 'PENDENTE' && p.statusAprovacaoDesconto === 'PENDENTE') {
    falha('O pedido nao pode ser concluido pois contem uma solicitacao de desconto pendente de autorizacao', 409);
  }
  if (p.statusPedido !== 'PENDENTE' && p.statusAprovacaoCredito === 'PENDENTE') {
    falha('O pedido nao pode ser concluido pois contem uma solicitacao de credito pendente de autorizacao', 409);
  }
  if ((p.statusAprovacaoDesconto === 'APROVADO' || p.statusAprovacaoDesconto === 'REPROVADO') && p.colaboradorDescontoId == null) {
    falha('O pedido nao pode ser concluido pois o desconto aprovado/reprovado nao possui um colaborador especificado', 409);
  }
  if ((p.statusAprovacaoCredito === 'APROVADO' || p.statusAprovacaoCredito === 'REPROVADO') && p.colaboradorCreditoId == null) {
    falha(
      'O pedido nao pode ser concluido pois a solicitacao de credito aprovada/reprovada nao possui um colaborador especificado',
      409,
    );
  }
}

/** Pedido a prazo: cabe no limite (reserva o total) ou vira solicitação de crédito para o Financeiro. */
function conferirLimite(pedido: PedidoSalvo, cliente: ClienteSalvo) {
  const credito = creditoParaPrazo(pedido.valorTotal, cliente.limiteCredito);
  pedido.statusAprovacaoCredito = credito.statusAprovacaoCredito;
  pedido.valorCreditoSolicitado = credito.valorCreditoSolicitado;
  pedido.colaboradorCreditoId = null;
  pedido.dataAtualizacaoCredito = null;
  cliente.limiteCredito = arredondar(cliente.limiteCredito - credito.reserva);
}

/** Grava tudo de uma vez (o @Transactional do back: se algo falhar antes, nada muda). */
function gravar(pedidos: PedidoSalvo[], clientes: ClienteSalvo[], produtos: ProdutoSalvo[]) {
  salvar(CHAVE_PEDIDOS, pedidos);
  salvar(CHAVE_CLIENTES, clientes);
  salvar(CHAVE_PRODUTOS, produtos);
}

/** Cópias para alterar à vontade e só salvar no fim. */
function carregarTudo() {
  return {
    pedidos: ler<PedidoSalvo>(CHAVE_PEDIDOS).map((p) => ({ ...p, itens: p.itens.map((i) => ({ ...i })) })),
    clientes: ler<ClienteSalvo>(CHAVE_CLIENTES).map((c) => ({ ...c })),
    produtos: ler<ProdutoSalvo>(CHAVE_PRODUTOS).map((p) => ({ ...p })),
  };
}

// ---------------- Ações ----------------

/** POST /pedidos (PedidoService.criar). */
export async function criarPedidoLocal(req: PedidoCriarRequest): Promise<{ id: number; valorTotal: number }> {
  const cnpj = (req.CNPJcliente ?? '').replace(/[^0-9a-z]/gi, '').toUpperCase();
  if (!cnpjValido(cnpj)) falha('CNPJcliente: CNPJ inválido', 400);
  if (req.descontoSolicitado == null) falha('descontoSolicitado: não deve ser nulo', 400);
  validarDesconto(req.descontoSolicitado);
  if (!req.itensPedido?.length) falha('itensPedido: não deve estar vazio', 400);
  if (!req.modalidadePagamento) falha('modalidadePagamento: não deve ser nulo', 400);
  validarItensRequest(req.itensPedido);
  validarFutura(req.dataVencimento, 'dataVencimento');

  const { pedidos, clientes, produtos } = carregarTudo();
  const cliente =
    ativos(clientes).find((c) => c.cnpj === cnpj) ??
    falha(`A operação não foi executada pois o cliente informado CNPJ: ${cnpj} não existe`, 404);
  const inadimplente = clienteEhInadimplente(cliente.id, pedidos);

  const itens = criarItens(req.itensPedido, produtos);
  const desconto = descontoNaCriacao(req.descontoSolicitado, cliente.categoria, inadimplente);
  const hoje = hojeAAAAMMDD();
  const pedido: PedidoSalvo = {
    id: proximoId(pedidos),
    descricao: req.descricao ?? null,
    valorTotal: totalComDesconto(subtotalDe(itens), desconto.descontoAutorizado),
    dataCriacao: hoje,
    dataVencimento: req.dataVencimento ?? null,
    dataAtualizacaoDesconto: desconto.atualizarData ? hoje : null,
    descontoSolicitado: desconto.descontoSolicitado,
    descontoAutorizado: desconto.descontoAutorizado,
    statusPedido: 'PENDENTE',
    statusAprovacaoDesconto: desconto.statusAprovacaoDesconto,
    modalidadePagamento: req.modalidadePagamento,
    clienteId: cliente.id,
    colaboradorDescontoId: null,
    statusAprovacaoCredito: 'NAO_SOLICITADO',
    valorCreditoSolicitado: null,
    dataAtualizacaoCredito: null,
    colaboradorCreditoId: null,
    itens,
  };

  if (pedido.modalidadePagamento === 'A_PRAZO') {
    if (inadimplente) falha(MSG_INADIMPLENTE_SEM_PRAZO, 403);
    if (!pedido.dataVencimento) falha(MSG_PRAZO_SEM_VENCIMENTO, 400);
    conferirLimite(pedido, cliente);
  }
  validarEstado(pedido);

  gravar([...pedidos, pedido], clientes, produtos);
  return { id: pedido.id, valorTotal: pedido.valorTotal };
}

/**
 * PUT /pedidos/{id}/editar (PedidoService.editarPedido). Só pedido PENDENTE e não vencido. O que não vier
 * no corpo continua igual. Os itens, se vierem, substituem todos e são recotados pelo preço atual.
 * O vencimento, se vier, vale para o a prazo (e é obrigatório para virar a prazo); indo para à vista, sai.
 */
export async function editarPedidoLocal(id: number, req: PedidoEditarRequest): Promise<Pedido> {
  validarDesconto(req.descontoSolicitado);
  validarFutura(req.dataVencimento, 'dataVencimento');
  if (req.itensPedido) validarItensRequest(req.itensPedido);

  const { pedidos, clientes, produtos } = carregarTudo();
  const pedido = ativos(pedidos).find((p) => p.id === id) ?? pedidoNaoExiste(id);
  if (pedido.statusPedido !== 'PENDENTE') falha('Esse pedido já foi pago e não pode mais ser editado', 403);
  if (estaVencido(pedido)) falha('O pedido não pode ser editado pois está vencido. Regularize o pagamento para poder editar', 403);

  const cliente = clientes.find((c) => c.id === pedido.clienteId)!;
  const eraAPrazo = pedido.modalidadePagamento === 'A_PRAZO';
  const reservaAnterior = valorReservado(pedido); // 0 com crédito pendente (nada estava reservado)
  const modalidade = req.modalidadePagamento ?? pedido.modalidadePagamento;

  const dataVencimento = req.dataVencimento ?? pedido.dataVencimento;
  if (modalidade === 'A_PRAZO' && !dataVencimento) falha(MSG_PRAZO_SEM_VENCIMENTO, 400);
  if (modalidade === 'A_PRAZO' && !eraAPrazo && clienteEhInadimplente(cliente.id, pedidos)) falha(MSG_INADIMPLENTE_SEM_PRAZO, 403);
  if (modalidade === 'A_PRAZO') pedido.dataVencimento = dataVencimento;
  if (modalidade === 'A_VISTA' && eraAPrazo) {
    pedido.dataVencimento = null;
    pedido.statusAprovacaoCredito = 'NAO_SOLICITADO';
    pedido.valorCreditoSolicitado = null;
    pedido.colaboradorCreditoId = null;
  }
  if (req.descricao != null) pedido.descricao = req.descricao;
  if (req.itensPedido) {
    if (req.itensPedido.length === 0) falha('O pedido precisa ter pelo menos um item', 400);
    devolverEstoque(pedido.itens, produtos);
    pedido.itens = criarItens(req.itensPedido, produtos);
  }
  pedido.modalidadePagamento = modalidade;

  const desconto = descontoNaEdicao(pedido, req.descontoSolicitado, cliente.categoria);
  pedido.descontoSolicitado = desconto.descontoSolicitado;
  pedido.descontoAutorizado = desconto.descontoAutorizado;
  pedido.statusAprovacaoDesconto = desconto.statusAprovacaoDesconto;
  if (desconto.limparColaborador) pedido.colaboradorDescontoId = null;
  if (desconto.atualizarData) pedido.dataAtualizacaoDesconto = hojeAAAAMMDD();

  pedido.valorTotal = totalComDesconto(subtotalDe(pedido.itens), pedido.descontoAutorizado);
  // O que o pedido segurava volta para o limite, e o limite é conferido de novo com o total novo: pode
  // virar (ou deixar de ser) uma solicitação de crédito. Crédito já aprovado não passa para o total novo.
  if (eraAPrazo) cliente.limiteCredito = arredondar(cliente.limiteCredito + reservaAnterior);
  if (modalidade === 'A_PRAZO') conferirLimite(pedido, cliente);
  validarEstado(pedido);

  gravar(pedidos, clientes, produtos);
  return montar(pedido, clientes, ler<ColaboradorSalvo>(CHAVE_COLABORADORES), produtos);
}

/**
 * PUT /pedidos/{id}/finalizar: marca como PAGO. No a prazo, o total volta para o limite do cliente (com
 * crédito aprovado, o limite termina maior do que era antes do pedido: é o que o back faz, em confirmação).
 */
export async function finalizarPedidoLocal(id: number): Promise<{ id: number; valorTotal: number }> {
  const { pedidos, clientes, produtos } = carregarTudo();
  const pedido = ativos(pedidos).find((p) => p.id === id) ?? pedidoNaoExiste(id);
  if (pedido.statusPedido !== 'PENDENTE') {
    falha(`O pedido nao pode ser finalizado pois nao esta pendente, status atual: ${pedido.statusPedido}`, 409);
  }
  const reservado = valorReservado(pedido);
  pedido.statusPedido = 'PAGO';
  validarEstado(pedido);
  const cliente = clientes.find((c) => c.id === pedido.clienteId)!;
  cliente.limiteCredito = arredondar(cliente.limiteCredito + reservado);
  gravar(pedidos, clientes, produtos);
  return { id, valorTotal: pedido.valorTotal };
}

/**
 * PUT /pedidos/{id}/devolucao: devolve todos os itens de aluguel ainda não devolvidos (em qualquer
 * status do pedido). O estoque volta e cada item ganha a data de devolução. O crédito não volta.
 */
export async function devolverPedidoLocal(id: number): Promise<{ id: number; itensDevolvidos: number }> {
  const { pedidos, clientes, produtos } = carregarTudo();
  const pedido = ativos(pedidos).find((p) => p.id === id) ?? pedidoNaoExiste(id);
  // Ao reprovar o crédito o estoque já voltou (e os aluguéis ficam marcados como devolvidos).
  if (pedido.statusPedido === 'REJEITADO') falha('O pedido foi rejeitado e o estoque dos alugueis ja foi devolvido', 409);
  const alugueis = pedido.itens.filter((i) => i.isAluguel);
  if (alugueis.length === 0) falha('O pedido nao possui itens de aluguel para devolver', 409);
  const paraDevolver = alugueis.filter((i) => !i.dataDevolucao);
  if (paraDevolver.length === 0) falha('Os alugueis deste pedido ja foram devolvidos', 409);
  devolverEstoque(paraDevolver, produtos);
  for (const i of paraDevolver) i.dataDevolucao = hojeAAAAMMDD();
  validarEstado(pedido);
  gravar(pedidos, clientes, produtos);
  return { id, itensDevolvidos: paraDevolver.length };
}

/**
 * DELETE /pedidos/{id}: só pedido PENDENTE e não vencido. O estoque volta e, no a prazo sem crédito
 * pendente, o total volta para o limite. É soft delete: o pedido some da listagem.
 */
export async function excluirPedidoLocal(id: number): Promise<{ id: number }> {
  const { pedidos, clientes, produtos } = carregarTudo();
  const pedido = ativos(pedidos).find((p) => p.id === id) ?? pedidoNaoExiste(id);
  if (pedido.statusPedido !== 'PENDENTE') {
    falha(`O pedido de id: ${id} não pode ser excluído pois não está pendente, status atual: ${pedido.statusPedido}`, 409);
  }
  if (pedido.dataVencimento && pedido.dataVencimento < hojeAAAAMMDD()) {
    falha('O pedido não pode ser deletado pois está vencido. Regularize o pagamento para poder deletar', 403);
  }
  devolverEstoque(pedido.itens, produtos);
  const cliente = clientes.find((c) => c.id === pedido.clienteId)!;
  cliente.limiteCredito = arredondar(cliente.limiteCredito + valorReservado(pedido));
  pedido.excluido = true;
  gravar(pedidos, clientes, produtos);
  return { id };
}

/** Usado pelas decisões de desconto e de crédito (descontos.ts e creditos.ts). */
export { carregarTudo, gravar, validarEstado };
