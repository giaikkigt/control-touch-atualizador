// =====================================================================
//  CATÁLOGO DA LOJA DE PRESETS  ·  edite só este arquivo
// ---------------------------------------------------------------------
//  - Preços em reais (número, com ponto: 29.9 = R$ 29,90).
//  - "demo": caminho de um MP3 em presets/audio/ (deixe "" se não tiver).
//  - "pagamento": link de checkout do pacote (Mercado Pago, Hotmart,
//    Kiwify...). Deixe "" para o pedido ir pelo WhatsApp com Pix.
// =====================================================================

window.LOJA = {
  // Número com DDI e DDD, só dígitos. Ex.: "5511999998888"
  whatsapp: "55DDDNUMERO",
  // Chave Pix mostrada no pedido (e-mail, CPF/CNPJ, telefone ou aleatória)
  pix: "SUA-CHAVE-PIX",
  // Link de checkout do carrinho inteiro (opcional). "" = WhatsApp.
  pagamentoCarrinho: "",
  // Desconto automático a partir de N pacotes no carrinho
  descontoProgressivo: [
    { aPartirDe: 3, porcento: 15 },
    { aPartirDe: 5, porcento: 25 },
  ],

  plataformas: {
    nano: { nome: "Nano Cortex", arquivo: "Captures + presets para o Cortex Cloud" },
    gp5:  { nome: "Valeton GP-5", arquivo: "Patches .prst para o Valeton Suite" },
  },
};

window.PACOTES = [
  {
    id: "deftones",
    nome: "Pony Wall",
    inspirado: "Deftones",
    era: "Around the Fur · White Pony · Diamond Eyes",
    cor: ["#2a3b5c", "#8fb3d9"],
    afinacao: "B padrão / Drop B (7 cordas) e Drop C#",
    preco: 29.9,
    plataformas: ["nano", "gp5"],
    presets: [
      "Limpo com chorus e reverb amplo",
      "Crunch arejado para as estrofes",
      "Parede de distorção grave e escura",
      "Base com shoegaze (delay + reverb longo)",
      "Lead com oitava acima",
    ],
    descricao: "O contraste entre o limpo etéreo e a parede de ganho grave, sem embolar nas cordas mais baixas.",
    demo: "",
    pagamento: "",
  },
  {
    id: "korn",
    nome: "Freak on 7",
    inspirado: "Korn",
    era: "Korn · Follow the Leader · Issues",
    cor: ["#3b2a12", "#e0a640"],
    afinacao: "A padrão (7 cordas, ADGCFAD)",
    preco: 29.9,
    plataformas: ["nano", "gp5"],
    presets: [
      "Base pesada com médios cavados",
      "Limpo com chorus e delay curto",
      "Ruído/efeito 'bend' com whammy",
      "Base dobrada com gate apertado",
    ],
    descricao: "Grave enorme e médios recortados, pensado para afinação baixa sem perder definição.",
    demo: "",
    pagamento: "",
  },
  {
    id: "papa-roach",
    nome: "Last Resort",
    inspirado: "Papa Roach",
    era: "Infest · lovehatetragedy · Getting Away with Murder",
    cor: ["#4a1414", "#ff5a4a"],
    afinacao: "Drop D e Drop C",
    preco: 29.9,
    plataformas: ["nano", "gp5"],
    presets: [
      "Riff de alto ganho com ataque",
      "Limpo seco para as estrofes",
      "Refrão aberto com mais volume",
      "Solo com delay",
    ],
    descricao: "Distorção agressiva e direta, com volume extra no refrão em um toque.",
    demo: "",
    pagamento: "",
  },
  {
    id: "soad",
    nome: "Toxicity Box",
    inspirado: "System of a Down",
    era: "System of a Down · Toxicity · Mezmerize",
    cor: ["#3d1030", "#e14b9b"],
    afinacao: "Drop C",
    preco: 29.9,
    plataformas: ["nano", "gp5"],
    presets: [
      "Base rápida e seca para palhetada alternada",
      "Limpo com leve crunch (partes melódicas)",
      "Ganho máximo para os refrões",
      "Lead com reverb de sala",
    ],
    descricao: "Ganho seco e articulado que acompanha a palhetada rápida e as mudanças bruscas de dinâmica.",
    demo: "",
    pagamento: "",
  },
  {
    id: "linkin-park",
    nome: "Hybrid Wall",
    inspirado: "Linkin Park",
    era: "Hybrid Theory · Meteora",
    cor: ["#1b3326", "#4fe39a"],
    afinacao: "Drop D e Drop C#",
    preco: 29.9,
    plataformas: ["nano", "gp5"],
    presets: [
      "Parede de distorção comprimida",
      "Limpo com delay para as estrofes",
      "Base com filtro/wah fixo",
      "Power chord do refrão com boost",
    ],
    descricao: "Distorção densa e comprimida, que fica atrás da voz sem sumir.",
    demo: "",
    pagamento: "",
  },
  {
    id: "limp-bizkit",
    nome: "Chocolate Starfish",
    inspirado: "Limp Bizkit",
    era: "Three Dollar Bill, Y'all · Significant Other",
    cor: ["#3a2a0a", "#ffcc33"],
    afinacao: "Drop B (7 cordas) e afinações baixas",
    preco: 29.9,
    plataformas: ["nano", "gp5"],
    presets: [
      "Base pesada e esponjosa",
      "Limpo com chorus e flanger",
      "Ruídos com pitch e whammy",
      "Crunch para os grooves",
    ],
    descricao: "Groove pesado e efeitos esquisitos, com os ruídos já prontos para ligar no pedal.",
    demo: "",
    pagamento: "",
  },
  {
    id: "slipknot",
    nome: "Iowa Nine",
    inspirado: "Slipknot",
    era: "Slipknot · Iowa · Vol. 3",
    cor: ["#2b2b2b", "#d9d9d9"],
    afinacao: "Drop B e Drop A#",
    preco: 29.9,
    plataformas: ["nano", "gp5"],
    presets: [
      "Base de alto ganho com gate apertado",
      "Lead com delay",
      "Limpo com reverb",
      "Base dobrada (L/R)",
    ],
    descricao: "Ganho extremo com gate rápido para os riffs palhetados e paradas secas.",
    demo: "",
    pagamento: "",
  },
  {
    id: "rage",
    nome: "Battle Wah",
    inspirado: "Rage Against the Machine",
    era: "Rage Against the Machine · Evil Empire",
    cor: ["#401010", "#ff2b2b"],
    afinacao: "Drop D e E padrão",
    preco: 29.9,
    plataformas: ["nano", "gp5"],
    presets: [
      "Crunch médio com bastante corpo",
      "Whammy uma oitava acima",
      "Ruído de killswitch / toggle",
      "Base com wah fixo",
    ],
    descricao: "Crunch encorpado e os truques de whammy e killswitch já configurados.",
    demo: "",
    pagamento: "",
  },
  {
    id: "incubus",
    nome: "Make Yourself",
    inspirado: "Incubus",
    era: "S.C.I.E.N.C.E. · Make Yourself",
    cor: ["#0f3240", "#3fd0e6"],
    afinacao: "E padrão e afinações abertas",
    preco: 29.9,
    plataformas: ["nano", "gp5"],
    presets: [
      "Limpo cristalino com chorus",
      "Crunch funk",
      "Distorção com fuzz",
      "Ambiente com delay e modulação",
    ],
    descricao: "Do limpo funk ao fuzz pesado, para o lado mais melódico do nu metal.",
    demo: "",
    pagamento: "",
  },
];

// Pacote com tudo (aparece em destaque no topo)
window.COMBO = {
  id: "combo-nu-metal",
  nome: "Nu Metal Completo",
  descricao: "Todos os pacotes da loja, para as duas pedaleiras, mais os pacotes que saírem depois.",
  preco: 149.9,
  pagamento: "",
};
