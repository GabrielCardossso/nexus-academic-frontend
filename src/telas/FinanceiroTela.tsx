import { useCallback, useEffect, useState } from 'react';
import Aviso from '../components/comum/Aviso';
import ConfirmarModal from '../components/comum/ConfirmarModal';
import { LoginDecisaoModal, QuemDecide, useDecisaoComLogin } from '../components/comum/LoginDecisao';
import { listarClientes, listarPedidos, resolverCredito } from '../services/api';
import {
  aguardaDesconto,
  creditoDecidido,
  estaInadimplente,
  percentual,
  ROTULO_STATUS_CREDITO,
  tipoDoPedido,
} from '../regras';
import type { ClienteListarResponse, Decisao, Pedido } from '../types';
import { dataBR, moeda, type Mensagem } from '../utils';

type Aba = 'PENDENTES' | 'DECIDIDAS';

interface FinanceiroTelaProps {
  /** Avisa o App quando muda a quantidade de pendentes (contador do menu). */
  onPendentesMudou?: () => void;
}

/**
 * Financeiro: solicitações de crédito (PUT /pedidos/{id}/credito, só para quem é do FINANCEIRO).
 * Chega aqui todo pedido a prazo cujo total passou do limite disponível do cliente na hora de criar ou
 * editar. Aprovar libera aquele pedido (o limite disponível do cliente vai a 0 até ele pagar); reprovar
 * rejeita o pedido e devolve os produtos ao estoque.
 */
export default function FinanceiroTela({ onPendentesMudou }: FinanceiroTelaProps) {
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null); // null = carregando
  const [clientes, setClientes] = useState<ClienteListarResponse[]>([]); // limite atual de cada cliente
  const [aba, setAba] = useState<Aba>('PENDENTES');
  const [aviso, setAviso] = useState<Mensagem>(null);

  async function carregar() {
    try {
      const [p, c] = await Promise.all([listarPedidos(), listarClientes().catch((): ClienteListarResponse[] => [])]);
      setPedidos(p);
      setClientes(c);
    } catch (err) {
      setAviso({ tipo: 'erro', texto: (err as Error).message });
      setPedidos([]);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  const fecharAviso = useCallback(() => setAviso(null), []);

  const login = useDecisaoComLogin<{ pedido: Pedido; decisao: Decisao }>({
    setor: 'FINANCEIRO',
    decidir: ({ pedido, decisao }, credencial) => resolverCredito(pedido.id, decisao, credencial),
    aoDecidir: async ({ pedido, decisao }, nome) => {
      setAviso({
        tipo: 'sucesso',
        texto:
          decisao === 'APROVADO'
            ? `Crédito do pedido #${pedido.id} aprovado por ${nome}.`
            : `Crédito do pedido #${pedido.id} reprovado por ${nome}: o pedido foi rejeitado e os produtos voltaram ao estoque.`,
      });
      await carregar();
      onPendentesMudou?.();
    },
    aoFalhar: async (texto) => {
      setAviso({ tipo: 'erro', texto });
      await carregar(); // o back pode ter gravado parte da decisão mesmo com erro
      onPendentesMudou?.();
    },
  });

  // Reprovar crédito não tem volta (o pedido vira REJEITADO). Com a credencial já guardada, a decisão
  // sairia num clique: pede confirmação antes. Sem credencial, o próprio modal de login já confirma.
  const [confirmandoReprovar, setConfirmandoReprovar] = useState<Pedido | null>(null);
  const fecharConfirmacao = useCallback(() => setConfirmandoReprovar(null), []);
  function reprovar(p: Pedido) {
    if (login.logado) setConfirmandoReprovar(p);
    else login.pedir({ pedido: p, decisao: 'REPROVADO' });
  }

  // Iguais ao GET /pedidos/solicitacoesCreditoEmAberto: pedido pendente com crédito pendente.
  const pendentes = (pedidos ?? []).filter((p) => p.statusPedido === 'PENDENTE' && p.statusAprovacaoCredito === 'PENDENTE');
  const decididas = (pedidos ?? []).filter((p) => creditoDecidido(p.statusAprovacaoCredito));
  const lista = aba === 'PENDENTES' ? pendentes : decididas;
  const limiteDe = (p: Pedido) => clientes.find((c) => c.id === p.clienteId)?.limiteCredito;
  /** Aprovando, o back cobre o que falta e reserva o total: o disponível termina em max(limite, total) − total. */
  const textoAprovar = (p: Pedido) => {
    const limite = limiteDe(p);
    const depois = limite === undefined ? null : Math.max(limite, p.valorTotal) - p.valorTotal;
    return `Aprovando, o pedido segue e o limite disponível do cliente fica em ${moeda.format(depois ?? 0)}${
      depois === null ? ' (não foi possível ler o limite atual)' : ''
    } até ele pagar.`;
  };
  const inadimplente = (p: Pedido) => estaInadimplente({ id: p.clienteId, email: p.clienteEmail }, pedidos ?? []);
  const emDecisao = login.aguardando;

  return (
    <>
      <div className="topo">
        <h1>Financeiro</h1>
      </div>

      <QuemDecide logado={login.logado} setor="FINANCEIRO" onSair={login.sair} />
      <Aviso msg={aviso} onFechar={fecharAviso} />

      <div className="abas" role="tablist">
        <button type="button" role="tab" aria-selected={aba === 'PENDENTES'} onClick={() => setAba('PENDENTES')}>
          Pendentes ({pendentes.length})
        </button>
        <button type="button" role="tab" aria-selected={aba === 'DECIDIDAS'} onClick={() => setAba('DECIDIDAS')}>
          Decididas ({decididas.length})
        </button>
      </div>

      {pedidos === null && <p className="vazio">Carregando solicitações de crédito...</p>}
      {pedidos && lista.length === 0 && (
        <p className="vazio">
          {aba === 'PENDENTES' ? 'Nenhuma solicitação de crédito aguardando decisão.' : 'Nenhuma solicitação de crédito decidida ainda.'}
        </p>
      )}

      <ul className="itens">
        {lista.map((p) => {
          const aguardando = p.statusAprovacaoCredito === 'PENDENTE';
          const tipo = tipoDoPedido(p.itens);
          const limite = limiteDe(p);
          const devendo = inadimplente(p);
          const ocupado = login.decidindo || emDecisao !== null;
          return (
            <li key={p.id} className="item">
              <div className="item-topo">
                <span className="item-titulo">
                  #{p.id}
                  {tipo && ` · ${tipo}`} <span className="item-sub">· {dataBR(p.dataCriacao)}</span>
                </span>
                <span
                  className={`selo ${aguardando ? 'pendente' : p.statusAprovacaoCredito === 'APROVADO' ? 'aprovada' : 'rejeitada'}`}
                >
                  {aguardando ? 'Aguardando decisão' : ROTULO_STATUS_CREDITO[p.statusAprovacaoCredito!]}
                </span>
              </div>

              <div className="item-linha">
                <strong>{p.clienteNome}</strong>
                {p.clienteClassificacao === 'VIP' && <span className="selo vip">VIP</span>}
                {devendo && <span className="selo inadimplente">Inadimplente</span>}
              </div>
              {p.itens && <p className="item-info">{p.itens.map((i) => `${i.quantidade}× ${i.nomeProduto}`).join(', ')}</p>}

              <dl className="detalhes">
                <dt>Total do pedido</dt>
                <dd>{moeda.format(p.valorTotal)}</dd>
                {p.valorCreditoSolicitado != null && (
                  <>
                    <dt>Passou do limite em</dt>
                    <dd>{moeda.format(p.valorCreditoSolicitado)}</dd>
                  </>
                )}
                {aguardando && (
                  <>
                    <dt>Limite disponível hoje</dt>
                    <dd>{limite !== undefined ? moeda.format(limite) : 'não foi possível ler'}</dd>
                  </>
                )}
                {p.dataVencimento && (
                  <>
                    <dt>Vencimento</dt>
                    <dd>{dataBR(p.dataVencimento)}</dd>
                  </>
                )}
              </dl>

              {aguardando && aguardaDesconto(p) && (
                <p className="aviso">
                  O desconto de {percentual(p.descontoSolicitado)} deste pedido ainda espera um gerente (aba Descontos). O total
                  acima é sem esse desconto; se ele for aprovado, o total cai.
                </p>
              )}
              {aguardando && devendo && (
                <p className="aviso erro">
                  O cliente está inadimplente: tem pedido pendente com vencimento antes de hoje.
                </p>
              )}
              {aguardando && (
                <p className="dica">
                  {textoAprovar(p)} Reprovando, o pedido é rejeitado e os produtos voltam ao estoque.
                </p>
              )}

              {aguardando ? (
                <div className="item-rodape fim">
                  <div className="acoes">
                    <button
                      type="button"
                      className="rejeitar"
                      disabled={ocupado}
                      onClick={() => reprovar(p)}
                    >
                      Reprovar
                    </button>
                    <button
                      type="button"
                      className="confirmar"
                      disabled={ocupado}
                      onClick={() => login.pedir({ pedido: p, decisao: 'APROVADO' })}
                    >
                      Aprovar crédito
                    </button>
                  </div>
                </div>
              ) : (
                <p className="item-info">
                  {p.statusAprovacaoCredito === 'APROVADO' ? 'Aprovado' : 'Reprovado'} por {p.colaboradorCreditoNome ?? '—'}
                  {p.dataAtualizacaoCredito ? ` em ${dataBR(p.dataAtualizacaoCredito)}` : ''}
                  {p.statusPedido === 'REJEITADO' && ' · pedido rejeitado'}
                  {p.statusPedido === 'PAGO' && ' · pedido pago'}
                </p>
              )}
            </li>
          );
        })}
      </ul>

      <LoginDecisaoModal
        {...login.modal}
        titulo={emDecisao?.decisao === 'APROVADO' ? 'Aprovar crédito' : 'Reprovar crédito'}
        textoConfirmar={emDecisao?.decisao === 'APROVADO' ? 'Entrar e aprovar' : 'Entrar e reprovar'}
      >
        {emDecisao && (
          <>
            <p>
              <strong>Pedido #{emDecisao.pedido.id}</strong> — {emDecisao.pedido.clienteNome} —{' '}
              {moeda.format(emDecisao.pedido.valorTotal)}
            </p>
            <p>
              {emDecisao.decisao === 'APROVADO'
                ? textoAprovar(emDecisao.pedido)
                : 'O pedido é rejeitado, os produtos voltam ao estoque e ele não pode mais ser editado.'}
            </p>
          </>
        )}
      </LoginDecisaoModal>

      <ConfirmarModal
        aberto={confirmandoReprovar !== null}
        titulo="Reprovar crédito?"
        textoConfirmar="Reprovar e rejeitar o pedido"
        textoCancelar="Voltar"
        carregando={login.decidindo}
        onConfirmar={() => {
          const p = confirmandoReprovar;
          setConfirmandoReprovar(null);
          if (p) login.pedir({ pedido: p, decisao: 'REPROVADO' });
        }}
        onCancelar={fecharConfirmacao}
      >
        {confirmandoReprovar && (
          <>
            <p>
              <strong>Pedido #{confirmandoReprovar.id}</strong> — {confirmandoReprovar.clienteNome} —{' '}
              {moeda.format(confirmandoReprovar.valorTotal)}
            </p>
            <p>
              Decidindo como <strong>{login.logado?.nome}</strong>. O pedido é rejeitado, os produtos voltam ao estoque e ele
              não pode mais ser editado. Essa ação não pode ser desfeita.
            </p>
          </>
        )}
      </ConfirmarModal>
    </>
  );
}
