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

  function obterHtmlRich(id) {
    const el = document.getElementById(id);
    if (!el) return '';
    const html = (el.innerHTML || '').replace(/&nbsp;/g, ' ').trim();
    const texto = el.textContent ? el.textContent.trim() : '';
    if (!html || !texto) return '';
    if (html === '<br>') return '';
    return html;
  }

  function setNotice(avisoEl, msg, ok = false) {
    if (!avisoEl) return;
    avisoEl.textContent = msg || '';
    avisoEl.classList.toggle('ok', !!ok);
  }

  // -----------------------------------
  // Estado principal da aplicação
  // -----------------------------------
  const estado = {
    tema: 'escuro',
    contrasteAlto: false,
    jogoEmCriacao: null,      // metadados + configs gerais
    questoesJogo: [],         // questões sendo criadas
    indiceQuestaoEdicao: null,

    jogoAtual: null,          // jogo que o aluno está jogando
    indiceQuestaoAtual: 0,
    respostasAluno: [],
    respostasReforco: [],
    questoesReforco: [],
    modoReforcoAtivo: false,
    resumoReforco: null,
    alunoAtual: null,
    tempoInicioJogo: null,
    tempoInicioQuestao: null,
    tempoLimiteQuestao: null,
    timerInterval: null,
    timerQuestaoInterval: null,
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
    configurarAcessibilidade();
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
  // ACESSIBILIDADE (contraste + atalhos)
  // ======================================================
  function configurarAcessibilidade() {
    const salvoContraste = localStorage.getItem('fixe_contraste');
    if (salvoContraste === 'alto') {
      estado.contrasteAlto = true;
    }
    aplicarContraste();

    const btnContraste = $('#btn-contraste');
    if (btnContraste) {
      btnContraste.addEventListener('click', () => {
        estado.contrasteAlto = !estado.contrasteAlto;
        localStorage.setItem('fixe_contraste', estado.contrasteAlto ? 'alto' : 'padrao');
        aplicarContraste();
      });
    }

    registrarAtalhosTeclado();
  }

  function aplicarContraste() {
    const root = document.documentElement;
    root.setAttribute('data-contraste', estado.contrasteAlto ? 'alto' : 'normal');

    const btnContraste = $('#btn-contraste');
    if (btnContraste) {
      btnContraste.setAttribute('aria-pressed', estado.contrasteAlto ? 'true' : 'false');
      btnContraste.textContent = estado.contrasteAlto ? 'Contraste: ativo' : 'Contraste';
    }
  }

  function registrarAtalhosTeclado() {
    document.addEventListener('keydown', (e) => {
      const alvo = e.target;
      const tag = alvo?.tagName?.toLowerCase();
      const emCampoTexto = (tag === 'input' || tag === 'textarea' || alvo?.isContentEditable);

      // Ctrl+S: salvar questÇœo no modo Professor (passo 2)
      if (e.ctrlKey && (e.key === 's' || e.key === 'S')) {
        const telaProfessorAtiva = $('#tela-professor')?.classList.contains('ativo');
        const passo2Ativo = $('#passo-2')?.classList.contains('ativo');
        if (telaProfessorAtiva && passo2Ativo) {
          e.preventDefault();
          salvarQuestaoAtual();
        }
      }

      // Ctrl+→ ou Alt+N ou Ctrl+Enter: prÇüxima questÇœo/verificar no modo aluno
      const atalhoProxima = (e.ctrlKey && e.key === 'ArrowRight') ||
        (e.altKey && (e.key === 'n' || e.key === 'N')) ||
        (e.ctrlKey && e.key === 'Enter');
      if (atalhoProxima) {
        const telaQuizAtiva = $('#tela-quiz')?.classList.contains('ativo');
        if (telaQuizAtiva && !emCampoTexto) {
          e.preventDefault();
          acionarProximaQuestao();
        }
      }
    });
  }

  function acionarProximaQuestao() {
    const btn = $('#btn-verificar');
    if (btn) btn.click();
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
        const alvoId = btn.getAttribute('data-target');
        const alvo = alvoId ? document.getElementById(alvoId) : null;
        if (alvo) alvo.focus();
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
    linha.className = 'linha-alternativa alternativa-linha';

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
    if (aviso) setNotice(aviso, '');

    try {
      if (!estado.jogoEmCriacao) {
        if (!salvarMetadados()) return;
      }

      const tipoEl = $('#q-tipo');
      if (!tipoEl) {
        if (aviso) setNotice(aviso, 'Tipo de questao nao encontrado.');
        return;
      }
      const tipo = tipoEl.value;
      const enunciadoHtml = obterHtmlRich('q-enunciado');
      const justificativa = obterHtmlRich('q-justificativa');
      const dica1 = obterHtmlRich('q-dica1');
      const dica2 = obterHtmlRich('q-dica2');
      const tagBnccEl = $('#q-tag-bncc');
      const tagBncc = tagBnccEl ? tagBnccEl.value.trim() : '';
      const campoPeso = $('#q-peso');
      const pesoBruto = parseFloat(campoPeso ? campoPeso.value : '1');
      const peso = isNaN(pesoBruto) ? 1 : Math.max(0, pesoBruto);
      const campoTempo = $('#q-tempo');
      const tempoQuestaoBruto = parseInt(campoTempo ? campoTempo.value : '0', 10);
      const tempoQuestaoSegundos = isNaN(tempoQuestaoBruto) ? 0 : Math.max(0, tempoQuestaoBruto);

      if (!enunciadoHtml) {
        if (aviso) setNotice(aviso, 'Digite o enunciado da questao.');
        return;
      }

      let config = {};

      if (tipo === 'single' || tipo === 'multi') {
        const linhas = $$('#lista-alternativas .linha-alternativa');
        const alternativas = linhas.map((l) => ({
          texto: l.querySelector('.alt-texto')?.value.trim() || '',
          correta: !!l.querySelector('.alt-correta')?.checked
        })).filter(a => a.texto);

        if (alternativas.length < 2) {
          if (aviso) setNotice(aviso, 'Crie pelo menos duas alternativas.');
          return;
        }

        const qtdCorretas = alternativas.filter(a => a.correta).length;
        if (qtdCorretas === 0) {
          if (aviso) setNotice(aviso, 'Marque pelo menos uma alternativa correta.');
          return;
        }
        if (tipo === 'single' && qtdCorretas > 1) {
          if (aviso) setNotice(aviso, 'No tipo "uma correta", marque somente uma alternativa.');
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
          if (aviso) setNotice(aviso, 'Crie pelo menos dois passos.');
          return;
        }
        config.passos = passos;
      } else if (tipo === 'associacao') {
        const linhas = $$('#lista-pares .linha-par');
        const pares = linhas.map((l) => ({
          a: l.querySelector('.par-a')?.value.trim() || '',
          b: l.querySelector('.par-b')?.value.trim() || ''
        })).filter(p => p.a && p.b);
        if (pares.length < 1) {
          if (aviso) setNotice(aviso, 'Crie pelo menos um par para associacao.');
          return;
        }
        config.pares = pares;
      } else if (tipo === 'lacunas') {
        const campoTexto = $('#q-texto-lacunas');
        const texto = campoTexto ? campoTexto.value.trim() : '';
        if (!texto) {
          if (aviso) setNotice(aviso, 'Digite o texto com lacunas.');
          return;
        }
        config.textoLacunas = texto;
      } else if (tipo === 'numerica') {
        const campoValor = $('#q-valor-numerico');
        const campoTol = $('#q-tolerancia');
        const valor = parseFloat(campoValor ? campoValor.value : NaN);
        const tol = parseFloat(campoTol ? campoTol.value : '0');
        if (isNaN(valor)) {
          if (aviso) setNotice(aviso, 'Informe um valor numerico correto.');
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
        peso,
        tempoQuestaoSegundos,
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

      if (aviso) setNotice(aviso, 'Questao salva com sucesso.', true);
    } catch (err) {
      console.error('Erro ao salvar questao', err);
      if (aviso) setNotice(aviso, 'Erro ao salvar: ' + (err?.message || 'verifique os campos.'));
    }
  }

  function limparFormularioQuestao() {
    $('#q-enunciado').innerHTML = '';
    $('#q-justificativa').innerHTML = '';
    $('#q-dica1').innerHTML = '';
    $('#q-dica2').innerHTML = '';
    const tagBncc = $('#q-tag-bncc');
    if (tagBncc) tagBncc.value = '';

    $('#lista-alternativas').innerHTML = '';
    for (let i = 0; i < 3; i++) adicionarAlternativa();

    $('#lista-passos').innerHTML = '';
    $('#lista-pares').innerHTML = '';
    $('#q-texto-lacunas').value = '';
    $('#q-valor-numerico').value = '';
    $('#q-tolerancia').value = '';
    const campoPeso = $('#q-peso');
    if (campoPeso) campoPeso.value = '1';
    const campoTempo = $('#q-tempo');
    if (campoTempo) campoTempo.value = '';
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

      const peso = (typeof q.peso === 'number' && !isNaN(q.peso)) ? q.peso : 1;
      const tempoQuestao = (typeof q.tempoQuestaoSegundos === 'number' && q.tempoQuestaoSegundos > 0)
        ? q.tempoQuestaoSegundos
        : null;

      div.innerHTML = `
        <div class="q-item-header">
          <div class="q-item-header-row">
            <strong>${titulo}</strong>
            <div class="q-item-tags">
              <span class="badge pequeno badge-ghost">Peso ${peso}</span>
              ${tempoQuestao ? `<span class="badge pequeno badge-ghost">Tempo ${tempoQuestao}s</span>` : ''}
            </div>
          </div>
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
    $('#q-justificativa').innerHTML = q.justificativa || '';
    $('#q-dica1').innerHTML = q.dica1 || '';
    $('#q-dica2').innerHTML = q.dica2 || '';
    const tagBncc = $('#q-tag-bncc');
    if (tagBncc) tagBncc.value = q.tagBncc || '';
    const campoPeso = $('#q-peso');
    if (campoPeso) campoPeso.value = q.peso ?? 1;
    const campoTempo = $('#q-tempo');
    if (campoTempo) campoTempo.value = q.tempoQuestaoSegundos ?? '';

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
    const totalPeso = estado.questoesJogo.reduce((s, q) => {
      const p = typeof q.peso === 'number' && !isNaN(q.peso) ? q.peso : 1;
      return s + p;
    }, 0);

    const tempo = j.tempoTotalSegundos
      ? formatarTempoSegundos(j.tempoTotalSegundos)
      : 'Sem limite';

    res.innerHTML = `
      <p><strong>Título:</strong> ${j.titulo}</p>
      <p><strong>Questões:</strong> ${qtd}</p>
      <p><strong>Pontos totais (soma dos pesos):</strong> ${totalPeso.toFixed(1)}</p>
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
      alert('Erro ao publicar o jogo no servidor: ' + (e?.message || 'tente novamente'));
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

      if (aviso) setNotice(aviso, '');

      if (!codigo) {
        if (aviso) setNotice(aviso, 'Digite o código do jogo.');
        return;
      }
      if (!nome) {
        if (aviso) setNotice(aviso, 'Digite o seu nome.');
        return;
      }

      try {
        const jogo = await apiObterJogo(codigo);
        iniciarQuizParaAluno(jogo, nome);
      } catch (e) {
        console.error(e);
        if (aviso) setNotice(aviso, 'Jogo não encontrado. Confira o código.');
      }
    });
  }

  function iniciarQuizParaAluno(jogo, nomeAluno) {
    estado.jogoAtual = jogo;
    estado.indiceQuestaoAtual = 0;
    estado.respostasAluno = [];
    estado.respostasReforco = [];
    estado.questoesReforco = [];
    estado.modoReforcoAtivo = false;
    estado.resumoReforco = null;
    const reforcoMsg = $('#res-reforco-msg');
    if (reforcoMsg) reforcoMsg.textContent = '';
    estado.alunoAtual = {
      nome: nomeAluno,
      modoLab: jogo.modoLaboratorio === true
    };
    estado.tempoInicioJogo = Date.now();
    estado.tempoInicioQuestao = null;
    estado.tempoLimiteQuestao = null;
    estado.jogoEncerradoPorTempo = false;

    if (estado.timerInterval) clearInterval(estado.timerInterval);
    if (estado.timerQuestaoInterval) {
      clearInterval(estado.timerQuestaoInterval);
      estado.timerQuestaoInterval = null;
    }
    if (jogo.tempoTotalSegundos && jogo.tempoTotalSegundos > 0) {
      estado.timerInterval = setInterval(atualizarTempoQuiz, 1000);
    } else {
      const tempoSpan = $('#quiz-tempo');
      const timerCard = tempoSpan?.closest('.quiz-timer');
      if (tempoSpan) {
        tempoSpan.textContent = '';
        tempoSpan.classList.remove('alerta', 'critico');
      }
      if (timerCard) timerCard.classList.remove('alerta', 'critico');
    }

    const tempoQuestaoSpan = $('#quiz-tempo-questao');
    if (tempoQuestaoSpan) {
      tempoQuestaoSpan.textContent = '';
      tempoQuestaoSpan.classList.remove('alerta', 'critico');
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
        const questoesAtivas = obterQuestoesAtivas();
        if (btnVerificar.dataset.estado === 'proxima') {
          if (estado.indiceQuestaoAtual < questoesAtivas.length - 1) {
            estado.indiceQuestaoAtual++;
            atualizarTelaQuiz();
          } else {
            if (estado.modoReforcoAtivo) {
              finalizarReforco();
            } else {
              finalizarJogo(false);
            }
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
    const btnReforco = $('#btn-reforco');
    if (btnReforco) {
      btnReforco.addEventListener('click', iniciarReforco);
    }
  }

  function obterQuestoesAtivas() {
    if (!estado.jogoAtual) return [];
    return estado.modoReforcoAtivo ? estado.questoesReforco : (estado.jogoAtual.questoes || []);
  }

  function obterRespostasAtivas() {
    return estado.modoReforcoAtivo ? estado.respostasReforco : estado.respostasAluno;
  }

  function atualizarTelaQuiz() {
  const jogo = estado.jogoAtual;
  if (!jogo) return;

  const questoesAtivas = obterQuestoesAtivas();
  if (!questoesAtivas.length) return;

  const q = questoesAtivas[estado.indiceQuestaoAtual];
  if (!q) return;

  const tituloQuiz = estado.modoReforcoAtivo ? `${jogo.titulo} - Reforco` : jogo.titulo;
  $('#quiz-titulo').textContent = tituloQuiz;

  const metaAluno = $('#quiz-meta-aluno');
  if (metaAluno) {
    const total = questoesAtivas.length;
    const prefixo = estado.modoReforcoAtivo ? 'Reforco' : 'Questao';
    metaAluno.textContent = `${estado.alunoAtual.nome} ? ${prefixo} ${estado.indiceQuestaoAtual + 1} de ${total}`;
  }

  const indiceEl = $('#quiz-indice');
  if (indiceEl) {
    const atual = estado.indiceQuestaoAtual + 1;
    const total = questoesAtivas.length;
    const perc = Math.round((atual / total) * 100);
    indiceEl.innerHTML = `<span class="qi-perc">${perc}% concluido</span>`;
  }

  const pesoEl = $('#quiz-peso');
  if (pesoEl) {
    const peso = typeof q.peso === 'number' && !isNaN(q.peso) ? q.peso : 1;
    pesoEl.textContent = `Peso: ${peso}`;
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
  iniciarTempoQuestao(q);

  const avisoLab = $('#quiz-modo-lab');
  if (avisoLab) {
    if (estado.alunoAtual.modoLab && !estado.modoReforcoAtivo) {
      avisoLab.innerHTML = 'Este jogo esta em modo laboratorio: nao e possivel voltar para questoes anteriores.';
      avisoLab.style.display = 'flex';
    } else {
      avisoLab.textContent = '';
      avisoLab.style.display = 'none';
    }
  }

  const barra = $('#quiz-barra');
  if (barra) {
    const perc = ((estado.indiceQuestaoAtual + 1) / questoesAtivas.length) * 100;
    barra.style.width = perc + '%';
  }
  const pips = $('#quiz-pips');
  if (pips) {
    pips.innerHTML = '';
    const respostas = obterRespostasAtivas();
    for (let i = 0; i < questoesAtivas.length; i++) {
      const span = document.createElement('span');
      span.className = 'pip';
      if (i === estado.indiceQuestaoAtual) span.classList.add('atual');
      const resp = respostas[i];
      if (resp) {
        const acc = typeof resp.acuracia === 'number' ? resp.acuracia : (resp.correta ? 1 : 0);
        if (acc >= 0.95) span.classList.add('acerto');
        else if (acc > 0) span.classList.add('parcial');
        else span.classList.add('erro');
      }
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
    fb.classList.remove('ok', 'err', 'info', 'visivel', 'fb-parcial', 'fb-anim');
    fb.innerHTML = '';
  }

  const btnVoltar = $('#btn-voltar-questao');
  if (btnVoltar) {
    const bloqueadoLab = estado.alunoAtual.modoLab && !estado.modoReforcoAtivo;
    btnVoltar.disabled = estado.indiceQuestaoAtual === 0 || bloqueadoLab;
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
    const questoesAtivas = obterQuestoesAtivas();
    if (!questoesAtivas.length) return;
    const q = questoesAtivas[estado.indiceQuestaoAtual];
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
  const questoesAtivas = obterQuestoesAtivas();
  if (!questoesAtivas.length) return;
  const q = questoesAtivas[estado.indiceQuestaoAtual];
  if (!q) return;

  const resultado = corrigirQuestao(q);
  const respostas = obterRespostasAtivas();
  const peso = typeof q.peso === 'number' && !isNaN(q.peso) ? q.peso : 1;
  respostas[estado.indiceQuestaoAtual] = {
    ...resultado,
    peso,
    indiceOriginal: q.indiceOriginal ?? estado.indiceQuestaoAtual,
    veioDoReforco: !!estado.modoReforcoAtivo
  };

  const fb = $('#quiz-feedback');
  if (fb) {
    fb.style.display = 'none';
    fb.classList.remove('ok', 'err', 'info', 'visivel', 'fb-parcial', 'fb-anim');

    const acc = typeof resultado.acuracia === 'number' ? resultado.acuracia : (resultado.correta ? 1 : 0);
    let classe = 'err';
    let titulo = 'Resposta incorreta';
    let texto = q.justificativa || 'Releia o enunciado com atencao e compare com as alternativas antes de avancar.';
    let icone = '!';

    if (acc >= 0.95) {
      classe = 'ok';
      titulo = 'Resposta correta!';
      texto = q.justificativa || 'Muito bem! Voce marcou a alternativa esperada.';
      icone = '+';
    } else if (acc > 0) {
      classe = 'fb-parcial';
      titulo = 'Quase la';
      texto = q.justificativa || 'Voce acertou parte da resposta. Ajuste o que falta e tente novamente.';
      icone = '~';
    }

    fb.innerHTML = `
      <div class="feedback-icon" aria-hidden="true">${icone}</div>
      <div class="feedback-body">
        <span class="feedback-title">${titulo}</span>
        <p class="feedback-text">${texto}</p>
      </div>
    `;

    // re-dispara animacao de destaque
    void fb.offsetWidth;
    fb.classList.add(classe, 'visivel', 'fb-anim');
    fb.style.display = 'flex';
  }

  const pips = $('#quiz-pips');
  if (pips) {
    const pip = pips.children[estado.indiceQuestaoAtual];
    if (pip) {
      pip.classList.remove('acerto', 'erro', 'parcial');
      const acc = typeof resultado.acuracia === 'number' ? resultado.acuracia : (resultado.correta ? 1 : 0);
      if (acc >= 0.95) pip.classList.add('acerto');
      else if (acc > 0) pip.classList.add('parcial');
      else pip.classList.add('erro');
    }
  }

  const btnVerificar = $('#btn-verificar');
  if (btnVerificar) {
    const total = questoesAtivas.length;
    if (estado.indiceQuestaoAtual < total - 1) {
      btnVerificar.textContent = 'Proxima';
    } else {
      btnVerificar.textContent = estado.modoReforcoAtivo ? 'Fechar reforco' : 'Finalizar';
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

    const acertos = marcados.filter((idx) => corretas.includes(idx)).length;
    const errados = marcados.filter((idx) => !corretas.includes(idx)).length;

    let acuracia;
    if (q.tipo === 'multi') {
      const bruto = (acertos - errados) / Math.max(1, corretas.length);
      acuracia = Math.max(0, Math.min(1, bruto));
    } else {
      acuracia = (marcados.length === corretas.length && marcados.every((idx) => corretas.includes(idx))) ? 1 : 0;
    }

    return {
      tipo: q.tipo,
      correta: acuracia >= 0.95,
      acuracia,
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
      acuracia: correta ? 1 : 0,
      respostaAluno: resp,
      gabarito: q.config.correta
    };
  } else if (q.tipo === 'ordem') {
    const itens = Array.from(document.querySelectorAll('.lista-ordem .item-ordem'));
    const ordemAluno = itens.map((li) => parseInt(li.dataset.idxOriginal, 10));
    const ordemCorreta = (q.config.passos || []).map((_, idx) => idx);

    const acertosPos = ordemAluno.reduce((s, v, i) => s + (v === ordemCorreta[i] ? 1 : 0), 0);
    const acuracia = ordemCorreta.length ? acertosPos / ordemCorreta.length : 0;

    return {
      tipo: 'ordem',
      correta: acuracia >= 0.95,
      acuracia,
      respostaAluno: ordemAluno,
      gabarito: ordemCorreta
    };
  } else if (q.tipo === 'associacao') {
    const pares = q.config.pares || [];
    const selects = Array.from(document.querySelectorAll('.assoc-select'));
    let acertos = 0;
    const respAluno = [];
    selects.forEach((sel) => {
      const idx = parseInt(sel.dataset.idx, 10);
      const texto = sel.value;
      respAluno.push(texto);
      if (texto === pares[idx].b) acertos++;
    });
    const acuracia = pares.length ? acertos / pares.length : 0;
    return {
      tipo: 'associacao',
      correta: acuracia >= 0.95,
      acuracia,
      respostaAluno: respAluno,
      gabarito: pares.map((p) => p.b)
    };
  } else if (q.tipo === 'lacunas') {
    const inputs = Array.from(document.querySelectorAll('.lacuna-input'));
    let acertos = 0;
    const respAluno = [];
    const gabarito = [];
    inputs.forEach((inp) => {
      const resp = inp.value.trim();
      const gab = inp.dataset.respostaCorreta;
      respAluno.push(resp);
      gabarito.push(gab);
      if (resp.toLowerCase() === gab.toLowerCase()) acertos++;
    });
    const acuracia = inputs.length ? acertos / inputs.length : 0;
    return {
      tipo: 'lacunas',
      correta: acuracia >= 0.95,
      acuracia,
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
      acuracia: correta ? 1 : 0,
      respostaAluno: valor,
      gabarito: { valor: alvo, tolerancia: tol }
    };
  }

  return { tipo: q.tipo, correta: false, acuracia: 0 };
}

// -------------------- Tempo por questão -------------------
  function iniciarTempoQuestao(q) {
    const span = $('#quiz-tempo-questao');

    if (estado.timerQuestaoInterval) {
      clearInterval(estado.timerQuestaoInterval);
      estado.timerQuestaoInterval = null;
    }

    if (span) {
      span.textContent = '';
      span.classList.remove('alerta', 'critico');
    }

    estado.tempoInicioQuestao = null;
    estado.tempoLimiteQuestao = null;

    const limiteBruto = q?.tempoQuestaoSegundos ?? q?.config?.tempoSegundos ?? q?.config?.tempo;
    const limite = parseInt(limiteBruto, 10);
    if (!span || isNaN(limite) || limite <= 0) return;

    estado.tempoInicioQuestao = Date.now();
    estado.tempoLimiteQuestao = limite;

    const atualizar = () => {
      const decorrido = (Date.now() - estado.tempoInicioQuestao) / 1000;
      const restante = Math.max(0, limite - decorrido);

      span.textContent = `Questão: ${formatarTempoSegundos(restante)}`;
      span.classList.remove('alerta', 'critico');

      const perc = restante / limite;
      if (perc <= 0.10) {
        span.classList.add('critico');
      } else if (perc <= 0.25) {
        span.classList.add('alerta');
      }

      if (restante <= 0) {
        clearInterval(estado.timerQuestaoInterval);
        estado.timerQuestaoInterval = null;
      }
    };

    atualizar();
    estado.timerQuestaoInterval = setInterval(atualizar, 1000);
  }

// -------------------- Tempo do quiz -------------------
  function atualizarTempoQuiz(soRedesenharCabecalho = false) {
    if (estado.modoReforcoAtivo) return;
    const jogo = estado.jogoAtual;
    if (!jogo || !jogo.tempoTotalSegundos) return;

    const tempoSpan = $('#quiz-tempo');
    if (!tempoSpan) return;
    const timerCard = tempoSpan.closest('.quiz-timer');

    const decorrido = (Date.now() - estado.tempoInicioJogo) / 1000;
    let restante = Math.max(0, jogo.tempoTotalSegundos - decorrido);

    tempoSpan.textContent = formatarTempoSegundos(restante);

    // destaque automático por porcentagem
    const perc = restante / jogo.tempoTotalSegundos;

    tempoSpan.classList.remove('alerta', 'critico');
    if (timerCard) timerCard.classList.remove('alerta', 'critico');

    if (perc <= 0.10) {
      tempoSpan.classList.add('critico');
      if (timerCard) timerCard.classList.add('critico');
    } else if (perc <= 0.25) {
      tempoSpan.classList.add('alerta');
      if (timerCard) timerCard.classList.add('alerta');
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

  function calcularEstatisticasReforco() {
    const respostas = estado.respostasAluno || [];
    const totalQuestoes = estado.jogoAtual?.questoes?.length || respostas.length || 0;
    let acertosDireto = 0;
    let acertosReforco = 0;
    let erradas = 0;

    respostas.forEach((r) => {
      if (!r) {
        erradas++;
        return;
      }
      if (r.correta) {
        if (r.veioDoReforco) acertosReforco++;
        else acertosDireto++;
      } else {
        erradas++;
      }
    });

    // considera eventuais questões sem resposta explícita como erradas
    const contabilizadas = acertosDireto + acertosReforco + erradas;
    if (contabilizadas < totalQuestoes) {
      erradas += (totalQuestoes - contabilizadas);
    }

    return { acertosDireto, acertosReforco, erradas, total: totalQuestoes };
  }

  function recalcularPendenciasReforco() {
    const jogo = estado.jogoAtual;
    if (!jogo) return 0;
    estado.questoesReforco = (jogo.questoes || []).map((qt, idx) => ({
      ...qt,
      indiceOriginal: idx
    })).filter((qt, idx) => {
      const resp = estado.respostasAluno[idx];
      return !(resp && resp.correta);
    });
    const btnReforco = $('#btn-reforco');
    if (btnReforco) {
      btnReforco.disabled = estado.questoesReforco.length === 0;
    }
    return estado.questoesReforco.length;
  }

  function atualizarResumoResultado() {
    const reforcoMsg = $('#res-reforco-msg');
    if (!reforcoMsg) return;

    const { acertosDireto, acertosReforco, erradas } = calcularEstatisticasReforco();
    const pendentes = estado.questoesReforco?.length ?? erradas;

    if (acertosReforco > 0) {
      reforcoMsg.textContent = `Acertos no reforço: ${acertosReforco} | Acertos direto: ${acertosDireto} | Erradas: ${erradas}`;
    } else if (pendentes > 0) {
      reforcoMsg.textContent = `Acertos direto: ${acertosDireto} | Erradas para reforço: ${pendentes}`;
    } else {
      reforcoMsg.textContent = 'Sem questoes erradas para reforcar.';
    }
  }

async function finalizarJogo(porTempo) {
  const jogo = estado.jogoAtual;
  if (!jogo) return;

  if (estado.timerInterval) {
    clearInterval(estado.timerInterval);
    estado.timerInterval = null;
  }
  if (estado.timerQuestaoInterval) {
    clearInterval(estado.timerQuestaoInterval);
    estado.timerQuestaoInterval = null;
  }

  const tempoSeg = (Date.now() - estado.tempoInicioJogo) / 1000;
  const acertos = estado.respostasAluno.filter((r) => r && r.correta).length;
  const total = jogo.questoes.length;
  const totalPeso = (jogo.questoes || []).reduce((s, q) => {
    const p = typeof q.peso === 'number' && !isNaN(q.peso) ? q.peso : 1;
    return s + p;
  }, 0);
  const pontos = estado.respostasAluno.reduce((s, r, idx) => {
    if (!r) return s;
    const peso = typeof r.peso === 'number' && !isNaN(r.peso)
      ? r.peso
      : (typeof jogo.questoes[idx]?.peso === 'number' ? jogo.questoes[idx].peso : 1);
    const acc = typeof r.acuracia === 'number' ? r.acuracia : (r.correta ? 1 : 0);
    return s + (peso * Math.max(0, Math.min(1, acc)));
  }, 0);
  const statsReforco = calcularEstatisticasReforco();

  $('#res-acertos').textContent = acertos;
  $('#res-total').textContent = total;
  $('#res-tempo').textContent = formatarTempoSegundos(tempoSeg);
  const pontosEl = $('#res-pontos');
  if (pontosEl) pontosEl.textContent = `${pontos.toFixed(1)}/${totalPeso.toFixed(1)}`;

  const msg = $('#res-msg');
  if (msg) {
    msg.textContent = porTempo
      ? 'O tempo do jogo acabou. Veja como voce se saiu.'
      : 'Bom trabalho! Veja seu desempenho e revise as questoes.';
  }

  // Prepara lista de reforco (somente erradas)
  recalcularPendenciasReforco();
  estado.respostasReforco = [];
  estado.resumoReforco = null;
  atualizarResumoResultado();

  prepararRevisao();

  try {
    await apiSalvarResultado({
      codigo_jogo: jogo.codigo,
      aluno_nome: estado.alunoAtual.nome,
      acertos,
      total,
      tempo_segundos: Math.round(tempoSeg),
      acertos_direto: statsReforco.acertosDireto,
      acertos_reforco: statsReforco.acertosReforco,
      erradas: statsReforco.erradas,
      usou_reforco: statsReforco.acertosReforco > 0 ? 1 : 0,
      detalhes: estado.respostasAluno
    });

    atualizarKpis(0, 1);
  } catch (e) {
    console.error('Erro ao salvar resultado:', e);
  }

  mostrarTela('tela-resultado');
}

  function iniciarReforco() {
    if (!estado.questoesReforco.length) return;
    if (estado.timerInterval) {
      clearInterval(estado.timerInterval);
      estado.timerInterval = null;
    }
    if (estado.timerQuestaoInterval) {
      clearInterval(estado.timerQuestaoInterval);
      estado.timerQuestaoInterval = null;
    }
    estado.modoReforcoAtivo = true;
    estado.indiceQuestaoAtual = 0;
    estado.respostasReforco = [];
    estado.tempoInicioJogo = Date.now();
    const tempoSpan = $('#quiz-tempo');
    const tempoQuestaoSpan = $('#quiz-tempo-questao');
    const timerCard = tempoSpan?.closest('.quiz-timer');
    if (tempoSpan) {
      tempoSpan.textContent = '';
      tempoSpan.classList.remove('alerta', 'critico');
    }
    if (tempoQuestaoSpan) {
      tempoQuestaoSpan.textContent = '';
      tempoQuestaoSpan.classList.remove('alerta', 'critico');
    }
    if (timerCard) timerCard.classList.remove('alerta', 'critico');
    atualizarTelaQuiz();
    mostrarTela('tela-quiz');
  }

  function finalizarReforco() {
    estado.modoReforcoAtivo = false;
    if (estado.timerQuestaoInterval) {
      clearInterval(estado.timerQuestaoInterval);
      estado.timerQuestaoInterval = null;
    }
    const acertos = estado.respostasReforco.filter((r) => r && r.correta).length;
    const total = estado.respostasReforco.length || estado.questoesReforco.length;
    estado.resumoReforco = { acertos, total };

    // Atualiza respostas do jogo principal com as melhores tentativas
    estado.respostasReforco.forEach((resp) => {
      if (!resp || resp.indiceOriginal === undefined || resp.indiceOriginal === null) return;
      const idx = resp.indiceOriginal;
      const accNovo = typeof resp.acuracia === 'number' ? resp.acuracia : (resp.correta ? 1 : 0);
      const accAntigo = typeof estado.respostasAluno[idx]?.acuracia === 'number'
        ? estado.respostasAluno[idx].acuracia
        : (estado.respostasAluno[idx]?.correta ? 1 : 0);
      if (accNovo >= accAntigo) {
        estado.respostasAluno[idx] = { ...estado.respostasAluno[idx], ...resp, veioDoReforco: true };
      }
    });

    recalcularPendenciasReforco();
    atualizarResumoResultado();

    prepararRevisao();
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
    const acuracia = typeof resp?.acuracia === 'number' ? resp.acuracia : (correta ? 1 : 0);
    const peso = typeof q.peso === 'number' && !isNaN(q.peso) ? q.peso : 1;
    const veioDoReforco = !!resp?.veioDoReforco;

    const card = document.createElement('article');
    card.className =
      'card revisao-card ' + (correta ? 'rev-card-ok' : 'rev-card-err');

    // Cabecalho da questao
    const header = document.createElement('header');
    header.className = 'revisao-card-header';

    const badge = document.createElement('span');
    badge.className = 'rev-badge';
    badge.textContent = `Questao ${idx + 1}`;

    const status = document.createElement('span');
    status.className = 'rev-status ' + (correta ? 'ok' : 'err');
    status.textContent = correta
      ? (veioDoReforco ? 'Acertou no reforco' : 'Acertou')
      : 'Errou';

    header.appendChild(badge);
    header.appendChild(status);
    if (veioDoReforco) {
      const pill = document.createElement('span');
      pill.className = 'rev-pill reforco';
      pill.textContent = 'Corrigida no reforco';
      header.appendChild(pill);
    }
    card.appendChild(header);

    const meta = document.createElement('div');
    meta.className = 'rev-meta';
    meta.textContent = `Peso: ${peso} | Taxa de acerto: ${(acuracia * 100).toFixed(0)}%`;
    card.appendChild(meta);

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
  const refsResultados = {
    resumo: null,
    tabelaWrap: null,
    corpo: null,
    acoes: null,
    painelFiltros: null,
    filtroOrdenar: null,
    filtroMinAcerto: null,
    filtroTempoMax: null,
    filtroDataInicio: null,
    filtroDataFim: null
  };
  function configurarResultados() {
    const btnCarregar = $('#btn-carregar-resultados');
    const btnCsv = $('#btn-exportar-csv');
    const btnImprimir = $('#btn-imprimir-resultados');
    const btnLimparFiltros = $('#btn-limpar-filtros');
    const btnModalFechar = $('#modal-fechar');
    const modal = $('#modal-resultado');

    refsResultados.resumo = $("#resumo-resultados");
    refsResultados.tabelaWrap = $("#tabela-resultados-wrapper");
    refsResultados.corpo = $("#tabela-resultados tbody");
    refsResultados.acoes = $("#acoes-resultados");
    refsResultados.painelFiltros = $("#painel-filtros");
    refsResultados.filtroOrdenar = $("#filtro-ordenar");
    refsResultados.filtroMinAcerto = $("#filtro-min-acerto");
    refsResultados.filtroTempoMax = $("#filtro-tempo-max");
    refsResultados.filtroDataInicio = $("#filtro-data-inicio");
    refsResultados.filtroDataFim = $("#filtro-data-fim");

    if (btnCarregar) {
      btnCarregar.addEventListener('click', carregarResultadosPorCodigo);
    }
    if (btnCsv) {
      btnCsv.addEventListener('click', exportarResultadosCSV);
    }
    if (btnImprimir) {
      btnImprimir.addEventListener('click', exportarResultadosPDF);
    }
    if (btnLimparFiltros) {
      btnLimparFiltros.addEventListener('click', (e) => {
        e.preventDefault();
        limparFiltrosResultados();
      });
    }
    [
      refsResultados.filtroOrdenar,
      refsResultados.filtroMinAcerto,
      refsResultados.filtroTempoMax,
      refsResultados.filtroDataInicio,
      refsResultados.filtroDataFim
    ].forEach((el) => {
      if (!el) return;
      const evento = el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(evento, aplicarFiltrosOrdenacao);
    });
    if (btnModalFechar) {
      btnModalFechar.addEventListener('click', fecharModalResultado);
    }
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) fecharModalResultado();
      });
    }
  }

  let cacheResultados = {
    codigo: null,
    lista: [],
    listaFiltrada: [],
    jogo: null,
    filtros: {
      ordenar: 'data_desc',
      minAcerto: null,
      tempoMax: null,
      dataInicio: null,
      dataFim: null
    }
  };

  async function carregarResultadosPorCodigo() {
    const inputCodigo = $("#res-codigo");
    const cod = inputCodigo ? inputCodigo.value.trim() : '';
    const resumoDiv = refsResultados.resumo || $("#resumo-resultados");
    const tabelaWrap = refsResultados.tabelaWrap || $("#tabela-resultados-wrapper");
    const acoes = refsResultados.acoes || $("#acoes-resultados");
    const painelFiltros = refsResultados.painelFiltros || $("#painel-filtros");

    if (!cod) {
      cacheResultados.lista = [];
      cacheResultados.listaFiltrada = [];
      if (resumoDiv) resumoDiv.textContent = "Digite um c??digo de jogo.";
      if (tabelaWrap) tabelaWrap.style.display = "none";
      if (acoes) acoes.style.display = "none";
      if (painelFiltros) painelFiltros.style.display = "none";
      return;
    }

    try {
      const dados = await apiObterResultados(cod);
      const resultados = (dados.resultados || []).map((r) => ({
        ...r,
        acertos: Number(r.acertos),
        total: Number(r.total),
        tempo_segundos: Number(r.tempo_segundos),
        acertos_direto: Number(r.acertos_direto || 0),
        acertos_reforco: Number(r.acertos_reforco || 0),
        erradas: Number(r.erradas || 0),
        usou_reforco: Number(r.usou_reforco || 0) === 1,
        detalhes: r.detalhes_json ? JSON.parse(r.detalhes_json) : []
      }));

      cacheResultados = {
        codigo: cod,
        lista: resultados,
        listaFiltrada: [],
        jogo: null,
        filtros: {
          ordenar: 'data_desc',
          minAcerto: null,
          tempoMax: null,
          dataInicio: null,
          dataFim: null
        }
      };

      if (resultados.length === 0) {
        if (resumoDiv) resumoDiv.textContent = "Nenhuma tentativa encontrada para este c??digo.";
        if (tabelaWrap) tabelaWrap.style.display = "none";
        if (acoes) acoes.style.display = "none";
        if (painelFiltros) painelFiltros.style.display = "none";
        return;
      }

      if (painelFiltros) painelFiltros.style.display = "grid";
      limparFiltrosResultados(true);
      aplicarFiltrosOrdenacao();
    } catch (e) {
      console.error(e);
      cacheResultados.lista = [];
      cacheResultados.listaFiltrada = [];
      if (resumoDiv) resumoDiv.textContent = "Erro ao carregar resultados do servidor.";
      if (tabelaWrap) tabelaWrap.style.display = "none";
      if (acoes) acoes.style.display = "none";
      if (painelFiltros) painelFiltros.style.display = "none";
    }
  }

  function limparFiltrosResultados(silencioso = false) {
    cacheResultados.filtros = {
      ordenar: 'data_desc',
      minAcerto: null,
      tempoMax: null,
      dataInicio: null,
      dataFim: null
    };

    if (refsResultados.filtroOrdenar) refsResultados.filtroOrdenar.value = 'data_desc';
    if (refsResultados.filtroMinAcerto) refsResultados.filtroMinAcerto.value = '';
    if (refsResultados.filtroTempoMax) refsResultados.filtroTempoMax.value = '';
    if (refsResultados.filtroDataInicio) refsResultados.filtroDataInicio.value = '';
    if (refsResultados.filtroDataFim) refsResultados.filtroDataFim.value = '';

    if (!silencioso) aplicarFiltrosOrdenacao();
  }

  function aplicarFiltrosOrdenacao() {
    if (!cacheResultados.lista.length) return;

    const filtros = cacheResultados.filtros;
    filtros.ordenar = refsResultados.filtroOrdenar?.value || 'data_desc';

    const minAc = parseFloat(refsResultados.filtroMinAcerto?.value);
    filtros.minAcerto = Number.isFinite(minAc) ? minAc : null;

    const tempoMax = parseFloat(refsResultados.filtroTempoMax?.value);
    filtros.tempoMax = Number.isFinite(tempoMax) ? tempoMax : null;

    filtros.dataInicio = refsResultados.filtroDataInicio?.value || null;
    filtros.dataFim = refsResultados.filtroDataFim?.value || null;

    let lista = [...cacheResultados.lista];

    if (filtros.minAcerto !== null) {
      lista = lista.filter((r) => calcularPercAcerto(r) >= filtros.minAcerto);
    }
    if (filtros.tempoMax !== null) {
      lista = lista.filter((r) => r.tempo_segundos <= filtros.tempoMax);
    }
    if (filtros.dataInicio) {
      const inicio = criarDataFiltro(filtros.dataInicio, false);
      lista = lista.filter((r) => parseDataResultado(r.criado_em) >= inicio);
    }
    if (filtros.dataFim) {
      const fim = criarDataFiltro(filtros.dataFim, true);
      lista = lista.filter((r) => parseDataResultado(r.criado_em) <= fim);
    }

    const comp = obterComparador(filtros.ordenar);
    lista.sort(comp);

    cacheResultados.listaFiltrada = lista;
    renderResumoResultados();
    renderTabelaResultados();
  }

  function descreverFiltrosAplicados(curto = false) {
    const f = cacheResultados.filtros || {};
    const partes = [];
    if (f.minAcerto !== null) partes.push(`% acerto >= ${f.minAcerto}`);
    if (f.tempoMax !== null) partes.push(`tempo <= ${f.tempoMax}s`);
    if (f.dataInicio) partes.push(`data >= ${f.dataInicio}`);
    if (f.dataFim) partes.push(`data <= ${f.dataFim}`);
    if (!partes.length) return curto ? 'Sem filtros ativos.' : 'Sem filtros ativos no relatorio.';
    const texto = partes.join(' | ');
    return curto ? `Filtros: ${texto}` : texto;
  }

  function obterComparador(ordenar) {
    const comparadores = {
      acerto_desc: (a, b) => calcularPercAcerto(b) - calcularPercAcerto(a),
      acerto_asc: (a, b) => calcularPercAcerto(a) - calcularPercAcerto(b),
      tempo_asc: (a, b) => a.tempo_segundos - b.tempo_segundos,
      tempo_desc: (a, b) => b.tempo_segundos - a.tempo_segundos,
      data_asc: (a, b) => parseDataResultado(a.criado_em) - parseDataResultado(b.criado_em),
      data_desc: (a, b) => parseDataResultado(b.criado_em) - parseDataResultado(a.criado_em)
    };
    return comparadores[ordenar] || comparadores.data_desc;
  }

  function calcularPercAcerto(r) {
    if (!r || !r.total) return 0;
    return (r.acertos / r.total) * 100;
  }

  function criarDataFiltro(valor, fimDoDia = false) {
    const data = parseDataResultado(valor);
    if (Number.isNaN(data.getTime())) return new Date(0);
    if (fimDoDia) {
      data.setHours(23, 59, 59, 999);
    } else {
      data.setHours(0, 0, 0, 0);
    }
    return data;
  }

  function parseDataResultado(valor) {
    if (!valor) return new Date(0);
    const normalizado = String(valor).replace(' ', 'T');
    const d = new Date(normalizado);
    if (Number.isNaN(d.getTime())) {
      return new Date(valor);
    }
    return d;
  }

  function escaparHtml(texto) {
    return String(texto ?? '').replace(/[&<>"']/g, (m) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[m] || m));
  }

  function renderResumoResultados() {
    const resumoDiv = refsResultados.resumo || $("#resumo-resultados");
    if (!resumoDiv) return;

    const totalBase = cacheResultados.lista.length;
    const lista = cacheResultados.listaFiltrada;

    if (!totalBase) {
      resumoDiv.textContent = "Nenhuma tentativa encontrada para este c??digo.";
      return;
    }

    if (!lista.length) {
      resumoDiv.innerHTML = '<p class="hero-note">Nenhum resultado atende aos filtros atuais.</p>';
      return;
    }

    const mediaTempo = lista.reduce((s, r) => s + (r.tempo_segundos || 0), 0) / lista.length;
    const mediaAcertos = lista.reduce((s, r) => s + calcularPercAcerto(r), 0) / lista.length;

    resumoDiv.innerHTML = `
      <div class="res-kpis">
        <div class="res-kpi">
          <span class="kpi-num">${lista.length}</span>
          <span class="kpi-text">tentativas filtradas</span>
        </div>
        <div class="res-kpi">
          <span class="kpi-num">${(mediaAcertos).toFixed(1)}%</span>
          <span class="kpi-text">% medio de acertos</span>
        </div>
        <div class="res-kpi">
          <span class="kpi-num">${formatarTempoSegundos(mediaTempo)}</span>
          <span class="kpi-text">tempo medio</span>
        </div>
      </div>
      <p class="hero-note">Mostrando ${lista.length} de ${totalBase} tentativas. ${descreverFiltrosAplicados(true)}</p>
    `;
  }

  function renderTabelaResultados() {
    const corpo = refsResultados.corpo || $("#tabela-resultados tbody");
    const tabelaWrap = refsResultados.tabelaWrap || $("#tabela-resultados-wrapper");
    const acoes = refsResultados.acoes || $("#acoes-resultados");
    if (!corpo || !tabelaWrap) return;

    const temBase = cacheResultados.lista.length > 0;
    tabelaWrap.style.display = temBase ? "block" : "none";
    if (acoes) acoes.style.display = temBase ? "flex" : "none";
    if (!temBase) return;

    const lista = cacheResultados.listaFiltrada;
    corpo.innerHTML = '';

    if (!lista.length) {
      const tr = document.createElement('tr');
      tr.innerHTML = '<td data-label="Aviso" colspan="7">Nenhum resultado com os filtros selecionados.</td>';
      corpo.appendChild(tr);
      return;
    }

    lista.forEach((r, idx) => {
      const perc = calcularPercAcerto(r);
      const dataObj = parseDataResultado(r.criado_em);
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td data-label="Aluno">${escaparHtml(r.aluno_nome)}</td>
        <td data-label="Acertos">${r.acertos}</td>
        <td data-label="Total">${r.total}</td>
        <td data-label="%">${perc.toFixed(1)}%</td>
        <td data-label="Tempo">${formatarTempoSegundos(r.tempo_segundos)}</td>
        <td data-label="Data">${dataObj.toLocaleString()}</td>
        <td class="col-acoes" data-label="Acoes">
          <button class="btn ghost btn-ver-detalhes" data-indice="${idx}">Ver detalhes</button>
        </td>
      `;
      corpo.appendChild(tr);
    });

    corpo.querySelectorAll(".btn-ver-detalhes").forEach((btn) => {
      btn.addEventListener("click", (ev) => {
        const idx = parseInt(ev.currentTarget.getAttribute("data-indice"), 10);
        abrirModalResultado(idx);
      });
    });
  }

  function exportarResultadosCSV() {
    const lista = cacheResultados.listaFiltrada || [];
    if (!lista.length) {
      alert('Carregue os resultados antes de exportar.');
      return;
    }

    const linhas = [];
    linhas.push('Aluno;Acertos;Total;%Acerto;Tempo;Data/Hora');

    lista.forEach((r) => {
      const perc = calcularPercAcerto(r).toFixed(1) + '%';
      const tempo = formatarTempoSegundos(r.tempo_segundos);
      const data = parseDataResultado(r.criado_em).toLocaleString();

      const linha = [
        r.aluno_nome,
        r.acertos,
        r.total,
        perc,
        tempo,
        data
      ].map(normalizarCsv).join(';');
      linhas.push(linha);
    });

    const blob = new Blob([linhas.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `resultados_${cacheResultados.codigo || 'jogo'}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function normalizarCsv(texto) {
    return (`${texto ?? ''}`).replace(/;/g, ',').replace(/\r?\n/g, ' ');
  }

  async function exportarResultadosPDF() {
    const lista = cacheResultados.listaFiltrada || [];
    if (!lista.length) {
      alert('Carregue os resultados antes de exportar.');
      return;
    }

    if (!cacheResultados.jogo) {
      try {
        cacheResultados.jogo = await apiObterJogo(cacheResultados.codigo);
      } catch (e) {
        console.warn('Nao foi possivel carregar o jogo para o PDF.', e);
      }
    }

    const jogoTitulo = cacheResultados.jogo?.titulo || `Jogo ${cacheResultados.codigo || ''}`;
    const totalBase = cacheResultados.lista.length || lista.length;
    const mediaTempo = lista.reduce((s, r) => s + (r.tempo_segundos || 0), 0) / lista.length;
    const mediaAcertos = lista.reduce((s, r) => s + calcularPercAcerto(r), 0) / lista.length;
    const melhor = [...lista].sort((a, b) => calcularPercAcerto(b) - calcularPercAcerto(a))[0];
    const pior = [...lista].sort((a, b) => calcularPercAcerto(a) - calcularPercAcerto(b))[0];
    const ordenadosTempo = [...lista].sort((a, b) => a.tempo_segundos - b.tempo_segundos);
    const maisRapido = ordenadosTempo[0];
    const maisLento = ordenadosTempo[ordenadosTempo.length - 1];
    const filtrosTexto = descreverFiltrosAplicados(false);
    const agoraTexto = new Date().toLocaleString();

    const estilosPdf = `
      <style>
        body{font-family:'Segoe UI',Arial,sans-serif;margin:0;background:#f3f4f6;color:#0f172a;}
        .pdf-shell{padding:28px;}
        .pdf-capa{background:linear-gradient(135deg,#0f172a,#1d4ed8);color:#fff;border-radius:18px;padding:26px;margin-bottom:18px;}
        .pdf-capa h1{margin:0 0 8px;font-size:26px;}
        .pdf-capa .codigo{font-size:14px;letter-spacing:.08em;text-transform:uppercase;opacity:.9;}
        .pdf-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-top:16px;}
        .pdf-kpi{background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.2);padding:12px;border-radius:12px;}
        .pdf-kpi strong{display:block;font-size:20px;margin-bottom:4px;}
        .pdf-secao{background:#fff;border:1px solid #e5e7eb;border-radius:14px;padding:18px;margin-bottom:18px;box-shadow:0 10px 30px rgba(15,23,42,.08);}
        .pdf-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;}
        .pdf-pill{display:inline-flex;align-items:center;gap:8px;padding:6px 12px;border-radius:999px;background:#eef2ff;color:#312e81;font-weight:600;}
        .pdf-card-aluno{border:1px solid #e5e7eb;border-radius:12px;padding:14px;margin-top:10px;page-break-inside:avoid;background:#f8fafc;}
        .pdf-card-top{display:flex;justify-content:space-between;gap:10px;align-items:flex-start;}
        .pdf-card-top h3{margin:4px 0;}
        .pdf-chip{display:inline-block;padding:4px 10px;border-radius:999px;background:#e0f2fe;color:#075985;font-weight:600;font-size:12px;}
        .pdf-card-meta{display:flex;flex-wrap:wrap;gap:10px;font-size:12px;color:#475569;margin:8px 0;}
        .pdf-lista-questoes{margin:6px 0 0 14px;padding:0;line-height:1.5;}
        .pdf-lista-questoes li{margin-bottom:4px;}
        .pdf-hint{margin:4px 0;color:#6b7280;font-size:12px;}
        @media print{
          body{background:#fff;}
          .pdf-shell{padding:12px;}
          .pdf-capa{page-break-after:always;}
        }
      </style>
    `;

    const capa = `
      <section class="pdf-capa">
        <div class="codigo">Codigo ${escaparHtml(cacheResultados.codigo || '')}</div>
        <h1>${escaparHtml(jogoTitulo)}</h1>
        <p>Gerado em ${escaparHtml(agoraTexto)}</p>
        <div class="pdf-kpis">
          <div class="pdf-kpi"><strong>${lista.length}</strong><span>Tentativas filtradas</span></div>
          <div class="pdf-kpi"><strong>${totalBase}</strong><span>Total encontrado</span></div>
          <div class="pdf-kpi"><strong>${mediaAcertos.toFixed(1)}%</strong><span>Acerto medio</span></div>
          <div class="pdf-kpi"><strong>${formatarTempoSegundos(mediaTempo)}</strong><span>Tempo medio</span></div>
        </div>
        <p style="margin-top:10px;">${escaparHtml(filtrosTexto)}</p>
      </section>
    `;

    const resumo = `
      <section class="pdf-secao">
        <h2>Resumo rapido</h2>
        <div class="pdf-grid">
          <div class="pdf-pill">Melhor aproveitamento: ${melhor ? escaparHtml(melhor.aluno_nome) : '-'} (${melhor ? calcularPercAcerto(melhor).toFixed(1) : '0.0'}%)</div>
          <div class="pdf-pill">Menor aproveitamento: ${pior ? escaparHtml(pior.aluno_nome) : '-'} (${pior ? calcularPercAcerto(pior).toFixed(1) : '0.0'}%)</div>
          <div class="pdf-pill">Mais rapido: ${maisRapido ? escaparHtml(maisRapido.aluno_nome) : '-'} (${maisRapido ? formatarTempoSegundos(maisRapido.tempo_segundos) : '--:--'})</div>
          <div class="pdf-pill">Mais lento: ${maisLento ? escaparHtml(maisLento.aluno_nome) : '-'} (${maisLento ? formatarTempoSegundos(maisLento.tempo_segundos) : '--:--'})</div>
        </div>
      </section>
    `;

    const detalhes = lista.map((r, idx) => montarCardAlunoPdf(r, idx)).join('');

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Resultados ${escaparHtml(cacheResultados.codigo || '')}</title>
        ${estilosPdf}
      </head>
      <body>
        <div class="pdf-shell">
          ${capa}
          ${resumo}
          <section class="pdf-secao">
            <h2>Detalhes por aluno</h2>
            ${detalhes}
          </section>
        </div>
      </body>
      </html>
    `;

    const janela = window.open('', '_blank');
    if (!janela) return;
    janela.document.write(html);
    janela.document.close();
    janela.focus();
    janela.print();
  }

  function montarCardAlunoPdf(r, idx) {
    const perc = calcularPercAcerto(r).toFixed(1);
    const dataTxt = parseDataResultado(r.criado_em).toLocaleString();
    const detalhes = Array.isArray(r.detalhes) ? r.detalhes : [];
    const listaQuestoes = detalhes.map((d, i) => {
      const status = d && d.correta ? 'Acerto' : 'Erro';
      const acc = typeof d?.acuracia === 'number' ? ` (${Math.round(d.acuracia * 100)}%)` : '';
      return `<li>Q${i + 1}: ${status}${acc}</li>`;
    }).join('');
    const blocoQuestoes = listaQuestoes
      ? `<ul class="pdf-lista-questoes">${listaQuestoes}</ul>`
      : '<p class="pdf-hint">Sem detalhes registrados.</p>';

    return `
      <article class="pdf-card-aluno">
        <header class="pdf-card-top">
          <div>
            <div class="pdf-chip">Aluno ${idx + 1}</div>
            <h3>${escaparHtml(r.aluno_nome)}</h3>
          </div>
          <div class="pdf-pill">${perc}% de acerto</div>
        </header>
        <div class="pdf-card-meta">
          <span>Acertos: ${r.acertos}/${r.total}</span>
          <span>Tempo: ${formatarTempoSegundos(r.tempo_segundos)}</span>
          <span>Data: ${dataTxt}</span>
        </div>
        ${blocoQuestoes}
      </article>
    `;
  }

  async function abrirModalResultado(indice) {
    const modal = $('#modal-resultado');
    const corpo = $('#modal-body');
    const titulo = $('#modal-titulo');
    if (!modal || !corpo || !titulo) return;

    const resultado = cacheResultados.listaFiltrada[indice] || cacheResultados.lista[indice];
    if (!resultado) return;

    titulo.textContent = `Aluno: ${resultado.aluno_nome}`;
    corpo.innerHTML = '<p class="hint">Carregando detalhes...</p>';
    modal.style.display = 'flex';

    try {
      if (!cacheResultados.jogo) {
        cacheResultados.jogo = await apiObterJogo(cacheResultados.codigo);
      }

      const questoes = cacheResultados.jogo?.questoes || [];
      if (!resultado.detalhes || !resultado.detalhes.length) {
        corpo.innerHTML = '<p class="hint">Este resultado n??o possui detalhes armazenados.</p>';
        return;
      }

      corpo.innerHTML = montarDetalhesAluno(resultado, questoes);
    } catch (e) {
      console.error(e);
      corpo.innerHTML = '<p class="hint">N??o foi poss??vel carregar os detalhes completos deste jogo.</p>';
    }
  }

  function fecharModalResultado() {
    const modal = $('#modal-resultado');
    if (modal) modal.style.display = 'none';
  }

  function montarDetalhesAluno(resultado, questoes) {
    const perc = resultado.total ? ((resultado.acertos / resultado.total) * 100).toFixed(1) : '0.0';
    const usouReforco = (resultado.acertos_reforco || 0) > 0 || resultado.usou_reforco;
    const acertosDireto = (resultado.acertos_direto ?? (resultado.acertos - (resultado.acertos_reforco || 0))) || 0;
    const erradas = resultado.erradas ?? Math.max(0, (resultado.total || 0) - (resultado.acertos || 0));

    let html = `
      <div class="detalhe-topo destaque">
        <div>
          <div class="kpi-num">${resultado.acertos}/${resultado.total}</div>
          <div class="kpi-text">acertos</div>
        </div>
        <div>
          <div class="kpi-num">${perc}%</div>
          <div class="kpi-text">aproveitamento</div>
        </div>
        <div>
          <div class="kpi-num">${formatarTempoSegundos(resultado.tempo_segundos)}</div>
          <div class="kpi-text">tempo</div>
        </div>
        <div>
          <div class="kpi-text">data/hora</div>
          <div class="hero-note">${parseDataResultado(resultado.criado_em).toLocaleString()}</div>
        </div>
      </div>
      <div class="detalhe-topo destaque detalhe-reforco">
        <div>
          <div class="kpi-text">acertos direto</div>
          <div class="hero-note">${acertosDireto}</div>
        </div>
        <div>
          <div class="kpi-text">acertos no reforco</div>
          <div class="hero-note">${resultado.acertos_reforco || 0}</div>
        </div>
        <div>
          <div class="kpi-text">erradas</div>
          <div class="hero-note">${erradas}</div>
        </div>
        <div>
          <span class="rev-pill ${usouReforco ? 'reforco' : ''}">${usouReforco ? 'Usou reforco' : 'Nao usou reforco'}</span>
        </div>
      </div>
      <div class="detalhe-lista">
    `;

    questoes.forEach((q, idx) => {
      const resp = resultado.detalhes[idx];
      const correta = resp && resp.correta;
      const reforco = !!resp?.veioDoReforco;
      const resumo = resp ? formatarResumoResposta(q, resp) : '<p class="rev-resp">Sem detalhes registrados.</p>';
      const enunciadoCurto = removerTags(q.enunciadoHtml || `Questao ${idx + 1}`);

      html += `
        <article class="detalhe-card ${correta ? 'ok' : 'err'}">
          <div class="detalhe-head">
            <span class="badge pequeno ${correta ? 'badge-ok' : 'badge-err'}">
              ${correta ? 'Acertou' : 'Errou'}
            </span>
            <span class="detalhe-enunciado">Q${idx + 1} - ${enunciadoCurto}</span>
            ${reforco ? '<span class="rev-pill reforco">Corrigida no reforco</span>' : ''}
          </div>
          <div class="detalhe-resumo">
            ${resumo}
          </div>
        </article>
      `;
    });

    html += '</div>';
    return html;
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
    const data = await safeJson(resp);
    if (!resp.ok || data?.erro) {
      throw new Error(data?.mensagem || 'Erro ao salvar jogo');
    }
    return data;
  }

  async function apiObterJogo(codigo) {
    const resp = await fetch('obter_jogo.php?codigo=' + encodeURIComponent(codigo));
    const data = await safeJson(resp);
    if (!resp.ok || data?.erro) {
      throw new Error(data?.mensagem || 'Jogo nao encontrado');
    }
    return data;
  }

  async function apiSalvarResultado(dados) {
    const resp = await fetch('salvar_resultado.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dados)
    });
    const data = await safeJson(resp);
    if (!resp.ok || data?.erro) {
      throw new Error(data?.mensagem || 'Erro ao salvar resultado');
    }
    return data;
  }

  async function safeJson(resp) {
    try {
      return await resp.json();
    } catch (e) {
      const txt = await resp.text().catch(() => '');
      return { erro: true, mensagem: txt || 'Resposta invalida do servidor' };
    }
  }

  async function apiObterResultados(codigo) {
    const resp = await fetch('obter_resultados.php?codigo=' + encodeURIComponent(codigo));
    const data = await safeJson(resp);
    if (!resp.ok || data?.erro) {
      throw new Error(data?.mensagem || 'Erro ao obter resultados');
    }
    return data;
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
    const telaAlvo = params.get('tela');

    if (codigo) {
      const inputCodigo = $('#aluno-codigo');
      if (inputCodigo) {
        inputCodigo.value = codigo;
        mostrarTela('tela-aluno');
        const alvoMenu = $('.menu-item[data-tela="tela-aluno"]');
        if (alvoMenu) ativarMenu(alvoMenu);
      }
    }

    if (telaAlvo) {
      const telasPermitidas = new Set([
        'tela-inicio',
        'tela-aluno',
        'tela-professor',
        'tela-resultados',
        'tela-ajuda'
      ]);
      if (telasPermitidas.has(telaAlvo)) {
        mostrarTela(telaAlvo);
        const alvoMenu = $(`.menu-item[data-tela="${telaAlvo}"]`);
        if (alvoMenu) ativarMenu(alvoMenu);
      }
    }
  }

})();






























