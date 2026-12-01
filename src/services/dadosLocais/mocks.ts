/**
 * Dados de exemplo (mock) para testar a tela sem back-end, carregados uma única vez quando o
 * localStorage está vazio (ver armazenamento.ts).
 *
 * Clientes, colaboradores e produtos são os MESMOS do back 5b42a8d (entity/mock/*.java), com os mesmos ids
 * (ordem de inserção). Todos os colaboradores entram com a senha de VITE_SENHA_MOCK (.env), a padrão do seed do back. O back não tem
 * pedidos de exemplo; os daqui cobrem os cenários da tela:
 *  1. VIP à vista com os 5% automáticos (pode finalizar)
 *  2. VIP a prazo pedindo 10% (desconto aguardando o gerente; o limite reserva o total sem desconto)
 *  3. NORMAL à vista pedindo 5% (desconto aguardando o gerente)
 *  4. NORMAL a prazo, aluguel com 5% aprovado pelo gerente Marcos
 *  5. NORMAL a prazo VENCIDO e não pago → cliente inadimplente (só pode finalizar)
 *  6. o mesmo cliente comprando à vista depois: reprovado por inadimplência, sem desconto
 *  7. VIP a prazo já pago, com aluguel já devolvido
 *  8. VIP com aluguel pago e ainda não devolvido (pode devolver)
 *  9. NORMAL pago com desconto de 10% reprovado pelo gerente Rafael
 * 10. VIP pedindo 15% aprovado pelo Rafael, pendente
 * 11. NORMAL a prazo acima do limite → crédito aguardando o Financeiro, com 10% de desconto também pendente
 * 12. VIP sem limite a prazo com crédito aprovado pela Juliana (Financeiro): limite disponível em 0
 * 13. NORMAL sem limite a prazo com crédito reprovado pela Camila → pedido REJEITADO, produto de volta ao estoque
 * Estoque e limite de crédito já nascem coerentes com esses pedidos.
 */
import { hojeAAAAMMDD, subtotalDe, totalComDesconto, valorItem } from '../../regras';
import type {
  ClienteSalvo,
  ModalidadePagamento,
  StatusAprovacaoCredito,
  StatusAprovacaoDesconto,
  StatusPedido,
} from '../../types';
import { arredondar } from '../../utils';
import type { ColaboradorSalvo, ItemSalvo, PedidoSalvo, ProdutoSalvo } from './armazenamento';

const dia = hojeAAAAMMDD; // dia(-5) = 5 dias atrás, dia(10) = daqui a 10 dias

/** entity/mock/ClienteMock.java */
const CLIENTES: ClienteSalvo[] = [
  { id: 1, name: 'Escritorio Contabil Horizonte Ltda', cnpj: '88447294000145', telefone: '(48) 3622-1001', email: 'compras@horizontecontabil.com.br', limiteCredito: 50000, categoria: 'VIP' },
  { id: 2, name: 'Advocacia Sul Associados', cnpj: '05576169000108', telefone: '(48) 3622-2002', email: 'financeiro@suladvocacia.com.br', limiteCredito: 20000, categoria: 'VIP' },
  { id: 3, name: 'Silva Consultoria ME', cnpj: '87168976000156', telefone: '(48) 99911-3003', email: 'contato@silvaconsultoria.com.br', limiteCredito: 8000, categoria: 'NORMAL' },
  { id: 4, name: 'Papelaria Bom Preco Ltda', cnpj: '84697880000197', telefone: '(48) 99922-4004', email: 'adm@bomprecopapelaria.com.br', limiteCredito: 1500, categoria: 'NORMAL' },
  { id: 5, name: 'Ze Design Grafico ME', cnpj: '93208196000195', telefone: '(48) 99933-5005', email: 'ze@zedesign.com.br', limiteCredito: 0, categoria: 'NORMAL' },
  { id: 6, name: 'Tubarao Locadora de Equipamentos', cnpj: '72731778000181', telefone: '(48) 3622-6006', email: 'eventos@tubaraoequipamentos.com.br', limiteCredito: 0, categoria: 'VIP' },
];

/**
 * entity/mock/ColaboradorMock.java. A senha dos colaboradores de exemplo vem do .env (VITE_SENHA_MOCK, a mesma
 * senha padrão do seed do back) e não fica escrita no código. Sem ela, eles ficam sem senha e as decisões no
 * modo local só funcionam com um colaborador cadastrado pela tela.
 */
export const SENHA_MOCK: string = import.meta.env.VITE_SENHA_MOCK ?? '';
const SENHA_PADRAO = SENHA_MOCK;
const COLABORADORES: ColaboradorSalvo[] = [
  { id: 1, nome: 'Marcos Antunes', cpf: '15881399803', email: 'marcos.antunes@nexus.com', username: 'marcos.antunes', password: SENHA_PADRAO, setor: 'GERENTE' },
  { id: 2, nome: 'Juliana Prado', cpf: '69879730917', email: 'juliana.prado@nexus.com', username: 'juliana.prado', password: SENHA_PADRAO, setor: 'FINANCEIRO' },
  { id: 3, nome: 'Rafael Menezes', cpf: '11417075350', email: 'rafael.menezes@nexus.com', username: 'rafael.menezes', password: SENHA_PADRAO, setor: 'GERENTE' },
  { id: 4, nome: 'Camila Duarte', cpf: '64556815177', email: 'camila.duarte@nexus.com', username: 'camila.duarte', password: SENHA_PADRAO, setor: 'FINANCEIRO' },
];

/** entity/mock/ProdutoMock.java (o 10 está DESATIVADO no status, mas não excluído: aparece na lista). */
const PRODUTOS: ProdutoSalvo[] = [
  { id: 1, nome: 'Notebook Dell Latitude 14', descricao: 'Notebook corporativo i5 com 16GB de RAM', estoque: 25, precoVenda: 3890, precoAluguel: 145, status: 'DISPONIVEL' },
  { id: 2, nome: 'Monitor LG 24', descricao: 'Monitor IPS Full HD 24 polegadas', estoque: 60, precoVenda: 720, precoAluguel: 35, status: 'DISPONIVEL' },
  { id: 3, nome: 'Impressora Multifuncional HP', descricao: 'Impressora laser colorida com scanner', estoque: 8, precoVenda: 3250, precoAluguel: 180, status: 'DISPONIVEL' },
  { id: 4, nome: 'Teclado Mecanico Logitech', descricao: 'Teclado ABNT2 com iluminacao', estoque: 15, precoVenda: 529.9, precoAluguel: 60, status: 'DISPONIVEL' },
  { id: 5, nome: 'Projetor Epson PowerLite', descricao: 'Projetor Full HD 3500 lumens', estoque: 4, precoVenda: 5890, precoAluguel: 320, status: 'DISPONIVEL' },
  { id: 6, nome: 'Nobreak APC 1500VA', descricao: 'Nobreak senoidal 1500VA', estoque: 3, precoVenda: 1890, precoAluguel: 90, status: 'DISPONIVEL' },
  { id: 7, nome: 'Webcam Logitech C920', descricao: 'Webcam Full HD 1080p', estoque: 12, precoVenda: 590, precoAluguel: 25, status: 'DISPONIVEL' },
  { id: 8, nome: 'Headset Jabra Evolve 40', descricao: 'Headset com cancelamento de ruido', estoque: 0, precoVenda: 780, precoAluguel: 40, status: 'INDISPONIVEL' },
  { id: 9, nome: 'Dock Station USB-C', descricao: 'Dock station 12 em 1', estoque: 1, precoVenda: 950, precoAluguel: 55, status: 'DISPONIVEL' },
  { id: 10, nome: 'Telefone IP (linha antiga)', descricao: 'Descontinuado', estoque: 2, precoVenda: 49.9, precoAluguel: 5, status: 'DESATIVADO' },
];

interface ItemMock {
  produtoId: number;
  quantidade: number;
  aluguelAte?: number; // dias a partir de hoje (aluguel)
  devolvidoHa?: number; // dias atrás (aluguel já devolvido)
}

interface PedidoMock {
  clienteId: number;
  criadoHa: number; // dias atrás
  modalidade: ModalidadePagamento;
  venceEm?: number; // dias a partir de hoje (negativo = já venceu)
  itens: ItemMock[];
  solicitado: number;
  autorizado: number;
  statusDesconto: StatusAprovacaoDesconto;
  colaboradorId?: number; // gerente que decidiu o desconto
  /** Solicitação de crédito (só a prazo acima do limite). Ausente = não solicitado. */
  credito?: Exclude<StatusAprovacaoCredito, 'NAO_SOLICITADO'>;
  colaboradorCreditoId?: number; // financeiro que decidiu o crédito
  status: StatusPedido;
  descricao?: string;
}

const PEDIDOS: PedidoMock[] = [
  { clienteId: 1, criadoHa: 1, modalidade: 'A_VISTA', itens: [{ produtoId: 1, quantidade: 2 }, { produtoId: 4, quantidade: 1 }], solicitado: 0, autorizado: 0.05, statusDesconto: 'APROVADO_AUTOMATICAMENTE', status: 'PENDENTE', descricao: 'Notebooks para a equipe nova' },
  { clienteId: 2, criadoHa: 2, modalidade: 'A_PRAZO', venceEm: 25, itens: [{ produtoId: 2, quantidade: 10 }], solicitado: 0.1, autorizado: 0, statusDesconto: 'PENDENTE', status: 'PENDENTE' },
  { clienteId: 3, criadoHa: 1, modalidade: 'A_VISTA', itens: [{ produtoId: 7, quantidade: 1 }], solicitado: 0.05, autorizado: 0, statusDesconto: 'PENDENTE', status: 'PENDENTE' },
  { clienteId: 3, criadoHa: 5, modalidade: 'A_PRAZO', venceEm: 20, itens: [{ produtoId: 3, quantidade: 2, aluguelAte: 15 }], solicitado: 0.05, autorizado: 0.05, statusDesconto: 'APROVADO', colaboradorId: 1, status: 'PENDENTE', descricao: 'Aluguel das impressoras do escritório' },
  { clienteId: 4, criadoHa: 40, modalidade: 'A_PRAZO', venceEm: -5, itens: [{ produtoId: 7, quantidade: 1 }], solicitado: 0, autorizado: 0, statusDesconto: 'NAO_SOLICITADO', status: 'PENDENTE' },
  { clienteId: 4, criadoHa: 2, modalidade: 'A_VISTA', itens: [{ produtoId: 1, quantidade: 1 }], solicitado: 0.05, autorizado: 0, statusDesconto: 'REPROVADO_INADIPLENCIA', status: 'PENDENTE' },
  { clienteId: 1, criadoHa: 30, modalidade: 'A_PRAZO', venceEm: -1, itens: [{ produtoId: 5, quantidade: 1, aluguelAte: -10, devolvidoHa: 12 }, { produtoId: 2, quantidade: 4 }], solicitado: 0, autorizado: 0.05, statusDesconto: 'APROVADO_AUTOMATICAMENTE', status: 'PAGO' },
  { clienteId: 2, criadoHa: 7, modalidade: 'A_VISTA', itens: [{ produtoId: 6, quantidade: 1, aluguelAte: 7 }], solicitado: 0, autorizado: 0.05, statusDesconto: 'APROVADO_AUTOMATICAMENTE', status: 'PAGO' },
  { clienteId: 5, criadoHa: 10, modalidade: 'A_VISTA', itens: [{ produtoId: 9, quantidade: 1 }], solicitado: 0.1, autorizado: 0, statusDesconto: 'REPROVADO', colaboradorId: 3, status: 'PAGO' },
  { clienteId: 6, criadoHa: 0, modalidade: 'A_VISTA', itens: [{ produtoId: 4, quantidade: 2, aluguelAte: 30 }], solicitado: 0.15, autorizado: 0.15, statusDesconto: 'APROVADO', colaboradorId: 3, status: 'PENDENTE', descricao: 'Evento de fim de ano' },
  { clienteId: 3, criadoHa: 0, modalidade: 'A_PRAZO', venceEm: 30, itens: [{ produtoId: 3, quantidade: 3 }], solicitado: 0.1, autorizado: 0, statusDesconto: 'PENDENTE', credito: 'PENDENTE', status: 'PENDENTE', descricao: 'Impressoras para a filial' },
  { clienteId: 6, criadoHa: 3, modalidade: 'A_PRAZO', venceEm: 27, itens: [{ produtoId: 2, quantidade: 2 }], solicitado: 0, autorizado: 0.05, statusDesconto: 'APROVADO_AUTOMATICAMENTE', credito: 'APROVADO', colaboradorCreditoId: 2, status: 'PENDENTE' },
  { clienteId: 5, criadoHa: 4, modalidade: 'A_PRAZO', venceEm: 26, itens: [{ produtoId: 1, quantidade: 1 }], solicitado: 0, autorizado: 0, statusDesconto: 'NAO_SOLICITADO', credito: 'REPROVADO', colaboradorCreditoId: 4, status: 'REJEITADO' },
];

/** Só os cadastros, como o back sobe (sem pedidos). Usado para comparar o front com o back. */
export function cadastrosDoBack() {
  return {
    clientes: CLIENTES.map((c) => ({ ...c })),
    produtos: PRODUTOS.map((p) => ({ ...p })),
    colaboradores: COLABORADORES.map((c) => ({ ...c })),
  };
}

export function gerarMocks() {
  const clientes = CLIENTES.map((c) => ({ ...c }));
  const produtos = PRODUTOS.map((p) => ({ ...p }));

  const pedidos: PedidoSalvo[] = PEDIDOS.map((m, i) => {
    const itens: ItemSalvo[] = m.itens.map((it) => {
      const produto = produtos.find((p) => p.id === it.produtoId)!;
      const isAluguel = it.aluguelAte !== undefined;
      const devolvido = it.devolvidoHa !== undefined;
      // O que está com o cliente sai do estoque. Pedido rejeitado já devolveu tudo ao estoque.
      if (!devolvido && m.status !== 'REJEITADO') produto.estoque -= it.quantidade;
      return {
        produtoId: it.produtoId,
        quantidade: it.quantidade,
        valorItem: valorItem(produto, it.quantidade, isAluguel),
        isAluguel,
        dataVencimentoAluguel: isAluguel ? dia(it.aluguelAte!) : null,
        dataDevolucao: devolvido ? dia(-it.devolvidoHa!) : null,
      };
    });
    const valorTotal = totalComDesconto(subtotalDe(itens), m.autorizado);
    const cliente = clientes.find((c) => c.id === m.clienteId)!;
    // Crédito: o quanto passava do limite quando foi pedido. A prazo pendente sem crédito aguardando segura o
    // total no limite; com crédito aprovado, o limite disponível vai a 0.
    const valorCreditoSolicitado = m.credito ? arredondar(valorTotal - cliente.limiteCredito) : null;
    if (m.modalidade === 'A_PRAZO' && m.status === 'PENDENTE' && m.credito !== 'PENDENTE') {
      cliente.limiteCredito = arredondar(Math.max(cliente.limiteCredito, valorTotal) - valorTotal);
    }
    const decidido = m.statusDesconto !== 'NAO_SOLICITADO' && m.statusDesconto !== 'PENDENTE';
    return {
      id: i + 1,
      descricao: m.descricao ?? null,
      valorTotal,
      dataCriacao: dia(-m.criadoHa),
      dataVencimento: m.venceEm !== undefined ? dia(m.venceEm) : null,
      dataAtualizacaoDesconto: decidido && m.statusDesconto !== 'REPROVADO_INADIPLENCIA' ? dia(-m.criadoHa) : null,
      descontoSolicitado: m.solicitado,
      descontoAutorizado: m.autorizado,
      statusPedido: m.status,
      statusAprovacaoDesconto: m.statusDesconto,
      modalidadePagamento: m.modalidade,
      clienteId: m.clienteId,
      colaboradorDescontoId: m.colaboradorId ?? null,
      statusAprovacaoCredito: m.credito ?? 'NAO_SOLICITADO',
      valorCreditoSolicitado,
      dataAtualizacaoCredito: m.credito && m.credito !== 'PENDENTE' ? dia(-m.criadoHa) : null,
      colaboradorCreditoId: m.colaboradorCreditoId ?? null,
      itens,
    };
  });

  return { clientes, produtos, colaboradores: COLABORADORES.map((c) => ({ ...c })), pedidos };
}
