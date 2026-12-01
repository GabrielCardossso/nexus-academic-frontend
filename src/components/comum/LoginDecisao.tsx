/**
 * Login do colaborador na hora de decidir uma solicitação (desconto: GERENTE; crédito: FINANCEIRO) e na
 * hora de alterar colaboradores (cadastrar, editar, desativar e reativar: GERENTE).
 *
 * O back não tem login nem sessão: cada decisão vai com usuário e senha (HTTP Basic). Para não pedir a
 * senha a cada clique, a tela guarda a credencial na MEMÓRIA depois da primeira decisão que deu certo
 * (nada no localStorage) e a esquece ao sair da tela, recarregar a página ou clicar em "Trocar".
 * Se a credencial guardada deixar de valer (senha trocada, colaborador desativado ou mudou de setor),
 * o back responde 401/403 e o modal abre de novo com o motivo.
 */
import { useState, type FormEvent, type ReactNode } from 'react';
import { SENHA_MOCK_CONFIGURADA, USAR_DADOS_LOCAIS } from '../../config/api';
import { DECIDE_SETOR, DO_SETOR, ROTULO_SETOR } from '../../regras';
import { statusDoErro } from '../../services/api';
import type { Credencial, TipoColaborador } from '../../types';
import Modal from './Modal';

/**
 * Mensagem do erro de login em português claro (o back responde em inglês técnico no 401/403).
 * `oQueFaz` completa "só quem é da Gerência ..." (padrão: o que o setor decide).
 */
export function mensagemDoLogin(err: unknown, setor: TipoColaborador, oQueFaz = DECIDE_SETOR[setor]): string {
  const status = statusDoErro(err);
  if (status === 401) return 'Usuário ou senha incorretos (ou o colaborador está desativado).';
  if (status === 403) {
    return `Este colaborador não é ${DO_SETOR[setor]}: só quem é ${DO_SETOR[setor]} ${oQueFaz}.`;
  }
  return (err as Error).message;
}

const ehErroDeLogin = (err: unknown) => {
  const s = statusDoErro(err);
  return s === 401 || s === 403;
};

interface OpcoesDecisao<T> {
  setor: TipoColaborador;
  /** Completa a mensagem do 403 ("só quem é da Gerência ..."). Padrão: o que o setor decide. */
  oQueFaz?: string;
  /** Chama o back com a credencial. Devolve o nome de quem decidiu (o dono do usuário). */
  decidir: (item: T, credencial: Credencial) => Promise<{ nomeColaborador: string }>;
  /** Depois de decidir (aviso de sucesso, recarregar a lista, contador do menu). */
  aoDecidir: (item: T, nomeColaborador: string) => void | Promise<void>;
  /**
   * Erro que não é de login (ex.: 409, já foi decidida). A tela deve mostrar o aviso E recarregar a lista:
   * o back às vezes grava parte da decisão mesmo respondendo erro (ver README, bugs do back).
   */
  aoFalhar: (mensagem: string, item: T) => void | Promise<void>;
}

/** Estado do login de uma tela de decisões. `pedir(item)` decide na hora ou abre o modal de login. */
export function useDecisaoComLogin<T>({ setor, oQueFaz, decidir, aoDecidir, aoFalhar }: OpcoesDecisao<T>) {
  const [logado, setLogado] = useState<{ credencial: Credencial; nome: string } | null>(null);
  const [aguardando, setAguardando] = useState<T | null>(null); // item esperando o login no modal
  const [erroLogin, setErroLogin] = useState<string | null>(null);
  const [decidindo, setDecidindo] = useState(false);

  async function pedir(item: T) {
    if (!logado) {
      setErroLogin(null);
      setAguardando(item);
      return;
    }
    setDecidindo(true);
    try {
      const r = await decidir(item, logado.credencial);
      setLogado({ credencial: logado.credencial, nome: r.nomeColaborador });
      await aoDecidir(item, r.nomeColaborador);
    } catch (err) {
      if (ehErroDeLogin(err)) {
        // A credencial guardada não vale mais: esquece e pede de novo, mostrando o motivo.
        setLogado(null);
        setErroLogin(mensagemDoLogin(err, setor, oQueFaz));
        setAguardando(item);
      } else {
        aoFalhar((err as Error).message, item);
      }
    } finally {
      setDecidindo(false);
    }
  }

  async function confirmarLogin(credencial: Credencial) {
    if (aguardando === null) return;
    const item = aguardando;
    setDecidindo(true);
    setErroLogin(null);
    try {
      const r = await decidir(item, credencial);
      setLogado({ credencial, nome: r.nomeColaborador });
      setAguardando(null);
      await aoDecidir(item, r.nomeColaborador);
    } catch (err) {
      if (ehErroDeLogin(err)) {
        setErroLogin(mensagemDoLogin(err, setor, oQueFaz));
      } else {
        // A decisão deu erro (não de login): fecha o modal e deixa a tela avisar e recarregar.
        setAguardando(null);
        aoFalhar((err as Error).message, item);
      }
    } finally {
      setDecidindo(false);
    }
  }

  return {
    /** Quem está decidindo nesta tela (null = vai pedir usuário e senha na próxima decisão). */
    logado: logado ? { nome: logado.nome, username: logado.credencial.username } : null,
    sair: () => setLogado(null),
    pedir,
    decidindo,
    /** Item cuja decisão espera o login (para montar o resumo no modal). */
    aguardando,
    modal: {
      aberto: aguardando !== null,
      setor,
      erro: erroLogin,
      carregando: decidindo,
      onConfirmar: confirmarLogin,
      onCancelar: () => {
        setAguardando(null);
        setErroLogin(null);
      },
    },
  };
}

interface LoginDecisaoModalProps {
  aberto: boolean;
  setor: TipoColaborador;
  titulo: string;
  textoConfirmar: string;
  erro: string | null;
  carregando: boolean;
  onConfirmar: (credencial: Credencial) => void;
  onCancelar: () => void;
  /** Resumo do que vai ser decidido (pedido, cliente, efeito). */
  children?: ReactNode;
  /** Texto de ajuda acima dos campos (padrão: "a decisão fica registrada no nome dele"). */
  dica?: ReactNode;
}

/** Modal que pede usuário e senha do colaborador antes de enviar a decisão. */
export function LoginDecisaoModal({
  aberto,
  setor,
  titulo,
  textoConfirmar,
  erro,
  carregando,
  onConfirmar,
  onCancelar,
  children,
  dica,
}: LoginDecisaoModalProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  function enviar(e: FormEvent) {
    e.preventDefault();
    onConfirmar({ username: username.trim(), password });
    setPassword(''); // a senha não fica no campo depois de enviada
  }

  function cancelar() {
    setPassword('');
    onCancelar();
  }

  return (
    <Modal aberto={aberto} titulo={titulo} onFechar={cancelar} bloqueado={carregando}>
      <form className="form" onSubmit={enviar}>
        {children && <div className="modal-corpo">{children}</div>}
        <p className="dica">
          {dica ?? (
            <>
              Informe o usuário e a senha de um colaborador <strong>{DO_SETOR[setor]}</strong>: a decisão fica registrada
              no nome dele.
            </>
          )}
        </p>
        <div className="form-grade">
          <label className="campo">
            <span>Usuário</span>
            <input
              name="username"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </label>
          <label className="campo">
            <span>Senha</span>
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>
        </div>
        {erro && (
          <p className="msg erro" role="alert">
            {erro}
          </p>
        )}
        <div className="modal-acoes">
          <button type="button" className="secundario" onClick={cancelar} disabled={carregando}>
            Cancelar
          </button>
          <button type="submit" disabled={carregando || !username.trim() || !password}>
            {carregando ? 'Enviando...' : textoConfirmar}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/**
 * Modo local sem VITE_SENHA_MOCK: os colaboradores de exemplo estão sem senha. O primeiro gerente com senha
 * pode ser cadastrado em Colaboradores sem login (só no modo local).
 */
export function AvisoSenhaMock() {
  if (!USAR_DADOS_LOCAIS || SENHA_MOCK_CONFIGURADA) return null;
  return (
    <p className="aviso">
      Modo local sem VITE_SENHA_MOCK no arquivo .env: os colaboradores de exemplo estão sem senha. Preencha a variável
      (veja o .env.example) e apague as chaves "nexus:*" do localStorage para recarregar os exemplos, ou cadastre um
      gerente com senha em Colaboradores (enquanto nenhum gerente tiver senha, o cadastro não pede login).
    </p>
  );
}

/** Faixa "Decidindo como Fulano · Trocar" no topo da tela de decisões. */
export function QuemDecide({
  logado,
  setor,
  onSair,
}: {
  logado: { nome: string; username: string } | null;
  setor: TipoColaborador;
  onSair: () => void;
}) {
  if (!logado) {
    return (
      <>
        <p className="dica">Ao aprovar ou reprovar, o sistema pede o usuário e a senha de alguém {DO_SETOR[setor]}.</p>
        {USAR_DADOS_LOCAIS && !SENHA_MOCK_CONFIGURADA && (
          <AvisoSenhaMock />
        )}
      </>
    );
  }
  return (
    <p className="dica quem-decide">
      Decidindo como <strong>{logado.nome}</strong> ({logado.username}, {ROTULO_SETOR[setor]}).{' '}
      <button type="button" className="link" onClick={onSair}>
        Trocar colaborador
      </button>
    </p>
  );
}
