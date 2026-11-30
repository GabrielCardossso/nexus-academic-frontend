import { useCallback, useEffect, useState } from 'react';
import Aviso from '../components/comum/Aviso';
import { LoginDecisaoModal, QuemDecide, useDecisaoComLogin } from '../components/comum/LoginDecisao';
import { listarPedidos, resolverDesconto } from '../services/api';
import {
  aguardaCredito,
  DESCONTO_VIP,
  decididoPorColaborador,
  estaInadimplente,
  MSG_INADIMPLENTE_NAO_APROVA,
  percentual,
  ROTULO_PAGAMENTO,
  ROTULO_STATUS_DESCONTO,
  subtotalDe,
  tipoDoPedido,
  totalComDesconto,
} from '../regras';
import type { Decisao, Pedido } from '../types';
import { dataBR, moeda, type Mensagem } from '../utils';

type Aba = 'PENDENTES' | 'DECIDIDAS';

interface DescontosTelaProps {
  /** Avisa o App quando muda a quantidade de pendentes (contador do menu). */
  onPendentesMudou?: () => void;
}

/** Total se aprovar e se reprovar (só dá para calcular quando os itens vêm na resposta). */
function previsoes(p: Pedido): { aprovar: number; reprovar: number } | null {
  if (!p.itens || p.descontoSolicitado == null || p.descontoAutorizado == null) return null;
  const subtotal = subtotalDe(p.itens);
  const reprovado = p.clienteClassificacao === 'VIP' ? DESCONTO_VIP : p.descontoAutorizado;
  return { aprovar: totalComDesconto(subtotal, p.descontoSolicitado), reprovar: totalComDesconto(subtotal, reprovado) };
}

export default function DescontosTela({ onPendentesMudou }: DescontosTelaProps) {
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null); // null = carregando
  const [aba, setAba] = useState<Aba>('PENDENTES');
  const [aviso, setAviso] = useState<Mensagem>(null);

  async function carregar() {
    try {
      setPedidos(await listarPedidos());
    } catch (err) {
      setAviso({ tipo: 'erro', texto: (err as Error).message });
      setPedidos([]);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  const fecharAviso = useCallback(() => setAviso(null), []);

  // Decisão com o login de um GERENTE (PUT /pedidos/{id}/desconto com HTTP Basic).
  const login = useDecisaoComLogin<{ pedido: Pedido; decisao: Decisao }>({
    setor: 'GERENTE',
    decidir: ({ pedido, decisao }, credencial) => resolverDesconto(pedido.id, decisao, credencial),
    aoDecidir: async ({ pedido, decisao }, nome) => {
      setAviso({
        tipo: 'sucesso',
        texto: `Desconto do pedido #${pedido.id} ${decisao === 'APROVADO' ? 'aprovado' : 'reprovado'} por ${nome}.`,
      });
      await carregar();
      onPendentesMudou?.();
    },
    aoFalhar: async (texto) => {
      setAviso({ tipo: 'erro', texto });
      // O back pode ter gravado parte da decisão mesmo respondendo erro (ex.: aprovar desconto de um pedido
      // que ele recusa por limite deixa o pedido REJEITADO; bug avisado ao Lucas): recarrega para mostrar o real.
      await carregar();
      onPendentesMudou?.();
    },
  });

  // Iguais ao GET /pedidos/solicitacoesDescontoEmAberto: pedido pendente com desconto pendente.
  const pendentes = (pedidos ?? []).filter((p) => p.statusPedido === 'PENDENTE' && p.statusAprovacaoDesconto === 'PENDENTE');
  // Histórico: decididas por um gerente e as reprovadas por inadimplência.
  const decididas = (pedidos ?? []).filter(
    (p) => decididoPorColaborador(p.statusAprovacaoDesconto) || p.statusAprovacaoDesconto === 'REPROVADO_INADIPLENCIA',
  );
  const lista = aba === 'PENDENTES' ? pendentes : decididas;
  const inadimplente = (p: Pedido) => estaInadimplente({ id: p.clienteId, email: p.clienteEmail }, pedidos ?? []);
  const emDecisao = login.aguardando;

  return (
    <>
      <div className="topo">
        <h1>Descontos</h1>
      </div>

      <QuemDecide logado={login.logado} setor="GERENTE" onSair={login.sair} />
      <Aviso msg={aviso} onFechar={fecharAviso} />

      <div className="abas" role="tablist">
        <button type="button" role="tab" aria-selected={aba === 'PENDENTES'} onClick={() => setAba('PENDENTES')}>
          Pendentes ({pendentes.length})
        </button>
        <button type="button" role="tab" aria-selected={aba === 'DECIDIDAS'} onClick={() => setAba('DECIDIDAS')}>
          Decididas ({decididas.length})
        </button>
      </div>

      {pedidos === null && <p className="vazio">Carregando solicitações...</p>}
      {pedidos && lista.length === 0 && (
        <p className="vazio">
          {aba === 'PENDENTES' ? 'Nenhuma solicitação aguardando decisão.' : 'Nenhuma solicitação decidida ainda.'}
        </p>
      )}

      <ul className="itens">
        {lista.map((p) => {
          const aguardando = p.statusAprovacaoDesconto === 'PENDENTE';
          const devendo = inadimplente(p);
          const prev = previsoes(p);
          const tipo = tipoDoPedido(p.itens);
          const ocupado = login.decidindo || emDecisao !== null;
          return (
            <li key={p.id} className="item">
              <div className="item-topo">
                <span className="item-titulo">
                  #{p.id}
                  {tipo && ` · ${tipo}`} <span className="item-sub">· {dataBR(p.dataCriacao)}</span>
                </span>
                {aguardando ? (
                  <span className="selo pendente">Aguardando decisão</span>
                ) : (
                  <span className={`selo ${p.statusAprovacaoDesconto === 'APROVADO' ? 'aprovada' : 'rejeitada'}`}>
                    {ROTULO_STATUS_DESCONTO[p.statusAprovacaoDesconto]}
                  </span>
                )}
              </div>

              <div className="item-linha">
                <strong>{p.clienteNome}</strong>
                {p.clienteClassificacao === 'VIP' && <span className="selo vip">VIP</span>}
                {devendo && <span className="selo inadimplente">Inadimplente</span>}
              </div>
              {p.itens && <p className="item-info">{p.itens.map((i) => `${i.quantidade}× ${i.nomeProduto}`).join(', ')}</p>}

              <div className="item-linha entre">
                <span className="item-info">
                  {p.descontoSolicitado != null && (
                    <>
                      Solicitou <strong>{percentual(p.descontoSolicitado)}</strong>
                    </>
                  )}
                  {p.modalidadePagamento && ` · ${ROTULO_PAGAMENTO[p.modalidadePagamento]}`}
                </span>
                <span className="item-info">
                  {aguardando && prev ? (
                    <>
                      Aprovando: <strong className="valor">{moeda.format(prev.aprovar)}</strong> · Reprovando:{' '}
                      {moeda.format(prev.reprovar)}
                    </>
                  ) : (
                    <strong className="valor">{moeda.format(p.valorTotal)}</strong>
                  )}
                </span>
              </div>

              {aguardando && p.clienteClassificacao === 'VIP' && (
                <p className="dica">Cliente VIP: se reprovar, o pedido fica com os 5% automáticos.</p>
              )}
              {aguardando && aguardaCredito(p) && (
                <p className="dica">
                  Este pedido também espera o Financeiro liberar o crédito (passou do limite do cliente). A decisão do desconto
                  muda o total que o Financeiro vai analisar.
                </p>
              )}
              {/* TRAVA DO FRONT: o back aceita aprovar mesmo se o cliente virou inadimplente depois de pedir. */}
              {aguardando && devendo && <p className="aviso erro">{MSG_INADIMPLENTE_NAO_APROVA}</p>}
              {aguardando ? (
                <div className="item-rodape fim">
                  <div className="acoes">
                    <button
                      type="button"
                      className="rejeitar"
                      disabled={ocupado}
                      onClick={() => login.pedir({ pedido: p, decisao: 'REPROVADO' })}
                    >
                      Reprovar
                    </button>
                    <button
                      type="button"
                      className="confirmar"
                      disabled={ocupado || devendo}
                      onClick={() => login.pedir({ pedido: p, decisao: 'APROVADO' })}
                    >
                      Aprovar{p.descontoSolicitado != null ? ` ${percentual(p.descontoSolicitado)}` : ''}
                    </button>
                  </div>
                </div>
              ) : (
                <p className="item-info">
                  {p.statusAprovacaoDesconto === 'REPROVADO_INADIPLENCIA'
                    ? 'Reprovado automaticamente: o cliente estava inadimplente quando o pedido foi feito.'
                    : `${p.statusAprovacaoDesconto === 'APROVADO' ? 'Aprovado' : 'Reprovado'} por ${p.colaboradorDescontoNome ?? '—'}${
                        p.dataAtualizacaoDesconto ? ` em ${dataBR(p.dataAtualizacaoDesconto)}` : ''
                      }`}
                </p>
              )}
            </li>
          );
        })}
      </ul>

      <LoginDecisaoModal
        {...login.modal}
        titulo={emDecisao?.decisao === 'APROVADO' ? 'Aprovar desconto' : 'Reprovar desconto'}
        textoConfirmar={emDecisao?.decisao === 'APROVADO' ? 'Entrar e aprovar' : 'Entrar e reprovar'}
      >
        {emDecisao && (
          <p>
            <strong>Pedido #{emDecisao.pedido.id}</strong> — {emDecisao.pedido.clienteNome}
            {emDecisao.pedido.descontoSolicitado != null && ` — desconto de ${percentual(emDecisao.pedido.descontoSolicitado)}`}
          </p>
        )}
      </LoginDecisaoModal>
    </>
  );
}
