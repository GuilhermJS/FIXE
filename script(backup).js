// =======================================================
// FIXE - Objeto de Aprendizagem
// script.js - versão conectada ao backend PHP/MySQL
// =======================================================

(function () {
  'use strict';

  // -----------------------------------
  // Funções de atalho
  // -----------------------------------
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  // -----------------------------------
  // Estado principal da aplicação
  // -----------------------------------
  const estado = {
    tema: 'escuro',
    jogoEmCriacao: null,      // metadados + configs gerais
    questoesJogo: [],         // questões sendo criadas
    indiceQuestaoEdicao: null,

    jogoAtual: null,          // jogo que o aluno está jogando
    indiceQuestaoAtual: 0,
    respostasAluno: [],
    alunoAtual: null,
    tempoInicioJogo: null,
    timerInterval: null,
    jogoEncerradoPorTempo: false,

    qr: null                  // instância do QRious
  };

  // -----------------------------------
  // Inicialização geral
  // -----------------------------------
  document.addEventListener('DOMContentLoaded', iniciar);

  function iniciar() {
    configurarNavegacao();
    configurarTema();
    configurarConsentimento();
    configurarProfessor();
    configurarAluno();
    configurarQuiz();
    configurarResultados();
    registrarServiceWorker();
    carregarKpis();
    aplicarJogoDaURL();
  }

  // ======================================================
  // NAVEGAÇÃO ENTRE TELAS
  // ======================================================
  function configurarNavegacao() {
    // Sidebar
    $$('.menu-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tela = btn.getAttribute('data-tela');
        if (tela) mostrarTela(tela);
        ativarMenu(btn);
      });
    });

    // Botões com data-tela fora da sidebar (ex.: Início)
    $$('[data-tela]').forEach((el) => {
      el.addEventListener('click', (e) => {
        const tela = el.getAttribute('data-tela');
        if (tela) {
          e.preventDefault();
          mostrarTela(tela);
          const alvoMenu = $(`.menu-item[data-tela="${tela}"]`);
          if (alvoMenu) ativarMenu(alvoMenu);
        }
      });
    });

    // Botão "Tela principal"
    const btnPrincipal = $('#btn-tela-principal');
    if (btnPrincipal) {
      btnPrincipal.addEventListener('click', () => {
        mostrarTela('tela-inicio');
        const alvoMenu = $('.menu-item[data-tela="tela-inicio"]');
        if (alvoMenu) ativarMenu(alvoMenu);
      });
    }
  }

  function mostrarTela(idTela) {
    $$('.screen').forEach((sec) => sec.classList.remove('ativo'));
    const alvo = $('#' + idTela);
    if (alvo) alvo.classList.add('ativo');

    const breadcrumb = $('#breadcrumb');
    if (!breadcrumb) return;

    const mapa = {
      'tela-inicio': 'Início',
      'tela-aluno': 'Aluno',
      'tela-professor': 'Professor',
      'tela-quiz': 'Quiz',
      'tela-resultado': 'Resultado',
      'tela-revisao': 'Revisão',
      'tela-resultados': 'Resultados',
      'tela-ajuda': 'Ajuda'
    };
    breadcrumb.textContent = mapa[idTela] || '';
  }

  function ativarMenu(btnAtivo) {
    $$('.menu-item').forEach((btn) => btn.classList.remove('ativo'));
    btnAtivo.classList.add('ativo');
  }

  // ======================================================
  // TEMA (claro / escuro)
  // ======================================================
  function configurarTema() {
    const btnTema = $('#btn-alterar-tema');
    if (!btnTema) return;

    const salvo = localStorage.getItem('fixe_tema');
    if (salvo) {
      estado.tema = salvo;
      aplicarTema();
    }

    btnTema.addEventListener('click', () => {
      estado.tema = estado.tema === 'escuro' ? 'claro' : 'escuro';
      localStorage.setItem('fixe_tema', estado.tema);
      aplicarTema();
    });
  }

  function aplicarTema() {
    document.documentElement.setAttribute('data-tema', estado.tema);
  }

  // ======================================================
  // CONSENTIMENTO DE DADOS
  // ======================================================
  function configurarConsentimento() {
    const barra = $('#barra-consentimento');
    const btnOk = $('#btn-consentimento-ok');

    if (!barra || !btnOk) return;

    const aceito = localStorage.getItem('fixe_consentimento');
    if (aceito === 'ok') {
      barra.style.display = 'none';
    } else {
      barra.style.display = 'flex';
    }

    btnOk.addEventListener('click', () => {
      localStorage.setItem('fixe_consentimento', 'ok');
      barra.style.display = 'none';
    });
  }

  // ======================================================
  // KPIs simples (apenas para o Início)
  // ======================================================
  function carregarKpis() {
    const jogosSpan = $('#kpi-jogos');
    const tentSpan = $('#kpi-tentativas');
    if (!jogosSpan || !tentSpan) return;

    const jogos = parseInt(localStorage.getItem('fixe_kpi_jogos') || '0', 10);
    const tent = parseInt(localStorage.getItem('fixe_kpi_tentativas') || '0', 10);

    jogosSpan.textContent = jogos;
    tentSpan.textContent = tent;
  }

  function atualizarKpis(deltaJogos, deltaTentativas) {
    let jogos = parseInt(localStorage.getItem('fixe_kpi_jogos') || '0', 10);
    let tent = parseInt(localStorage.getItem('fixe_kpi_tentativas') || '0', 10);

    if (deltaJogos) jogos += deltaJogos;
    if (deltaTentativas) tent += deltaTentativas;

    localStorage.setItem('fixe_kpi_jogos', String(jogos));
    localStorage.setItem('fixe_kpi_tentativas', String(tent));
    carregarKpis();
  }

  // ======================================================
  // PROFESSOR - CRIADOR DE JOGOS
  // ======================================================
  function configurarProfessor() {
    estado.jogoEmCriacao = {
      titulo: '',
      linkFixacao: '',
      expiraDias: 0,
      tempoTotalSegundos: 0,
      tagBncc: '',
      modoLaboratorio: false
    };
    estado.questoesJogo = [];
    estado.indiceQuestaoEdicao = null;

    // Stepper
    const btnPasso2 = $('#btn-ir-passo-2');
    const btnPasso3Direto = $('#btn-ir-passo-3');
    const btnVoltar1 = $('#btn-voltar-passo-1');
    const btnVoltar2 = $('#btn-voltar-passo-2');

    if (btnPasso2) {
      btnPasso2.addEventListener('click', () => {
        if (salvarMetadados()) irParaPasso(2);
      });
    }
    if (btnPasso3Direto) {
      btnPasso3Direto.addEventListener('click', () => {
        if (!salvarMetadados()) return;
        if (estado.questoesJogo.length === 0) {
          alert('Adicione pelo menos uma questão antes de continuar.');
          return;
        }
        montarResumoJogo();
        irParaPasso(3);
      });
    }
    if (btnVoltar1) {
      btnVoltar1.addEventListener('click', () => irParaPasso(1));
    }
    if (btnVoltar2) {
      btnVoltar2.addEventListener('click', () => irParaPasso(2));
    }

    // Tipo de questão
    const selectTipo = $('#q-tipo');
    if (selectTipo) {
      selectTipo.addEventListener('change', atualizarAreaTipo);
      atualizarAreaTipo();
    }

    // Botões dinâmicos
    const btnAddAlternativa = $('#btn-add-alternativa');
    if (btnAddAlternativa) {
      btnAddAlternativa.addEventListener('click', () => adicionarAlternativa());
      for (let i = 0; i < 3; i++) adicionarAlternativa();
    }

    const btnAddPasso = $('#btn-add-passo');
    if (btnAddPasso) {
      btnAddPasso.addEventListener('click', () => adicionarPasso());
    }

    const btnAddPar = $('#btn-add-par');
    if (btnAddPar) {
      btnAddPar.addEventListener('click', () => adicionarPar());
    }

    // Toolbar do enunciado
    $$('.toolbar.mini button[data-cmd]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cmd = btn.getAttribute('data-cmd');
        document.execCommand(cmd, false, null);
      });
    });

    // Botão salvar questão
    const btnSalvarQuestao = $('#btn-salvar-questao');
    if (btnSalvarQuestao) {
      btnSalvarQuestao.addEventListener('click', salvarQuestaoAtual);
    }

    // Botão publicar jogo
    const btnPublicar = $('#btn-publicar-jogo');
    if (btnPublicar) {
      btnPublicar.addEventListener('click', publicarJogo);
    }

    // Copiar código
    const btnCopiar = $('#btn-copiar-codigo');
    if (btnCopiar) {
      btnCopiar.addEventListener('click', () => {
        const codigo = $('#pub-codigo')?.textContent || '';
        if (!codigo) return;
        navigator.clipboard.writeText(codigo)
          .then(() => alert('Código copiado para a área de transferência.'))
          .catch(() => alert('Não foi possível copiar o código.'));
      });
    }

    // Exportar JSON
    const btnExportarJson = $('#btn-exportar-json');
    if (btnExportarJson) {
      btnExportarJson.addEventListener('click', () => {
        if (!estado.jogoEmCriacao || !estado.jogoEmCriacao.codigo) {
          alert('Publique o jogo antes de exportar o JSON.');
          return;
        }
        const blob = new Blob(
          [JSON.stringify(estado.jogoEmCriacao, null, 2)],
          { type: 'application/json' }
        );
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `fixe_${estado.jogoEmCriacao.codigo}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      });
    }

    function irParaPasso(n) {
      $$('.step-pane').forEach((pane) => pane.classList.remove('ativo'));
      $$('#tela-professor .step').forEach((s) => s.classList.remove('ativo'));
      const alvoPane = $('#passo-' + n);
      const alvoStep = $(`#tela-professor .step[data-passo="${n}"]`);
      if (alvoPane) alvoPane.classList.add('ativo');
      if (alvoStep) alvoStep.classList.add('ativo');
    }
  }

  // -------------------- Metadados -----------------------
  function salvarMetadados() {
    const titulo = $('#jogo-titulo').value.trim();
    const link = $('#jogo-link').value.trim();
    const expiraDias = parseInt($('#jogo-expira').value || '0', 10);
    const tempoMin = parseInt($('#jogo-tempo-total').value || '0', 10);
    const tagBncc = $('#jogo-tag-bncc').value.trim();
    const modoLab = $('#jogo-modo-lab').checked;

    if (!titulo) {
      alert('Informe um título para o jogo.');
      $('#jogo-titulo').focus();
      return false;
    }

    estado.jogoEmCriacao = {
      titulo,
      linkFixacao: link,
      expiraDias: isNaN(expiraDias) ? 0 : expiraDias,
      tempoTotalSegundos: isNaN(tempoMin) ? 0 : tempoMin * 60,
      tagBncc,
      modoLaboratorio: modoLab
    };
    return true;
  }

  // -------------------- Área de tipos -------------------
  function atualizarAreaTipo() {
    const valor = $('#q-tipo').value;
    $$('#area-tipo .tipo-bloco').forEach((div) => {
      const t = div.getAttribute('data-tipo');
      const alt = div.getAttribute('data-tipo-alt');
      if (t === valor || (alt && alt === valor)) {
        div.style.display = 'block';
      } else {
        div.style.display = 'none';
      }
    });
  }

  // ------- construtores de campos dinâmicos -------------
  function adicionarAlternativa(texto = '', correta = false) {
    const container = $('#lista-alternativas');
    if (!container) return;

    const linha = document.createElement('div');
    linha.className = 'linha-alternativa';

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'alt-texto';
    input.placeholder = 'Texto da alternativa';
    input.value = texto;

    const labelCheck = document.createElement('label');
    labelCheck.className = 'alt-correta-label';

    const check = document.createElement('input');
    check.type = 'checkbox';
    check.className = 'alt-correta';
    check.checked = correta;

    labelCheck.appendChild(check);
    labelCheck.appendChild(document.createTextNode(' Correta'));

    const btnRemover = document.createElement('button');
    btnRemover.type = 'button';
    btnRemover.className = 'btn ghost btn-remover-alt';
    btnRemover.textContent = 'Remover';
    btnRemover.addEventListener('click', () => linha.remove());

    linha.appendChild(input);
    linha.appendChild(labelCheck);
    linha.appendChild(btnRemover);

    container.appendChild(linha);
  }

  function adicionarPasso(texto = '') {
    const container = $('#lista-passos');
    if (!container) return;
    const linha = document.createElement('div');
    linha.className = 'linha-passo';

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'passo-texto';
    input.placeholder = 'Descrição do passo na ordem correta';
    input.value = texto;

    const btnRemover = document.createElement('button');
    btnRemover.type = 'button';
    btnRemover.className = 'btn ghost';
    btnRemover.textContent = 'Remover';
    btnRemover.addEventListener('click', () => linha.remove());

    linha.appendChild(input);
    linha.appendChild(btnRemover);
    container.appendChild(linha);
  }

  function adicionarPar(a = '', b = '') {
    const container = $('#lista-pares');
    if (!container) return;
    const linha = document.createElement('div');
    linha.className = 'linha-par';

    const inputA = document.createElement('input');
    inputA.type = 'text';
    inputA.className = 'par-a';
    inputA.placeholder = 'Parte A';
    inputA.value = a;

    const inputB = document.createElement('input');
    inputB.type = 'text';
    inputB.className = 'par-b';
    inputB.placeholder = 'Parte B';
    inputB.value = b;

    const btnRemover = document.createElement('button');
    btnRemover.type = 'button';
    btnRemover.className = 'btn ghost';
    btnRemover.textContent = 'Remover';
    btnRemover.addEventListener('click', () => linha.remove());

    linha.appendChild(inputA);
    linha.appendChild(inputB);
    linha.appendChild(btnRemover);
    container.appendChild(linha);
  }

  // -------------------- Salvar questão ------------------
  function salvarQuestaoAtual() {
    const aviso = $('#q-aviso');
    if (aviso) aviso.textContent = '';

    if (!estado.jogoEmCriacao) {
      if (!salvarMetadados()) return;
    }

    const tipo = $('#q-tipo').value;
    const enunciadoHtml = $('#q-enunciado').innerHTML.trim();
    const justificativa = $('#q-justificativa').value.trim();
    const dica1 = $('#q-dica1').value.trim();
    const dica2 = $('#q-dica2').value.trim();
    const tagBncc = $('#q-tag-bncc').value.trim();

    if (!enunciadoHtml) {
      if (aviso) aviso.textContent = 'Digite o enunciado da questão.';
      return;
    }

    let config = {};

    if (tipo === 'single' || tipo === 'multi') {
      const linhas = $$('#lista-alternativas .linha-alternativa');
      const alternativas = linhas.map((l) => ({
        texto: l.querySelector('.alt-texto').value.trim(),
        correta: l.querySelector('.alt-correta').checked
      })).filter(a => a.texto);

      if (alternativas.length < 2) {
        if (aviso) aviso.textContent = 'Crie pelo menos duas alternativas.';
        return;
      }

      const qtdCorretas = alternativas.filter(a => a.correta).length;
      if (qtdCorretas === 0) {
        if (aviso) aviso.textContent = 'Marque pelo menos uma alternativa correta.';
        return;
      }
      if (tipo === 'single' && qtdCorretas > 1) {
        if (aviso) aviso.textContent = 'No tipo “uma correta”, marque somente uma alternativa.';
        return;
      }

      config.alternativas = alternativas;
    } else if (tipo === 'vf') {
      const selecionado = document.querySelector('input[name="vf-correta"]:checked');
      config.correta = selecionado ? selecionado.value : 'V';
    } else if (tipo === 'ordem') {
      const passos = $$('#lista-passos .passo-texto')
        .map((i) => i.value.trim())
        .filter((t) => t);
      if (passos.length < 2) {
        if (aviso) aviso.textContent = 'Crie pelo menos dois passos.';
        return;
      }
      config.passos = passos;
    } else if (tipo === 'associacao') {
      const linhas = $$('#lista-pares .linha-par');
      const pares = linhas.map((l) => ({
        a: l.querySelector('.par-a').value.trim(),
        b: l.querySelector('.par-b').value.trim()
      })).filter(p => p.a && p.b);
      if (pares.length < 1) {
        if (aviso) aviso.textContent = 'Crie pelo menos um par para associação.';
        return;
      }
      config.pares = pares;
    } else if (tipo === 'lacunas') {
      const texto = $('#q-texto-lacunas').value.trim();
      if (!texto) {
        if (aviso) aviso.textContent = 'Digite o texto com lacunas.';
        return;
      }
      config.textoLacunas = texto;
    } else if (tipo === 'numerica') {
      const valor = parseFloat($('#q-valor-numerico').value);
      const tol = parseFloat($('#q-tolerancia').value || '0');
      if (isNaN(valor)) {
        if (aviso) aviso.textContent = 'Informe um valor numérico correto.';
        return;
      }
      config.valorCorreto = valor;
      config.tolerancia = isNaN(tol) ? 0 : tol;
    }

    const questao = {
      tipo,
      enunciadoHtml,
      justificativa,
      dica1,
      dica2,
      tagBncc,
      config
    };

    if (estado.indiceQuestaoEdicao !== null) {
      estado.questoesJogo[estado.indiceQuestaoEdicao] = questao;
      estado.indiceQuestaoEdicao = null;
    } else {
      estado.questoesJogo.push(questao);
    }

    limparFormularioQuestao();
    renderizarListaQuestoes();

    if (aviso) aviso.textContent = 'Questão salva com sucesso.';
  }

  function limparFormularioQuestao() {
    $('#q-enunciado').innerHTML = '';
    $('#q-justificativa').value = '';
    $('#q-dica1').value = '';
    $('#q-dica2').value = '';
    $('#q-tag-bncc').value = '';

    $('#lista-alternativas').innerHTML = '';
    for (let i = 0; i < 3; i++) adicionarAlternativa();

    $('#lista-passos').innerHTML = '';
    $('#lista-pares').innerHTML = '';
    $('#q-texto-lacunas').value = '';
    $('#q-valor-numerico').value = '';
    $('#q-tolerancia').value = '';
  }

  function renderizarListaQuestoes() {
    const lista = $('#lista-questoes');
    if (!lista) return;
    lista.innerHTML = '';

    estado.questoesJogo.forEach((q, idx) => {
      const div = document.createElement('div');
      div.className = 'q-item-lista';

      const tipoLabel = traduzirTipo(q.tipo);
      const enunciadoTexto = removerTags(q.enunciadoHtml);
      const titulo = `Q${idx + 1} • ${tipoLabel}`;

      div.innerHTML = `
        <div class="q-item-header">
          <strong>${titulo}</strong>
          ${q.tagBncc ? `<span class="badge badge-bncc">${q.tagBncc}</span>` : ''}
        </div>
        <div class="q-item-body">
          ${enunciadoTexto}
        </div>
        <div class="q-item-actions">
          <button type="button" class="btn ghost btn-editar-questao" data-indice="${idx}">Editar</button>
          <button type="button" class="btn ghost btn-remover-questao" data-indice="${idx}">Remover</button>
        </div>
      `;

      lista.appendChild(div);
    });

    lista.querySelectorAll('.btn-remover-questao').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = parseInt(btn.getAttribute('data-indice'), 10);
        if (!isNaN(i) && confirm('Remover esta questão?')) {
          estado.questoesJogo.splice(i, 1);
          renderizarListaQuestoes();
        }
      });
    });

    lista.querySelectorAll('.btn-editar-questao').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = parseInt(btn.getAttribute('data-indice'), 10);
        if (!isNaN(i)) carregarQuestaoParaEdicao(i);
      });
    });
  }

  function carregarQuestaoParaEdicao(indice) {
    const q = estado.questoesJogo[indice];
    if (!q) return;
    estado.indiceQuestaoEdicao = indice;

    $('#q-tipo').value = q.tipo;
    atualizarAreaTipo();

    $('#q-enunciado').innerHTML = q.enunciadoHtml;
    $('#q-justificativa').value = q.justificativa || '';
    $('#q-dica1').value = q.dica1 || '';
    $('#q-dica2').value = q.dica2 || '';
    $('#q-tag-bncc').value = q.tagBncc || '';

    if (q.tipo === 'single' || q.tipo === 'multi') {
      $('#lista-alternativas').innerHTML = '';
      (q.config.alternativas || []).forEach((alt) => {
        adicionarAlternativa(alt.texto, alt.correta);
      });
    } else if (q.tipo === 'vf') {
      const valor = q.config.correta || 'V';
      const radio = document.querySelector(`input[name="vf-correta"][value="${valor}"]`);
      if (radio) radio.checked = true;
    } else if (q.tipo === 'ordem') {
      $('#lista-passos').innerHTML = '';
      (q.config.passos || []).forEach((p) => adicionarPasso(p));
    } else if (q.tipo === 'associacao') {
      $('#lista-pares').innerHTML = '';
      (q.config.pares || []).forEach((p) => adicionarPar(p.a, p.b));
    } else if (q.tipo === 'lacunas') {
      $('#q-texto-lacunas').value = q.config.textoLacunas || '';
    } else if (q.tipo === 'numerica') {
      $('#q-valor-numerico').value = q.config.valorCorreto ?? '';
      $('#q-tolerancia').value = q.config.tolerancia ?? '';
    }
  }

  function traduzirTipo(tipo) {
    switch (tipo) {
      case 'single': return 'múltipla escolha – 1 correta';
      case 'multi': return 'múltipla escolha – várias corretas';
      case 'vf': return 'verdadeiro ou falso';
      case 'ordem': return 'ordenar passos';
      case 'associacao': return 'associação';
      case 'lacunas': return 'lacunas';
      case 'numerica': return 'numérica';
      default: return tipo;
    }
  }

  function removerTags(html) {
    const div = document.createElement('div');
    div.innerHTML = html;
    return div.textContent || div.innerText || '';
  }

  // -------------------- Resumo do jogo ------------------
  function montarResumoJogo() {
    const res = $('#resumo-jogo');
    if (!res || !estado.jogoEmCriacao) return;

    const j = estado.jogoEmCriacao;
    const qtd = estado.questoesJogo.length;

    const tempo = j.tempoTotalSegundos
      ? formatarTempoSegundos(j.tempoTotalSegundos)
      : 'Sem limite';

    res.innerHTML = `
      <p><strong>Título:</strong> ${j.titulo}</p>
      <p><strong>Questões:</strong> ${qtd}</p>
      <p><strong>Link de fixação:</strong> ${
        j.linkFixacao
          ? `<span class="texto-link">${encurtarLink(j.linkFixacao)}</span>`
          : 'Não informado'
      }</p>
      <p><strong>Tempo total:</strong> ${tempo}</p>
      <p><strong>BNCC do jogo:</strong> ${j.tagBncc || 'Não informado'}</p>
      <p><strong>Modo laboratório:</strong> ${j.modoLaboratorio ? 'Ativado' : 'Desativado'}</p>
    `;
  }

  function encurtarLink(url) {
    if (!url) return '';
    if (url.length <= 80) return url;
    return url.slice(0, 77) + '...';
  }

  // -------------------- Publicar jogo -------------------
  async function publicarJogo() {
    try {
      if (!salvarMetadados()) return;
      if (estado.questoesJogo.length === 0) {
        alert('Adicione pelo menos uma questão antes de publicar.');
        return;
      }

      const codigo = gerarCodigoJogo();

      const base = estado.jogoEmCriacao;
      const novoJogo = {
        codigo,
        titulo: base.titulo,
        linkFixacao: base.linkFixacao,
        expiraDias: base.expiraDias,
        tempoTotalSegundos: base.tempoTotalSegundos,
        tagBncc: base.tagBncc,
        modoLaboratorio: base.modoLaboratorio === true,
        questoes: estado.questoesJogo.slice()
      };

      if (novoJogo.expiraDias && novoJogo.expiraDias > 0) {
        novoJogo.expiraEm = Date.now() + novoJogo.expiraDias * 24 * 60 * 60 * 1000;
      }

      await apiSalvarJogo(novoJogo);

      estado.jogoEmCriacao = { ...novoJogo };

      atualizarKpis(1, 0);

      montarResumoJogo();
      mostrarPublicacao(novoJogo);

      alert('Jogo publicado com sucesso no servidor!');
    } catch (e) {
      console.error(e);
      alert('Erro ao publicar o jogo no servidor.');
    }
  }

  function gerarCodigoJogo() {
    const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let c = '';
    for (let i = 0; i < 5; i++) {
      c += letras.charAt(Math.floor(Math.random() * letras.length));
    }
    return c;
  }

  function mostrarPublicacao(jogo) {
    const area = $('#area-publicacao');
    const codSpan = $('#pub-codigo');
    if (!area || !codSpan) return;

    codSpan.textContent = jogo.codigo;
    area.style.display = 'block';

    const canvas = $('#qrcode-canvas');
    if (canvas && typeof QRious !== 'undefined') {
      const url = window.location.origin + window.location.pathname + '?jogo=' + encodeURIComponent(jogo.codigo);
      estado.qr = new QRious({
        element: canvas,
        value: url,
        size: 220
      });
    }
  }

  // ======================================================
  // ALUNO - ENTRAR NO JOGO
  // ======================================================
  function configurarAluno() {
    const btn = $('#btn-aluno-iniciar');
    if (!btn) return;

    btn.addEventListener('click', async () => {
      const codigo = $('#aluno-codigo').value.trim();
      const nome = $('#aluno-nome').value.trim();
      const aviso = $('#aluno-aviso');

      if (aviso) aviso.textContent = '';

      if (!codigo) {
        if (aviso) aviso.textContent = 'Digite o código do jogo.';
        return;
      }
      if (!nome) {
        if (aviso) aviso.textContent = 'Digite o seu nome.';
        return;
      }

      try {
        const jogo = await apiObterJogo(codigo);
        iniciarQuizParaAluno(jogo, nome);
      } catch (e) {
        console.error(e);
        if (aviso) aviso.textContent = 'Jogo não encontrado. Confira o código.';
      }
    });
  }

  function iniciarQuizParaAluno(jogo, nomeAluno) {
    estado.jogoAtual = jogo;
    estado.indiceQuestaoAtual = 0;
    estado.respostasAluno = [];
    estado.alunoAtual = {
      nome: nomeAluno,
      modoLab: jogo.modoLaboratorio === true
    };
    estado.tempoInicioJogo = Date.now();
    estado.jogoEncerradoPorTempo = false;

    if (estado.timerInterval) clearInterval(estado.timerInterval);
    if (jogo.tempoTotalSegundos && jogo.tempoTotalSegundos > 0) {
      estado.timerInterval = setInterval(atualizarTempoQuiz, 1000);
    } else {
      const tempoSpan = $('#quiz-tempo');
      if (tempoSpan) tempoSpan.textContent = '';
    }

    atualizarTelaQuiz();
    mostrarTela('tela-quiz');
  }

  // ======================================================
  // QUIZ - EXECUÇÃO PELO ALUNO
  // ======================================================
  function configurarQuiz() {
    const btnDica1 = $('#btn-dica1');
    const btnDica2 = $('#btn-dica2');
    const btnVoltar = $('#btn-voltar-questao');
    const btnVerificar = $('#btn-verificar');

    if (btnDica1) {
      btnDica1.addEventListener('click', () => mostrarDica(1));
    }
    if (btnDica2) {
      btnDica2.addEventListener('click', () => mostrarDica(2));
    }
    if (btnVoltar) {
      btnVoltar.addEventListener('click', () => {
        if (!estado.jogoAtual) return;
        if (estado.alunoAtual?.modoLab) return;
        if (estado.indiceQuestaoAtual > 0) {
          estado.indiceQuestaoAtual--;
          atualizarTelaQuiz();
        }
      });
    }
    if (btnVerificar) {
      btnVerificar.addEventListener('click', () => {
        if (!estado.jogoAtual) return;
        if (btnVerificar.dataset.estado === 'proxima') {
          if (estado.indiceQuestaoAtual < estado.jogoAtual.questoes.length - 1) {
            estado.indiceQuestaoAtual++;
            atualizarTelaQuiz();
          } else {
            finalizarJogo(false);
          }
        } else {
          verificarRespostaAtual();
        }
      });
    }

    const btnIrRevisao = $('#btn-ir-revisao');
    if (btnIrRevisao) {
      btnIrRevisao.addEventListener('click', () => {
        mostrarTela('tela-revisao');
      });
    }
  }

  function atualizarTelaQuiz() {
    const jogo = estado.jogoAtual;
    if (!jogo) return;

    const q = jogo.questoes[estado.indiceQuestaoAtual];
    if (!q) return;

    $('#quiz-titulo').textContent = jogo.titulo;
    const metaAluno = $('#quiz-meta-aluno');
    if (metaAluno) {
      metaAluno.textContent = `${estado.alunoAtual.nome} • Questão ${estado.indiceQuestaoAtual + 1} de ${jogo.questoes.length}`;
    }
     // Atualiza badge "Questão X de Y"
    const indiceEl = $('#quiz-indice');
    if (indiceEl) {
        const atual = estado.indiceQuestaoAtual + 1;
        const total = jogo.questoes.length;
        const perc = Math.round((atual / total) * 100);

        indiceEl.innerHTML = `
            <span class="qi-perc">${perc}% concluído</span>
        `;
    }

    const fixacao = $('#quiz-fixacao');
    if (fixacao) {
      if (jogo.linkFixacao) {
        const texto = encurtarLink(jogo.linkFixacao);
        fixacao.innerHTML = `
          Material complementar:
          <a href="${jogo.linkFixacao}" target="_blank" rel="noopener">
            ${texto}
          </a>
        `;
        fixacao.style.display = 'block';
      } else {
        fixacao.textContent = '';
        fixacao.style.display = 'none';
      }
    }

    atualizarTempoQuiz(true);

    const avisoLab = $('#quiz-modo-lab');
    if (avisoLab) {
      if (estado.alunoAtual.modoLab) {
        avisoLab.innerHTML = 'Este jogo está em modo laboratório: não é possível voltar para questões anteriores.';
        avisoLab.style.display = 'flex';
      } else {
        avisoLab.textContent = '';
        avisoLab.style.display = 'none';
      }
    }

    const barra = $('#quiz-barra');
    if (barra) {
      const perc = ((estado.indiceQuestaoAtual + 1) / jogo.questoes.length) * 100;
      barra.style.width = perc + '%';
    }
    const pips = $('#quiz-pips');
    if (pips) {
      pips.innerHTML = '';
      for (let i = 0; i < jogo.questoes.length; i++) {
        const span = document.createElement('span');
        span.className = 'pip';
        if (i === estado.indiceQuestaoAtual) span.classList.add('atual');
        const resp = estado.respostasAluno[i];
        if (resp) span.classList.add(resp.correta ? 'acerto' : 'erro');
        pips.appendChild(span);
      }
    }

    $('#quiz-enunciado').innerHTML = q.enunciadoHtml;

    const area = $('#quiz-area');
    area.innerHTML = '';
    montarInputQuestao(area, q);

    const btnD1 = $('#btn-dica1');
    const btnD2 = $('#btn-dica2');
    if (btnD1) btnD1.disabled = !q.dica1;
    if (btnD2) btnD2.disabled = !q.dica2;

    const fb = $('#quiz-feedback');
    if (fb) {
      fb.style.display = 'none';
      fb.classList.remove('ok', 'err', 'info', 'visivel');
      fb.innerHTML = '';
    }

    const btnVoltar = $('#btn-voltar-questao');
    if (btnVoltar) {
      btnVoltar.disabled = estado.indiceQuestaoAtual === 0 || estado.alunoAtual.modoLab;
    }
    const btnVerificar = $('#btn-verificar');
    if (btnVerificar) {
      btnVerificar.textContent = 'Verificar';
      btnVerificar.dataset.estado = 'verificar';
    }
  }

  function montarInputQuestao(area, q) {
    if (q.tipo === 'single' || q.tipo === 'multi') {
      const tipoInput = q.tipo === 'single' ? 'radio' : 'checkbox';
      const grupo = 'q-opcoes';

      const lista = document.createElement('div');
      lista.className = 'opcoes-lista';

      (q.config.alternativas || []).forEach((alt, idx) => {
        const linha = document.createElement('label');
        linha.className = 'linha-opcao';

        const input = document.createElement('input');
        input.type = tipoInput;
        input.name = grupo;
        input.value = String(idx);

        const span = document.createElement('span');
        span.textContent = alt.texto;

        linha.appendChild(input);
        linha.appendChild(span);
        lista.appendChild(linha);
      });

      area.appendChild(lista);
    } else if (q.tipo === 'vf') {
      const lista = document.createElement('div');
      lista.className = 'opcoes-lista';

      ['V', 'F'].forEach((val) => {
        const linha = document.createElement('label');
        linha.className = 'linha-opcao';

        const input = document.createElement('input');
        input.type = 'radio';
        input.name = 'q-vf';
        input.value = val;

        const span = document.createElement('span');
        span.textContent = val === 'V' ? 'Verdadeiro' : 'Falso';

        linha.appendChild(input);
        linha.appendChild(span);
        lista.appendChild(linha);
      });

      area.appendChild(lista);
    } else if (q.tipo === 'ordem') {
      const lista = document.createElement('ul');
      lista.className = 'lista-ordem';

      const passos = (q.config.passos || []).map((texto, idx) => ({
        texto,
        idxOriginal: idx
      }));
      const embaralhados = passos.slice().sort(() => Math.random() - 0.5);

      embaralhados.forEach((p) => {
        const li = document.createElement('li');
        li.className = 'item-ordem';
        li.dataset.idxOriginal = String(p.idxOriginal);

        const span = document.createElement('span');
        span.textContent = p.texto;

        const btnUp = document.createElement('button');
        btnUp.type = 'button';
        btnUp.className = 'btn ghost btn-up';
        btnUp.textContent = '↑';

        const btnDown = document.createElement('button');
        btnDown.type = 'button';
        btnDown.className = 'btn ghost btn-down';
        btnDown.textContent = '↓';

        btnUp.addEventListener('click', () => moverItem(li, -1));
        btnDown.addEventListener('click', () => moverItem(li, 1));

        li.appendChild(span);
        li.appendChild(btnUp);
        li.appendChild(btnDown);
        lista.appendChild(li);
      });

      area.appendChild(lista);
    } else if (q.tipo === 'associacao') {
      const lista = document.createElement('div');
      lista.className = 'assoc-lista';

      const pares = q.config.pares || [];
      const valoresB = pares.map((p) => p.b);
      const opcoesB = valoresB.slice().sort(() => Math.random() - 0.5);

      pares.forEach((p, idx) => {
        const linha = document.createElement('div');
        linha.className = 'assoc-item';

        const span = document.createElement('span');
        span.textContent = p.a;

        const sel = document.createElement('select');
        sel.className = 'assoc-select';
        sel.dataset.idx = String(idx);

        const optVazio = document.createElement('option');
        optVazio.value = '';
        optVazio.textContent = 'Selecione';
        sel.appendChild(optVazio);

        opcoesB.forEach((b) => {
          const opt = document.createElement('option');
          opt.value = b;
          opt.textContent = b;
          sel.appendChild(opt);
        });

        linha.appendChild(span);
        linha.appendChild(sel);
        lista.appendChild(linha);
      });

      area.appendChild(lista);
    } else if (q.tipo === 'lacunas') {
      const texto = q.config.textoLacunas || '';
      const partes = [];
      const respostas = [];
      const regex = /\[\[(.+?)\]\]/g;
      let ultimoIndice = 0;
      let match;
      while ((match = regex.exec(texto)) !== null) {
        partes.push(texto.slice(ultimoIndice, match.index));
        respostas.push(match[1]);
        ultimoIndice = regex.lastIndex;
      }
      partes.push(texto.slice(ultimoIndice));

      const cont = document.createElement('p');
      cont.className = 'lacunas-paragrafo';

      partes.forEach((parte, i) => {
        cont.appendChild(document.createTextNode(parte));
        if (i < respostas.length) {
          const inp = document.createElement('input');
          inp.type = 'text';
          inp.className = 'lacuna-input';
          inp.dataset.respostaCorreta = respostas[i];
          cont.appendChild(inp);
        }
      });

      area.appendChild(cont);
    } else if (q.tipo === 'numerica') {
      const input = document.createElement('input');
      input.type = 'number';
      input.step = 'any';
      input.className = 'input-numerico';
      area.appendChild(input);
    }
  }

  // mover item DOM na questão de ordem
  function moverItem(li, direcao) {
    const lista = li.parentElement;
    if (!lista) return;
    const itens = Array.from(lista.children);
    const idx = itens.indexOf(li);
    const novoIdx = idx + direcao;
    if (novoIdx < 0 || novoIdx >= itens.length) return;

    if (direcao === -1) {
      lista.insertBefore(li, itens[novoIdx]);
    } else {
      const ref = itens[novoIdx].nextSibling;
      lista.insertBefore(li, ref);
    }
  }

  // -------------------- Dica e Feedback -----------------
  function mostrarDica(num) {
    const jogo = estado.jogoAtual;
    if (!jogo) return;
    const q = jogo.questoes[estado.indiceQuestaoAtual];
    if (!q) return;

    const texto = num === 1 ? q.dica1 : q.dica2;
    if (!texto) return;

    const fb = $('#quiz-feedback');
    if (!fb) return;

    fb.innerHTML = `
      <div class="feedback-icon" aria-hidden="true">i</div>
      <div class="feedback-body">
        <span class="feedback-title">Dica ${num}</span>
        <p class="feedback-text">${texto}</p>
      </div>
    `;
    fb.classList.remove('ok', 'err');
    fb.classList.add('info', 'visivel');
    fb.style.display = 'flex';
  }

  function verificarRespostaAtual() {
    const jogo = estado.jogoAtual;
    if (!jogo) return;
    const q = jogo.questoes[estado.indiceQuestaoAtual];

    const resultado = corrigirQuestao(q);
    estado.respostasAluno[estado.indiceQuestaoAtual] = resultado;

    const fb = $('#quiz-feedback');
    if (fb) {
      fb.classList.remove('ok', 'err', 'info', 'visivel');

      const correta = resultado.correta;
      const titulo = correta ? 'Resposta correta!' : 'Resposta incorreta';
      const texto =
        q.justificativa ||
        (correta
          ? 'Muito bem! Você marcou a alternativa esperada.'
          : 'Releia o enunciado com atenção e compare com as alternativas antes de avançar.');

      const icone = correta ? '✔' : '!';

      fb.innerHTML = `
        <div class="feedback-icon" aria-hidden="true">${icone}</div>
        <div class="feedback-body">
          <span class="feedback-title">${titulo}</span>
          <p class="feedback-text">${texto}</p>
        </div>
      `;

      fb.classList.add(correta ? 'ok' : 'err', 'visivel');
      fb.style.display = 'flex';
    }

    const pips = $('#quiz-pips');
    if (pips) {
      const pip = pips.children[estado.indiceQuestaoAtual];
      if (pip) {
        pip.classList.remove('acerto', 'erro');
        pip.classList.add(resultado.correta ? 'acerto' : 'erro');
      }
    }

    const btnVerificar = $('#btn-verificar');
    if (btnVerificar) {
      if (estado.indiceQuestaoAtual < jogo.questoes.length - 1) {
        btnVerificar.textContent = 'Próxima';
      } else {
        btnVerificar.textContent = 'Finalizar';
      }
      btnVerificar.dataset.estado = 'proxima';
    }
  }

  function corrigirQuestao(q) {
    if (q.tipo === 'single' || q.tipo === 'multi') {
      const marcados = Array.from(document.querySelectorAll('#quiz-area input[type="radio"], #quiz-area input[type="checkbox"]'))
        .filter((i) => i.checked)
        .map((i) => parseInt(i.value, 10));

      const corretas = (q.config.alternativas || [])
        .map((a, idx) => (a.correta ? idx : -1))
        .filter((idx) => idx >= 0);

      const mesmaQtd = marcados.length === corretas.length;
      const todosEstao = marcados.every((idx) => corretas.includes(idx));

      return {
        tipo: q.tipo,
        correta: mesmaQtd && todosEstao,
        respostaAluno: marcados,
        gabarito: corretas
      };
    } else if (q.tipo === 'vf') {
      const marcado = document.querySelector('#quiz-area input[name="q-vf"]:checked');
      const resp = marcado ? marcado.value : '';
      const correta = resp === q.config.correta;
      return {
        tipo: 'vf',
        correta,
        respostaAluno: resp,
        gabarito: q.config.correta
      };
    } else if (q.tipo === 'ordem') {
      const itens = Array.from(document.querySelectorAll('.lista-ordem .item-ordem'));
      const ordemAluno = itens.map((li) => parseInt(li.dataset.idxOriginal, 10));
      const ordemCorreta = (q.config.passos || []).map((_, idx) => idx);

      const correta = ordemAluno.length === ordemCorreta.length &&
        ordemAluno.every((v, i) => v === ordemCorreta[i]);

      return {
        tipo: 'ordem',
        correta,
        respostaAluno: ordemAluno,
        gabarito: ordemCorreta
      };
    } else if (q.tipo === 'associacao') {
      const pares = q.config.pares || [];
      const selects = Array.from(document.querySelectorAll('.assoc-select'));
      let correta = true;
      const respAluno = [];
      selects.forEach((sel) => {
        const idx = parseInt(sel.dataset.idx, 10);
        const texto = sel.value;
        respAluno.push(texto);
        if (texto !== pares[idx].b) correta = false;
      });
      return {
        tipo: 'associacao',
        correta,
        respostaAluno: respAluno,
        gabarito: pares.map((p) => p.b)
      };
    } else if (q.tipo === 'lacunas') {
      const inputs = Array.from(document.querySelectorAll('.lacuna-input'));
      let correta = true;
      const respAluno = [];
      const gabarito = [];
      inputs.forEach((inp) => {
        const resp = inp.value.trim();
        const gab = inp.dataset.respostaCorreta;
        respAluno.push(resp);
        gabarito.push(gab);
        if (resp.toLowerCase() !== gab.toLowerCase()) correta = false;
      });
      return {
        tipo: 'lacunas',
        correta,
        respostaAluno: respAluno,
        gabarito
      };
    } else if (q.tipo === 'numerica') {
      const inp = document.querySelector('.input-numerico');
      const valor = parseFloat(inp?.value ?? '');
      const alvo = q.config.valorCorreto;
      const tol = q.config.tolerancia || 0;
      const correta = !isNaN(valor) && Math.abs(valor - alvo) <= tol;
      return {
        tipo: 'numerica',
        correta,
        respostaAluno: valor,
        gabarito: { valor: alvo, tolerancia: tol }
      };
    }

    return { tipo: q.tipo, correta: false };
  }

  // -------------------- Tempo do quiz -------------------
  function atualizarTempoQuiz(soRedesenharCabecalho = false) {
    const jogo = estado.jogoAtual;
    if (!jogo || !jogo.tempoTotalSegundos) return;

    const tempoSpan = $('#quiz-tempo');
    if (!tempoSpan) return;

    const decorrido = (Date.now() - estado.tempoInicioJogo) / 1000;
    let restante = Math.max(0, jogo.tempoTotalSegundos - decorrido);

    tempoSpan.textContent = 'Tempo restante: ' + formatarTempoSegundos(restante);
    
    // destaque automático por porcentagem
const perc = restante / jogo.tempoTotalSegundos;

tempoSpan.classList.remove('alerta', 'critico');

if (perc <= 0.10) {
    tempoSpan.classList.add('critico');
} else if (perc <= 0.25) {
    tempoSpan.classList.add('alerta');
}


    if (restante <= 0 && !soRedesenharCabecalho && !estado.jogoEncerradoPorTempo) {
      estado.jogoEncerradoPorTempo = true;
      clearInterval(estado.timerInterval);
      alert('Tempo esgotado! O jogo será encerrado.');
      finalizarJogo(true);
    }
  }

  function formatarTempoSegundos(seg) {
    seg = Math.floor(seg);
    const min = String(Math.floor(seg / 60)).padStart(2, '0');
    const s = String(seg % 60).padStart(2, '0');
    return `${min}:${s}`;
  }

  async function finalizarJogo(porTempo) {
    const jogo = estado.jogoAtual;
    if (!jogo) return;

    if (estado.timerInterval) {
      clearInterval(estado.timerInterval);
      estado.timerInterval = null;
    }

    const tempoSeg = (Date.now() - estado.tempoInicioJogo) / 1000;
    const acertos = estado.respostasAluno.filter((r) => r && r.correta).length;
    const total = jogo.questoes.length;

    $('#res-acertos').textContent = acertos;
    $('#res-total').textContent = total;
    $('#res-tempo').textContent = formatarTempoSegundos(tempoSeg);

    const msg = $('#res-msg');
    if (msg) {
      msg.textContent = porTempo
        ? 'O tempo do jogo acabou. Veja como você se saiu.'
        : 'Bom trabalho! Veja seu desempenho e revise as questões.';
    }

    prepararRevisao();

    try {
      await apiSalvarResultado({
        codigo_jogo: jogo.codigo,
        aluno_nome: estado.alunoAtual.nome,
        acertos,
        total,
        tempo_segundos: Math.round(tempoSeg),
        detalhes: estado.respostasAluno
      });

      atualizarKpis(0, 1);
    } catch (e) {
      console.error('Erro ao salvar resultado:', e);
    }

    mostrarTela('tela-resultado');
  }

  function prepararRevisao() {
  const jogo = estado.jogoAtual;
  if (!jogo) return;
  const lista = $('#revisao-lista');
  if (!lista) return;

  lista.innerHTML = '';

  jogo.questoes.forEach((q, idx) => {
    const resp = estado.respostasAluno[idx];
    const correta = !!(resp && resp.correta);

    const card = document.createElement('article');
    card.className =
      'card revisao-card ' + (correta ? 'rev-card-ok' : 'rev-card-err');

    // Cabeçalho da questão
    const header = document.createElement('header');
    header.className = 'revisao-card-header';

    const badge = document.createElement('span');
    badge.className = 'rev-badge';
    badge.textContent = `Questão ${idx + 1}`;

    const status = document.createElement('span');
    status.className = 'rev-status ' + (correta ? 'ok' : 'err');
    status.textContent = correta ? 'Acertou' : 'Errou';

    header.appendChild(badge);
    header.appendChild(status);
    card.appendChild(header);

    // Enunciado
    const en = document.createElement('div');
    en.className = 'revisao-enunciado';
    en.innerHTML = q.enunciadoHtml;
    card.appendChild(en);

    // Resumo da resposta x gabarito
    const resumoHtml = formatarResumoResposta(q, resp);
    if (resumoHtml) {
      const blocoResumo = document.createElement('div');
      blocoResumo.className = 'rev-resumo';
      blocoResumo.innerHTML = resumoHtml;
      card.appendChild(blocoResumo);
    }

    // Justificativa do professor
    if (q.justificativa) {
      const jus = document.createElement('p');
      jus.className = 'rev-just';
      jus.innerHTML =
        `<strong>Justificativa do professor</strong><br>${q.justificativa}`;
      card.appendChild(jus);
    }

    lista.appendChild(card);
  });
}
function formatarResumoResposta(q, resp) {
  if (!resp) return '';

  let html = '';

  // Múltipla escolha (1 ou várias corretas)
  if (q.tipo === 'single' || q.tipo === 'multi') {
    const alternativas = q.config.alternativas || [];
    const selecionadas = (resp.respostaAluno || []).map((i) => alternativas[i]?.texto).filter(Boolean);
    const gabarito = (resp.gabarito || []).map((i) => alternativas[i]?.texto).filter(Boolean);

    html += `<p class="rev-resp"><strong>Sua resposta:</strong> ${selecionadas.join('; ') || '—'}</p>`;
    html += `<p class="rev-gab"><strong>Gabarito:</strong> ${gabarito.join('; ')}</p>`;
  }

  // Verdadeiro / Falso
  else if (q.tipo === 'vf') {
    const map = { 'V': 'Verdadeiro', 'F': 'Falso' };
    html += `<p class="rev-resp"><strong>Sua resposta:</strong> ${map[resp.respostaAluno] || '—'}</p>`;
    html += `<p class="rev-gab"><strong>Gabarito:</strong> ${map[resp.gabarito] || ''}</p>`;
  }

  // Ordenar passos
  else if (q.tipo === 'ordem') {
    const passos = q.config.passos || [];
    const ordemAluno = (resp.respostaAluno || []).map((idx) => passos[idx]).filter(Boolean);
    const ordemCorreta = passos;

    html += `<p class="rev-resp"><strong>Sua ordem:</strong> ${ordemAluno.join(' → ') || '—'}</p>`;
    html += `<p class="rev-gab"><strong>Ordem correta:</strong> ${ordemCorreta.join(' → ')}</p>`;
  }

  // Associação
  else if (q.tipo === 'associacao') {
    const pares = q.config.pares || [];
    const respAluno = resp.respostaAluno || [];
    const linhasAluno = pares.map((p, i) => `${p.a} → ${respAluno[i] || '—'}`);
    const linhasGabarito = pares.map((p) => `${p.a} → ${p.b}`);

    html += `<p class="rev-resp"><strong>Sua associação:</strong><br>${linhasAluno.join('<br>')}</p>`;
    html += `<p class="rev-gab"><strong>Gabarito:</strong><br>${linhasGabarito.join('<br>')}</p>`;
  }

  // Lacunas
  else if (q.tipo === 'lacunas') {
    const respAluno = resp.respostaAluno || [];
    const gabarito = resp.gabarito || [];

    html += `<p class="rev-resp"><strong>Sua resposta:</strong> ${respAluno.join(' | ') || '—'}</p>`;
    html += `<p class="rev-gab"><strong>Gabarito:</strong> ${gabarito.join(' | ')}</p>`;
  }

  // Numérica
  else if (q.tipo === 'numerica') {
    const r = resp.respostaAluno;
    const gab = resp.gabarito || {};
    html += `<p class="rev-resp"><strong>Sua resposta:</strong> ${
      (r === null || r === undefined || isNaN(r)) ? '—' : r
    }</p>`;
    html += `<p class="rev-gab"><strong>Gabarito:</strong> ${gab.valor}${
      gab.tolerancia ? ` (±${gab.tolerancia})` : ''
    }</p>`;
  }

  return html;
}


  // ======================================================
  // RESULTADOS - PROFESSOR
  // ======================================================
  function configurarResultados() {
    const btnCarregar = $('#btn-carregar-resultados');
    const btnCsv = $('#btn-exportar-csv');
    const btnImprimir = $('#btn-imprimir-resultados');

    if (btnCarregar) {
      btnCarregar.addEventListener('click', carregarResultadosPorCodigo);
    }
    if (btnCsv) {
      btnCsv.addEventListener('click', exportarResultadosCSV);
    }
    if (btnImprimir) {
      btnImprimir.addEventListener('click', () => window.print());
    }
  }

  let cacheResultados = {
    codigo: null,
    lista: []
  };

  async function carregarResultadosPorCodigo() {
    const cod = $('#res-codigo').value.trim();
    const resumoDiv = $('#resumo-resultados');
    const tabelaWrap = $('#tabela-resultados-wrapper');
    const corpo = $('#tabela-resultados tbody');

    if (!cod) {
      resumoDiv.textContent = 'Digite um código de jogo.';
      tabelaWrap.style.display = 'none';
      return;
    }

    try {
      const dados = await apiObterResultados(cod);
      const resultados = dados.resultados || [];

      cacheResultados = {
        codigo: cod,
        lista: resultados
      };

      if (resultados.length === 0) {
        resumoDiv.textContent = 'Nenhuma tentativa encontrada para este código.';
        tabelaWrap.style.display = 'none';
        return;
      }

      const mediaTempo = resultados.reduce((s, r) => s + r.tempo_segundos, 0) / resultados.length;
      const mediaAcertos = resultados.reduce((s, r) => s + r.acertos / r.total, 0) / resultados.length;

      resumoDiv.innerHTML = `
        <b>${resultados.length}</b> tentativa(s) registradas.
        Média de acertos: ${(mediaAcertos * 100).toFixed(1)}%.
        Tempo médio: ${formatarTempoSegundos(mediaTempo)}.
      `;

      corpo.innerHTML = '';
      resultados.forEach((r) => {
        const tr = document.createElement('tr');
        const perc = (r.acertos / r.total) * 100;
        const data = new Date(r.criado_em);
        tr.innerHTML = `
          <td>${r.aluno_nome}</td>
          <td>${r.acertos}</td>
          <td>${r.total}</td>
          <td>${perc.toFixed(1)}%</td>
          <td>${formatarTempoSegundos(r.tempo_segundos)}</td>
          <td>${data.toLocaleString()}</td>
        `;
        corpo.appendChild(tr);
      });

      tabelaWrap.style.display = 'block';
    } catch (e) {
      console.error(e);
      resumoDiv.textContent = 'Erro ao carregar resultados do servidor.';
      tabelaWrap.style.display = 'none';
    }
  }

  function exportarResultadosCSV() {
    if (!cacheResultados.lista.length) {
      alert('Carregue os resultados antes de exportar.');
      return;
    }

    const linhas = [];
    linhas.push('Aluno;Acertos;Total;%Acerto;Tempo;Data/Hora');

    cacheResultados.lista.forEach((r) => {
      const perc = ((r.acertos / r.total) * 100).toFixed(1) + '%';
      const tempo = formatarTempoSegundos(r.tempo_segundos);
      const data = new Date(r.criado_em).toLocaleString();

      const linha = [
        r.aluno_nome,
        r.acertos,
        r.total,
        perc,
        tempo,
        data
      ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';');
      linhas.push(linha);
    });

    const blob = new Blob([linhas.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `resultados_${cacheResultados.codigo}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  // ======================================================
  // API - comunicação com PHP
  // ======================================================
  async function apiSalvarJogo(novoJogo) {
    const resp = await fetch('salvar_jogo.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        codigo: novoJogo.codigo,
        jogo: novoJogo
      })
    });
    if (!resp.ok) throw new Error('Erro ao salvar jogo');
    return resp.json();
  }

  async function apiObterJogo(codigo) {
    const resp = await fetch('obter_jogo.php?codigo=' + encodeURIComponent(codigo));
    if (!resp.ok) throw new Error('Jogo não encontrado');
    return resp.json();
  }

  async function apiSalvarResultado(dados) {
    const resp = await fetch('salvar_resultado.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dados)
    });
    if (!resp.ok) throw new Error('Erro ao salvar resultado');
    return resp.json();
  }

  async function apiObterResultados(codigo) {
    const resp = await fetch('obter_resultados.php?codigo=' + encodeURIComponent(codigo));
    if (!resp.ok) throw new Error('Erro ao obter resultados');
    return resp.json();
  }

  // ======================================================
  // PWA / SERVICE WORKER
  // ======================================================
  function registrarServiceWorker() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch((e) => {
        console.warn('Falha ao registrar service worker:', e);
      });
    }
  }

  // ======================================================
  // URL com parâmetro ?jogo=CODIGO (para QRCode)
  // ======================================================
  function aplicarJogoDaURL() {
    const params = new URLSearchParams(window.location.search);
    const codigo = params.get('jogo');
    if (!codigo) return;

    const inputCodigo = $('#aluno-codigo');
    if (inputCodigo) {
      inputCodigo.value = codigo;
      mostrarTela('tela-aluno');
      const alvoMenu = $('.menu-item[data-tela="tela-aluno"]');
      if (alvoMenu) ativarMenu(alvoMenu);
    }
  }

})();
