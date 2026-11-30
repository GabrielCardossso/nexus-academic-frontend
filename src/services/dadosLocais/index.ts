/**
 * ============================================================
 *  DADOS LOCAIS — o back-end "de mentira" no localStorage
 * ============================================================
 * Reproduz o back (repo LionT750/Nexus, branch main, commit 0e59624): mesmas regras, validações, mensagens
 * de erro e status HTTP (401/403 no login das decisões). As diferenças: devolve também os cadastros
 * desativados (para poder reativar) e segue a regra pretendida onde o back tem bug (ver o topo de pedidos.ts).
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
