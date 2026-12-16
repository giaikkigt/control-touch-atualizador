(() => {
  "use strict";
  const L = window.LOJA, P = window.PACOTES, C = window.COMBO;
  const $ = (s) => document.querySelector(s);
  const brl = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const porId = (id) => (C && id === C.id ? C : P.find((p) => p.id === id));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---------- carrinho (salvo no navegador) ----------
  let cart = [];
  try { cart = JSON.parse(localStorage.getItem("ct-presets-cart")) || []; } catch { cart = []; }
  cart = cart.filter(porId);
  const salvar = () => { localStorage.setItem("ct-presets-cart", JSON.stringify(cart)); atualizar(); };
  const temCombo = () => C && cart.includes(C.id);

  function adicionar(id) {
    if (cart.includes(id)) return abrir();
    if (C && id === C.id) {
      cart = [C.id];
      toast("Pacote completo no carrinho");
    } else if (temCombo()) {
      return toast("Esse já vem no Nu Metal Completo");
    } else {
      cart.push(id);
      toast(`${porId(id).nome} no carrinho`);
    }
    salvar();
  }
  function remover(id) { cart = cart.filter((x) => x !== id); salvar(); }

  function totais() {
    const sub = cart.reduce((s, id) => s + porId(id).preco, 0);
    const n = cart.filter((id) => !C || id !== C.id).length;
    const faixa = [...(L.descontoProgressivo || [])].sort((a, b) => b.aPartirDe - a.aPartirDe).find((f) => n >= f.aPartirDe);
    const desc = faixa ? Math.round(sub * faixa.porcento) / 100 : 0;
    return { sub, desc, faixa, total: sub - desc };
  }

  // ---------- combo ----------
  function renderCombo() {
    if (!C) return;
    const soma = P.reduce((s, p) => s + p.preco, 0);
    $("#combo").innerHTML = `
      <div>
        <span class="tag">Tudo junto · ${P.length} pacotes</span>
        <h2 id="combo-titulo">${esc(C.nome)}</h2>
        <p>${esc(C.descricao)}</p>
      </div>
      <div class="precos">
        ${soma > C.preco ? `<span class="de">${brl(soma)}</span>` : ""}
        <span class="por">${brl(C.preco)}</span>
        <button class="btn primary add" data-id="${C.id}">Quero todos</button>
      </div>`;
  }

  // ---------- lista ----------
  let plat = "todas", termo = "";
  const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

  function renderLista() {
    const t = norm(termo.trim());
    const itens = P.filter((p) =>
      (plat === "todas" || p.plataformas.includes(plat)) &&
      (!t || norm([p.nome, p.inspirado, p.era, p.descricao, ...p.presets].join(" ")).includes(t)));
    $("#vazio").hidden = itens.length > 0;
    $("#lista").innerHTML = itens.map((p) => `
      <article class="pack" style="--c1:${p.cor[0]};--c2:${p.cor[1]}">
        <div class="capa">
          <span class="qtd">${p.presets.length} presets</span>
          <span class="estilo">Inspirado em ${esc(p.inspirado)}</span>
          <h3 class="titulo">${esc(p.nome)}</h3>
        </div>
        <div class="corpo">
          <p class="era">${esc(p.era)}</p>
          <p class="desc">${esc(p.descricao)}</p>
          <p class="afin">Afinação sugerida: <b>${esc(p.afinacao)}</b></p>
          <div class="plats">${p.plataformas.map((k) => `<span class="plat">${esc(L.plataformas[k]?.nome || k)}</span>`).join("")}</div>
          <details><summary>O que vem no pacote</summary>
            <ul>${p.presets.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
          </details>
          <div class="compra">
            <span class="preco">${brl(p.preco)}</span>
            ${p.demo ? `<button class="ouvir" data-demo="${esc(p.demo)}" aria-label="Ouvir demo de ${esc(p.nome)}">▶</button>` : ""}
            <button class="btn primary add" data-id="${p.id}">Adicionar</button>
          </div>
        </div>
      </article>`).join("");
    marcarBotoes();
  }

  function marcarBotoes() {
    document.querySelectorAll(".add").forEach((b) => {
      const id = b.dataset.id;
      const dentro = cart.includes(id) || (temCombo() && id !== C.id);
      b.classList.toggle("no", dentro);
      b.textContent = dentro ? (cart.includes(id) ? "No carrinho ✓" : "Incluso ✓") : (C && id === C.id ? "Quero todos" : "Adicionar");
    });
  }

  // ---------- demo de áudio ----------
  const audio = new Audio();
  let botaoTocando = null;
  function tocar(btn) {
    if (botaoTocando === btn && !audio.paused) { audio.pause(); return; }
    if (botaoTocando) { botaoTocando.classList.remove("tocando"); botaoTocando.textContent = "▶"; }
    audio.src = btn.dataset.demo;
    audio.play().catch(() => toast("Não foi possível tocar a demo"));
    botaoTocando = btn; btn.classList.add("tocando"); btn.textContent = "❚❚";
  }
  audio.addEventListener("pause", () => { if (botaoTocando) { botaoTocando.classList.remove("tocando"); botaoTocando.textContent = "▶"; } });

  // ---------- painel do carrinho ----------
  function atualizar() {
    $("#qtd").textContent = cart.length;
    const vazio = cart.length === 0;
    $("#carrinho-vazio").hidden = !vazio;
    $("#carrinho-foot").hidden = vazio;
    $("#itens").innerHTML = cart.map((id) => {
      const p = porId(id);
      const cor = p.cor || ["#401010", "#ff3b3b"];
      return `<li style="--c1:${cor[0]};--c2:${cor[1]}">
        <span class="mini"></span>
        <span class="info"><b>${esc(p.nome)}</b><small>${p.inspirado ? "Inspirado em " + esc(p.inspirado) : "Todos os pacotes"}</small></span>
        <span>${brl(p.preco)}</span>
        <button class="tirar" data-tirar="${id}">tirar</button>
      </li>`;
    }).join("");

    const t = totais();
    $("#subtotal").textContent = brl(t.sub);
    $("#linha-desc").hidden = !t.desc;
    if (t.desc) { $("#desc-rotulo").textContent = `Desconto ${t.faixa.porcento}%`; $("#desc-valor").textContent = "−" + brl(t.desc); }
    $("#total").textContent = brl(t.total);

    const ped = $("#pedaleira").value;
    const fora = cart.map(porId).filter((p) => p.plataformas && !p.plataformas.includes(ped));
    $("#aviso-plat").hidden = !fora.length;
    $("#aviso-plat").textContent = fora.length ? `Ainda não disponível para ${L.plataformas[ped].nome}: ${fora.map((p) => p.nome).join(", ")}.` : "";
    $("#finalizar").disabled = fora.length > 0;
    $("#nota-pagto").textContent = linkPagamento() ? "Você vai para a página de pagamento." : "O pedido abre no WhatsApp com o valor e a chave Pix.";

    const faixas = [...(L.descontoProgressivo || [])].sort((a, b) => a.aPartirDe - b.aPartirDe);
    $("#desconto-info").textContent = faixas.length
      ? "Leve mais, pague menos: " + faixas.map((f) => `${f.porcento}% off a partir de ${f.aPartirDe} pacotes`).join(" · ")
      : "";
    marcarBotoes();
  }

  function linkPagamento() {
    if (L.pagamentoCarrinho) return L.pagamentoCarrinho;
    if (cart.length === 1) return porId(cart[0]).pagamento || "";
    return "";
  }

  function finalizar() {
    const link = linkPagamento();
    if (link) { window.open(link, "_blank", "noopener"); return; }
    if (!/^\d{10,15}$/.test(L.whatsapp)) { toast("Configure o número do WhatsApp em catalogo.js"); return; }
    const t = totais();
    const ped = L.plataformas[$("#pedaleira").value].nome;
    const nome = $("#nome").value.trim();
    const linhas = [
      `Olá! Quero comprar presets${nome ? `, aqui é ${nome}` : ""}.`,
      "",
      `Pedaleira: ${ped}`,
      ...cart.map((id) => `• ${porId(id).nome} (${brl(porId(id).preco)})`),
      "",
      t.desc ? `Subtotal: ${brl(t.sub)}\nDesconto ${t.faixa.porcento}%: −${brl(t.desc)}` : null,
      `Total: ${brl(t.total)}`,
      L.pix ? `\nVou pagar pelo Pix: ${L.pix}` : null,
    ].filter((x) => x !== null);
    window.open(`https://wa.me/${L.whatsapp}?text=${encodeURIComponent(linhas.join("\n"))}`, "_blank", "noopener");
  }

  let ultimoFoco = null;
  function abrir() {
    ultimoFoco = document.activeElement;
    $("#carrinho").hidden = false; $("#overlay").hidden = false;
    $("#fechar-carrinho").focus();
  }
  function fechar() {
    $("#carrinho").hidden = true; $("#overlay").hidden = true;
    if (ultimoFoco) ultimoFoco.focus();
  }

  let tt;
  function toast(msg) {
    const el = $("#toast"); el.textContent = msg; el.classList.add("on");
    clearTimeout(tt); tt = setTimeout(() => el.classList.remove("on"), 2200);
  }

  // ---------- eventos ----------
  document.addEventListener("click", (e) => {
    const add = e.target.closest(".add"); if (add) return adicionar(add.dataset.id);
    const ouv = e.target.closest(".ouvir"); if (ouv) return tocar(ouv);
    const tir = e.target.closest("[data-tirar]"); if (tir) return remover(tir.dataset.tirar);
    const chip = e.target.closest(".chip");
    if (chip) {
      plat = chip.dataset.plat;
      document.querySelectorAll(".chip").forEach((c) => c.classList.toggle("on", c === chip));
      if (plat !== "todas") $("#pedaleira").value = plat;
      renderLista(); atualizar();
    }
  });
  $("#busca").addEventListener("input", (e) => { termo = e.target.value; renderLista(); });
  $("#abrir-carrinho").addEventListener("click", abrir);
  $("#fechar-carrinho").addEventListener("click", fechar);
  $("#overlay").addEventListener("click", fechar);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#carrinho").hidden) fechar(); });
  $("#pedaleira").addEventListener("change", () => { localStorage.setItem("ct-presets-ped", $("#pedaleira").value); atualizar(); });
  $("#finalizar").addEventListener("click", finalizar);

  const pedSalva = localStorage.getItem("ct-presets-ped");
  if (pedSalva && L.plataformas[pedSalva]) $("#pedaleira").value = pedSalva;

  renderCombo();
  renderLista();
  atualizar();
})();
