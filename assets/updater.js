// Control Touch · atualizador USB (somente atualização: nunca apaga a memória da tela).
import { ESPLoader, Transport } from "./vendor/esptool-js-0.7.1-ct.js";

// ---------- relógio que não fica lento com a aba em segundo plano ----------
// O Chrome atrasa os timers de abas escondidas (até 1 por minuto). As pausas do esptool e os nossos limites de
// tempo usam um Worker, que não sofre esse atraso.
const relogio = (() => {
  try {
    const w = new Worker(URL.createObjectURL(new Blob(
      ["onmessage=e=>setTimeout(()=>postMessage(e.data.id),e.data.ms)"], { type: "text/javascript" })));
    const espera = new Map();
    let prox = 1;
    w.onmessage = (e) => { const f = espera.get(e.data); espera.delete(e.data); f?.(); };
    return (ms) => new Promise((ok) => { const id = prox++; espera.set(id, ok); w.postMessage({ id, ms }); });
  } catch {
    return (ms) => new Promise((ok) => setTimeout(ok, ms));
  }
})();
globalThis.__ctSleep = relogio;

class TempoEsgotado extends Error {}
function comTempo(promessa, ms) {
  let vivo = true;
  return Promise.race([
    promessa.finally(() => { vivo = false; }),
    relogio(ms).then(() => { if (vivo) throw new TempoEsgotado("tempo esgotado"); return promessa; }),
  ]);
}

// Transporte que escreve em pedaços e que pode ser largado de vez se a tela parar de responder.
const MORTO = { readable: null, writable: null, getInfo: () => ({}), setSignals: async () => {}, close: async () => {} };
class TransporteSeguro extends Transport {
  async write(dados) {
    if (this.morto) throw new Error("conexão encerrada");
    const quadro = this.slipWriter(dados);
    if (!this.device.writable) return;
    const w = this.device.writable.getWriter();
    this.escritor = w;
    try {
      for (let i = 0; i < quadro.length; i += 512) await w.write(quadro.subarray(i, i + 512));
    } finally {
      this.escritor = null;
      try { w.releaseLock(); } catch {}
    }
  }
  async largar() {
    if (this.morto) return;
    this.morto = true;
    const porta = this.device;
    this.onDeviceLostCallback = null;
    try { await this.escritor?.abort(); } catch {}
    try { await this.reader?.cancel(); } catch {}
    this.device = MORTO; // o laço de leitura antigo para de ler desta porta
    try { await comTempo(porta.close(), 3000); } catch {}
  }
}

const $ = (id) => document.getElementById(id);
const produtoId = new URLSearchParams(location.search).get("p") || "nano-35";
const base = `firmware/${produtoId}/`;

let manifesto = null;
let porta = null;
let transporte = null;
let loader = null;
let tabelaPlaca = null; // partições da tela (iguais às da versão escolhida)
let md5Placa = null;     // MD5 da área da tabela de partições (0x8000, 3 KB), calculado pela própria tela
let ocupado = false;

// ---------- console / interface ----------
const consoleEl = $("console");
function log(msg, cls) {
  const linha = document.createElement("div");
  if (cls) linha.className = cls;
  linha.textContent = msg;
  consoleEl.appendChild(linha);
  consoleEl.scrollTop = consoleEl.scrollHeight;
}
const terminal = {
  clean() {},
  writeLine(d) { log(d); },
  write(d) { log(d); },
};
$("btnLimpar").onclick = () => { consoleEl.textContent = ""; };

function status(texto, cls) {
  const s = $("status");
  s.textContent = texto;
  s.className = "status " + (cls || "");
}
function progresso(frac, texto) {
  $("barra").style.width = Math.max(0, Math.min(1, frac)) * 100 + "%";
  if (texto !== undefined) $("ptext").textContent = texto;
}
function alerta(html) {
  const a = $("alerta");
  a.innerHTML = html || "";
  a.classList.toggle("show", !!html);
}
function atualizarBotoes() {
  const conectado = !!loader;
  $("btnConectar").disabled = conectado || ocupado || !("serial" in navigator);
  $("btnDesconectar").disabled = !conectado || ocupado;
  $("s2").classList.toggle("disabled", !conectado);
  $("btnGravar").disabled = !conectado || ocupado || !podeAtualizar();
  $("versao").disabled = ocupado;
}

// ---------- manifesto ----------
async function carregarManifesto() {
  const r = await fetch(base + "manifest.json", { cache: "no-cache" });
  if (!r.ok) throw new Error("manifesto não encontrado");
  manifesto = await r.json();
  document.title = manifesto.nome + " · Atualizador";
  $("titulo").textContent = manifesto.nome;
  $("subtitulo").textContent = manifesto.subtitulo;
  $("logo").src = manifesto.logo;
  $("passos").innerHTML = "";
  for (const p of manifesto.passos) {
    const li = document.createElement("li");
    li.textContent = p;
    $("passos").appendChild(li);
  }
  $("dica").textContent = manifesto.dica || "";
  const sel = $("versao");
  sel.innerHTML = "";
  for (const v of manifesto.versoes) {
    const o = document.createElement("option");
    o.value = v.versao;
    o.textContent = `${v.versao}${v.versao === manifesto.atual ? " (mais recente)" : ""} · ${dataBR(v.data)}`;
    if (v.versao === manifesto.atual) o.selected = true;
    sel.appendChild(o);
  }
  sel.onchange = () => { mostrarNotas(); conferirCompatibilidade(); };
  mostrarNotas();
}
function dataBR(iso) {
  const [a, m, d] = (iso || "").split("-");
  return d ? `${d}/${m}/${a}` : iso;
}
function versaoEscolhida() {
  return manifesto.versoes.find((v) => v.versao === $("versao").value);
}
function mostrarNotas() {
  const ul = $("notas");
  ul.innerHTML = "";
  for (const n of versaoEscolhida()?.notas || []) {
    const li = document.createElement("li");
    li.textContent = n;
    ul.appendChild(li);
  }
}

// ---------- tabela de partições ----------
function lerTabela(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const lista = [];
  for (let off = 0; off + 32 <= bytes.length; off += 32) {
    if (v.getUint16(off, true) !== 0x50aa) break; // fim ou entrada de MD5 (0xEBEB)
    const nome = new TextDecoder().decode(bytes.subarray(off + 12, off + 28)).replace(/\0.*$/s, "");
    lista.push({
      tipo: bytes[off + 2],
      subtipo: bytes[off + 3],
      inicio: v.getUint32(off + 4, true),
      tamanho: v.getUint32(off + 8, true),
      nome,
    });
  }
  return lista;
}
const chaveTabela = (t) => t.map((p) => `${p.nome}:${p.tipo}:${p.subtipo}:${p.inicio}:${p.tamanho}`).join("|");

function descreverFirmware(t) {
  if (!t.length) return "nenhum firmware reconhecido (memória vazia ou apagada)";
  const nomes = t.map((p) => p.nome);
  if (nomes.includes("skins") && nomes.includes("otadata")) return "Control Touch GP (Valeton GP-5)";
  if (nomes.includes("nvs_old")) return "Control Touch Nano (Nano Cortex)";
  return "outro firmware (" + nomes.join(", ") + ")";
}

let tabelaVersao = null;
let compatMsg = null;
// A tela calcula o MD5 da área da tabela; comparamos com a tabela da versão completada com 0xFF (como fica na memória).
const TAM_TABELA = 0xc00;
function md5Tabela(bytes) {
  const b = new Uint8Array(TAM_TABELA).fill(0xff);
  b.set(bytes.subarray(0, TAM_TABELA));
  return md5Hex(b);
}
// Descobre qual produto está na tela, comparando com a tabela da versão atual de cada produto do site.
async function identificarPlaca() {
  try {
    const lista = (await (await fetch("firmware/produtos.json", { cache: "no-cache" })).json()).produtos;
    for (const id of lista) {
      const m = await (await fetch(`firmware/${id}/manifest.json`, { cache: "no-cache" })).json();
      for (const v of m.versoes) {
        const pt = v.partes.find((p) => p.arquivo.endsWith("partition-table.bin"));
        const r = await fetch(`firmware/${id}/${pt.arquivo}`, { cache: "no-cache" });
        if (md5Tabela(new Uint8Array(await r.arrayBuffer())) === md5Placa) return m.nome;
      }
    }
  } catch {}
  return null;
}

async function conferirCompatibilidade() {
  compatMsg = null;
  alerta("");
  tabelaPlaca = null;
  if (!md5Placa) { atualizarBotoes(); return; }
  const v = versaoEscolhida();
  const pt = v.partes.find((p) => p.arquivo.endsWith("partition-table.bin"));
  const bytes = await baixar(pt, false);
  if (md5Tabela(bytes) === md5Placa) {
    tabelaPlaca = lerTabela(bytes);
  } else {
    const nome = await identificarPlaca();
    compatMsg = `Esta tela está com <b>${nome || "outro firmware"}</b>, que é diferente da ${manifesto.nome}. ` +
      `A atualização só funciona sobre o mesmo firmware, para não apagar nada. Confira se você escolheu o modelo certo na <a href="index.html">página inicial</a>.`;
    alerta(compatMsg);
  }
  atualizarBotoes();
}
const podeAtualizar = () => !!tabelaPlaca && !compatMsg;

// ---------- download com conferência ----------
const cache = new Map();
async function baixar(parte, conferir = true) {
  if (cache.has(parte.arquivo)) return cache.get(parte.arquivo);
  const r = await fetch(base + parte.arquivo, { cache: "no-cache" });
  if (!r.ok) throw new Error("não consegui baixar " + parte.arquivo);
  const dados = new Uint8Array(await r.arrayBuffer());
  if (conferir && parte.sha256) {
    const h = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", dados)))
      .map((b) => b.toString(16).padStart(2, "0")).join("");
    if (h !== parte.sha256) throw new Error(`o arquivo ${parte.arquivo} chegou corrompido (SHA-256 não confere)`);
  }
  cache.set(parte.arquivo, dados);
  return dados;
}

// ---------- conectar ----------
$("btnConectar").onclick = async () => {
  ocupado = true; atualizarBotoes();
  status("Conectando…", "busy");
  try {
    aviso("");
    porta = await escolherPorta();
    const { chip, mac } = await conectarComTentativas();
    const nome = await identificarPlaca();
    $("board").innerHTML = `Tela encontrada: <b>${chip}</b> · MAC <b>${mac}</b><br>Firmware atual: <b>${nome || "não reconhecido"}</b>`;
    $("board").classList.add("show");
    status("Conectado", "on");
    log("Conectado.", "ok");
    transporte.setDeviceLostCallback?.(() => { log("A tela foi desconectada.", "e"); limpar(); });
    await conferirCompatibilidade();
  } catch (e) {
    await limpar();
    if (e?.name === "NotFoundError") { log("Nenhuma porta escolhida."); return; }
    log("Não foi possível conectar: " + (e?.message || e), "e");
    if (e instanceof PlacaErrada) aviso(e.message);
    else if (e?.name === "NetworkError" || e?.name === "InvalidStateError") aviso(MSG_PORTA_OCUPADA);
    else aviso(MSG_NAO_CONECTOU);
  } finally {
    ocupado = false; atualizarBotoes();
  }
};

class PlacaErrada extends Error {}
const MSG_NAO_CONECTOU = "<b>A tela não respondeu.</b> Faça assim e clique em <b>Conectar</b> de novo:" +
  "<ol><li>Tire o cabo USB da tela e coloque de novo.</li>" +
  "<li>Se ainda não conectar: segure o botão <b>BOOT</b> da placa, aperte e solte o <b>RESET</b> e solte o BOOT.</li>" +
  "<li>Use um cabo USB-C de dados (cabo só de carga não funciona).</li></ol>";
const MSG_PORTA_OCUPADA = "<b>A porta da tela está sendo usada por outro programa ou outra aba.</b> " +
  "Feche as outras abas deste site e programas como o Cortex Cloud, tire e coloque o cabo USB e clique em <b>Conectar</b> de novo.";

// Usa a porta que este site já tem permissão para abrir, se houver só uma; senão pergunta.
async function escolherPorta() {
  const conhecidas = (await navigator.serial.getPorts()).filter((p) => p.getInfo().usbVendorId === 0x303a);
  if (conhecidas.length === 1) return conhecidas[0];
  return navigator.serial.requestPort({ filters: [{ usbVendorId: 0x303a }] });
}

async function umaTentativa() {
  transporte = new TransporteSeguro(porta, false);
  loader = new ESPLoader({ transport: transporte, baudrate: 921600, terminal, debugLogging: false });
  loader.ESP_RAM_BLOCK = 0x800; // pedaços menores para o programa de gravação
  const chip = await comTempo(loader.main(), 30000);
  if (!/ESP32-S3/i.test(chip)) throw new PlacaErrada(`Esta placa é um ${chip}. As telas Control Touch usam ESP32-S3; confira se ligou a tela certa.`);
  const mac = await comTempo(loader.chip.readMac(loader), 8000);
  status("Lendo a tela…", "busy");
  log("Conferindo a tabela de partições da tela…");
  md5Placa = String(await comTempo(loader.flashMd5sum(0x8000, TAM_TABELA), 15000)).toLowerCase();
  log("MD5 da tabela: " + md5Placa);
  return { chip, mac };
}

async function conectarComTentativas() {
  const TENTATIVAS = 3;
  for (let n = 1; ; n++) {
    status(n === 1 ? "Conectando…" : `Conectando… (tentativa ${n} de ${TENTATIVAS})`, "busy");
    try {
      return await umaTentativa();
    } catch (e) {
      if (e instanceof PlacaErrada || e?.name === "NotFoundError") throw e;
      log(`Tentativa ${n} não deu certo: ${e?.message || e}`, "e");
      await transporte?.largar();
      transporte = loader = tabelaPlaca = md5Placa = null;
      if (n >= TENTATIVAS) throw e;
      await relogio(1500);
    }
  }
}

function aviso(html) {
  const a = $("aviso");
  a.innerHTML = html || "";
  a.classList.toggle("show", !!html);
}

async function limpar() {
  try { await comTempo(transporte?.disconnect() ?? Promise.resolve(), 3000); } catch {}
  await transporte?.largar?.();
  porta = transporte = loader = tabelaPlaca = md5Placa = null;
  compatMsg = null;
  alerta("");
  $("board").classList.remove("show");
  status("Desconectado");
  atualizarBotoes();
}
$("btnDesconectar").onclick = limpar;

// ---------- atualizar ----------
$("btnGravar").onclick = async () => {
  if (!podeAtualizar()) return;
  const v = versaoEscolhida();
  ocupado = true; atualizarBotoes();
  try {
    // Só o programa (e as imagens da GP). Bootloader, tabela e área de ajustes ficam como estão.
    const partes = v.partes.filter((p) => parseInt(p.endereco, 16) >= 0x10000);
    const protegidas = tabelaPlaca.filter((p) => p.tipo === 1 && [0x00, 0x01, 0x02, 0x04].includes(p.subtipo));
    progresso(0, "Baixando a versão " + v.versao + "…");
    const arquivos = [];
    for (const [i, p] of partes.entries()) {
      const dados = await baixar(p);
      const ini = parseInt(p.endereco, 16), fim = ini + dados.length;
      for (const z of protegidas) {
        if (ini < z.inicio + z.tamanho && fim > z.inicio) throw new Error(`${p.arquivo} invadiria a área "${z.nome}"; atualização cancelada`);
      }
      arquivos.push({ data: dados, address: ini });
      progresso((i + 1) / partes.length * 0.05, "Baixando a versão " + v.versao + "…");
    }
    const total = arquivos.reduce((s, a) => s + a.data.length, 0);
    const feitos = arquivos.map(() => 0);
    log(`Atualizando para ${v.versao} (${(total / 1e6).toFixed(1)} MB)…`);
    let ultimo = Date.now(), parou = false;
    const vigia = (async () => {
      while (!parou) {
        await relogio(2000);
        if (!parou && Date.now() - ultimo > 45000) throw new TempoEsgotado("a gravação parou de avançar");
      }
    })();
    const gravacao = loader.writeFlash({
      fileArray: arquivos,
      flashMode: "keep",
      flashFreq: "keep",
      flashSize: "keep",
      eraseAll: false,
      compress: true,
      reportProgress: (idx, escrito, tot) => {
        ultimo = Date.now();
        feitos[idx] = arquivos[idx].data.length * (escrito / tot);
        const f = feitos.reduce((s, x) => s + x, 0) / total;
        progresso(0.05 + f * 0.95, `Gravando… ${Math.round(f * 100)}%`);
      },
      calculateMD5Hash: md5Hex,
    });
    try { await Promise.race([gravacao, vigia]); } finally { parou = true; }
    progresso(1, "Concluído. Reiniciando a tela…");
    log("Atualização concluída e conferida.", "ok");
    try { await comTempo(loader.after("hard_reset"), 5000); } catch {}
    await limpar();
    $("fim").showModal();
  } catch (e) {
    log("Erro: " + (e?.message || e), "e");
    await limpar();
    progresso(0, "");
    aviso("<b>A atualização não terminou.</b> Seus presets e ajustes não foram apagados. Tire o cabo USB da tela, " +
      "coloque de novo e clique em <b>Conectar</b> e depois em <b>Atualizar</b>. A tela só volta a ligar normalmente depois que a atualização terminar.");
  } finally {
    ocupado = false; atualizarBotoes();
  }
};

// ---------- MD5 (para o esptool conferir o que foi gravado) ----------
function md5Hex(bytes) {
  const K = new Uint32Array(64), S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0;
  const len = bytes.length, nBlocos = ((len + 8) >>> 6) + 1;
  const buf = new Uint8Array(nBlocos * 64);
  buf.set(bytes);
  buf[len] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(buf.length - 8, (len * 8) >>> 0, true);
  dv.setUint32(buf.length - 4, Math.floor(len / 2 ** 29), true);
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  const M = new Uint32Array(16);
  for (let off = 0; off < buf.length; off += 64) {
    for (let j = 0; j < 16; j++) M[j] = dv.getUint32(off + j * 4, true);
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F, g;
      if (i < 16) { F = (B & C) | (~B & D); g = i; }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      F = (F + A + K[i] + M[g]) >>> 0;
      A = D; D = C; C = B;
      const s = S[(i >> 4) * 4 + (i & 3)];
      B = (B + ((F << s) | (F >>> (32 - s)))) >>> 0;
    }
    a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
  }
  return [a0, b0, c0, d0].map((x) => Array.from({ length: 4 }, (_, k) => ((x >>> (8 * k)) & 255).toString(16).padStart(2, "0")).join("")).join("");
}
window.__md5Hex = md5Hex; // usado só para teste

// ---------- início ----------
if (!("serial" in navigator)) {
  $("nosupport").classList.add("show");
}
carregarManifesto()
  .then(atualizarBotoes)
  .catch((e) => {
    $("titulo").textContent = "Modelo não encontrado";
    $("subtitulo").innerHTML = 'Volte e escolha sua tela na <a href="index.html">página inicial</a>.';
    log("Erro ao carregar: " + e.message, "e");
  });
