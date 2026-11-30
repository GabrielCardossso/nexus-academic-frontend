import { useCallback, useEffect, useLayoutEffect, useRef, useState, type DragEvent, type MouseEvent, type PointerEvent } from 'react';
import FiltrosVidro from './components/comum/FiltrosVidro';
import { contarSolicitacoesPendentes } from './services/api';
import { instalarPreenchimentoHover } from './utils/preenchimentoHover';
import ClientesTela from './telas/ClientesTela';
import ColaboradoresTela from './telas/ColaboradoresTela';
import DescontosTela from './telas/DescontosTela';
import FinanceiroTela from './telas/FinanceiroTela';
import PedidosTela from './telas/PedidosTela';
import ProdutosTela from './telas/ProdutosTela';

type AbaId = 'clientes' | 'produtos' | 'pedidos' | 'colaboradores' | 'descontos' | 'financeiro';

// Menu lateral: grupos com seus itens
const MENU: { grupo: string; itens: { id: AbaId; rotulo: string; icone: string }[] }[] = [
  {
    grupo: 'Cadastros',
    itens: [
      { id: 'clientes', rotulo: 'Clientes', icone: 'corporate.svg' },
      { id: 'produtos', rotulo: 'Produtos', icone: 'box-open.svg' },
    ],
  },
  { grupo: 'Vendas', itens: [{ id: 'pedidos', rotulo: 'Pedidos', icone: 'shopping-cart.svg' }] },
  {
    grupo: 'Gestão',
    itens: [
      { id: 'colaboradores', rotulo: 'Colaboradores', icone: 'user-check.svg' },
      { id: 'descontos', rotulo: 'Descontos', icone: 'percent.svg' },
      { id: 'financeiro', rotulo: 'Financeiro', icone: 'credit-card.svg' },
    ],
  },
];

export default function App() {
  const [aba, setAba] = useState<AbaId>('clientes');
  const [recolhida, setRecolhida] = useState(false); // menu lateral só com ícones
  // Contadores no menu: descontos (gerente) e créditos (financeiro) aguardando decisão.
  const [pendentes, setPendentes] = useState<Partial<Record<AbaId, number>>>({});

  const atualizarContador = useCallback(async () => {
    try {
      const { descontos, creditos } = await contarSolicitacoesPendentes();
      setPendentes({ descontos, financeiro: creditos });
    } catch {
      setPendentes({}); // back fora do ar: não mostra contador
    }
  }, []);

  // Pedidos novos (com solicitação) podem ter sido criados em outra tela.
  useEffect(() => {
    atualizarContador();
  }, [aba, atualizarContador]);

  const voltarAoTopo = () => {
    const semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const comportamento = semMovimento ? 'auto' : 'smooth';
    // No celular quem rola é o <main> (a página fica parada por causa das barras do navegador); no PC, a página.
    document.querySelector('.conteudo')?.scrollTo({ top: 0, behavior: comportamento });
    window.scrollTo({ top: 0, behavior: comportamento });
  };

  // Hover que preenche os botões em destaque (+ Novo ...), igual ao hora-control.
  useEffect(() => instalarPreenchimentoHover(), []);

  // Fundo azul da aba ativa: um bloco só, que desliza de uma aba para a outra (PC e celular).
  const navRef = useRef<HTMLElement>(null);
  const jaMediu = useRef(false); // na primeira medida o bloco aparece no lugar, sem vir deslizando do canto
  // Onde o dedo soltou a lente numa aba nova: ela fica ali até medir a aba nova e desliza de lá (sem
  // voltar um quadro para a aba antiga).
  const soltouEm = useRef<number | null>(null);
  const [indicador, setIndicador] = useState<{ x: number; y: number; w: number; h: number; animar: boolean }>();
  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const medir = () => {
      const botao = nav.querySelector<HTMLElement>(`[data-aba="${aba}"]`);
      if (!botao) return;
      const n = nav.getBoundingClientRect();
      const b = botao.getBoundingClientRect();
      soltouEm.current = null;
      setIndicador({ x: b.left - n.left, y: b.top - n.top, w: b.width, h: b.height, animar: jaMediu.current });
      jaMediu.current = true;
    };
    medir();
    // Recolher o menu, girar o celular ou os contadores (descontos e financeiro) mudam o tamanho dos botões.
    const observador = new ResizeObserver(medir);
    observador.observe(nav);
    nav.querySelectorAll('button').forEach((b) => observador.observe(b));
    return () => observador.disconnect();
  }, [aba, recolhida]);

  // Celular: no caminho até a aba nova, o vidro da lente estica e volta (como o vidro líquido da Apple).
  const abaAnterior = useRef(aba);
  useEffect(() => {
    if (abaAnterior.current === aba) return;
    abaAnterior.current = aba;
    const lente = navRef.current?.querySelector('.menu-indicador');
    const celular = window.matchMedia('(max-width: 760px)').matches;
    const semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!lente || !celular || semMovimento) return;
    const esticar = [
      { transform: 'scale(1, 1)' },
      { transform: 'scale(1.22, 0.86)', offset: 0.35 },
      { transform: 'scale(0.96, 1.05)', offset: 0.7 },
      { transform: 'scale(1, 1)' },
    ];
    const opcoes = { duration: 520, easing: 'ease-out' };
    lente.animate(esticar, { ...opcoes, pseudoElement: '::before' });
    lente.animate(esticar, { ...opcoes, pseudoElement: '::after' });
  }, [aba]);

  // Celular: segurar a barra e arrastar o dedo. A lente cresce, segue o dedo (esticando conforme a
  // velocidade, como o vidro da Apple) e, ao soltar, entra na aba que estiver embaixo.
  // Desempenho: a posição e o "esticar" da lente são escritos direto no elemento a cada quadro
  // (requestAnimationFrame), sem setState; o App (e a tela aberta, com as listas) só re-renderiza
  // quando começa/termina o gesto ou quando muda a aba sob o dedo.
  const [dedo, setDedo] = useState<{ sob: AbaId | null } | null>(null);
  const arrasto = useRef<{
    id: number;
    x: number; // último x do dedo (tela)
    t: number;
    esticar: number;
    lenteX: number; // x da lente dentro da barra
    quadro: number; // requestAnimationFrame em andamento
  } | null>(null);
  const lenteRef = useRef<HTMLSpanElement>(null);
  const gestoTratado = useRef(false); // o pointerup já trocou a aba: ignora o click que vier atrás

  /** Escreve a posição e o "esticar" na lente e vai relaxando o esticar quando o dedo para. */
  function desenharLente() {
    const a = arrasto.current;
    const lente = lenteRef.current;
    if (!a || !lente || !indicador) return;
    lente.style.transform = `translate(${a.lenteX}px, ${indicador.y}px)`;
    lente.style.setProperty('--esticar', a.esticar.toFixed(3));
    a.esticar *= 0.86; // parado, o vidro volta ao normal sozinho
    a.quadro = a.esticar > 0.002 ? requestAnimationFrame(desenharLente) : 0;
  }

  /** Aba cujo botão está sob o x da tela (a mais próxima, se o dedo sair um pouco da barra). */
  function abaNoPonto(clientX: number): AbaId | null {
    let melhor: { id: AbaId; d: number } | null = null;
    navRef.current?.querySelectorAll<HTMLElement>('[data-aba]').forEach((b) => {
      const r = b.getBoundingClientRect();
      const d = clientX < r.left ? r.left - clientX : clientX > r.right ? clientX - r.right : 0;
      if (!melhor || d < melhor.d) melhor = { id: b.dataset.aba as AbaId, d };
    });
    return (melhor as { id: AbaId } | null)?.id ?? null;
  }

  function moverDedo(clientX: number, agora: number) {
    const nav = navRef.current;
    const a = arrasto.current;
    if (!nav || !a || !indicador) return;
    const n = nav.getBoundingClientRect();
    const margem = 6; // o padding da barra: a lente não passa da borda
    a.lenteX = Math.min(Math.max(clientX - n.left - indicador.w / 2, margem), n.width - indicador.w - margem);
    // Esticar: quanto mais rápido o dedo, mais a lente alonga na horizontal (suavizado entre eventos).
    // Com "reduzir movimento" ligado, a lente só acompanha o dedo, sem esticar.
    const semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dt = Math.max(agora - a.t, 1);
    const velocidade = Math.abs(clientX - a.x) / dt; // px por ms
    a.esticar = semMovimento ? 0 : a.esticar * 0.6 + Math.min(velocidade * 0.12, 0.22) * 0.4;
    a.x = clientX;
    a.t = agora;
    if (!a.quadro) a.quadro = requestAnimationFrame(desenharLente);
    const sob = abaNoPonto(clientX);
    setDedo((d) => (d?.sob === sob ? d : { sob })); // re-renderiza só quando muda a aba sob o dedo
  }

  const soltarDedo = (clientX: number | null) => {
    const a = arrasto.current;
    if (!a) return;
    cancelAnimationFrame(a.quadro);
    arrasto.current = null;
    const lente = lenteRef.current;
    lente?.style.setProperty('--esticar', '0');
    const alvo = clientX === null ? null : abaNoPonto(clientX);
    if (alvo && alvo !== aba) soltouEm.current = a.lenteX;
    if (alvo) {
      gestoTratado.current = true;
      setTimeout(() => (gestoTratado.current = false), 400);
    }
    setDedo(null);
    if (alvo) setAba(alvo);
    // Mesma aba: o React não mexe no transform (o valor do render não mudou), então volta a lente aqui.
    if (lente && indicador && (!alvo || alvo === aba)) lente.style.transform = `translate(${indicador.x}px, ${indicador.y}px)`;
  };

  const eventosDoDedo = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (!window.matchMedia('(max-width: 760px)').matches || e.button !== 0 || arrasto.current) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      arrasto.current = { id: e.pointerId, x: e.clientX, t: e.timeStamp, esticar: 0, lenteX: indicador?.x ?? 0, quadro: 0 };
      moverDedo(e.clientX, e.timeStamp);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (arrasto.current?.id === e.pointerId) moverDedo(e.clientX, e.timeStamp);
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      if (arrasto.current?.id === e.pointerId) soltarDedo(e.clientX);
    },
    onPointerCancel: (e: PointerEvent<HTMLElement>) => {
      if (arrasto.current?.id === e.pointerId) soltarDedo(null);
    },
    // Captura perdida sem pointerup (troca de app no meio do gesto): solta, senão a barra fica presa.
    onLostPointerCapture: (e: PointerEvent<HTMLElement>) => {
      if (arrasto.current?.id === e.pointerId) soltarDedo(null);
    },
    // Arrastar começando no ícone (<img>) dispararia o "arrastar imagem" do navegador, que cancela o toque.
    onDragStart: (e: DragEvent<HTMLElement>) => e.preventDefault(),
    // Segurar parado no Android abriria o menu da imagem ("Baixar imagem"), que também cancela o toque.
    onContextMenu: (e: MouseEvent<HTMLElement>) => {
      if (window.matchMedia('(max-width: 760px)').matches) e.preventDefault();
    },
  };

  return (
    <div className="layout">
      <FiltrosVidro />
      <aside className={`sidebar ${recolhida ? 'recolhida' : ''}`}>
        {/* Tocar na logo volta para o topo da página (no celular ela é o círculo de vidro do topo). */}
        <div
          className="marca"
          role="button"
          tabIndex={0}
          title="Voltar ao topo"
          aria-label="Nexus: voltar ao topo"
          onClick={voltarAoTopo}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              voltarAoTopo();
            }
          }}
        >
          <img src="/icons/circle-nodes.svg" alt="" width={26} height={26} />
          <span className="texto">Nexus</span>
        </div>
        <nav ref={navRef} {...eventosDoDedo}>
          {indicador && (
            <span
              ref={lenteRef}
              className={`menu-indicador ${indicador.animar ? 'animar' : ''} ${dedo ? 'segurando' : ''}`}
              aria-hidden="true"
              style={{
                width: indicador.w,
                height: indicador.h,
                // Segurando, quem move a lente é o desenharLente (direto no elemento).
                transform: `translate(${arrasto.current ? arrasto.current.lenteX : (soltouEm.current ?? indicador.x)}px, ${indicador.y}px)`,
              }}
            />
          )}
          {MENU.map((g) => (
            <div key={g.grupo} className="menu-grupo">
              <span className="menu-titulo">{g.grupo}</span>
              {g.itens.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`${aba === item.id ? 'ativa' : ''} ${dedo?.sob === item.id ? 'sob-dedo' : ''}`}
                  data-aba={item.id}
                  aria-current={aba === item.id ? 'page' : undefined}
                  onClick={(e) => {
                    // Toque/arrasto já tratado no pointerup (e.detail > 0); teclado (detail 0) passa sempre.
                    if (e.detail > 0 && gestoTratado.current) return;
                    setAba(item.id);
                  }}
                  title={item.rotulo}
                >
                  <img src={`/icons/${item.icone}`} alt="" width={18} height={18} />
                  <span className="texto">{item.rotulo}</span>
                  {(pendentes[item.id] ?? 0) > 0 && (
                    <span className="contador" aria-label={`${pendentes[item.id]} pendentes`}>
                      {pendentes[item.id]}
                    </span>
                  )}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <button
  type="button"
  className="btn-recolher"
  onClick={() => setRecolhida((r) => !r)}
  title={recolhida ? 'Expandir menu' : 'Recolher menu'}
>
  <img 
    src={`/icons/${recolhida ? 'angle-double-small-right.svg' : 'angle-double-small-left.svg'}`} 
    alt="" 
    width={18} 
    height={18} 
  />
</button>
      </aside>

      <main className="conteudo">
        {aba === 'clientes' && <ClientesTela />}
        {aba === 'produtos' && <ProdutosTela />}
        {aba === 'pedidos' && <PedidosTela />}
        {aba === 'colaboradores' && <ColaboradoresTela />}
        {aba === 'descontos' && <DescontosTela onPendentesMudou={atualizarContador} />}
        {aba === 'financeiro' && <FinanceiroTela onPendentesMudou={atualizarContador} />}
      </main>
    </div>
  );
}