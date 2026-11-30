/**
 * Filtros SVG da refração do vidro do celular (App.css, "Receita do vidro"): o backdrop-filter
 * `url(#vidro-...)` entorta o que passa atrás nas bordas do vidro, como a borda grossa de uma lente.
 *
 * Como funciona: o feDisplacementMap pega cada pixel do fundo de um pouco ao lado, conforme um
 * "mapa". O mapa é um degradê: no vermelho, o deslocamento na horizontal (cheio na borda esquerda,
 * neutro no meio, zero na direita); no verde, o mesmo na vertical. Neutro (128) = não mexe, então o
 * meio do vidro mostra o fundo nítido e só as bordas entortam.
 *
 * Só os navegadores Chromium (Chrome, Edge, Android) desenham url() no backdrop-filter. O Safari (e
 * todo navegador do iPhone, que usa o motor dele) diz que aceita, mas descarta o efeito inteiro, até
 * o desfoque. Por isso a refração só liga com a classe .refracao no <html>, posta aqui quando existe
 * navigator.userAgentData (só o Chromium tem); sem ela vale o vidro desfocado do CSS. O desfoque e a
 * saturação vêm depois, no próprio backdrop-filter (`url(#...) blur() saturate()`). Nada de WebGL: é
 * o próprio navegador que aplica o filtro.
 */
import { useEffect } from 'react';

/** Mapa de deslocamento: `borda` = quanto da largura/altura (em %) entorta, a partir de cada lado. */
function mapa(bordaX: number, bordaY: number) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none">
<defs>
<linearGradient id="x"><stop offset="0" stop-color="#f00"/><stop offset="${bordaX}%" stop-color="#800000"/><stop offset="${100 - bordaX}%" stop-color="#800000"/><stop offset="1" stop-color="#000"/></linearGradient>
<linearGradient id="y" x2="0" y2="1"><stop offset="0" stop-color="#0f0"/><stop offset="${bordaY}%" stop-color="#008000"/><stop offset="${100 - bordaY}%" stop-color="#008000"/><stop offset="1" stop-color="#000"/></linearGradient>
</defs>
<rect width="100" height="100" fill="url(#x)"/>
<rect width="100" height="100" fill="url(#y)" style="mix-blend-mode:screen"/>
</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

interface FiltroProps {
  id: string;
  bordaX: number;
  bordaY: number;
  /** Quanto entorta (fração do tamanho do vidro). */
  forca: number;
}

function Filtro({ id, bordaX, bordaY, forca }: FiltroProps) {
  return (
    <filter id={id} x="0" y="0" width="1" height="1" primitiveUnits="objectBoundingBox" colorInterpolationFilters="sRGB">
      <feImage href={mapa(bordaX, bordaY)} x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="mapa" />
      <feDisplacementMap in="SourceGraphic" in2="mapa" scale={forca} xChannelSelector="R" yChannelSelector="G" />
    </filter>
  );
}

export default function FiltrosVidro() {
  useEffect(() => {
    const raiz = document.documentElement;
    raiz.classList.toggle('refracao', 'userAgentData' in navigator);
    return () => raiz.classList.remove('refracao');
  }, []);
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute', pointerEvents: 'none' }}>
      <defs>
        {/* Círculos (logo e "+"): a borda entorta nos dois sentidos. */}
        <Filtro id="vidro-circulo" bordaX={34} bordaY={34} forca={0.32} />
        {/* Barra comprida: só as pontas entortam na horizontal; em cima e embaixo, a faixa da borda. */}
        <Filtro id="vidro-barra" bordaX={10} bordaY={40} forca={0.22} />
        {/* Lente da aba ativa: entorta como uma lupa. Mais de ~0.15 busca pixels de fora da lente, que vêm vazios e deixam o vidro branco. */}
        <Filtro id="vidro-lente" bordaX={35} bordaY={35} forca={0.1} />
      </defs>
    </svg>
  );
}
