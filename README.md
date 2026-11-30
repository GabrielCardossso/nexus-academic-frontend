<img src="./.github/readme/header.svg" width="100%" alt="nexus-academic-frontend: Projeto acadêmico · SENAC" />

<img src="./.github/readme/sobre.svg" width="100%" alt="Sobre o projeto: Front-end do sistema Nexus, projeto acadêmico do SENAC: cadastros de clientes, produtos e colaboradores, pedidos de venda e aluguel e aprovação de descontos, consumindo uma API em Java / Spring Boot." />

<img src="./.github/readme/stack.svg" width="100%" alt="Stack: React 18, TypeScript, CSS, HTML, Vite, Node.js 18+, Java, Spring Boot" />

<img src="./.github/readme/funcionalidades.svg" width="100%" alt="Funcionalidades: Cadastros (Clientes Normal ou VIP, produtos e colaboradores: cadastra, edita e desativa/reativa, com CNPJ e CPF validados.); Pedidos de venda e aluguel (Cada item é venda ou aluguel; à vista ou a prazo com limite de crédito.); Aprovação de descontos (Solicitações pendentes e decididas, aprovadas ou reprovadas por um colaborador ativo.); Inadimplência calculada (Cliente com pedido pendente vencido fica inadimplente: sem a prazo e sem desconto.); Exclusão lógica (Excluir é soft delete, igual ao back: o registro sai da lista e continua no banco.); Modo local (Back-end &quot;de mentira&quot; no localStorage, com as mesmas regras e mensagens do back.)" />

<img src="./.github/readme/estrutura.svg" width="100%" alt="Estrutura de pastas: src/ (código da aplicação), telas/ (uma tela por item do menu), components/ (modal, aviso, seleção e pedidos), regras/ (regras de negócio (funções puras)), services/ (API real e dados locais), config/ (URL, endpoints e flags), types/ (tipos (DTOs) por assunto), public/icons/ (ícones do menu lateral), .env.example (modelo da URL do back-end), vite.config.ts (configuração do Vite)" />

<img src="./.github/readme/secao-01-sistema-e-equipe.svg" width="100%" alt="Sistema e equipe" />

Este repositório guarda **apenas a parte do front**. O sistema completo é dividido em três repositórios:

| Repositório | O que contém | Link |
|---|---|---|
| **nexus-academic-frontend** (este) | Interface web (React + TypeScript) | https://github.com/GabrielCardossso/nexus-academic-frontend |
| Back-end do Nexus | API (Java / Spring Boot), mantida por ([@LionT750](https://github.com/LionT750)) | https://github.com/LionT750/Nexus |
| Repositório do tech lead | Junta front + back para integração e testes | _adicionar link_ |

> Este projeto tem fins exclusivamente educacionais.

### Equipe

- Front-end: Gabriel ([@GabrielCardossso](https://github.com/GabrielCardossso))
- Back-end: Lucas ([@LionT750](https://github.com/LionT750))
- Tech lead: Rafael ([@confeyte](https://github.com/confeyte))
- QA: João ([@CoruJa1m](https://github.com/CoruJa1m))

<img src="./.github/readme/secao-02-como-rodar.svg" width="100%" alt="Como rodar" />

Pré-requisito: [Node.js](https://nodejs.org/) 18 ou superior.

```bash
# 1. Clonar o repositório
git clone https://github.com/GabrielCardossso/nexus-academic-frontend.git
cd nexus-academic-frontend

# 2. Instalar as dependências
npm install

# 3. Criar o arquivo de ambiente (veja "Configuração": dados locais ou back, e VITE_SENHA_MOCK)
cp .env.example .env

# 4. Rodar em modo de desenvolvimento
npm run dev
```

O front sobe em **http://localhost:5173**.

Outros comandos:

```bash
npm run build     # confere os tipos (tsc) e gera a versão de produção na pasta dist/
npm run preview   # serve localmente a versão gerada pelo build
```

<img src="./.github/readme/secao-03-configuracao.svg" width="100%" alt="Configuração" />

Tudo o que muda de uma máquina para outra fica no arquivo `.env`, que **não vai para o Git** (o modelo comentado é o `.env.example`). Depois de mudar o `.env`, **reinicie o `npm run dev`**: o Vite só lê o arquivo ao subir.

| Variável | Para que serve | Valor |
|---|---|---|
| `VITE_FONTE_DADOS` | De onde vêm os dados | `local` (padrão): dados de exemplo no navegador, sem back. `back`: back-end real. |
| `VITE_PROXY_BACK` | Endereço do back que o proxy do `npm run dev` usa | `http://localhost:8080` (padrão do back) |
| `VITE_API_URL` | Chamar o back direto, sem o proxy (ex.: build publicado) | vazio no desenvolvimento |
| `VITE_SENHA_MOCK` | Senha dos colaboradores de exemplo **no modo local** | a senha padrão do seed do back (ver "Onde ficam as senhas") |

No `npm run dev`, o front usa um **proxy**: chama `/api/v1/...` no próprio endereço e o Vite repassa para o `VITE_PROXY_BACK` (`vite.config.ts`). O CORS do back só libera a origem `http://localhost:5173`, então a porta do front é fixa e o proxy se apresenta ao back com essa origem; assim dá para abrir o front também pelo celular (`npm run dev -- --host` e o endereço "Network" que o Vite mostrar).

Para chamar o back direto (sem o proxy, por exemplo no build), defina `VITE_API_URL=http://endereco-do-back`. Aí o navegador fala direto com o back, e o endereço do front (como o de produção) precisa ser incluído no CORS (`SecurityConf`) do back.

O passo a passo completo para rodar com o back está em **"Rodar junto com o back-end"**, mais abaixo.

> Nunca suba o `.env` para o repositório. Ele já está no `.gitignore`.

### Endpoints usados

Todos os endpoints do back (repo `LionT750/Nexus`, branch `main`, commit `0e59624`) estão ligados. O prefixo é **`/api/v1`** (context-path no `application.yml`), e os caminhos ficam em `src/config/api.ts`. Swagger: `http://localhost:8080/api/v1/swagger-ui/index.html`.

| Ação | Método | Caminho |
|---|---|---|
| Cadastrar / listar clientes | `POST` / `GET` | `/clientes` |
| Editar cliente | `PUT` | `/clientes/{id}/editar` |
| Desativar / reativar cliente | `DELETE` / `PUT` | `/clientes/{id}` · `/clientes/{id}/reativar` |
| Cadastrar / listar produtos | `POST` / `GET` | `/produtos` |
| Editar produto | `PUT` | `/produtos/{id}/editar` |
| Repor estoque | `PUT` | `/produtos/adicionarEstoque` |
| Excluir produto | `DELETE` | `/produtos/{id}` |
| Cadastrar / listar colaboradores | `POST` / `GET` | `/colaboradores` |
| Editar colaborador | `PUT` | `/colaboradores/{id}/editar` |
| Desativar / reativar colaborador | `DELETE` / `PUT` | `/colaboradores/{id}` · `/colaboradores/{id}/reativar` |
| Criar / listar pedidos | `POST` / `GET` | `/pedidos` |
| Detalhe / excluir pedido | `GET` / `DELETE` | `/pedidos/{id}` |
| Editar pedido | `PUT` | `/pedidos/{id}/editar` |
| Aprovar / reprovar desconto (login de **gerente**) | `PUT` | `/pedidos/{id}/desconto` |
| Aprovar / reprovar crédito (login do **financeiro**) | `PUT` | `/pedidos/{id}/credito` |
| Finalizar (registrar pagamento) | `PUT` | `/pedidos/{id}/finalizar` |
| Devolver aluguel | `PUT` | `/pedidos/{id}/devolucao` |
| Pedidos vencidos (inadimplência) | `GET` | `/pedidos/vencidosEmAberto` |
| Solicitações de desconto pendentes | `GET` | `/pedidos/solicitacoesDescontoEmAberto` |
| Solicitações de crédito pendentes | `GET` | `/pedidos/solicitacoesCreditoEmAberto` |
| Pedidos de um cliente | `GET` | `/pedidos/cliente?idCliente=` (ou `cnpjCliente=`, `emailCliente=`) |
| Itens alugados | `GET` | `/produtos/listarAlugados` |

`listarPedidosDoCliente` e `listarProdutosAlugados` estão prontas em `services/api`, mas nenhuma tela usa ainda.

O front usa alguns nomes próprios por dentro (`categoria`, `limiteCredito`, `nome` do colaborador), e os arquivos de `src/services/api/` convertem para os nomes do back ao enviar e receber. Pedido e desconto usam exatamente os nomes e os enums do back:

```json
// POST /api/v1/pedidos (o cliente vai pelo CNPJ; desconto em fração: 0.10 = 10%)
{
  "CNPJcliente": "88447294000145",
  "descontoSolicitado": 0.12,
  "modalidadePagamento": "A_PRAZO",
  "dataVencimento": "2026-12-20",
  "descricao": "Obra do centro",
  "itensPedido": [
    { "codigoIdProduto": 1, "quantidade": 2, "isAluguel": false },
    { "codigoIdProduto": 3, "quantidade": 1, "isAluguel": true, "dataVencimentoAluguel": "2026-12-05" }
  ]
}

// PUT /api/v1/pedidos/{id}/desconto  (cabeçalho Authorization: Basic, usuário e senha de um GERENTE)
{ "statusAprovacaoDesconto": "APROVADO" }

// PUT /api/v1/pedidos/{id}/credito  (cabeçalho Authorization: Basic, usuário e senha de alguém do FINANCEIRO)
{ "statusAprovacaoCredito": "REPROVADO" }

// POST /api/v1/colaboradores
{ "name": "Maria Souza", "cpf": "52998224725", "email": "maria@nexus.com", "username": "maria.souza", "password": "...", "tipoColaborador": "FINANCEIRO" }
```

Os erros do back vêm no formato `ProblemDetail` do Spring (`detail`, `errors` e, em enum inválido, `allowedValues`), e o front mostra essas mensagens no aviso.

<img src="./.github/readme/secao-04-telas.svg" width="100%" alt="Telas" />

Aplicação com **menu lateral** (que pode ser recolhido para mostrar só os ícones) e seis telas.

Em **Clientes**, **Produtos**, **Pedidos** e **Colaboradores**, a lista ocupa a tela e carrega sozinha. Não há busca nem filtro: o back-end ainda não oferece isso. O botão **+ Novo** no topo abre o formulário num **popup**, que fecha com Esc, com o "×" ou clicando fora. Mensagens de sucesso e erro aparecem num aviso no canto da tela. As caixas de seleção são um componente próprio (`Selecao`), que funciona por teclado (setas, Enter, Esc e a letra inicial da opção).

| Grupo | Tela | O que faz |
|---|---|---|
| Cadastros | **Clientes** | Cadastra, **edita**, **desativa** e **reativa** cliente (nome ou razão social, CNPJ, telefone, e-mail, categoria **Normal** ou **VIP** e limite de crédito) e mostra a situação (**em dia** ou **inadimplente**). |
| Cadastros | **Produtos** | Cadastra, **edita** (nome, descrição e preços), **repõe estoque** e **exclui** produto. O status (**Disponível**, **Indisponível**, **Desativado**) só aparece: o back não recebe status, e produto novo entra como **Disponível**. |
| Vendas | **Pedidos** | Monta o pedido (cliente, produtos, pagamento **à vista** ou **a prazo**, desconto e descrição). **Cada item** pode ser **venda** ou **aluguel**; no aluguel, informa até quando. Mostra a prévia com subtotal, desconto e total calculados com as regras do back. Permite **finalizar** (registrar o pagamento), **editar** e **excluir** pedido pendente e **devolver** aluguel. A prazo acima do limite vira **solicitação de crédito** para o Financeiro (o formulário avisa antes de enviar). |
| Gestão | **Colaboradores** | Cadastra, **edita**, **desativa** e **reativa** colaborador (nome, **CPF**, e-mail, **setor**, **usuário** e **senha**), com quantas solicitações cada um decidiu. Na edição, senha em branco mantém a atual. |
| Gestão | **Descontos** | Solicitações de desconto em duas abas: **Pendentes**, com **Aprovar** e **Reprovar** e o total de cada caso, e **Decididas**. Ao decidir, pede **usuário e senha de um gerente**. O menu mostra quantas estão pendentes. |
| Gestão | **Financeiro** | Solicitações de **crédito** (pedido a prazo acima do limite do cliente): total, quanto passou do limite, limite disponível hoje e vencimento. **Aprovar** libera o pedido; **Reprovar** rejeita o pedido e devolve os produtos ao estoque. Ao decidir, pede **usuário e senha de alguém do Financeiro**. O menu mostra quantas estão pendentes. |

**Excluir é soft delete**, igual ao back: cliente, colaborador, produto e pedido excluídos **somem das listagens**, mas continuam no banco. O back tem **reativar** para cliente e colaborador, mas **não para produto**.

Os selos de status usam cores sólidas: verde para pago, em dia, disponível e aprovado; laranja para pendente e indisponível; vermelho para vencido, inadimplente e reprovado; roxo para VIP; cinza para os neutros.

<img src="./.github/readme/secao-05-regras-de-negocio.svg" width="100%" alt="Regras de negócio" />

As regras são **as do back** (`PedidoService`, `ClienteService`, `ProdutoService` e `ColaboradorService`), escritas em funções puras na pasta `src/regras/` e usadas pela prévia na tela e pelos dados locais. A pasta `services/dadosLocais/` reproduz o back passo a passo, com as mesmas validações, a mesma ordem e as mesmas mensagens de erro.

### Pedido

- **Itens:** cada item é **venda** (preço de venda × quantidade) ou **aluguel** (preço de aluguel × quantidade). O aluguel exige a **data de devolução** (`dataVencimentoAluguel`, futura), e o valor **não muda com o tempo**. O estoque baixa quando o pedido é criado.
- **Pagamento:** **à vista** ou **a prazo** (não existe PIX no back). A prazo exige **data de vencimento** futura e reserva o total no **limite de crédito** do cliente. Se o total passar do limite disponível, o pedido **não é recusado**: vira uma **solicitação de crédito** (ver "Financeiro"). O total conta **sem** o desconto que ainda espera o gerente.
- **Status:** todo pedido nasce **Pendente** e vira **Pago** em **Finalizar** (vale para à vista e a prazo). Vira **Rejeitado** quando o Financeiro reprova o crédito: os produtos voltam ao estoque e ele não pode mais ser editado, excluído nem devolvido.
- **Finalizar:** só pedido pendente, sem desconto e sem crédito aguardando decisão. No a prazo, o valor reservado (o total) volta para o limite do cliente.
- **Total:** o back **grava** o total (soma dos itens × (1 − desconto autorizado), 2 casas). Ele é recalculado quando o pedido é editado ou o desconto é decidido.
- **Editar:** só pedido **pendente**. O cliente não muda. Dá para mudar descrição, pagamento, desconto e itens. O back muda **só o que vem no corpo**, então o front manda os itens só quando eles mudaram: quando vão, são **recotados pelo preço atual** (o formulário mostra o total antes e depois). O estoque e o limite reservados pelo pedido antigo voltam antes de valer o novo.
- **A prazo → à vista:** o vencimento **sai** do pedido, a solicitação de crédito (se houver) é cancelada e o valor reservado volta para o limite. O formulário avisa.
- **À vista → a prazo na edição:** **não dá**. O back não recebe vencimento na edição e o pedido à vista não tem nenhum (bug avisado ao Lucas). A opção fica desabilitada no formulário.
- **Editar um pedido a prazo** confere o limite de novo com o total novo: pode virar (ou deixar de ser) uma solicitação de crédito, e um crédito já aprovado não vale para um total maior.
- **Excluir:** só pedido **pendente** e **não vencido**. O estoque volta e, no a prazo, o valor reservado volta ao limite. O pedido some da lista.
- **Devolver aluguel:** devolve **todos os itens de aluguel ainda não devolvidos**, em qualquer status do pedido. O estoque volta e cada item ganha a data de devolução. O crédito não volta.

### Descontos

O desconto é **escolhido numa lista**, sem digitar: **5%, 10% ou 15%** (o cliente **Normal** não tem 15%). O botão **Limpar**, dentro da lista, volta para "sem desconto". Vai ao back como fração (0.10 = 10%). Regra nova de 2026-11-25: os dados locais só aceitam 0, 0.05, 0.10 ou 0.15, e o Lucas vai levar a mesma regra ao back.

| Cliente | Pedindo | Resultado |
|---|---|---|
| **Normal** | 0% | Sem desconto |
| **Normal** | 5% ou 10% | **Aguarda** um gerente. |
| **VIP** | 0% ou 5% | **5% aprovados na hora** (automático) |
| **VIP** | 10% ou 15% | **Aguarda** um gerente, e o pedido fica **sem desconto** até a decisão. Se reprovado, volta a **5%**. |
| **Inadimplente** | qualquer valor | O pedido é registrado como **reprovado por inadimplência**, sem desconto. |

- Decidido: aprovado vale o percentual solicitado; reprovado volta a 5% no VIP e fica sem desconto no Normal. No a prazo, o limite passa a segurar o total decidido no lugar do que estava reservado (o total só cai, então o limite nunca fica negativo).
- Só **gerente** decide desconto (ver "Login nas decisões").

### Financeiro (solicitação de crédito)

- Chega ao Financeiro todo pedido **a prazo** cujo total passou do **limite disponível** do cliente na hora de criar ou editar. O pedido guarda quanto passou (`valorCreditoSolicitado`) e, enquanto espera, **nada fica reservado** no limite e ele **não pode ser finalizado**.
- **Aprovar:** o pedido segue pendente e o limite disponível do cliente vai a **R$ 0,00** (o back cobre a diferença e reserva o total). Ao pagar, o total inteiro volta ao limite, então o limite do cliente **termina maior** do que era (ex.: 1.500 → 2.160). Em confirmação com o Lucas e o Rafael se é isso mesmo.
- **Reprovar:** o pedido vira **Rejeitado** e os produtos voltam ao estoque.
- Só quem é do **Financeiro** decide crédito.

### Login nas decisões

- O colaborador tem um **setor**: **Gerência** (`GERENTE`, decide descontos) ou **Financeiro** (`FINANCEIRO`, decide créditos). Um setor por pessoa.
- O back não tem tela de login nem sessão: as rotas de decisão exigem **usuário e senha (HTTP Basic) a cada chamada**. Por isso, ao clicar em **Aprovar** ou **Reprovar**, a tela abre um popup pedindo usuário e senha. Quem decide é o dono do usuário.
- Usuário ou senha errados (ou colaborador desativado) → "Usuário ou senha incorretos"; setor errado → "Este colaborador não é da Gerência/do Financeiro".
- Depois da primeira decisão que deu certo, a tela guarda a credencial **só na memória** (nada no localStorage) e mostra "Decidindo como Fulano · **Trocar colaborador**". Sair da tela ou recarregar a página esquece. Se a credencial deixar de valer (senha trocada, colaborador desativado ou mudou de setor), o popup volta com o motivo.
- Nos dados de exemplo, todos os colaboradores usam a senha de `VITE_SENHA_MOCK` no `.env` (a senha padrão do seed do back, em `entity/mock/ColaboradorMock.java`; veja o `.env.example`). Sem ela, os colaboradores de exemplo ficam sem senha e a tela avisa. Usuários: `marcos.antunes` e `rafael.menezes` (Gerência), `juliana.prado` e `camila.duarte` (Financeiro).
- As outras rotas (cadastros, pedidos) continuam abertas no back.
- Na edição, pedir **mais** do que o autorizado volta a **aguardar** decisão. Pedir **igual ou menos** mantém o desconto já decidido (por exemplo, aprovado 15% e agora pedindo 10%: continuam os 15%). É intencional, confirmado pelo Lucas: o cliente não se prejudica pedindo um desconto pior. O formulário avisa quando o desconto pedido é menor que o autorizado e quando um desconto aprovado vai continuar valendo depois de mudar os produtos.

### Cliente inadimplente

- **Inadimplente** é quem tem pelo menos um pedido **pendente com vencimento antes de hoje**, em qualquer modalidade. Não é um campo do cadastro. Ao finalizar os pedidos vencidos, ele volta a ficar em dia.
- Não pode criar pedido a prazo nem trocar um pedido para a prazo. Um pedido que já era a prazo continua a prazo.
- O pedido novo dele fica **sem desconto** (reprovado por inadimplência).
- Cliente com pedido pendente **não pode ser desativado**.

### Travas que só o front tem

Estas regras **não existem no back** hoje. O front mantém porque, sem elas, o cliente sai da inadimplência sem pagar ou recebe desconto indevido. Elas estão com o Lucas para decidir se viram regra no back ou se saem do front:

- Pedido **vencido** não pode ser **editado** (no back, trocar para à vista apaga o vencimento e tira o cliente da inadimplência sem pagar). Excluir vencido o back já recusa.
- Pedido **à vista** não vira a prazo na edição (o back não recebe o vencimento e responderia com erro).
- Pedido com **aluguel já devolvido** não muda os produtos (o back recriaria o item como não devolvido e baixaria o estoque de novo).
- Inadimplente editando um pedido a prazo **não pode aumentar o total**.
- Solicitação de desconto de cliente que **ficou inadimplente** depois de pedir só pode ser **reprovada**.
- Produto **Indisponível** ou **Desativado** não entra em pedido (o back só confere se existe e se tem estoque).
- No cadastro de colaborador, o **CPF** não pode repetir (o back só confere na edição). A tela confere com o CPF digitado com ou sem máscara.
- O **usuário** do colaborador não pode ter `:` (o login HTTP Basic separa usuário e senha pelo primeiro `:`, e ele nunca entraria).
- Pedido **Rejeitado** não mostra **Devolver aluguel** (o back já devolveu o estoque ao reprovar o crédito, mas não marca os itens como devolvidos; devolver de novo somaria o estoque duas vezes).
- Desconto só **0, 5, 10 ou 15%**, e o cliente **Normal** não pode pedir 15% (o back já recusa outros valores; o Normal pedindo 15% o back corta para 10%).

A regra antiga "reservar o limite com o desconto pendente" (pedido do Rafael, 2026-11-25) **saiu**: o back resolveu o pedido acima do limite com a solicitação de crédito.

Na edição de cliente, o limite de crédito só vai para o back se for alterado (o back mantém o que não vem no corpo).

<img src="./.github/readme/secao-06-dados-locais.svg" width="100%" alt="Dados locais" />

Com `VITE_FONTE_DADOS=local` no `.env` (ou sem a variável), tudo é salvo e lido do **localStorage** pela pasta `src/services/dadosLocais/`, que faz o papel do back-end com as mesmas regras e mensagens. Não precisa de back nem de banco. A diferença é que ela lista também os cadastros desativados, para poder reativar (o back não lista).

- Os dados ficam nas chaves `nexus:v12:clientes`, `nexus:v12:produtos`, `nexus:v12:pedidos` e `nexus:v12:colaboradores`. Para recomeçar do zero, abra **F12 > Application > Local Storage**, apague as chaves `nexus:*` e recarregue a página.
- **Dados de exemplo** (`CARREGAR_MOCKS = true`): os **mesmos** 6 clientes, 10 produtos e 4 colaboradores (com usuário, setor e a senha de `VITE_SENHA_MOCK`) dos mocks do back, mais 13 pedidos que cobrem os cenários da tela: VIP com 5% automático, VIP e Normal aguardando o gerente, desconto aprovado e reprovado, aluguel para devolver e já devolvido, pedido pago, a **Papelaria Bom Preco** inadimplente por um pedido a prazo vencido, um pedido da **Silva Consultoria** acima do limite **aguardando o Financeiro** (com desconto também pendente), um crédito **aprovado** (Tubarao) e um **reprovado** (Ze Design, pedido rejeitado). Estoque e limite de crédito já vêm coerentes com esses pedidos.
- Onde o back tem bug (ver "Ainda falta no back"), os dados locais seguem a **regra pretendida**, não o bug.

Para usar o back-end real, ponha `VITE_FONTE_DADOS=back` no `.env` (passo a passo logo abaixo).

<img src="./.github/readme/secao-07-integracao.svg" width="100%" alt="Integração com o back" />

### Rodar junto com o back-end

O back é o repositório do Lucas, [LionT750/Nexus](https://github.com/LionT750/Nexus) (Spring Boot, branch `main`). O front está alinhado com o commit `0e59624`.

**Pré-requisitos:** Node.js 18+, **JDK 21** (é a versão do `pom.xml` do back) e um banco: PostgreSQL instalado **ou** nada (opção H2, em memória).

**1. Baixar o back** (numa pasta ao lado do front):

```bash
git clone https://github.com/LionT750/Nexus.git nexus-backend
cd nexus-backend
```

**2. Escolher o banco**

- **Opção A: PostgreSQL** (o padrão do back). Crie um banco chamado `Nexus` no PostgreSQL local (porta 5432, usuário `postgres`). A senha do banco está em `src/main/resources/application.yml` do back: troque pela do seu PostgreSQL, sem commitar. Suba com:

  ```powershell
  .\mvnw.cmd spring-boot:run      # Windows (PowerShell)
  ./mvnw spring-boot:run          # Git Bash, Linux ou Mac
  ```

- **Opção B: H2 em memória** (sem instalar banco). Os mesmos dados, mas tudo some quando o back para:

  ```powershell
  # Windows (PowerShell): cada -D entre aspas, senão o PowerShell quebra o argumento no ponto
  .\mvnw.cmd spring-boot:run "-Dspring-boot.run.arguments=--spring.datasource.url=jdbc:h2:mem:nexus --spring.datasource.driver-class-name=org.h2.Driver --spring.datasource.username=sa --spring.datasource.password= --spring.jpa.database-platform=org.hibernate.dialect.H2Dialect"
  ```

  ```bash
  # Git Bash, Linux ou Mac
  ./mvnw spring-boot:run -Dspring-boot.run.arguments="--spring.datasource.url=jdbc:h2:mem:nexus --spring.datasource.driver-class-name=org.h2.Driver --spring.datasource.username=sa --spring.datasource.password= --spring.jpa.database-platform=org.hibernate.dialect.H2Dialect"
  ```

Nos dois casos o back sobe em **http://localhost:8080/api/v1** e, como o `application.yml` usa `ddl-auto: create`, **recria as tabelas e o seed a cada vez que sobe** (6 clientes, 10 produtos e 4 colaboradores; nenhum pedido). Confira no Swagger: `http://localhost:8080/api/v1/swagger-ui/index.html`.

> **JDK mais novo que o 21** (ex.: 27): o Lombok `1.18.42` do `pom.xml` não compila (erro com `EndPosTable`). Use o JDK 21 ou acrescente `"-Dlombok.version=1.18.48"` ao comando, sem mudar o `pom.xml`.
>
> **Porta 8080 ocupada:** suba em outra porta e use `VITE_PROXY_BACK=http://localhost:8099` no `.env` do front. Na opção A: `.\mvnw.cmd spring-boot:run "-Dspring-boot.run.arguments=--server.port=8099"`. Na opção B: acrescente ` --server.port=8099` no fim do texto do `-Dspring-boot.run.arguments`.

**3. Apontar o front para o back** (no `.env` do front):

```env
VITE_FONTE_DADOS=back
VITE_PROXY_BACK=http://localhost:8080
```

**4. Subir o front** (se já estava rodando, pare e suba de novo, por causa do `.env`):

```bash
npm run dev              # só no PC: http://localhost:5173
npm run dev -- --host    # também pelo celular, na mesma rede: http://IP-da-máquina:5173
```

**5. Conferir:** a tela Clientes mostra os 6 clientes do seed do back, e no F12 > Rede aparecem as chamadas `/api/v1/...` com status 200. Para testar Descontos e Financeiro, crie pedidos (o back não traz pedidos de exemplo) e decida com os usuários da tabela abaixo.

#### Onde ficam as senhas

| Senha | Onde é definida | Observação |
|---|---|---|
| Colaboradores de exemplo **no back** | `src/main/java/com/nexus/backend/entity/mock/ColaboradorMock.java` (back), a mesma para os 4 | Gravada criptografada (BCrypt) no banco quando o back sobe. Usuários: `marcos.antunes` e `rafael.menezes` (**Gerência**, decidem descontos), `juliana.prado` e `camila.duarte` (**Financeiro**, decidem créditos). |
| Colaboradores novos | Na tela **Colaboradores** do front (campo Senha) | Vai para o back no cadastro (`password`). Na edição, deixar em branco mantém a atual. |
| Banco do back | `src/main/resources/application.yml` (back) | Só na opção A (PostgreSQL). |
| Colaboradores de exemplo **no modo local** | `VITE_SENHA_MOCK` no `.env` do front | Use a mesma senha do `ColaboradorMock.java`, para o login ser igual nos dois modos. Não é usada com o back. |

A senha digitada para aprovar ou reprovar fica **só na memória da tela** (nunca no localStorage) e vai em cada decisão como HTTP Basic (ver "Login nas decisões").

#### De onde vêm os dados (como o front fala com o back)

```
tela (src/telas)
  └─ services/api/<entidade>.ts ── VITE_FONTE_DADOS=local ──> services/dadosLocais (localStorage)
                                └─ VITE_FONTE_DADOS=back ───> services/api/http.ts (fetch)
                                                                └─ /api/v1/... no próprio Vite
                                                                   └─ proxy (vite.config.ts) ──> VITE_PROXY_BACK (back)
```

- **`src/config/api.ts`:** a fonte dos dados (`USAR_DADOS_LOCAIS`, lida do `.env`), o endereço base (`API_BASE_URL`) e os caminhos de todos os endpoints (`ENDPOINTS`, iguais aos do back).
- **`src/services/api/`:** um arquivo por entidade (`clientes.ts`, `produtos.ts`, `colaboradores.ts`, `pedidos.ts`). Cada função decide entre dados locais e back, e converte os nomes do back (os tipos `*Back*`, iguais aos records Java) para os do front. Se o back mudar um nome de campo, é aqui que se ajusta.
- **`src/services/api/http.ts`:** o `fetch` em si (GET/POST/PUT/DELETE), a leitura dos erros do back (`ProblemDetail`) e o cabeçalho `Authorization` das decisões.
- **`vite.config.ts`:** a porta fixa 5173 e o proxy `/api/v1` para o `VITE_PROXY_BACK`.

#### Problemas comuns

| Sintoma | Causa provável |
|---|---|
| Tela com erro de conexão ou listas vazias | Back fora do ar ou `VITE_PROXY_BACK` com a porta errada |
| Continua mostrando os dados de exemplo | `VITE_FONTE_DADOS` não é `back`, ou o `npm run dev` não foi reiniciado depois de mudar o `.env` |
| 403 ao cadastrar, editar ou excluir | `VITE_API_URL` preenchido com o front aberto pelo IP ou pelo celular: sem o proxy, o CORS do back recusa (deixe `VITE_API_URL` vazio no desenvolvimento) |
| O celular não abre o front | Celular em outra rede, ou o Firewall do Windows bloqueando o Node.js (libere para redes privadas). Rede de empresa às vezes isola os aparelhos: teste no roteador de casa ou no hotspot do celular |
| "Usuário ou senha incorretos" / "não é do Financeiro" ao decidir | Senha errada, ou colaborador de outro setor (desconto = Gerência, crédito = Financeiro) |
| 409 ao criar pedido, 500 ao excluir pedido à vista | Bugs do back (ver "Ainda falta no back") |
| Back não compila (`EndPosTable`) | JDK mais novo que o 21 (ver o aviso do passo 2) |
| Dados sumiram | O back recria o banco a cada vez que sobe (`ddl-auto: create`); com H2, também ao parar |

**Conversão de campos e autenticação:** só as decisões de desconto (`PUT /pedidos/{id}/desconto`, Gerência) e crédito (`PUT /pedidos/{id}/credito`, Financeiro) exigem login (HTTP Basic). O resto das rotas é aberto no back.

### Ainda falta no back

O back devolve tudo o que as telas precisam (ids, CNPJ, status do produto, itens e descontos do pedido) e libera CORS para `http://localhost:5173`. Ainda faltam:

- Listagem dos **desativados** (para reativar pela tela com o back real) e rota de **reativar produto**.
- As regras de **editar e excluir pedido** (pedido vencido, vencimento, aluguel já devolvido) e a troca **a prazo → à vista**, que hoje mantém o vencimento antigo: o Lucas confirmou que vai ajustar. Até lá valem as travas do front (seção "Regras de negócio").
- Status **cancelado** para pedido lançado errado (o Lucas pretende criar; hoje a saída seria excluir).

**Bugs encontrados no back `0e59624`** (todos reproduzidos com o back rodando em 2026-11-30, menos o 9, que só dá para ver no código porque a API não cria pedido já vencido):

1. **Criar pedido recusa sem motivo** (409 "rejeitado por limite"): o `validarPedidoNumEstadoValido` roda depois de reservar o limite e vale até para à vista. Cliente sem limite não compra nem à vista, e a prazo só passa se o total for até metade do limite.
2. **Excluir pedido à vista dá 500** (`LocalDate.now().isAfter(null)`).
3. **À vista → a prazo na edição é impossível**: o `PedidoEditarRequest` perdeu o `dataVencimento`.
4. **CPF repetido** é aceito no cadastro de colaborador (só a edição confere) e a senha aceita 1 caractere.
5. **Crédito aprovado aumenta o limite** do cliente de vez quando o pedido sai do limite: ao pagar (1.500 → 2.160), mas também ao **excluir**, **editar para à vista** ou **reduzir** o pedido, sem pagamento nenhum. Na aprovação o back só tira do limite o que havia; na saída devolve o total. Pode ser de propósito ("aprovar = aumentar o limite"): em confirmação com o Rafael. Os dados locais fazem igual ao back até a resposta, e a tela avisa ao finalizar e ao excluir.
6. **Cadastro e edição de colaborador sem login**: qualquer um cria um gerente e aprova desconto com ele.
7. **Aprovar desconto com crédito pendente** sobe o limite do cliente sem nada reservado (0 → 64), e o `valorCreditoSolicitado` não acompanha o total novo.
8. **Devolver aluguel de pedido rejeitado** devolve o estoque de novo (projetor: 4 → 6).
9. **Pedido a prazo vencido trocado para à vista** perde o vencimento e o cliente sai da inadimplência sem pagar (lido no código; no front a edição de vencido está travada).
10. O detalhe do pedido não traz as **datas** das decisões (`dataAtualizacaoDesconto`, `dataAtualizacaoCredito`).
11. **Aprovar desconto pode responder 409 e gravar mesmo assim**: `resolverSolicitacaoDesconto` tem `noRollbackFor` da exceção de limite. Pedido à vista de 11.670 da Silva (limite 8.000) com 5% pendente: o gerente aprova, recebe 409, e o pedido fica **REJEITADO**, o limite vai para 19.086,50 e o estoque **não volta** (testado). A tela recarrega a lista depois de qualquer erro na decisão, para mostrar o estado real.
12. **Usuário de colaborador desativado dá 500**: o `existsByUsername` não enxerga os desativados (`@SoftDelete`), mas o `username` é único no banco. Cadastrar alguém com nome e e-mail novos e o usuário de um desativado passa pela checagem e estoura na restrição única (500, testado). Com o mesmo nome ou e-mail, o back responde certo (409, "reative o colaborador").
13. A **senha** não tem tamanho mínimo (aceita 1 caractere). O front não inventou um mínimo: decidir com o Lucas.

**Celular (até 760px):** o menu vira uma barra de vidro embaixo (com uma lente que desliza até a aba ativa; segurando a barra, a lente segue o dedo e, ao soltar, abre a aba embaixo dele), e a logo e o "+ Novo ..." viram círculos de vidro no topo (tocar na logo volta ao topo). **A página não rola, só o `<main>`**: assim as barras do navegador do celular não encolhem nem cobrem esses elementos. É de propósito, não é bug. O `viewport-fit=cover` no `index.html` faz a página respeitar a área segura do iPhone. O vidro segue o estilo do iOS (fundo desfocado e saturado, borda clara com reflexo) e é só CSS. Nos navegadores Chromium (Chrome, Edge, Android) o fundo também entorta nas bordas, com os filtros SVG de `components/comum/FiltrosVidro.tsx`. No Safari isso não existe: ele aceita a sintaxe, mas descarta o efeito inteiro, por isso a refração só liga com a classe `refracao` no `<html>`. Uma biblioteca de vidro em WebGL foi testada e descartada, porque travava o navegador com placa de vídeo Intel Arc.

<img src="./.github/readme/secao-08-estrutura.svg" width="100%" alt="Estrutura detalhada" />

As pastas `types`, `regras`, `utils`, `services/api` e `services/dadosLocais` têm um `index.ts` que reexporta tudo, então os imports ficam curtos (`from '../regras'`, `from '../services/api'`), e o comentário no topo do `index.ts` diz o que tem em cada arquivo. Componentes e telas são importados pelo caminho do arquivo (`from '../components/comum/Modal'`).

```
public/
└── icons/                    # ícones SVG do menu lateral
vite.config.ts                # porta 5173 e o proxy /api/v1 para o back
src/
├── main.tsx                  # ponto de entrada da aplicação
├── App.tsx                   # layout: menu lateral + troca de telas
├── estilos/
│   └── App.css               # estilos
├── config/
│   └── api.ts                # URL base, endpoints, fonte dos dados (VITE_FONTE_DADOS) e CARREGAR_MOCKS
├── types/                    # tipos (DTOs), um arquivo por assunto
│   ├── cliente.ts
│   ├── produto.ts
│   ├── colaborador.ts
│   └── pedido.ts             # pedido, itens (venda ou aluguel) e enums do back
├── regras/                   # regras de negócio (funções puras), usadas pela tela e pelos dados locais
│   ├── pedido.ts             # valor dos itens, total e o que o pedido pode fazer (finalizar, editar, excluir, devolver)
│   ├── descontos.ts          # desconto na criação, na edição e na decisão (iguais ao back)
│   ├── credito.ts            # solicitação de crédito (a prazo acima do limite) e o que o pedido segura no limite
│   ├── inadimplencia.ts      # pedido vencido e cliente inadimplente
│   ├── datas.ts              # datas AAAA-MM-DD e o @Future
│   ├── mensagens.ts          # mensagens de regra, inclusive as travas que só o front tem
│   └── rotulos.ts            # textos e cores de cada valor dos enums
├── utils/                    # utilitários sem regra de negócio
│   ├── formatacao.ts         # moeda, datas, CPF e arredondamento
│   └── formulario.ts         # helper de formulário e tipo do aviso
├── services/
│   ├── api/                  # o que as telas chamam: back real ou dados locais
│   │   ├── http.ts           # GET/POST/PUT/DELETE e leitura do erro do Spring
│   │   ├── clientes.ts       # (cada arquivo traz os DTOs do back daquela entidade)
│   │   ├── produtos.ts
│   │   ├── colaboradores.ts
│   │   └── pedidos.ts        # pedidos, descontos, finalizar, devolver e excluir
│   └── dadosLocais/          # back-end "de mentira" no localStorage, com as regras do back
│       ├── armazenamento.ts  # chaves nexus:v12:*, formato das tabelas e ajudantes comuns
│       ├── validacao.ts      # CNPJ e CPF
│       ├── clientes.ts
│       ├── produtos.ts
│       ├── colaboradores.ts
│       ├── pedidos.ts        # criar, editar, excluir, finalizar e devolver (PedidoService)
│       ├── descontos.ts      # aprovar ou reprovar desconto (login de gerente)
│       ├── creditos.ts       # aprovar ou reprovar crédito (login do financeiro)
│       └── mocks.ts          # dados de exemplo (cadastros iguais aos mocks do back)
├── components/
│   ├── comum/                # peças reaproveitadas em várias telas
│   │   ├── Modal.tsx         # popup genérico (formulários)
│   │   ├── ConfirmarModal.tsx # popup de confirmação (desativar, excluir, finalizar, devolver)
│   │   ├── Aviso.tsx         # aviso flutuante de sucesso/erro
│   │   ├── LoginDecisao.tsx  # popup de usuário e senha nas decisões e a credencial guardada na memória da tela
│   │   └── Selecao.tsx       # caixa de seleção própria (substitui o <select> nativo)
│   └── pedidos/
│       ├── PedidoForm.tsx    # formulário de pedido (novo e edição) com o seletor de produtos
│       └── PedidoCard.tsx    # card do pedido (resumo, ações e detalhes)
└── telas/                    # uma tela por item do menu
    ├── ClientesTela.tsx
    ├── ProdutosTela.tsx
    ├── PedidosTela.tsx
    ├── ColaboradoresTela.tsx
    ├── DescontosTela.tsx
    └── FinanceiroTela.tsx
```

<img src="./.github/readme/secao-09-proximos-passos.svg" width="100%" alt="Próximos passos" />

- [x] Caminhos `/api/v1` e nomes de campos do back (clientes, produtos e colaboradores)
- [x] Regras do front iguais às do back (pedido, desconto, inadimplência, soft delete) e todas as rotas ligadas
- [x] Proxy do Vite para o `npm run dev`
- [x] Back: `id` nas listagens, `cnpj` do cliente, `statusProduto`, itens e descontos do pedido, CORS
- [ ] Back: listar desativados e reativar produto
- [ ] Back: regras de editar e excluir pedido (o Lucas vai ajustar; depois, rever as travas do front)
- [ ] Decidir com o Lucas as travas que só o front tem (ver "Regras de negócio")
- [x] Back 0e59624: setor, usuário e senha do colaborador, login nas decisões e tela do Financeiro (solicitação de crédito)
- [ ] Back: corrigir os bugs da lista "Ainda falta no back" (depois, rever as travas do front)
- [ ] Confirmar com o Rafael se o crédito aprovado deve aumentar o limite de vez
- [ ] Validação de formulário campo a campo

<a href="https://github.com/GabrielCardossso"><img src="./.github/readme/rodape.svg" width="100%" alt="Obrigado! Feito por Gabriel Cardoso" /></a>
