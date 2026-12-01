/**
 * ============================================================
 *  DADOS LOCAIS — o back-end "de mentira" no localStorage
 * ============================================================
 * Reproduz o back (repo LionT750/Nexus, branch main, commit 72fd757): mesmas regras, validações, mensagens
 * de erro e status HTTP (401/403 no login das decisões e das alterações de colaboradores). A listagem de
 * clientes e de colaboradores já traz os desativados juntos (no back, a tela junta GET /... e /desativados).
 * Diferença de propósito: sem VITE_SENHA_MOCK, enquanto nenhum gerente tiver senha, o cadastro de
 * colaborador não pede login (ver cadastrarColaboradorLocal).
 *
 *  - armazenamento.ts  chaves do localStorage, formato das "tabelas" e ajudantes comuns
 *  - validacao.ts      CNPJ e CPF
 *  - clientes.ts, produtos.ts, colaboradores.ts, pedidos.ts  um serviço por arquivo
 *  - descontos.ts, creditos.ts  decisões (gerente e financeiro), com o "login" de colaboradores.ts
 *  - mocks.ts          dados de exemplo (cadastros iguais aos mocks do back)
 */
export * from './clientes';
export * from './produtos';
export * from './colaboradores';
export * from './pedidos';
export * from './descontos';
export * from './creditos';
