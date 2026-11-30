import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Aviso from '../components/comum/Aviso';
import BotaoDestaque from '../components/comum/BotaoDestaque';
import ConfirmarModal from '../components/comum/ConfirmarModal';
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
import { creditoDecidido, DECIDE_SETOR, decididoPorColaborador, ROTULO_SETOR } from '../regras';
import type { Colaborador, Pedido, TipoColaborador } from '../types';
import { campo, formatarCpf, type Mensagem } from '../utils';

const FORM_VAZIO = { nome: '', cpf: '', email: '', username: '', password: '' };
const SETORES: TipoColaborador[] = ['GERENTE', 'FINANCEIRO'];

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
  const [enviando, setEnviando] = useState(false);

  const [desativando, setDesativando] = useState<Colaborador | null>(null);
  const [processando, setProcessando] = useState(false);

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
    const outros = (colaboradores ?? []).filter((c) => c.ativo !== false && c.id !== editandoId);
    // TRAVA DO FRONT: no cadastro o back não confere CPF repetido (só na edição); a tela confere nos dois.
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

    setEnviando(true);
    try {
      const dados = { ...form, setor };
      if (editandoId === null) await cadastrarColaborador(dados);
      else await editarColaborador(editandoId, { ...dados, password: form.password || undefined });
      setAviso({ tipo: 'sucesso', texto: `Colaborador "${form.nome.trim()}" ${editandoId === null ? 'cadastrado' : 'atualizado'}!` });
      setFormAberto(false);
      await carregar();
    } catch (err) {
      setErroForm((err as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  async function mudarAtivo(c: Colaborador, ativo: boolean) {
    setAviso(null);
    setProcessando(true);
    try {
      await (ativo ? reativarColaborador(c.id) : excluirColaborador(c.id));
      setAviso({ tipo: 'sucesso', texto: `Colaborador "${c.nome}" ${ativo ? 'reativado' : 'desativado'}.` });
      await carregar();
    } catch (err) {
      setAviso({ tipo: 'erro', texto: (err as Error).message });
    } finally {
      setProcessando(false);
      setDesativando(null);
    }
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
                  <button type="button" className="secundario" onClick={() => setDesativando(c)}>
                    Desativar
                  </button>
                ) : (
                  <button type="button" className="secundario" disabled={processando} onClick={() => mudarAtivo(c, true)}>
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
        bloqueado={enviando}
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
                placeholder={editandoId === null ? '' : 'em branco = mantém a atual'}
                value={form.password}
                onChange={onChange}
                required={editandoId === null}
              />
            </label>
          </div>
          <p className="dica">O usuário e a senha são pedidos na hora de aprovar ou reprovar uma solicitação do setor.</p>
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
        carregando={processando}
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
    </>
  );
}
