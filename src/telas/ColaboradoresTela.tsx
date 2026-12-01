import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import Aviso from '../components/comum/Aviso';
import BotaoDestaque from '../components/comum/BotaoDestaque';
import ConfirmarModal from '../components/comum/ConfirmarModal';
import { AvisoSenhaMock, LoginDecisaoModal, useDecisaoComLogin } from '../components/comum/LoginDecisao';
import Modal from '../components/comum/Modal';
import Selecao from '../components/comum/Selecao';
import {
  cadastrarColaborador,
  editarColaborador,
  excluirColaborador,
  listarColaboradores,
  listarPedidos,
  reativarColaborador,
} from '../services/api';
import { creditoDecidido, DECIDE_SETOR, decididoPorColaborador, ROTULO_SETOR, SENHA_MINIMA } from '../regras';
import type { Colaborador, ColaboradorEditarRequest, Credencial, Pedido, TipoColaborador } from '../types';
import { campo, formatarCpf, type Mensagem } from '../utils';

const FORM_VAZIO = { nome: '', cpf: '', email: '', username: '', password: '' };
const SETORES: TipoColaborador[] = ['GERENTE', 'FINANCEIRO'];

/**
 * O que espera o login de gerente: o back exige usuário e senha de alguém da Gerência para cadastrar, editar,
 * desativar e reativar colaboradores (só listar é aberto).
 */
type Acao =
  | { tipo: 'salvar'; editandoId: number | null; dados: ColaboradorEditarRequest }
  | { tipo: 'desativar' | 'reativar'; colaborador: Colaborador };

const MSG_ULTIMO_GERENTE =
  'é o único gerente ativo. Sem gerente, ninguém mais consegue cadastrar, editar ou reativar colaboradores nem decidir descontos. Cadastre outro gerente antes.';

export default function ColaboradoresTela() {
  const [colaboradores, setColaboradores] = useState<Colaborador[] | null>(null); // null = carregando
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [erroLista, setErroLista] = useState<string | null>(null);
  const [aviso, setAviso] = useState<Mensagem>(null);

  const [formAberto, setFormAberto] = useState(false);
  const [editandoId, setEditandoId] = useState<number | null>(null); // null = cadastro novo
  const [form, setForm] = useState(FORM_VAZIO);
  const [setor, setSetor] = useState<TipoColaborador | ''>('');
  const [setorOriginal, setSetorOriginal] = useState<TipoColaborador | null>(null);
  const [erroForm, setErroForm] = useState<string | null>(null);

  const [desativando, setDesativando] = useState<Colaborador | null>(null);

  const onChange = campo(setForm);

  async function carregar() {
    setErroLista(null);
    try {
      // Pedidos só servem para contar as decisões; se não estiverem disponíveis (back), a lista aparece igual.
      const [c, p] = await Promise.all([listarColaboradores(), listarPedidos().catch((): Pedido[] => [])]);
      setColaboradores(c);
      setPedidos(p);
    } catch (err) {
      setErroLista((err as Error).message);
      setColaboradores([]);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  function abrirNovo() {
    setForm(FORM_VAZIO);
    setSetor('');
    setSetorOriginal(null);
    setEditandoId(null);
    setErroForm(null);
    setFormAberto(true);
  }

  function abrirEditar(c: Colaborador) {
    // A senha nunca vem do back: o campo começa vazio e, vazio, a senha atual continua.
    setForm({ nome: c.nome, cpf: formatarCpf(c.cpf), email: c.email, username: c.username, password: '' });
    setSetor(c.setor);
    setSetorOriginal(c.setor);
    setEditandoId(c.id);
    setErroForm(null);
    setFormAberto(true);
  }

  /** Gerentes ativos (no modo local a lista traz também os desativados). */
  const gerentesAtivos = (colaboradores ?? []).filter((c) => c.ativo !== false && c.setor === 'GERENTE');
  const ehUltimoGerente = (c: Colaborador) =>
    c.setor === 'GERENTE' && gerentesAtivos.length === 1 && gerentesAtivos[0].id === c.id;

  async function executar(acao: Acao, gerente: Credencial) {
    if (acao.tipo === 'salvar') {
      if (acao.editandoId === null) await cadastrarColaborador({ ...acao.dados, password: acao.dados.password ?? '' }, gerente);
      else await editarColaborador(acao.editandoId, acao.dados, gerente);
    } else if (acao.tipo === 'desativar') {
      await excluirColaborador(acao.colaborador.id, gerente);
    } else {
      await reativarColaborador(acao.colaborador.id, gerente);
    }
  }

  /**
   * A credencial guardada deixa de valer quando o próprio gerente troca a senha ou o usuário, sai da Gerência
   * ou se desativa: aí a tela esquece o login e pede de novo na próxima alteração.
   */
  function mexeuNoProprioLogin(acao: Acao, gerente: string) {
    if (acao.tipo === 'desativar') return acao.colaborador.username === gerente;
    if (acao.tipo !== 'salvar' || acao.editandoId === null) return false;
    const original = (colaboradores ?? []).find((c) => c.id === acao.editandoId);
    if (original?.username !== gerente) return false;
    return !!acao.dados.password || acao.dados.username.trim() !== gerente || acao.dados.setor !== 'GERENTE';
  }

  // Decidido com a credencial usada de fato (no primeiro login, o "logado" da tela ainda é null).
  const esquecerLogin = useRef(false);
  const login = useDecisaoComLogin<Acao>({
    setor: 'GERENTE',
    oQueFaz: 'cadastra e altera colaboradores',
    decidir: async (acao, gerente) => {
      await executar(acao, gerente);
      esquecerLogin.current = mexeuNoProprioLogin(acao, gerente.username);
      const nome = (colaboradores ?? []).find((c) => c.username === gerente.username)?.nome ?? gerente.username;
      return { nomeColaborador: nome };
    },
    aoDecidir: async (acao) => {
      if (esquecerLogin.current) login.sair();
      const nome = acao.tipo === 'salvar' ? acao.dados.nome.trim() : acao.colaborador.nome;
      const feito =
        acao.tipo === 'salvar'
          ? acao.editandoId === null
            ? 'cadastrado'
            : 'atualizado'
          : acao.tipo === 'desativar'
            ? 'desativado'
            : 'reativado';
      setAviso({ tipo: 'sucesso', texto: `Colaborador "${nome}" ${feito}!` });
      if (acao.tipo === 'salvar') setFormAberto(false);
      await carregar();
    },
    // Erro que não é de login: no formulário, aparece nele (ex.: e-mail repetido); nos botões, no aviso.
    aoFalhar: async (mensagem, acao) => {
      if (acao.tipo === 'salvar') setErroForm(mensagem);
      else setAviso({ tipo: 'erro', texto: mensagem });
      await carregar();
    },
  });
  const enviando = login.decidindo;

  const fecharForm = useCallback(() => setFormAberto(false), []);
  const fecharAviso = useCallback(() => setAviso(null), []);
  const cancelarDesativar = useCallback(() => setDesativando(null), []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErroForm(null);
    if (!setor) return setErroForm('Escolha o setor do colaborador.');
    if (editandoId === null && !form.password.trim()) return setErroForm('Informe a senha do colaborador.');
    // Na edição, vazio = mantém a senha atual; só espaços seria gravado como senha nova (o back não confere).
    if (editandoId !== null && form.password && !form.password.trim()) {
      return setErroForm('A senha nova não pode ser só espaços. Deixe em branco para manter a atual.');
    }
    // O back recusa senha com menos de 8 caracteres (no cadastro e quando a edição troca a senha).
    if (form.password && form.password.length < SENHA_MINIMA) return setErroForm(`A senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.`);
    // O último gerente não sai da Gerência: o sistema ficaria sem ninguém que altere colaboradores. O back
    // também recusa (409, desde o 72fd757); a tela só avisa antes de pedir o login.
    const original = (colaboradores ?? []).find((c) => c.id === editandoId);
    if (original && setor !== 'GERENTE' && ehUltimoGerente(original)) {
      return setErroForm(`${original.nome} ${MSG_ULTIMO_GERENTE}`);
    }
    const outros = (colaboradores ?? []).filter((c) => c.ativo !== false && c.id !== editandoId);
    // O back também confere CPF repetido; a tela só adianta a mensagem.
    const cpf = form.cpf.replace(/\D/g, ''); // só dígitos: "123.456.789-09" → "12345678909"
    if (outros.some((c) => c.cpf === cpf)) return setErroForm('Já existe um colaborador ativo com esse CPF.');
    // TRAVA DO FRONT: o login (HTTP Basic) separa usuário e senha pelo primeiro ":"; com ":" no usuário, ele nunca entra.
    const username = form.username.trim();
    if (username.includes(':')) return setErroForm('O usuário não pode ter ":" (o login não funcionaria).');
    // O back também recusa usuário repetido (igual, com maiúsculas e minúsculas); aqui só adianta a mensagem.
    if (outros.some((c) => c.username === username)) return setErroForm(`O usuário "${username}" já é de outro colaborador.`);
    // O usuário é único no banco do back também entre os desativados (a tela só os vê no modo local).
    const desativado = (colaboradores ?? []).find((c) => c.ativo === false && c.id !== editandoId && c.username === username);
    if (desativado) {
      return setErroForm(`O usuário "${username}" é do colaborador desativado ${desativado.nome}. Reative o cadastro dele.`);
    }

    const dados = { ...form, setor, password: editandoId === null ? form.password : form.password || undefined };
    login.pedir({ tipo: 'salvar', editandoId, dados });
  }

  function pedirDesativar(c: Colaborador) {
    setAviso(null);
    // Sem gerente ativo, ninguém mais consegue reativar nem cadastrar. O back também recusa (409).
    if (ehUltimoGerente(c)) {
      setAviso({ tipo: 'erro', texto: `Não dá para desativar: ${c.nome} ${MSG_ULTIMO_GERENTE}` });
      return;
    }
    // Ninguém desativa a si mesmo (o back responde 409). Só dá para saber antes se o login já está guardado.
    if (login.logado?.username === c.username) {
      setAviso({ tipo: 'erro', texto: 'Você não pode desativar o seu próprio cadastro. Peça para outro gerente.' });
      return;
    }
    setDesativando(c);
  }

  function mudarAtivo(c: Colaborador, ativo: boolean) {
    setAviso(null);
    setDesativando(null);
    login.pedir({ tipo: ativo ? 'reativar' : 'desativar', colaborador: c });
  }

  /** Resumo da ação no popup de login. */
  function resumoDaAcao(acao: Acao | null) {
    if (!acao) return null;
    if (acao.tipo === 'salvar') {
      return (
        <p>
          {acao.editandoId === null ? 'Cadastrar' : 'Salvar as alterações de'} <strong>{acao.dados.nome.trim()}</strong> (
          {ROTULO_SETOR[acao.dados.setor]}).
        </p>
      );
    }
    return (
      <p>
        {acao.tipo === 'desativar' ? 'Desativar' : 'Reativar'} <strong>{acao.colaborador.nome}</strong> (
        {ROTULO_SETOR[acao.colaborador.setor]}).
      </p>
    );
  }

  /** Quantas solicitações o colaborador já decidiu (descontos e créditos). */
  const decisoesDe = (c: Colaborador) => ({
    descontos: pedidos.filter((p) => decididoPorColaborador(p.statusAprovacaoDesconto) && p.colaboradorDescontoId === c.id).length,
    creditos: pedidos.filter((p) => creditoDecidido(p.statusAprovacaoCredito) && p.colaboradorCreditoId === c.id).length,
  });

  function textoDecisoes(c: Colaborador) {
    const { descontos, creditos } = decisoesDe(c);
    const partes = [
      descontos > 0 && `${descontos} ${descontos === 1 ? 'desconto decidido' : 'descontos decididos'}`,
      creditos > 0 && `${creditos} ${creditos === 1 ? 'crédito decidido' : 'créditos decididos'}`,
    ].filter(Boolean);
    return partes.length ? partes.join(' · ') : 'Ainda não decidiu solicitações';
  }

  const mudouSetor = editandoId !== null && setorOriginal !== null && setor !== '' && setor !== setorOriginal;

  return (
    <>
      <div className="topo">
        <h1>Colaboradores</h1>
        <BotaoDestaque onClick={abrirNovo}>Novo colaborador</BotaoDestaque>
      </div>

      <Aviso msg={aviso} onFechar={fecharAviso} />

      {login.logado ? (
        <p className="dica quem-decide">
          Alterando como <strong>{login.logado.nome}</strong> ({login.logado.username}, {ROTULO_SETOR.GERENTE}).{' '}
          <button type="button" className="link" onClick={login.sair}>
            Trocar colaborador
          </button>
        </p>
      ) : (
        <p className="dica">Cadastrar, editar, desativar e reativar pedem o usuário e a senha de alguém da Gerência.</p>
      )}
      <AvisoSenhaMock />

      {erroLista && <p className="msg erro">{erroLista}</p>}
      {colaboradores === null && <p className="vazio">Carregando colaboradores...</p>}
      {colaboradores && colaboradores.length > 0 && (
        <p className="contagem">
          {colaboradores.length} {colaboradores.length === 1 ? 'colaborador' : 'colaboradores'}
        </p>
      )}
      {colaboradores && colaboradores.length === 0 && <p className="vazio">Nenhum colaborador cadastrado ainda.</p>}

      <ul className="itens">
        {(colaboradores ?? []).map((c) => {
          const ativo = c.ativo !== false;
          return (
            <li key={c.id} className={`item ${ativo ? '' : 'inativo'}`}>
              <div className="item-topo">
                <span className="item-titulo">{c.nome}</span>
                <div className="selos">
                  <span className={`selo setor ${c.setor === 'GERENTE' ? 'gerente' : 'financeiro'}`}>{ROTULO_SETOR[c.setor]}</span>
                  {!ativo && <span className="selo desativado">Desativado</span>}
                  <span className="item-sub">ID {c.id}</span>
                </div>
              </div>
              <p className="item-info">
                Usuário <strong>{c.username}</strong> · CPF {formatarCpf(c.cpf)} · {c.email}
              </p>
              <p className="item-info">{textoDecisoes(c)}</p>
              <div className="acoes">
                <button type="button" className="secundario" onClick={() => abrirEditar(c)} disabled={!ativo}>
                  Editar
                </button>
                {ativo ? (
                  <button type="button" className="secundario" onClick={() => pedirDesativar(c)} disabled={enviando}>
                    Desativar
                  </button>
                ) : (
                  <button type="button" className="secundario" disabled={enviando} onClick={() => mudarAtivo(c, true)}>
                    Reativar
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <Modal
        aberto={formAberto}
        titulo={editandoId === null ? 'Novo colaborador' : 'Editar colaborador'}
        onFechar={fecharForm}
        bloqueado={enviando || login.modal.aberto}
      >
        <form className="form" onSubmit={handleSubmit}>
          <div className="form-grade">
            <label className="campo inteiro">
              <span>Nome</span>
              <input name="nome" type="text" value={form.nome} onChange={onChange} minLength={3} maxLength={60} required />
            </label>
            <label className="campo">
              <span>CPF</span>
              <input
                name="cpf"
                type="text"
                inputMode="numeric"
                placeholder="000.000.000-00"
                value={form.cpf}
                onChange={onChange}
                maxLength={14}
                required
              />
            </label>
            <label className="campo">
              <span>E-mail</span>
              <input name="email" type="email" value={form.email} onChange={onChange} required />
            </label>
            <label className="campo inteiro">
              <span>Setor</span>
              <Selecao<TipoColaborador | ''>
                aria-label="Setor"
                value={setor}
                onChange={setSetor}
                placeholder="Escolha o setor"
                opcoes={SETORES.map((s) => ({ valor: s, rotulo: ROTULO_SETOR[s], detalhe: DECIDE_SETOR[s] }))}
              />
            </label>
            <label className="campo">
              <span>Usuário</span>
              <input
                name="username"
                type="text"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="ex.: maria.souza"
                value={form.username}
                onChange={onChange}
                required
              />
            </label>
            <label className="campo">
              <span>{editandoId === null ? 'Senha' : 'Nova senha'}</span>
              <input
                name="password"
                type="password"
                autoComplete="new-password"
                placeholder={editandoId === null ? `mínimo ${SENHA_MINIMA} caracteres` : 'em branco = mantém a atual'}
                value={form.password}
                onChange={onChange}
                minLength={SENHA_MINIMA}
                required={editandoId === null}
              />
            </label>
          </div>
          <p className="dica">
            O usuário e a senha são pedidos na hora de aprovar ou reprovar uma solicitação do setor (e, na Gerência, para
            alterar colaboradores). A senha precisa ter pelo menos {SENHA_MINIMA} caracteres.
          </p>
          {mudouSetor && (
            <p className="aviso">
              Mudando de {ROTULO_SETOR[setorOriginal!]} para {ROTULO_SETOR[setor as TipoColaborador]}, o colaborador deixa de
              poder decidir {setorOriginal === 'GERENTE' ? 'descontos' : 'créditos'} na hora. As decisões que ele já tomou
              continuam no histórico.
            </p>
          )}
          {editandoId !== null && !mudouSetor && (
            <p className="dica">As decisões já tomadas continuam com o nome do momento da decisão.</p>
          )}
          {erroForm && <p className="msg erro">{erroForm}</p>}
          <div className="modal-acoes">
            <button type="button" className="secundario" onClick={fecharForm} disabled={enviando}>
              Cancelar
            </button>
            <button type="submit" disabled={enviando}>
              {enviando ? 'Salvando...' : editandoId === null ? 'Cadastrar colaborador' : 'Salvar alterações'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmarModal
        aberto={desativando !== null}
        titulo="Desativar colaborador?"
        textoConfirmar="Desativar"
        carregando={enviando}
        onConfirmar={() => desativando && mudarAtivo(desativando, false)}
        onCancelar={cancelarDesativar}
      >
        {desativando && (
          <>
            <p>
              <strong>{desativando.nome}</strong> ({ROTULO_SETOR[desativando.setor]})
            </p>
            <p>
              O usuário dele deixa de entrar, então ele não pode mais aprovar nem reprovar solicitações. As decisões que ele já
              tomou continuam no histórico, e o cadastro pode ser reativado depois.
            </p>
          </>
        )}
      </ConfirmarModal>

      <LoginDecisaoModal
        {...login.modal}
        titulo="Login de gerente"
        textoConfirmar="Entrar e confirmar"
        dica={
          <>
            Só a <strong>Gerência</strong> cadastra e altera colaboradores. Informe o usuário e a senha de um gerente.
          </>
        }
      >
        {resumoDaAcao(login.aguardando)}
      </LoginDecisaoModal>
    </>
  );
}
