/**
 * Portfólio da Vibe Coding Process.
 * grupo: 'noar' (projeto real), 'exemplos' (exemplo de serviço, sem nome de cliente) ou 'embreve'.
 * url: null = o cartão não leva a lugar nenhum. mostrar: false = some do site.
 * pendente: true = confirmar com o cliente antes de publicar o site (não aparece na página).
 */
export const PROJETOS = [
  {
    id: 'matriz', nome: 'Matriz', segmento: 'Piloto principal', cidade: 'Itapetininga', selo: 'Piloto principal', destaque: true,
    resumo: 'Um app só para agendar, pedir delivery e chamar profissionais da cidade.',
    feito: ['Plataforma', 'Agenda', 'Delivery', 'IA'],
    url: 'https://vb-espaco.joserobertoleitejunior.workers.dev/', imagem: 'matriz', grupo: 'noar', mostrar: true,
  },
  {
    id: 'pizza-em-dobro', nome: 'Pizza em Dobro', segmento: 'Alimentação', cidade: 'Itapetininga',
    resumo: 'Pizzaria com pedido pelo site, cardápio, caixa e painel da equipe.',
    feito: ['Site', 'Pedidos', 'Caixa', 'Painel'],
    url: 'https://pizzaria-pizza-em-dobro.com.br/', imagem: 'pizza-em-dobro', grupo: 'noar', mostrar: true,
  },
  {
    id: 'imperio-do-eps', nome: 'Império do EPS', segmento: 'Indústria', cidade: 'Itapetininga',
    resumo: 'Fábrica do Blocão com calculadora de obra, peça em 3D e orçamento no WhatsApp.',
    feito: ['Site', 'Calculadora', '3D', 'Vídeos'],
    url: 'https://humberto-imperio-dos-eps.netlify.app/', imagem: 'imperio-do-eps', grupo: 'noar', mostrar: true,
  },
  {
    id: 'remop', nome: 'Remop Retífica', segmento: 'Serviços', cidade: 'Itapetininga', pendente: true,
    resumo: 'Retífica de motores com serviços, orçamento e atendimento guiado.',
    feito: ['Site', 'Orçamento'],
    url: 'https://joserobertoleitejunior-a11y.github.io/remop-retifica/', imagem: 'remop-retifica', grupo: 'noar', mostrar: true,
  },
  {
    id: 'lang-motos', nome: 'Lang Motos', segmento: 'Serviços', cidade: 'Itapetininga', pendente: true,
    resumo: 'Oficina e loja de motos desde 1997, com serviços, peças e contato rápido.',
    feito: ['Site', 'Mapa', 'WhatsApp'],
    url: 'https://joserobertoleitejunior-a11y.github.io/lang-motos/', imagem: 'lang-motos', grupo: 'noar', mostrar: true,
  },
  {
    id: 'exemplo-salao', nome: 'Salão e barbearia', segmento: 'Exemplo de serviço', cidade: '', selo: 'Exemplo',
    resumo: 'Agenda online por profissional, caixa e galeria de trabalhos.',
    feito: ['Agenda online', 'Caixa', 'Galeria'],
    url: null, imagem: 'exemplo-salao', grupo: 'exemplos', mostrar: true,
  },
  {
    id: 'exemplo-expedicao', nome: 'Conferência de carga', segmento: 'Exemplo de serviço', cidade: '', selo: 'Exemplo',
    resumo: 'Sistema de expedição no celular: confere a nota com a carga, registra fotos e envia o rastreio ao cliente.',
    feito: ['Nota × carga', 'Fotos', 'Rastreio'],
    url: null, imagem: 'exemplo-expedicao', grupo: 'exemplos', mostrar: true,
  },
  {
    id: 'exemplo-posto', nome: 'Posto com assistente de IA', segmento: 'Exemplo de serviço', cidade: '', selo: 'Exemplo',
    resumo: 'Assistente que tira dúvidas dos clientes e agenda serviços, com painel para o gerente.',
    feito: ['Atendimento', 'Agenda', 'Painel'],
    url: null, imagem: 'exemplo-posto', grupo: 'exemplos', mostrar: true,
  },
  {
    id: 'vcp-studio', nome: 'VCP Studio', segmento: 'Projeto futuro', cidade: '', selo: 'Em breve',
    resumo: 'Estúdio para criar vídeos, logotipos e sites com IA, direto do celular.',
    feito: ['Vídeos', 'Logotipos', 'Sites'],
    url: null, imagem: 'exemplo-studio', grupo: 'embreve', mostrar: true,
  },
];

export const GRUPOS = [
  { id: 'todos', nome: 'Todos' },
  { id: 'noar', nome: 'No ar' },
  { id: 'exemplos', nome: 'Exemplos de serviço' },
  { id: 'embreve', nome: 'Em breve' },
];
