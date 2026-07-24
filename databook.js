/* =============================================================================
   Waypoint Databook — COMPONENT

   Componente autônomo e sem etapa de build. Depende só do supabase-js, que a
   página hospedeira carrega por CDN antes deste arquivo.

   USO
   ---
       <div id="meu-databook" style="height:100%"></div>
       <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js"></script>
       <script src="config.js"></script>
       <script src="databook.js"></script>
       <script>
         const inst = montarDatabook(document.getElementById('meu-databook'), window.CONFIG_DATABOOK);
         // inst.destruir();  ao desmontar
       </script>

   DENTRO DE OUTRA CASCA
   ---------------------
   Um terceiro argumento pede para o Databook não desenhar a própria marca, o
   título nem o "Sair" — para quem já tem barra própria (o sistema combinado):

       montarDatabook(raiz, config, { embutido: true });

   PRECISA DE HTTP, NÃO SERVE file://
   ----------------------------------
   O Supabase guarda a sessão em localStorage, que sob `file://` é compartilhado
   entre todos os arquivos locais e é bloqueado por alguns navegadores. Para
   desenvolver:  python3 -m http.server 8000

   REGRAS DE CONVIVÊNCIA COM O CSS DO SISTEMA HOSPEDEIRO
   -----------------------------------------------------
   · Todo o CSS é prefixado por `.databook`. Nenhum seletor atinge `body`,
     `header`, `main` ou qualquer elemento fora da raiz.
   · As variáveis de cor são declaradas em `.databook`, não em `:root`, para não
     vazarem para o resto da página.
   · Texto vindo do banco entra por `textContent`, nunca por `innerHTML`. Um
     título de documento com `<` não pode virar marcação.

   O QUE A RAIZ PRECISA
   --------------------
   Uma altura definida. O componente preenche 100% do elemento que o recebe.
   ============================================================================= */

(function (global) {
  "use strict";

  // `varias: true` = a coluna é text[] no banco e o documento pode ter mais de
  // um valor. Muda filtro, contagem, tabela, ficha e formulário — por isso é
  // declarado aqui em vez de espalhado em `if (chave === "area")`.
  const FACETAS = [
    { chave: "categoria",   rotulo: "Category" },
    { chave: "area",        rotulo: "Area", varias: true },
    { chave: "estagio",     rotulo: "Stage" },
    { chave: "procedencia", rotulo: "Source" },
    { chave: "tipo",        rotulo: "Type" },
    { chave: "situacao",    rotulo: "Status" }
  ];

  // Official area colours for the legend. The key is the normalized name
  // (no accents/case, no spaces around a slash) so it does not depend on how
  // the term was typed.
  const CORES_AREA = {
    "requesting unit":    "#556879",
    "route committee":    "#FECB01",
    "executive board":    "#6A4EA0",
    "pmo":                "#826637",
    "regulatory affairs": "#CB70A9",
    "permits & slots":    "#61A23E",
    "procurement":        "#C0392F",
    "route delivery":     "#E0862C",
    "flight operations":  "#2B6CA3",
    "ground & stations":  "#9F2F43",
    "finance":            "#17A3A7"
  }

  /* ======================= estilos (escopados) ============================ */

  const CSS = `
.databook{
  --tinta:#1E2A33; --tinta-fraca:#6B7A87; --linha:#D4DDE4; --fundo:#F4F7F9;
  --papel:#FFFFFF; --azul:#2E6DA4; --escuro:#3A3A3A;
  --sombra:0 2px 8px rgba(30,42,51,.08);
  --sombra-forte:0 12px 40px rgba(30,42,51,.18);

  position:relative; display:flex; flex-direction:column;
  height:100%; min-height:520px; overflow:hidden;
  background:var(--fundo); color:var(--tinta);
  font-family:"Segoe UI",-apple-system,BlinkMacSystemFont,Roboto,Helvetica,Arial,sans-serif;
  font-size:14px;
}
.databook *{box-sizing:border-box}

/* ------------------------------ cabeçalho ------------------------------- */
.databook .cabecalho{
  display:flex; align-items:center; gap:16px; flex-shrink:0;
  padding:12px 20px; background:var(--papel);
  border-bottom:1px solid var(--linha); box-shadow:var(--sombra);
}
.databook .marca{
  height:34px; width:auto; flex-shrink:0; display:block;
}
.databook .cabecalho h1{
  margin:0; font-size:16px; font-weight:600; white-space:nowrap;
}
.databook .cabecalho h1 span{
  display:block; font-size:11px; font-weight:400; color:var(--tinta-fraca);
}
.databook .busca{
  flex:1; max-width:420px; padding:8px 12px;
  border:1px solid var(--linha); border-radius:6px; font:inherit; color:inherit;
}
.databook .busca:focus{outline:2px solid var(--azul); outline-offset:-1px}
.databook .espaco{flex:1}

.databook button{
  padding:8px 14px; border:1px solid var(--linha); border-radius:6px;
  background:var(--papel); color:var(--tinta); font:inherit; cursor:pointer;
}
.databook button:hover{border-color:var(--azul); color:var(--azul)}
.databook button.primario{
  background:var(--azul); border-color:var(--azul); color:#fff; font-weight:600;
}
.databook button.primario:hover{background:#255A87; color:#fff}
.databook button:disabled{opacity:.5; cursor:not-allowed}

/* -------------------------------- corpo --------------------------------- */
.databook .corpo{display:flex; flex:1; min-height:0}

.databook .filtros{
  width:230px; flex-shrink:0; overflow-y:auto; padding:16px;
  background:var(--papel); border-right:1px solid var(--linha);
}
.databook .filtros h2{
  margin:0 0 8px; font-size:11px; font-weight:700; letter-spacing:.06em;
  text-transform:uppercase; color:var(--tinta-fraca);
}
.databook .grupo{margin-bottom:20px}
.databook .grupo label{
  display:flex; align-items:center; gap:8px; padding:3px 0;
  cursor:pointer; line-height:1.3;
}
.databook .grupo label:hover{color:var(--azul)}
.databook .grupo input{margin:0; cursor:pointer; accent-color:var(--azul)}
.databook .grupo .conta{
  margin-left:auto; font-size:11px; color:var(--tinta-fraca);
  font-variant-numeric:tabular-nums;
}

/* ------------------------------- tabela --------------------------------- */
.databook .painel-lista{flex:1; min-width:0; display:flex; flex-direction:column}
.databook .barra{
  display:flex; align-items:center; gap:12px; padding:10px 20px;
  border-bottom:1px solid var(--linha); color:var(--tinta-fraca); font-size:12px;
}
.databook .rolagem{flex:1; overflow:auto}
.databook table{width:100%; border-collapse:collapse}
.databook th{
  position:sticky; top:0; z-index:1; text-align:left; white-space:nowrap;
  padding:10px 14px; background:var(--fundo); border-bottom:1px solid var(--linha);
  font-size:11px; font-weight:700; letter-spacing:.04em; text-transform:uppercase;
  color:var(--tinta-fraca); cursor:pointer; user-select:none;
}
.databook th:hover{color:var(--azul)}
.databook td{
  padding:10px 14px; border-bottom:1px solid var(--linha);
  vertical-align:top; line-height:1.4;
}
.databook tbody tr{cursor:pointer}
.databook tbody tr:hover{background:var(--fundo)}
.databook .codigo{
  font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:12px;
  color:var(--tinta-fraca); white-space:nowrap;
}
.databook .vazio{padding:48px 20px; text-align:center; color:var(--tinta-fraca)}

.databook .selo{
  display:inline-block; padding:2px 8px; border-radius:10px;
  font-size:11px; white-space:nowrap; background:var(--fundo);
  border:1px solid var(--linha);
}
.databook .selo.vigente{background:#E8F3EC; border-color:#BCDCC8; color:#2C6B44}
.databook .selo.superado{background:#F5F5F5; color:var(--tinta-fraca)}
/* Fora do vocabulário: sinaliza sem impedir. Importação não pode travar. */
.databook .selo.desconhecido{background:#FDECEC; border-color:#F0C4C4; color:#9B3A3A}

/* ------------------------------- painel --------------------------------- */
/* absolute (não fixed) para ficar contido na aba, e não cobrir a tela toda */
.databook .painel{
  position:absolute; top:0; right:0; bottom:0; width:min(560px,100%);
  display:flex; flex-direction:column; z-index:10;
  background:var(--papel); border-left:1px solid var(--linha);
  box-shadow:var(--sombra-forte);
  transform:translateX(100%); transition:transform .18s ease;
}
.databook .painel.aberto{transform:none}
.databook .painel-topo{
  display:flex; align-items:flex-start; gap:12px; flex-shrink:0;
  padding:16px 20px; border-bottom:1px solid var(--linha);
}
.databook .painel-topo h2{margin:0; font-size:15px; font-weight:600; line-height:1.35}
.databook .fechar{
  margin-left:auto; flex-shrink:0; padding:4px 10px; font-size:18px; line-height:1;
}
.databook .painel-corpo{flex:1; overflow-y:auto; padding:20px}

/* ---------------------------- etiquetas de área --------------------------- */
.databook .chip-area{
  display:inline-flex; align-items:center; gap:5px;
  padding:2px 8px; border-radius:11px; white-space:nowrap;
  font-size:11px; font-weight:600; line-height:1.6;
}
.databook .chip-x{
  padding:0; border:0; background:none; cursor:pointer;
  font-size:14px; line-height:1; opacity:.75;
}
.databook .chip-x:hover{opacity:1; background:none; border:0}
.databook .chips{display:flex; flex-wrap:wrap; gap:5px}
/* Perto do título, no formulário: é onde as áreas escolhidas aparecem. */
.databook .chips-titulo{margin:-8px 0 14px; min-height:22px}
.databook .chips-vazio{font-size:12px; color:var(--tinta-fraca)}

/* ------------------------------- prévia ---------------------------------- */
.databook .previa{
  margin:0 0 20px; border:1px solid var(--linha); border-radius:8px;
  overflow:hidden; background:var(--fundo);
}
.databook .previa iframe{display:block; width:100%; height:380px; border:0; background:#fff}
.databook .previa img{
  display:block; width:100%; max-height:420px; object-fit:contain; background:#fff;
}
.databook .previa-aviso{
  margin:0; padding:14px; text-align:center; font-size:13px; color:var(--tinta-fraca);
}
.databook .previa button{margin:0 14px 14px}
.databook .painel-rodape{
  flex-shrink:0; display:flex; flex-wrap:wrap; gap:8px; padding:16px 20px;
  border-top:1px solid var(--linha);
}
.databook dl{margin:0 0 20px; display:grid; grid-template-columns:118px 1fr; gap:8px 14px}
.databook dt{font-size:12px; color:var(--tinta-fraca)}
.databook dd{margin:0; word-break:break-word}

/* ------------------------------ formulário ------------------------------- */
.databook .campo{margin-bottom:14px}
.databook .campo label{
  display:block; margin-bottom:4px; font-size:12px; color:var(--tinta-fraca);
}
.databook .campo input,
.databook .campo select,
.databook .campo textarea{
  width:100%; padding:8px 10px; border:1px solid var(--linha); border-radius:6px;
  font:inherit; color:inherit; background:var(--papel);
}
.databook .campo textarea{min-height:70px; resize:vertical}
.databook .campo input:focus,
.databook .campo select:focus,
.databook .campo textarea:focus{outline:2px solid var(--azul); outline-offset:-1px}
.databook .dupla{display:grid; grid-template-columns:1fr 1fr; gap:12px}
.databook .abas{display:flex; gap:6px; margin-bottom:16px}
.databook .abas button{flex:1}
.databook .abas button.ativa{
  background:var(--azul); border-color:var(--azul); color:#fff; font-weight:600;
}
.databook .aviso{
  padding:10px 12px; border-radius:6px; margin-bottom:14px;
  background:#FDECEC; border:1px solid #F0C4C4; color:#9B3A3A; font-size:13px;
}
.databook .aviso.ok{background:#E8F3EC; border-color:#BCDCC8; color:#2C6B44}

/* -------------------------------- login ---------------------------------- */
.databook .login{
  flex:1; display:flex; align-items:center; justify-content:center; padding:20px;
}
.databook .login form{
  width:100%; max-width:340px; padding:28px;
  background:var(--papel); border:1px solid var(--linha); border-radius:10px;
  box-shadow:var(--sombra);
}
.databook .login .marca-login{display:block; height:96px; width:auto; margin:0 auto 20px}
.databook .login h1{margin:0 0 4px; font-size:18px}
.databook .login p.sub{margin:0 0 20px; color:var(--tinta-fraca); font-size:13px}

.databook .carregando{padding:48px; text-align:center; color:var(--tinta-fraca)}

/* ------------------------------ celular ---------------------------------- */
/* Três problemas concretos abaixo de 720px, medidos em 375px:
   · a barra de filtros fixa em 230px deixava 145px para a lista;
   · a tabela precisa de ~750px e rolava de lado;
   · o cabeçalho transbordava e cortava o "+ Documento".
   A saída: filtros viram gaveta, a tabela vira cartões e o cabeçalho quebra. */
.databook .botao-filtros{display:none}

@media (max-width: 720px){
  .databook .cabecalho{flex-wrap:wrap; gap:8px; padding:10px 12px}
  .databook .cabecalho h1{font-size:15px}
  .databook .busca{flex:1 1 100%; max-width:none; order:5}
  .databook .espaco{display:none}
  .databook .botao-filtros{display:inline-block}

  /* Gaveta: cobre a lista em vez de dividir a largura com ela. */
  .databook .filtros{
    position:absolute; z-index:6; top:0; bottom:0; left:0;
    width:min(300px,86%); display:none;
    box-shadow:var(--sombra-forte); border-right:1px solid var(--linha);
  }
  .databook.filtros-abertos .filtros{display:block}
  .databook .corpo{position:relative}

  /* Tabela → cartões. O thead some e cada célula ganha o rótulo pelo
     data-rotulo, senão o valor ficaria sem contexto. */
  .databook thead{display:none}
  .databook table, .databook tbody, .databook tr, .databook td{display:block; width:auto}
  .databook tbody tr{
    margin:0 12px 10px; padding:12px; border:1px solid var(--linha);
    border-radius:8px; background:var(--papel);
  }
  .databook tbody tr:hover{background:var(--papel)}
  .databook td{border:0; padding:2px 0; display:flex; gap:10px; align-items:flex-start}
  .databook td[data-rotulo]::before{
    content:attr(data-rotulo); flex:0 0 92px;
    font-size:11px; letter-spacing:.04em; text-transform:uppercase;
    color:var(--tinta-fraca); padding-top:2px;
  }
  /* A primeira célula é o título: ocupa a linha toda, sem rótulo. */
  .databook td:first-child{
    display:block; font-weight:600; font-size:15px; margin-bottom:6px;
  }
  .databook .rolagem{padding-top:10px}
  .databook .barra{padding:10px 12px}

  /* O painel já era min(560px,100%); no celular vira tela cheia. */
  .databook .painel-rodape{padding:12px}
  .databook dl{grid-template-columns:100px 1fr}
}
`;

  /* ============================== utilidades ============================== */

  function el(tag, props, filhos) {
    const n = document.createElement(tag);
    for (const k in props || {}) {
      if (k === "texto") n.textContent = props[k];          // nunca innerHTML
      else if (k === "classe") n.className = props[k];
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), props[k]);
      else if (props[k] !== null && props[k] !== undefined) n.setAttribute(k, props[k]);
    }
    (filhos || []).forEach(c => c && n.appendChild(c));
    return n;
  }

  // Wordmark. The image arrives via `window.LOGO_DATABOOK` (defined
  // em logo.js, embutida como data URI), para o componente não depender de um
  // arquivo de imagem ao lado — mesma ideia do `conteudo.js` do fluxograma. Se
  // logo.js não estiver carregado, cai num arquivo `logo.png` relativo; e se nem
  // isso existir, devolve null e a tela funciona sem logo.
  function logo(classe) {
    const src = (typeof global.LOGO_DATABOOK === "string" && global.LOGO_DATABOOK)
      ? global.LOGO_DATABOOK : "logo.png";
    return el("img", { classe, src, alt: "Waypoint Databook" });
  }

  // Compara ignorando acento e caixa: "válvula" acha "valvula", e vice-versa.
  // O intervalo dos diacriticos combinantes vai escrito como escape, e nao
  // como caractere literal: literal, ele e invisivel no editor, some em
  // qualquer ferramenta que normalize o arquivo, e a busca passa a ignorar
  // acentos silenciosamente. Mesmo motivo do \uFEFF no exportarCsv().
  function normalizar(s) {
    return (s || "").toString().toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  function dataBr(iso) {
    if (!iso) return "—";
    const [a, m, d] = iso.split("-");
    return d ? `${d}/${m}/${a}` : iso;
  }

  function tamanhoLegivel(bytes) {
    if (!bytes) return "—";
    const u = ["B", "KB", "MB", "GB"];
    let i = 0, n = bytes;
    while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
    return `${n.toFixed(i ? 1 : 0)} ${u[i]}`;
  }

  // O nome com que o documento sai daqui — ao baixar, ao imprimir e ao salvar
  // em PDF. É o TÍTULO do databook, não o nome do arquivo que subiu (que costuma
  // ser "doc final v3 (1).pdf"). Mesmo formato do `nome_no_disco` do
  // exportar.py: os dois precisam bater, senão o mesmo documento chega com um
  // nome pelo site e outro pela pasta de entrega.
  //   → "WP-charter - Route Portfolio Charter.pdf"
  function nomeDocumento(d) {
    const base = [d.codigo, d.titulo].filter(Boolean).join(" - ")
      // Separador vira hífen. Se fosse só removido, "estágio 1/2" viraria
      // "estágio 12", que diz outra coisa. Travessão e meia-risca entram aqui
      // (e não na limpeza abaixo) pelo mesmo motivo: sumir com eles juntaria
      // "Sondagem — Anexo" em "Sondagem Anexo".
      .replace(/[/\\:|—–]+/g, "-")
      // Fora daqui some tudo que atrapalha em URL, no S3 e no Finder. Uso
      // \p{L}\p{N} com a flag `u` porque o \w do JS é só ASCII e comeria os
      // acentos — "Relatório" viraria "Relatrio".
      .replace(/[^\p{L}\p{N}\s.\-_()]+/gu, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 120)
      .replace(/^[.\s]+/, "");
    const origem = d.nome_arquivo || d.caminho || "";
    const ext = (origem.match(/\.[A-Za-z0-9]{1,8}$/) || [""])[0];
    return (base || "documento") + ext;
  }

  // Chave no bucket: "<id aleatório>/<nome do documento>".
  //
  // O nome de verdade fica no ÚLTIMO segmento de propósito. O visualizador de
  // PDF do navegador tira dali o nome que oferece ao imprimir e ao salvar em
  // PDF — com o esquema antigo ("id-arquivo.pdf") o "Salvar como PDF" saía com
  // a chave do bucket. O id vira PASTA só para garantir unicidade: dois
  // documentos podem legitimamente ter o mesmo título.
  function chaveArquivo(d, arquivo) {
    const id = Math.random().toString(36).slice(2, 10);
    const nome = nomeDocumento({ codigo: d.codigo, titulo: d.titulo,
                                 nome_arquivo: arquivo.name });
    return `${id}/${nome}`;
  }

  // O navegador só desenha (e portanto só imprime) o que ele sabe abrir.
  // .docx/.xlsx/.pptx/.vsdx/.mpp ele baixa em vez de mostrar — e converter para
  // PDF exigiria um conversor no servidor (LibreOffice), que este projeto, que
  // é estático de propósito, não tem.
  function renderizavel(d) {
    const nome = (d.nome_arquivo || d.caminho || "").toLowerCase();
    return /\.(pdf|png|jpe?g|gif|webp|svg|txt)$/.test(nome);
  }

  // Area colour for the legend. Grey for anything not in the map — a term
  // vindo de importação ou do "Outro…" aparece, mas sem fingir cor oficial.
  function corDaArea(nome) {
    const chave = normalizar(nome).replace(/\s*\/\s*/g, "/").replace(/\s+/g, " ").trim();
    return CORES_AREA[chave] || "#8896A2";
  }

  // Preto ou branco por cima da cor, conforme o brilho — o amarelo #FECB01 com
  // texto branco fica ilegível.
  function textoSobre(hex) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.substr(i, 2), 16));
    return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? "#1E2A33" : "#FFFFFF";
  }

  // Etiqueta colorida de uma área.
  function chipArea(nome, aoRemover) {
    const cor = corDaArea(nome);
    const chip = el("span", { classe: "chip-area", texto: nome });
    chip.style.background = cor;
    chip.style.color = textoSobre(cor);
    if (aoRemover) {
      const x = el("button", { type: "button", classe: "chip-x", texto: "×",
                               title: `Remove ${nome}` });
      x.style.color = textoSobre(cor);
      x.addEventListener("click", (e) => { e.preventDefault(); aoRemover(nome); });
      chip.appendChild(x);
    }
    return chip;
  }

  // Uma faceta pode guardar um valor ou uma lista. Aqui vira sempre lista, para
  // filtro, contagem e exibição não precisarem saber qual é qual.
  function valoresDaFaceta(d, chave) {
    const v = d[chave];
    if (Array.isArray(v)) return v.length ? v : ["—"];
    return [v || "—"];
  }

  function classeSelo(situacao) {
    const s = normalizar(situacao);
    if (s === "vigente") return "selo vigente";
    if (s === "superado") return "selo superado";
    return "selo desconhecido";
  }

  /* ============================== componente ============================== */

  // opcoes.embutido — o Databook está dentro de uma casca que já tem barra
  // própria (o sistema combinado). Nesse caso ele não desenha a marca, o título
  // nem o "Sair": a casca já traz os três, e repetir dá duas logos e dois
  // "Sair" na mesma tela. As ferramentas dele (busca, exportar, + documento)
  // continuam, porque essas são do Databook e de mais ninguém.
  function montarDatabook(raiz, config, opcoes) {
    if (!raiz) throw new Error("montarDatabook: elemento raiz ausente.");
    const embutido = !!(opcoes && opcoes.embutido);
    raiz.className = "databook";
    raiz.textContent = "";

    if (!document.getElementById("databook-css")) {
      document.head.appendChild(el("style", { id: "databook-css", texto: CSS }));
    }

    /* ---- conferência de configuração, antes de qualquer chamada de rede ---- */
    if (!config || !config.url || !config.chaveAnonima ||
        config.url.includes("SEU-PROJETO") || config.chaveAnonima.includes("COLE-AQUI")) {
      raiz.appendChild(el("div", { classe: "carregando" }, [
        el("p", { texto: "Backend access is not configured." }),
        el("p", { texto: "Copy config.exemplo.js to config.js and fill in the URL and anonymous key." })
      ]));
      return { destruir() { raiz.textContent = ""; } };
    }
    if (!global.supabase || !global.supabase.createClient) {
      raiz.appendChild(el("div", { classe: "carregando" },
        [el("p", { texto: "The data library did not load. Check the connection and the <script> tag." })]));
      return { destruir() { raiz.textContent = ""; } };
    }

    const sb = global.supabase.createClient(config.url, config.chaveAnonima);

    /* ------------------------------ estado -------------------------------- */
    const estado = {
      sessao: null,
      documentos: [],
      vocabulario: {},          // { categoria: [...], area: [...], ... }
      filtros: {},              // { categoria: Set, area: Set, ... }
      busca: "",
      ordem: { campo: "criado_em", desc: true },
      selecionado: null
    };
    FACETAS.forEach(f => { estado.filtros[f.chave] = new Set(); });

    // Lembra as últimas escolhas: preencher metadado é a parte que cansa, e um
    // formulário que esquece tudo a cada documento é um formulário que ninguém
    // usa até o fim.
    let ultimoEnvio = {};
    try { ultimoEnvio = JSON.parse(localStorage.getItem("databook:ultimo") || "{}"); }
    catch (_) { ultimoEnvio = {}; }

    /* ------------------------------ estrutura ------------------------------ */
    const tela = el("div", { classe: "corpo" });
    raiz.appendChild(tela);

    /* =============================== login ================================= */

    // Porta de acesso por código. O "código" é, na verdade, a senha de uma
    // conta única e compartilhada (o e-mail dela vem de config.emailAcesso, um
    // identificador fixo, não segredo). Digitar o código faz um login de
    // verdade no Supabase — e é o RLS que protege os dados, não esta tela. Uma
    // conferência só no JavaScript seria cortina: qualquer um leria os
    // documentos direto pela chave anônima. Para voltar a logins individuais um
    // dia, basta trocar este formulário por e-mail + senha; o RLS não muda.
    function desenharLogin(erro) {
      raiz.textContent = "";
      const codigo = el("input", {
        type: "password", required: "", autocomplete: "current-password",
        placeholder: "Access code"
      });
      const botao = el("button", { classe: "primario", type: "submit", texto: "Sign in" });
      botao.style.width = "100%";

      const emailAcesso = (config.emailAcesso || "").trim();

      const form = el("form", {
        onsubmit: async (e) => {
          e.preventDefault();
          if (!emailAcesso) { desenharLogin("Configuração incompleta: falta emailAcesso no config.js."); return; }
          botao.disabled = true; botao.textContent = "Entrando…";
          const { error } = await sb.auth.signInWithPassword({
            // .trim(): o código é copiado de e-mail e de WhatsApp, e vem com
            // espaço ou quebra de linha no fim. Sem aparar, "codigo " e "codigo"
            // são senhas diferentes e o login falha sem explicar por quê.
            // Para senha pessoal isto seria ruim; para um código compartilhado
            // que passa de mão em mão, evita a dor de cabeça mais comum.
            email: emailAcesso, password: codigo.value.trim()
          });
          if (error) desenharLogin("Código incorreto.");
          // O sucesso é tratado pelo onAuthStateChange.
        }
      }, [
        logo("marca-login"),
        el("h1", { texto: "Databook" }),
        el("p", { classe: "sub", texto: "Alturia Airways — Route Databook" }),
        erro ? el("div", { classe: "aviso", texto: erro }) : null,
        el("div", { classe: "campo" }, [el("label", { texto: "Access code" }), codigo]),
        botao,
        el("p", {
          classe: "sub",
          texto: "Ask the project manager for the access code."
        })
      ]);
      form.querySelector("p.sub:last-child").style.margin = "16px 0 0";

      raiz.appendChild(el("div", { classe: "login" }, [form]));
      codigo.focus();
    }

    /* ============================== aplicação =============================== */

    let refs = {};

    function desenharApp() {
      raiz.textContent = "";

      const busca = el("input", {
        classe: "busca", type: "search",
        placeholder: "Search by title, code or notes…",
        oninput: (e) => { estado.busca = e.target.value; renderLista(); }
      });

      // Abre e fecha a gaveta de filtros no celular. O rótulo troca para o
      // usuário saber que o mesmo botão fecha.
      const botaoFiltros = el("button", { classe: "botao-filtros", texto: "Filters" });
      botaoFiltros.addEventListener("click", () => {
        const aberta = raiz.classList.toggle("filtros-abertos");
        botaoFiltros.textContent = aberta ? "Close" : "Filters";
      });

      raiz.appendChild(el("div", { classe: "cabecalho" }, [
        // Marca, título e "Sair" só quando o Databook é a página inteira; dentro
        // da casca do sistema combinado eles já estão na barra de cima.
        embutido ? null : logo("marca"),
        embutido ? null : el("h1", {}, [
          document.createTextNode("Databook"),
          el("span", { texto: "Alturia Airways — Route Databook" })
        ]),
        busca,
        // Só aparece no celular (CSS): lá a barra de filtros vira gaveta, senão
        // ela comeria 230 dos 375 px e sobraria quase nada para a lista.
        botaoFiltros,
        el("div", { classe: "espaco" }),
        el("button", { texto: "Export CSV", onclick: exportarCsv }),
        // Read-only demo: upload, edit, delete and sign-out are removed — the
        // value here is browsing and filtering a rich catalogue.
      ]));

      refs.filtros = el("aside", { classe: "filtros" });
      refs.conta   = el("div", { classe: "barra" });
      refs.corpoTabela = el("tbody");

      const cabecalhos = [
        ["titulo", "Document"], ["codigo", "Code"], ["categoria", "Category"],
        ["area", "Area"], ["estagio", "Stage"], ["tipo", "Type"],
        ["situacao", "Status"], ["data_documento", "Date"]
      ].map(([campo, rotulo]) => el("th", {
        texto: rotulo,
        onclick: () => {
          if (estado.ordem.campo === campo) estado.ordem.desc = !estado.ordem.desc;
          else estado.ordem = { campo, desc: false };
          renderLista();
        }
      }));

      const tabela = el("table", {}, [
        el("thead", {}, [el("tr", {}, cabecalhos)]),
        refs.corpoTabela
      ]);

      refs.painel = el("aside", { classe: "painel" });

      raiz.appendChild(el("div", { classe: "corpo" }, [
        refs.filtros,
        el("div", { classe: "painel-lista" }, [
          refs.conta,
          el("div", { classe: "rolagem" }, [tabela])
        ]),
        refs.painel
      ]));
    }

    /* ------------------------------- dados --------------------------------- */

    async function carregar() {
      const [docs, vocab] = await Promise.all([
        sb.from("documentos").select("*").order("criado_em", { ascending: false }),
        sb.from("vocabulario").select("*").order("ordem")
      ]);

      if (docs.error) {
        refs.conta.textContent = "Erro ao carregar: " + docs.error.message;
        return;
      }
      estado.documentos = docs.data || [];

      estado.vocabulario = {};
      FACETAS.forEach(f => { estado.vocabulario[f.chave] = []; });
      (vocab.data || []).forEach(v => {
        if (estado.vocabulario[v.faceta]) estado.vocabulario[v.faceta].push(v.valor);
      });

      renderFiltros();
      renderLista();
    }

    function filtrados() {
      const termo = normalizar(estado.busca).trim();
      return estado.documentos.filter(d => {
        for (const f of FACETAS) {
          const sel = estado.filtros[f.chave];
          // Faceta com vários valores passa se QUALQUER um deles estiver
          // marked — selecting two areas brings what belongs to either one.
          if (sel.size && !valoresDaFaceta(d, f.chave).some(v => sel.has(v))) return false;
        }
        if (!termo) return true;
        const alvo = normalizar(
          [d.titulo, d.codigo, d.observacoes, (d.etiquetas || []).join(" ")].join(" ")
        );
        // Todos os termos precisam aparecer, em qualquer ordem.
        return termo.split(/\s+/).every(t => alvo.includes(t));
      });
    }

    /* ------------------------------- filtros -------------------------------- */

    function renderFiltros() {
      refs.filtros.textContent = "";

      FACETAS.forEach(f => {
        // Contagem sobre o que os OUTROS filtros já deixaram passar: assim o
        // número ao lado de cada opção diz quantos resultados ela realmente
        // acrescenta, em vez de um total que não corresponde ao que se vê.
        const base = estado.documentos.filter(d => {
          for (const o of FACETAS) {
            if (o.chave === f.chave) continue;
            const sel = estado.filtros[o.chave];
            if (sel.size && !valoresDaFaceta(d, o.chave).some(v => sel.has(v))) return false;
          }
          return true;
        });

        const contagem = {};
        base.forEach(d => {
          // Documento com duas áreas conta uma vez em cada — é o que faz o
          // número ao lado da opção bater com o que o filtro devolve.
          valoresDaFaceta(d, f.chave).forEach(v => {
            contagem[v] = (contagem[v] || 0) + 1;
          });
        });

        // Vocabulário primeiro, na ordem definida; depois valores achados nos
        // dados que não estão no vocabulário (importação costuma trazer esses).
        const doVocab = estado.vocabulario[f.chave] || [];
        const extras = Object.keys(contagem)
          .filter(v => !doVocab.includes(v)).sort();
        const valores = doVocab.concat(extras).filter(v => contagem[v]);

        if (!valores.length) return;

        const grupo = el("div", { classe: "grupo" }, [el("h2", { texto: f.rotulo })]);
        valores.forEach(v => {
          const cx = el("input", { type: "checkbox" });
          cx.checked = estado.filtros[f.chave].has(v);
          cx.addEventListener("change", () => {
            if (cx.checked) estado.filtros[f.chave].add(v);
            else estado.filtros[f.chave].delete(v);
            renderFiltros(); renderLista();
          });
          grupo.appendChild(el("label", {}, [
            cx,
            el("span", { texto: v }),
            el("span", { classe: "conta", texto: String(contagem[v]) })
          ]));
        });
        refs.filtros.appendChild(grupo);
      });

      const algum = FACETAS.some(f => estado.filtros[f.chave].size);
      if (algum) {
        refs.filtros.appendChild(el("button", {
          texto: "Clear filters",
          onclick: () => {
            FACETAS.forEach(f => estado.filtros[f.chave].clear());
            renderFiltros(); renderLista();
          }
        }));
      }
    }

    /* -------------------------------- lista --------------------------------- */

    function renderLista() {
      const linhas = filtrados();
      const { campo, desc } = estado.ordem;
      linhas.sort((a, b) => {
        const x = (a[campo] || "").toString(), y = (b[campo] || "").toString();
        return (desc ? -1 : 1) * x.localeCompare(y, "pt-BR", { numeric: true });
      });

      refs.conta.textContent = linhas.length === estado.documentos.length
        ? `${linhas.length} document(s)`
        : `${linhas.length} of ${estado.documentos.length} document(s)`;

      refs.corpoTabela.textContent = "";

      if (!linhas.length) {
        refs.corpoTabela.appendChild(el("tr", {}, [
          el("td", { colspan: "8", classe: "vazio",
            texto: estado.documentos.length
              ? "Nenhum documento corresponde aos filtros."
              : "Nenhum documento ainda. Use “+ Documento” ou importe um CSV." })
        ]));
        return;
      }

      linhas.forEach(d => {
        const tr = el("tr", { onclick: () => abrirDetalhe(d) }, [
          el("td", {}, [
            el("div", { texto: d.titulo }),
            d.origem === "link"
              ? el("div", { classe: "codigo", texto: "external link" })
              : null
          ]),
          // data-rotulo: no celular a tabela vira cartão e o cabeçalho some;
          // o CSS reaproveita este atributo como rótulo de cada campo, para o
          // valor não ficar solto sem dizer o que é.
          el("td", { classe: "codigo", "data-rotulo": "Code", texto: d.codigo || "—" }),
          el("td", { "data-rotulo": "Category", texto: d.categoria || "—" }),
          el("td", { "data-rotulo": "Area" }, [(d.area && d.area.length)
            ? el("div", { classe: "chips" }, d.area.map(a => chipArea(a)))
            : document.createTextNode("—")]),
          el("td", { "data-rotulo": "Stage", texto: d.estagio || "—" }),
          el("td", { "data-rotulo": "Type", texto: d.tipo || "—" }),
          el("td", { "data-rotulo": "Status" },
            [el("span", { classe: classeSelo(d.situacao), texto: d.situacao || "—" })]),
          el("td", { "data-rotulo": "Date", texto: dataBr(d.data_documento) })
        ]);
        refs.corpoTabela.appendChild(tr);
      });
    }

    /* ------------------------------- detalhe -------------------------------- */

    // A prévia carrega o arquivo como blob. Sem revogar, cada documento aberto
    // deixaria uma cópia presa na memória da aba.
    let previasAbertas = [];
    function limparPrevias() {
      previasAbertas.forEach(u => URL.revokeObjectURL(u));
      previasAbertas = [];
    }

    function fecharPainel() {
      limparPrevias();
      refs.painel.classList.remove("aberto");
      estado.selecionado = null;
    }

    function abrirDetalhe(d) {
      estado.selecionado = d;
      limparPrevias();
      refs.painel.textContent = "";

      const linha = (rotulo, valor) => [
        el("dt", { texto: rotulo }),
        el("dd", { texto: valor || "—" })
      ];

      const dl = el("dl", {}, [].concat(
        linha("Code", d.codigo),
        linha("Revision", d.revisao),
        linha("Date", dataBr(d.data_documento)),
        linha("Category", d.categoria),
        [el("dt", { texto: "Area" }),
         el("dd", {}, [(d.area && d.area.length)
           ? el("div", { classe: "chips" }, d.area.map(a => chipArea(a)))
           : document.createTextNode("—")])],
        linha("Stage", d.estagio),
        linha("Source", d.procedencia),
        linha("Type", d.tipo),
        linha("Status", d.situacao),
        linha("Tags", (d.etiquetas || []).join(", ")),
        // Deixa à vista com que nome o arquivo sai — é o título do databook,
        // não o nome com que subiu.
        d.origem === "arquivo" ? linha("Saves as", nomeDocumento(d)) : [],
        linha("Source kind", d.origem === "arquivo"
          ? `Uploaded file (${tamanhoLegivel(d.tamanho_bytes)})`
          : "External link"),
        linha("Added", dataBr((d.criado_em || "").slice(0, 10)))
      ));

      const corpo = el("div", { classe: "painel-corpo" }, [dl]);
      if (d.observacoes) {
        corpo.appendChild(el("h2", { texto: "Notes" }));
        corpo.querySelector("h2").style.cssText =
          "font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--tinta-fraca);margin:0 0 6px";
        corpo.appendChild(el("p", { texto: d.observacoes }));
      }

      // URL assinada, válida por 60s: o bucket é privado e o endereço não pode
      // ser reaproveitado nem repassado. Com `download`, o Supabase manda
      // Content-Disposition: attachment com o nome do documento; sem ele, o
      // arquivo abre no visualizador — que é de onde se imprime.
      async function assinar(baixar) {
        const opcoes = baixar ? { download: nomeDocumento(d) } : {};
        const { data, error } = await sb.storage.from("documentos")
          .createSignedUrl(d.caminho, 60, opcoes);
        if (error) throw new Error(error.message);
        return data.signedUrl;
      }

      // Envolve o clique: desabilita, mostra progresso e devolve o rótulo.
      function acao(rotulo, ocupado, fn, classe) {
        const b = el("button", { texto: rotulo, classe: classe || "" });
        b.addEventListener("click", async () => {
          b.disabled = true; b.textContent = ocupado;
          try { await fn(); }
          catch (e) { alert("Não foi possível: " + (e.message || e)); }
          finally { b.disabled = false; b.textContent = rotulo; }
        });
        return b;
      }

      // Imprime de verdade: baixa o arquivo, vira blob (mesma origem — a URL
      // assinada é de outro domínio e um iframe cross-origin não deixa chamar
      // print()) e manda imprimir o iframe. Se o navegador barrar, abre numa
      // aba, de onde o Ctrl/Cmd+P funciona.
      //
      // O NOME do "Salvar como PDF" não vem do iframe: o navegador usa o título
      // do documento de TOPO. Sem mexer nele, o arquivo saía como
      // "Waypoint Databook". So the page title is swapped during printing
      // é trocado durante a impressão e devolvido depois. Vai sem extensão —
      // o "Salvar como PDF" já acrescenta o .pdf, senão sairia "nome.pdf.pdf".
      async function imprimir() {
        const url = await assinar(false);
        const tituloPagina = document.title;
        const nomeImpressao = nomeDocumento(d).replace(/\.[^.]+$/, "");
        let devolvido = false;
        const devolverTitulo = () => {
          if (devolvido) return;
          devolvido = true;
          document.title = tituloPagina;
        };
        try {
          const blob = await (await fetch(url)).blob();
          const burl = URL.createObjectURL(blob);
          const frame = el("iframe");
          frame.style.cssText = "position:fixed;left:-10000px;width:900px;height:700px;border:0";
          frame.src = burl;
          frame.onload = () => {
            document.title = nomeImpressao;
            // afterprint cobre o caso normal; o timeout é rede de segurança
            // para navegador que não dispara o evento (senão a aba fica com o
            // nome do documento no lugar do nome do site).
            global.addEventListener("afterprint", devolverTitulo, { once: true });
            setTimeout(devolverTitulo, 120000);
            try { frame.contentWindow.focus(); frame.contentWindow.print(); }
            catch (_) { devolverTitulo(); global.open(burl, "_blank", "noopener"); }
            // Só limpa bem depois: revogar cedo cancela a impressão em curso.
            setTimeout(() => { frame.remove(); URL.revokeObjectURL(burl); }, 60000);
          };
          document.body.appendChild(frame);
        } catch (_) {
          devolverTitulo();
          global.open(url, "_blank", "noopener");
        }
      }

      // Prévia do documento, no topo do painel.
      //
      // Vale o mesmo limite do Imprimir: só o que o navegador desenha. Para
      // .docx/.xlsx não existe prévia sem um conversor no servidor — mandar o
      // arquivo para um visualizador de terceiros (Google/Office) exigiria
      // torná-lo público, o que é justamente o que o bucket privado evita.
      //
      // Carrega por blob e não pela URL assinada direta: a assinatura vale 60s
      // e o visualizador de PDF repete o pedido ao paginar, o que quebraria a
      // prévia deixada aberta.
      function montarPrevia() {
        if (d.origem !== "arquivo" || !d.caminho) return null;
        const caixa = el("div", { classe: "previa" });

        if (!renderizavel(d)) {
          caixa.appendChild(el("p", { classe: "previa-aviso",
            texto: "No preview: the browser cannot open this format. Use Download." }));
          return caixa;
        }

        const aviso = (t) => {
          caixa.textContent = "";
          caixa.appendChild(el("p", { classe: "previa-aviso", texto: t }));
        };

        async function carregar() {
          aviso("Carregando prévia…");
          try {
            const blob = await (await fetch(await assinar(false))).blob();
            const burl = URL.createObjectURL(blob);
            previasAbertas.push(burl);
            caixa.textContent = "";
            const ehImagem = /\.(png|jpe?g|gif|webp|svg)$/i
              .test(d.nome_arquivo || d.caminho || "");
            caixa.appendChild(ehImagem
              ? el("img", { src: burl, alt: d.titulo })
              : el("iframe", { src: burl, title: d.titulo }));
          } catch (e) {
            aviso("Could not load the preview. Use Open or Download.");
          }
        }

        // Acima de 8 MB a prévia é pedida, não automática: abrir a ficha de um
        // documento não deve baixar dezenas de MB sem o usuário querer.
        if ((d.tamanho_bytes || 0) > 8 * 1024 * 1024) {
          caixa.appendChild(el("p", { classe: "previa-aviso",
            texto: `File of ${tamanhoLegivel(d.tamanho_bytes)}.` }));
          caixa.appendChild(el("button", { texto: "Load preview", onclick: carregar }));
        } else {
          carregar();
        }
        return caixa;
      }

      const previa = montarPrevia();
      if (previa) corpo.insertBefore(previa, corpo.firstChild);

      const acoes = [];
      if (d.origem === "link") {
        acoes.push(acao("Open link", "Opening…",
          async () => { global.open(d.url_externa, "_blank", "noopener"); }, "primario"));
      } else {
        // Abrir e Baixar precisavam de URL assinada, que só chega DEPOIS de um
        // await — e um window.open depois do await já não conta como "gesto do
        // usuário": o navegador bloqueia como pop-up. No celular, sempre. Era
        // por isso que baixar não funcionava.
        acoes.push(acao("Open", "Opening…", async () => {
          // A aba é aberta agora, ainda dentro do clique; o endereço entra
          // depois. Sem `noopener` de propósito: com ele, open() devolve null
          // e não haveria aba para endereçar. O opener é anulado em seguida.
          const aba = global.open("", "_blank");
          try {
            const url = await assinar(false);
            if (aba) { aba.opener = null; aba.location.href = url; }
            else global.location.href = url;         // pop-up bloqueado
          } catch (e) {
            if (aba) aba.close();
            throw e;
          }
        }, "primario"));

        acoes.push(acao("Download", "Generating…", async () => {
          // Fetch the file as a blob and trigger a real download via an anchor,
          // so the page stays put. (A static file has no Content-Disposition
          // header, so the download is done client-side.)
          const url = await assinar(true);
          const blob = await (await fetch(url)).blob();
          const burl = URL.createObjectURL(blob);
          const a = el("a", { href: burl, download: nomeDocumento(d) });
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(burl), 60000);
        }));
        if (renderizavel(d)) {
          acoes.push(acao("Print / PDF", "Preparing…", imprimir));
        }
      }
      // Read-only demo: Edit and Delete are removed.

      refs.painel.appendChild(el("div", { classe: "painel-topo" }, [
        el("h2", { texto: d.titulo }),
        el("button", { classe: "fechar", texto: "×", onclick: fecharPainel })
      ]));
      refs.painel.appendChild(corpo);
      refs.painel.appendChild(el("div", { classe: "painel-rodape" }, acoes));
      refs.painel.classList.add("aberto");
    }

    async function excluir(d) {
      if (!confirm(`Excluir “${d.titulo}”?\n\nIsto não pode ser desfeito.`)) return;
      if (d.origem === "arquivo" && d.caminho) {
        await sb.storage.from("documentos").remove([d.caminho]);
      }
      const { error } = await sb.from("documentos").delete().eq("id", d.id);
      if (error) { alert("Erro ao excluir: " + error.message); return; }
      fecharPainel();
      await carregar();
    }

    /* ------------------------------ formulário ------------------------------ */

    function abrirFormulario(existente) {
      const ed = existente || {};
      limparPrevias();          // o formulário substitui a ficha e a prévia dela
      refs.painel.textContent = "";

      let modo = ed.origem || "arquivo";

      const campo = (rotulo, input) => el("div", { classe: "campo" },
        [el("label", { texto: rotulo }), input]);

      // Seletor de faceta com uma opção "Outro…" que revela um campo de texto.
      // O rótulo digitado ali entra no documento E é gravado no vocabulário (ver
      // enviar), para reaparecer na lista dos próximos documentos e nos filtros.
      // Devolve { el, valor }: `el` é o que vai no formulário; `valor()` resolve
      // para o texto novo quando "Outro…" está escolhido, senão para a opção.
      const OUTRO = "__OUTRO__";   // sentinela; um termo real não é isto
      const seletor = (chave, valorAtual) => {
        const s = el("select", {});
        s.appendChild(el("option", { value: "", texto: "—" }));
        const opcoes = (estado.vocabulario[chave] || []).slice();
        // Um valor que veio de importação e não está no vocabulário precisa
        // continuar aparecendo, senão editar o documento o apagaria em silêncio.
        if (valorAtual && !opcoes.includes(valorAtual)) opcoes.push(valorAtual);
        opcoes.forEach(v => s.appendChild(el("option", { value: v, texto: v })));
        s.appendChild(el("option", { value: OUTRO, texto: "Other…" }));
        s.value = valorAtual || "";

        const txt = el("input", { type: "text", placeholder: "Type a new value" });
        txt.style.cssText = "margin-top:6px; display:none";
        s.addEventListener("change", () => {
          const outro = s.value === OUTRO;
          txt.style.display = outro ? "block" : "none";
          if (outro) txt.focus();
        });

        return {
          el: el("div", {}, [s, txt]),
          valor: () => (s.value === OUTRO ? txt.value.trim() : s.value)
        };
      };

      // Sem `required` de propósito: a conferência é toda em enviar(), que
      // escreve o recado dentro do painel. Misturar com a validação nativa
      // daria dois comportamentos diferentes para o mesmo erro — e um campo
      // obrigatório escondido pela troca de aba travaria o envio sem explicar.
      const titulo  = el("input", { type: "text", value: ed.titulo || "" });
      const codigo  = el("input", { type: "text", value: ed.codigo || "" });
      const revisao = el("input", { type: "text", value: ed.revisao || "" });
      const data    = el("input", { type: "date", value: ed.data_documento || "" });

      const categoria   = seletor("categoria",   ed.categoria   || ultimoEnvio.categoria);
      // ---------------------------- área (várias) ----------------------------
      // Diferente das outras facetas: o select ACRESCENTA à lista em vez de
      // substituir, e o que já foi escolhido aparece como etiqueta colorida
      // junto do título — que é para onde o olho vai ao conferir o documento.
      // Área NÃO é herdada do último envio, ao contrário das outras facetas.
      // Elas são um select só, e o valor repetido fica à vista; área é uma lista
      // de etiquetas, e as herdadas passavam despercebidas — o documento novo
      // acabava salvo com as áreas do anterior. Documento novo começa vazio.
      let areasEscolhidas = (ed.area || []).slice();

      const chipsTitulo = el("div", { classe: "chips chips-titulo" });
      const selArea = el("select", {});
      const txtArea = el("input", { type: "text", placeholder: "Type a new area" });
      txtArea.style.cssText = "margin-top:6px; display:none";

      function desenharChipsArea() {
        chipsTitulo.textContent = "";
        if (!areasEscolhidas.length) {
          chipsTitulo.appendChild(el("span", { classe: "chips-vazio",
            texto: "No area selected" }));
          return;
        }
        areasEscolhidas.forEach(a => chipsTitulo.appendChild(chipArea(a, (nome) => {
          areasEscolhidas = areasEscolhidas.filter(x => x !== nome);
          desenharChipsArea(); montarOpcoesArea();
        })));
      }

      function acrescentarArea(nome) {
        const n = (nome || "").trim();
        if (!n || areasEscolhidas.includes(n)) return;
        areasEscolhidas.push(n);
        desenharChipsArea(); montarOpcoesArea();
      }

      // As já escolhidas saem da lista: não faz sentido oferecer de novo.
      function montarOpcoesArea() {
        selArea.textContent = "";
        selArea.appendChild(el("option", { value: "", texto: "Add area…" }));
        (estado.vocabulario.area || [])
          .filter(v => !areasEscolhidas.includes(v))
          .forEach(v => selArea.appendChild(el("option", { value: v, texto: v })));
        selArea.appendChild(el("option", { value: OUTRO, texto: "Other…" }));
        selArea.value = "";
        txtArea.style.display = "none";
      }

      selArea.addEventListener("change", () => {
        if (selArea.value === OUTRO) { txtArea.style.display = "block"; txtArea.focus(); return; }
        if (selArea.value) acrescentarArea(selArea.value);
      });
      txtArea.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); acrescentarArea(txtArea.value); txtArea.value = ""; }
      });
      txtArea.addEventListener("blur", () => { acrescentarArea(txtArea.value); txtArea.value = ""; });

      desenharChipsArea();
      montarOpcoesArea();
      const areaControle = el("div", {}, [selArea, txtArea]);
      const estagio     = seletor("estagio",     ed.estagio     || ultimoEnvio.estagio);
      const procedencia = seletor("procedencia", ed.procedencia || ultimoEnvio.procedencia);
      const tipo        = seletor("tipo",        ed.tipo        || ultimoEnvio.tipo);
      const situacao    = seletor("situacao",    ed.situacao    || "Vigente");

      const etiquetas   = el("input", { type: "text", value: (ed.etiquetas || []).join(", "),
                                        placeholder: "comma-separated" });
      const observacoes = el("textarea", {});
      observacoes.value = ed.observacoes || "";

      const arquivo = el("input", { type: "file" });
      const urlExt  = el("input", { type: "url", value: ed.url_externa || "",
                                    placeholder: "https://…" });

      const campoArquivo = campo("Arquivo", arquivo);
      const campoUrl     = campo("Endereço do documento", urlExt);

      const abaArquivo = el("button", { type: "button", texto: "Upload file" });
      const abaLink    = el("button", { type: "button", texto: "External link" });

      function aplicarModo() {
        abaArquivo.className = modo === "arquivo" ? "ativa" : "";
        abaLink.className    = modo === "link" ? "ativa" : "";
        campoArquivo.style.display = modo === "arquivo" ? "" : "none";
        campoUrl.style.display     = modo === "link" ? "" : "none";
      }
      abaArquivo.addEventListener("click", () => { modo = "arquivo"; aplicarModo(); });
      abaLink.addEventListener("click",    () => { modo = "link";    aplicarModo(); });
      aplicarModo();

      const recado = el("div", {});

      // O botão vive no rodapé do painel, FORA do <form>, que fica no corpo
      // rolável. Um `type="submit"` ali não submete nada — botão fora do form
      // só funciona com o atributo `form="id"`. Daí o clique chamar
      // requestSubmit() à mão: mantém um caminho único de envio, e o Enter
      // dentro do formulário continua funcionando pelo onsubmit.
      const salvar = el("button", {
        classe: "primario", type: "button",
        texto: existente ? "Save" : "Add",
        onclick: () => form.requestSubmit()
      });

      const form = el("form", { onsubmit: (e) => { e.preventDefault(); enviar(); } }, [
        el("div", { classe: "abas" }, [abaArquivo, abaLink]),
        recado,
        campoArquivo,
        campoUrl,
        campo("Título", titulo),
        chipsTitulo,
        el("div", { classe: "dupla" }, [campo("Código", codigo), campo("Revisão", revisao)]),
        el("div", { classe: "dupla" }, [campo("Categoria", categoria.el), campo("Área", areaControle)]),
        el("div", { classe: "dupla" }, [campo("Estágio criado", estagio.el), campo("Procedência", procedencia.el)]),
        el("div", { classe: "dupla" }, [campo("Tipo", tipo.el), campo("Situação", situacao.el)]),
        campo("Data do documento", data),
        campo("Etiquetas", etiquetas),
        campo("Observações", observacoes)
      ]);

      function erro(msg) {
        recado.textContent = "";
        recado.appendChild(el("div", { classe: "aviso", texto: msg }));
      }

      async function enviar() {
        if (!titulo.value.trim()) return erro("O título é obrigatório.");

        const registro = {
          titulo: titulo.value.trim(),
          codigo: codigo.value.trim() || null,
          revisao: revisao.value.trim() || null,
          data_documento: data.value || null,
          categoria: categoria.valor() || null,
          // Pega também o que ficou digitado no "Outro…" sem Enter.
          area: (acrescentarArea(txtArea.value), txtArea.value = "", areasEscolhidas.slice()),
          estagio: estagio.valor() || null,
          procedencia: procedencia.valor() || null,
          tipo: tipo.valor() || null,
          situacao: situacao.valor() || null,
          etiquetas: etiquetas.value.split(",").map(s => s.trim()).filter(Boolean),
          observacoes: observacoes.value.trim() || null,
          origem: modo
        };

        salvar.disabled = true;
        try {
          if (modo === "link") {
            if (!urlExt.value.trim()) throw new Error("Informe o endereço do documento.");
            registro.url_externa = urlExt.value.trim();
            registro.caminho = null;
            registro.nome_arquivo = null;
            registro.tamanho_bytes = null;
          } else {
            const f = arquivo.files[0];
            if (f) {
              salvar.textContent = "Enviando arquivo…";
              // A chave leva o título/código deste registro, não o nome do
              // arquivo escolhido — é o que faz o navegador oferecer o nome
              // certo ao imprimir e ao salvar em PDF.
              const chave = chaveArquivo(registro, f);
              const { error: e1 } = await sb.storage.from("documentos")
                .upload(chave, f, { contentType: f.type || "application/octet-stream" });
              if (e1) throw e1;
              // O arquivo antigo só sai depois que o novo subiu: se o envio
              // falhar no meio, o documento continua com um arquivo válido.
              if (existente && existente.caminho) {
                await sb.storage.from("documentos").remove([existente.caminho]);
              }
              registro.caminho = chave;
              registro.nome_arquivo = f.name;
              registro.tamanho_bytes = f.size;
            } else if (existente && existente.caminho) {
              registro.caminho = existente.caminho;
              registro.nome_arquivo = existente.nome_arquivo;
              registro.tamanho_bytes = existente.tamanho_bytes;
            } else {
              throw new Error("Escolha um arquivo ou mude para link externo.");
            }
            registro.url_externa = null;
          }

          salvar.textContent = "Salvando…";
          const q = existente
            ? sb.from("documentos").update(registro).eq("id", existente.id)
            : sb.from("documentos").insert(registro);
          const { error: e2 } = await q;
          if (e2) throw e2;

          // Grava no vocabulário os rótulos novos que vieram da opção "Outro…",
          // para reaparecerem nos próximos documentos e nos filtros. onConflict
          // ignora repetidos; ordem alta joga o termo ad-hoc para o fim da lista.
          const novos = [];
          [["categoria", registro.categoria], ["area", registro.area],
           ["estagio", registro.estagio], ["procedencia", registro.procedencia],
           ["tipo", registro.tipo], ["situacao", registro.situacao]]
            .forEach(([faceta, valor]) => {
              // `area` chega como lista; as outras, como valor único.
              (Array.isArray(valor) ? valor : [valor]).forEach(v => {
                if (v && !(estado.vocabulario[faceta] || []).includes(v)) {
                  novos.push({ faceta, valor: v, ordem: 900 });
                }
              });
            });
          if (novos.length) {
            await sb.from("vocabulario")
              .upsert(novos, { onConflict: "faceta,valor", ignoreDuplicates: true });
          }

          // Sem `area` aqui de propósito — ver o comentário em areasEscolhidas.
          ultimoEnvio = { categoria: registro.categoria,
                          estagio: registro.estagio, procedencia: registro.procedencia,
                          tipo: registro.tipo };
          try { localStorage.setItem("databook:ultimo", JSON.stringify(ultimoEnvio)); } catch (_) {}

          fecharPainel();
          await carregar();
        } catch (err) {
          erro(err.message || String(err));
        } finally {
          salvar.disabled = false;
          salvar.textContent = existente ? "Save" : "Add";
        }
      }

      refs.painel.appendChild(el("div", { classe: "painel-topo" }, [
        el("h2", { texto: existente ? "Editar documento" : "Novo documento" }),
        el("button", { classe: "fechar", texto: "×", onclick: fecharPainel })
      ]));
      refs.painel.appendChild(el("div", { classe: "painel-corpo" }, [form]));
      refs.painel.appendChild(el("div", { classe: "painel-rodape" }, [
        salvar,
        el("button", { type: "button", texto: "Cancel", onclick: fecharPainel })
      ]));
      refs.painel.classList.add("aberto");
      titulo.focus();
    }

    /* ------------------------------- exportar -------------------------------- */

    function exportarCsv() {
      const col = ["titulo","codigo","revisao","data_documento","categoria","area",
                   "estagio","procedencia","tipo","situacao","origem","url_externa",
                   "caminho","nome_arquivo","tamanho_bytes","etiquetas","observacoes","criado_em"];
      const aspas = v => {
        if (v === null || v === undefined) return "";
        const s = Array.isArray(v) ? v.join("; ") : String(v);
        return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      };
      const linhas = [col.join(",")].concat(
        filtrados().map(d => col.map(c => aspas(d[c])).join(","))
      );
      // BOM: sem ele o Excel abre "Aprovação" como "AprovaÃ§Ã£o".
      const blob = new Blob(["\uFEFF" + linhas.join("\r\n")],
        { type: "text/csv;charset=utf-8" });
      const a = el("a", { href: URL.createObjectURL(blob), download: "databook.csv" });
      document.body.appendChild(a); a.click(); a.remove();
    }

    /* -------------------------------- sessão --------------------------------- */

    raiz.appendChild(el("div", { classe: "carregando", texto: "Loading…" }));

    // Duas fontes dizem se há sessão: o getSession() inicial e o
    // onAuthStateChange. As duas passam pelo mesmo caminho, e `desenhado`
    // impede o trabalho repetido.
    //
    // Antes isto dependia só do evento. Funcionava por sorte — o supabase-js
    // dispara um evento inicial por conta própria —, mas montado DEPOIS de o
    // login já ter acontecido (é o caso quando o Databook vive dentro da casca
    // do sistema combinado, montado ao abrir a aba) não vinha evento nenhum e a
    // tela ficava presa em "Carregando…".
    let desenhado = null;                       // "login" | "app"
    function mostrar(sessao) {
      estado.sessao = sessao;
      const alvo = sessao ? "app" : "login";
      if (desenhado === alvo) return;
      desenhado = alvo;
      if (sessao) { desenharApp(); carregar(); }
      else { desenharLogin(); }
    }

    const { data: assinatura } = sb.auth.onAuthStateChange((_e, sessao) => mostrar(sessao));

    sb.auth.getSession().then(({ data }) => {
      mostrar(data.session);
    });

    return {
      destruir() {
        if (assinatura && assinatura.subscription) assinatura.subscription.unsubscribe();
        raiz.textContent = "";
        raiz.className = "";
      }
    };
  }

  global.montarDatabook = montarDatabook;

})(typeof window !== "undefined" ? window : this);
