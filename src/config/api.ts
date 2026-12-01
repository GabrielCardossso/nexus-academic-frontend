/**
 * ============================================================
 *  CONFIGURAÇÃO DOS ENDPOINTS — É AQUI QUE VOCÊ MEXE
 * ============================================================
 *
 * URL base do back-end: vem do arquivo ".env" (VITE_API_URL).
 * Sem VITE_API_URL, as chamadas vão para o próprio endereço do front ("/api/v1/..."), e no
 * "npm run dev" o Vite repassa para o back (proxy em vite.config.ts). Com VITE_API_URL, o front chama
 * o back direto: o back libera CORS só para http://localhost:5173.
 */
export const API_BASE_URL: string = import.meta.env.VITE_API_URL ?? '';

/**
 * Caminhos dos endpoints, iguais aos do back (repo LionT750/Nexus, branch main).
 * O back usa context-path "/api/v1" (application.yml), por isso o prefixo.
 * Swagger: http://localhost:8080/api/v1/swagger-ui/index.html
 */
const PREFIXO = '/api/v1';

export const ENDPOINTS = {
  // Clientes (ClienteRestController)
  clientes: `${PREFIXO}/clientes`, // POST cadastra, GET lista
  cliente: (id: number) => `${PREFIXO}/clientes/${id}`, // DELETE
  clienteEditar: (id: number) => `${PREFIXO}/clientes/${id}/editar`, // PUT
  clienteReativar: (id: number) => `${PREFIXO}/clientes/${id}/reativar`, // PUT
  clientesDesativados: `${PREFIXO}/clientes/desativados`, // GET

  // Produtos (ProdutoRestController)
  produtos: `${PREFIXO}/produtos`, // POST cadastra, GET lista
  produto: (id: number) => `${PREFIXO}/produtos/${id}`, // DELETE
  produtoEditar: (id: number) => `${PREFIXO}/produtos/${id}/editar`, // PUT
  produtoAdicionarEstoque: `${PREFIXO}/produtos/adicionarEstoque`, // PUT
  produtosAlugados: `${PREFIXO}/produtos/listarAlugados`, // GET
  produtosDesativados: `${PREFIXO}/produtos/desativados`, // GET (os excluídos)
  produtoReativar: (id: number) => `${PREFIXO}/produtos/${id}/reativar`, // PUT

  // Colaboradores (ColaboradorRestController)
  colaboradores: `${PREFIXO}/colaboradores`, // POST cadastra, GET lista
  colaborador: (id: number) => `${PREFIXO}/colaboradores/${id}`, // DELETE
  colaboradorEditar: (id: number) => `${PREFIXO}/colaboradores/${id}/editar`, // PUT
  colaboradorReativar: (id: number) => `${PREFIXO}/colaboradores/${id}/reativar`, // PUT
  colaboradoresDesativados: `${PREFIXO}/colaboradores/desativados`, // GET

  // Pedidos (PedidoRestController)
  pedidos: `${PREFIXO}/pedidos`, // POST cria, GET lista
  pedido: (id: number) => `${PREFIXO}/pedidos/${id}`, // GET detalhe, DELETE exclui
  pedidoEditar: (id: number) => `${PREFIXO}/pedidos/${id}/editar`, // PUT
  pedidoDesconto: (id: number) => `${PREFIXO}/pedidos/${id}/desconto`, // PUT (aprovar/reprovar; login de GERENTE)
  pedidoCredito: (id: number) => `${PREFIXO}/pedidos/${id}/credito`, // PUT (aprovar/reprovar; login de FINANCEIRO)
  pedidoFinalizar: (id: number) => `${PREFIXO}/pedidos/${id}/finalizar`, // PUT (marca como pago)
  pedidoDevolucao: (id: number) => `${PREFIXO}/pedidos/${id}/devolucao`, // PUT (aluguel)
  pedidosVencidos: `${PREFIXO}/pedidos/vencidosEmAberto`, // GET
  pedidosSolicitacoesDesconto: `${PREFIXO}/pedidos/solicitacoesDescontoEmAberto`, // GET
  pedidosSolicitacoesCredito: `${PREFIXO}/pedidos/solicitacoesCreditoEmAberto`, // GET
  pedidosDoCliente: `${PREFIXO}/pedidos/cliente`, // GET ?idCliente= | ?cnpjCliente= | ?emailCliente=
};

/**
 * De onde vêm os dados. Escolha no arquivo ".env" (VITE_FONTE_DADOS), sem mexer no código:
 *  - "local" (padrão, ou sem a variável): salva/lê do localStorage do navegador (o "back" de mentira em
 *    services/dadosLocais). Não precisa de back nem de banco.
 *  - "back": usa o back-end real (API_BASE_URL + ENDPOINTS acima, pelo proxy do Vite).
 * Depois de mudar o .env, reinicie o "npm run dev" (o Vite só lê o .env ao subir).
 */
const FONTE_DADOS = String(import.meta.env.VITE_FONTE_DADOS ?? 'local').trim().toLowerCase();
if (FONTE_DADOS !== 'local' && FONTE_DADOS !== 'back') {
  console.warn(`VITE_FONTE_DADOS="${FONTE_DADOS}" não é "local" nem "back": usando os dados locais.`);
}
export const USAR_DADOS_LOCAIS = FONTE_DADOS !== 'back';

/**
 * Modo local: os colaboradores de exemplo usam a senha de VITE_SENHA_MOCK (.env), que não fica no código.
 * false = ela não foi configurada e eles ficam sem senha (as telas de decisão avisam).
 */
export const SENHA_MOCK_CONFIGURADA = !!import.meta.env.VITE_SENHA_MOCK;

/**
 * true  = na primeira vez (localStorage vazio) carrega os dados de exemplo.
 * Para recomeçar do zero: apague as chaves "nexus:*" no localStorage e recarregue a página.
 */
export const CARREGAR_MOCKS = true;
