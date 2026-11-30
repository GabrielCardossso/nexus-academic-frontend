import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

/** A origem que o CORS do back libera (SecurityConf do back). */
const ORIGEM_LIBERADA = 'http://localhost:5173';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    server: {
      // Porta fixa (strictPort): é a da origem liberada no CORS do back. Se a 5173 estiver ocupada, o
      // Vite para com erro em vez de subir em outra porta.
      port: 5173,
      strictPort: true,
      // No "npm run dev", o front chama /api/v1 no próprio endereço e o Vite repassa para o back
      // (VITE_PROXY_BACK, padrão 8080). Só vale no desenvolvimento: o build não tem proxy.
      proxy: {
        '/api/v1': {
          target: env.VITE_PROXY_BACK || 'http://localhost:8080',
          changeOrigin: true,
          // Abrindo pelo celular (http://IP-da-máquina:5173), o navegador manda o IP como origem e o CORS
          // do back recusa (403). Quem chama o back aqui é o próprio Vite, então, para requisições vindas
          // do próprio front (qualquer endereço na porta 5173), ele se apresenta como a origem liberada.
          // Outras origens seguem como vieram e o back continua barrando.
          configure: (proxy) =>
            proxy.on('proxyReq', (req) => {
              const origem = req.getHeader('origin');
              if (typeof origem === 'string' && /^https?:\/\/[^/]+:5173$/.test(origem)) {
                req.setHeader('origin', ORIGEM_LIBERADA);
              }
            }),
        },
      },
    },
  };
});
