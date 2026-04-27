"use strict";

// =========================
// CONFIG
// =========================
const API_URL =
  "https://script.google.com/macros/s/AKfycbylee4h1vLqxyweXo_WLip2HGFEvc3l1JHVP8YRqydjQZyPvg1eXaPmCK-PQ6HaTBjJ/exec";

// =========================
// STATE
// =========================
let passoAtual = -1;
let timeout = null;
let cache = [];
let selectedIndex = -1;

// =========================
// INIT
// =========================
document.addEventListener("DOMContentLoaded", () => {
  initMenu();
  initSearch();
  carregarLiturgia();
});

// =========================
// MENU
// =========================
const menuToggle = document.getElementById("menu-toggle");
const menu = document.querySelector(".menu");
let aberto = false;

function initMenu() {
  if (!menuToggle || !menu) return;

  menuToggle.addEventListener("click", () => {
    aberto = !aberto;

    const icon = menuToggle.querySelector("i");

    icon.classList.toggle("bi-list", !aberto);
    icon.classList.toggle("bi-x", aberto);

    menu.classList.toggle("active", aberto);
  });
}

// =========================
// MISSA
// =========================
const missa = [
  { etapa: "✝️ Entrada", acao: "Acompanhar" },
  { etapa: "✝️ Ato penitencial", acao: "Acompanhar" },
  { etapa: "✝️ Glória", acao: "Acompanhar" },
  { etapa: "📖 Coleta", acao: "Levar o missal (oração do dia)" },
  { etapa: "📖 Liturgia da Palavra", acao: "Aguardar" },
  { etapa: "📖 Ofertório", acao: "Levar o missal" },
  { etapa: "📖 Oração Eucarística", acao: "Abrir no prefácio" },
  { etapa: "✝️ Pai Nosso", acao: "Aguardar" },
  { etapa: "📖 Pós-comunhão", acao: "Levar o missal" },
  { etapa: "📖 Bênção final", acao: "Levar o missal" }
];

function iniciarMissa() {
  passoAtual = -1;
  proximoPasso();
}

function proximoPasso() {
  const etapa = document.getElementById("etapa-atual");
  const acao = document.getElementById("acao-atual");

  if (!etapa || !acao) return;

  passoAtual++;

  if (passoAtual < missa.length) {
    etapa.innerText = missa[passoAtual].etapa;
    acao.innerText = missa[passoAtual].acao;
  } else {
    etapa.innerText = "✅ Missa finalizada";
    acao.innerText = "";
    passoAtual = -1;
  }
}

// =========================
// SEARCH
// =========================
function initSearch() {
  const input = document.getElementById("searchInput");
  const box = document.getElementById("resultsBox");

  if (!input || !box) return;

  input.addEventListener("input", () => {
    clearTimeout(timeout);

    const value = input.value.trim();

    if (!value) {
      box.innerHTML = "";
      selectedIndex = -1;
      return;
    }

    timeout = setTimeout(() => search(value), 250);
  });
}

async function search(query) {
  const box = document.getElementById("resultsBox");
  const q = normalize(query);
  selectedIndex = -1;

  if (q.length < 2) {
    box.innerHTML = "";
    return;
  }

  showLoader(box);

  try {
    if (cache.length === 0) {
      const res = await fetch(`${API_URL}?q=${encodeURIComponent(query)}`);
      if (!res.ok) throw new Error("Erro HTTP");

      const data = await res.json();
      cache = Array.isArray(data) ? data : [];
    }

    const results = cache
      .map(item => {
        const termo = normalize(item.termo);
        const desc = normalize(item.descricao);

        let score = 0;

        if (termo === q) score += 100;
        else if (termo.startsWith(q)) score += 70;
        else if (termo.includes(q)) score += 40;

        if (desc.includes(q)) score += 20;

        return { item, score };
      })
      .filter(r => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
      .map(r => r.item);

    renderResults(results, query);
  } catch (err) {
    console.error(err);
    box.innerHTML =
      `<div style="padding:10px;color:red;">Erro ao conectar com a API.</div>`;
  }
}

function renderResults(data, query) {
  const box = document.getElementById("resultsBox");
  box.innerHTML = "";

  if (!data.length) {
    box.innerHTML = "<p style='padding:10px;'>Nenhum resultado encontrado</p>";
    return;
  }

  data.forEach(item => {
    const div = document.createElement("div");
    div.className = "result-item";

    div.innerHTML = `
      <strong>${highlight(item.termo, query)}</strong><br>
      <small>${item.descricao || ""}</small>
    `;

    div.onclick = () => {
      document.getElementById("searchInput").value = item.termo;
      box.innerHTML = "";
      selectedIndex = -1;
    };

    box.appendChild(div);
  });
}

// =========================
// LITURGIA
// =========================
async function carregarLiturgia() {
  try {
    const res = await fetch(
      "https://calapi.inadiutorium.cz/api/v0/en/calendars/default/today"
    );

    if (!res.ok) throw new Error();

    const data = await res.json();
    atualizarTela(data);

  } catch {
    const hoje = new Date();

    atualizarTela({
      date: hoje.toISOString().split("T")[0],
      season: "Ordinary Time",
      color: "green",
      celebrations: [{ title: "Feria (Tempo Comum)" }]
    });
  }
}

function atualizarTela(data) {
  setText("liturgia-data", formatarData(data.date));
  setText("tempo", traduzirTempo(data.season));
  setText("cor", traduzirCor(data.color));
  setText("celebracao", data.celebrations?.[0]?.title || "Não disponível");

  aplicarCor(data.color);
  montarOrdem(data.season);
  montarMissal(data.season);
}

// =========================
// UI LITURGIA
// =========================
function montarOrdem(tempo) {
  const lista = document.getElementById("ordem-lista");
  if (!lista) return;

  let ordem = [
    "Entrada",
    "Saudação",
    "Ato penitencial",
    "Glória",
    "Liturgia da Palavra",
    "Ofertório",
    "Oração Eucarística",
    "Pai Nosso",
    "Comunhão",
    "Ritos finais"
  ];

  if (tempo === "Lent" || tempo === "Advent") {
    ordem = ordem.filter(i => i !== "Glória");
  }

  lista.innerHTML = "";

  ordem.forEach(item => {
    const li = document.createElement("li");
    li.innerText = item;
    lista.appendChild(li);
  });
}

function montarMissal(tempo) {
  const lista = document.getElementById("missal-lista");
  if (!lista) return;

  let missal = [
    "Entrada → não usa o missal",
    "Saudação → não usa o missal",
    "Ato penitencial → não usa o missal",
    "Glória → não usa o missal",
    "Coleta → levar o missal",
    "Ofertório → levar o missal",
    "Oração Eucarística → levar o missal",
    "Pai Nosso → não usa o missal",
    "Pós-comunhão → levar o missal",
    "Ritos finais → levar o missal"
  ];

  if (tempo === "Lent" || tempo === "Advent") {
    missal = missal.filter(i => !i.includes("Glória"));
  }

  lista.innerHTML = "";

  missal.forEach(item => {
    const li = document.createElement("li");
    li.innerText = item;
    lista.appendChild(li);
  });
}

// =========================
// HELPERS
// =========================
function highlight(text, query) {
  if (!text) return "";

  const safe = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  return text.replace(
    new RegExp(`(${safe})`, "gi"),
    `<span class="highlight-clean">$1</span>`
  );
}
document.querySelector(".btnUp").addEventListener("click", (e) => {
  e.preventDefault();
  location.reload();
});

function showLoader(box) {
  box.innerHTML =
    `<div class="load active">
      <div class="dot"></div>
      <div class="dot"></div>
      <div class="dot"></div>
    </div>`;
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.innerText = value;
}

function normalize(texto) {
  return String(texto || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function traduzirTempo(t) {
  const tempos = {
    "Easter Time": "Tempo Pascal",
    Lent: "Quaresma",
    Advent: "Advento",
    "Christmas Time": "Natal",
    "Ordinary Time": "Tempo Comum"
  };
  return tempos[t] || t;
}

function traduzirCor(c) {
  const cores = {
    green: "🟢 Verde",
    purple: "🟣 Roxo",
    white: "⚪ Branco",
    red: "🔴 Vermelho"
  };
  return cores[c] || c;
}

function aplicarCor(c) {
  document.querySelectorAll(".liturgia-card").forEach(el => {
    el.classList.remove("verde", "roxo", "branco", "vermelho");

    if (c === "green") el.classList.add("verde");
    if (c === "purple") el.classList.add("roxo");
    if (c === "white") el.classList.add("branco");
    if (c === "red") el.classList.add("vermelho");
  });
}

function formatarData(d) {
  if (!d) return "";
  const p = d.split("-");
  return `${p[2]}/${p[1]}/${p[0]}`;
}