const API_KEY = "4a3b711b";
const API_URL = "https://www.omdbapi.com/";

const formBusca = document.getElementById("formBusca");
const campoTermo = document.getElementById("termo");
const botaoBuscar = document.getElementById("buscar");
const mensagem = document.getElementById("mensagem");
const telaResultados = document.getElementById("telaResultados");
const telaDetalhe = document.getElementById("telaDetalhe");
const listaResultados = document.getElementById("resultados");
const botaoMais = document.getElementById("maisResultados");
const detalhe = document.getElementById("detalhe");
const botaoVoltar = document.getElementById("voltar");

let termoAtual = "";
let pagina = 1;
let totalResultados = 0;
let carregados = 0;
let requisicao = 0;

function traduzirErro(texto) {
    const erros = {
        "Movie not found!": "Nenhum filme encontrado.",
        "Too many results.": "Muitos resultados. Digite um título mais específico.",
        "Invalid API key!": "Chave da API inválida.",
        "No API key provided.": "Chave da API não informada.",
        "Request limit reached!": "Limite diário de requisições da API atingido.",
        "Incorrect IMDb ID.": "Filme não encontrado."
    };
    return erros[texto] || texto || "Erro desconhecido na API.";
}

async function consultarAPI(parametros) {
    const url = new URL(API_URL);
    url.search = new URLSearchParams({ apikey: API_KEY, ...parametros }).toString();

    let resposta;
    try {
        resposta = await fetch(url);
    } catch (erro) {
        throw new Error("Não foi possível conectar à API. Verifique sua internet.");
    }

    const dados = await resposta.json().catch(() => null);

    if (dados && dados.Response === "False") {
        throw new Error(traduzirErro(dados.Error));
    }
    if (!resposta.ok || !dados) {
        throw new Error(`Erro ao consultar a API (HTTP ${resposta.status}).`);
    }
    return dados;
}

function definirMensagem(texto, ehErro = false) {
    mensagem.textContent = texto;
    mensagem.classList.toggle("erro", ehErro);
}

function temImagem(url) {
    return typeof url === "string" && /^https?:\/\//.test(url);
}

function criarImagem(url, alternativo) {
    if (!temImagem(url)) {
        const vazio = document.createElement("div");
        vazio.className = "sem-imagem";
        vazio.textContent = "Sem imagem";
        return vazio;
    }

    const img = document.createElement("img");
    img.src = url;
    img.alt = `Pôster de ${alternativo}`;
    img.loading = "lazy";
    img.addEventListener("error", () => {
        const vazio = document.createElement("div");
        vazio.className = "sem-imagem";
        vazio.textContent = "Sem imagem";
        img.replaceWith(vazio);
    });
    return img;
}

function criarCard(filme) {
    const item = document.createElement("li");
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "card";
    botao.dataset.id = filme.imdbID;

    const nome = document.createElement("span");
    nome.className = "nome";
    nome.textContent = filme.Title;

    const ano = document.createElement("span");
    ano.className = "ano";
    ano.textContent = `${filme.Year} · ${traduzirTipo(filme.Type)}`;

    botao.append(criarImagem(filme.Poster, filme.Title), nome, ano);
    item.appendChild(botao);
    return item;
}

function traduzirTipo(tipo) {
    const tipos = { movie: "Filme", series: "Série", episode: "Episódio", game: "Jogo" };
    return tipos[tipo] || tipo;
}

function atualizarBotaoMais() {
    botaoMais.hidden = carregados >= totalResultados;
}

async function buscar(termo, numeroPagina) {
    const minha = ++requisicao;
    const primeira = numeroPagina === 1;

    botaoBuscar.disabled = true;
    botaoMais.disabled = true;
    definirMensagem("Buscando...");

    if (primeira) {
        telaDetalhe.hidden = true;
        telaResultados.hidden = true;
        listaResultados.innerHTML = "";
        carregados = 0;
        totalResultados = 0;
    }

    try {
        const dados = await consultarAPI({ s: termo, page: numeroPagina });
        if (minha !== requisicao) {
            return;
        }

        termoAtual = termo;
        pagina = numeroPagina;
        totalResultados = Number(dados.totalResults) || dados.Search.length;
        carregados += dados.Search.length;

        dados.Search.forEach((filme) => listaResultados.appendChild(criarCard(filme)));

        telaResultados.hidden = false;
        atualizarBotaoMais();
        definirMensagem(`${totalResultados} resultado(s) para "${termo}" — mostrando ${carregados}.`);
    } catch (erro) {
        if (minha !== requisicao) {
            return;
        }
        definirMensagem(erro.message, true);
        if (!primeira) {
            telaResultados.hidden = false;
        }
    } finally {
        if (minha === requisicao) {
            botaoBuscar.disabled = false;
            botaoMais.disabled = false;
        }
    }
}

function linhaInfo(rotulo, valor) {
    if (!valor || valor === "N/A") {
        return null;
    }
    const p = document.createElement("p");
    const r = document.createElement("span");
    r.className = "rotulo";
    r.textContent = `${rotulo}: `;
    p.append(r, document.createTextNode(valor));
    return p;
}

function mostrarDetalhe(filme) {
    detalhe.innerHTML = "";

    const capa = document.createElement("div");
    capa.className = "capa";
    capa.appendChild(criarImagem(filme.Poster, filme.Title));

    const info = document.createElement("div");
    info.className = "info";

    const titulo = document.createElement("h3");
    titulo.textContent = `${filme.Title} (${filme.Year})`;
    info.appendChild(titulo);

    const nota = filme.imdbRating && filme.imdbRating !== "N/A" ? `${filme.imdbRating} / 10` : null;

    [
        linhaInfo("Gênero", filme.Genre),
        linhaInfo("Duração", filme.Runtime),
        linhaInfo("Classificação", filme.Rated),
        linhaInfo("Nota IMDb", nota),
        linhaInfo("Diretor", filme.Director),
        linhaInfo("Elenco", filme.Actors),
        linhaInfo("País", filme.Country),
        linhaInfo("Sinopse", filme.Plot)
    ].forEach((linha) => {
        if (linha) {
            info.appendChild(linha);
        }
    });

    detalhe.append(capa, info);
}

async function abrirDetalhe(id) {
    const minha = ++requisicao;
    definirMensagem("Carregando detalhes...");

    try {
        const filme = await consultarAPI({ i: id, plot: "short" });
        if (minha !== requisicao) {
            return;
        }
        mostrarDetalhe(filme);
        telaResultados.hidden = true;
        telaDetalhe.hidden = false;
        definirMensagem("");
    } catch (erro) {
        if (minha === requisicao) {
            definirMensagem(erro.message, true);
        }
    }
}

function voltarParaResultados() {
    requisicao++;
    telaDetalhe.hidden = true;
    telaResultados.hidden = false;
    definirMensagem(`${totalResultados} resultado(s) para "${termoAtual}" — mostrando ${carregados}.`);
}

formBusca.addEventListener("submit", (event) => {
    event.preventDefault();
    const termo = campoTermo.value.trim();
    if (termo === "") {
        definirMensagem("Digite o título de um filme.", true);
        return;
    }
    buscar(termo, 1);
});

botaoMais.addEventListener("click", () => buscar(termoAtual, pagina + 1));
botaoVoltar.addEventListener("click", voltarParaResultados);

listaResultados.addEventListener("click", (event) => {
    const botao = event.target.closest("button[data-id]");
    if (botao) {
        abrirDetalhe(botao.dataset.id);
    }
});

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !telaDetalhe.hidden) {
        voltarParaResultados();
    }
});

campoTermo.focus();