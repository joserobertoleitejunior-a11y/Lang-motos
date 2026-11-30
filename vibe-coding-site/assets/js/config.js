/**
 * Dados de contato da Vibe Coding Process: troque aqui e o site inteiro atualiza.
 * whatsapp: só números, com 55 + DDD. instagram: só o @, sem a arroba.
 */
export const CONTATO = {
  whatsapp: '5515996688070',
  whatsappVisivel: '(15) 99668-8070',
  instagram: '',
  cidade: 'Itapetininga · SP',
  responsavel: 'Jose Roberto',
};

/**
 * Oferta do passo a passo: troque aqui e o site inteiro atualiza.
 * roboAtivo: deixe false até o robô do WhatsApp estar ligado e respondendo sozinho. Com false, o texto
 *   diz que o Jose Roberto responde com a proposta; com true, passa a falar do robô.
 * precoRobo / precoReuniao: texto que aparece nos cartões (ex.: 'A partir de R$ 497'). Vazio = não mostra preço.
 * leadUrl: endereço do robô que recebe o formulário (ex.: 'https://robo.seudominio.com.br/lead'). Só vale com roboAtivo.
 *   Quem marca a caixa de consentimento recebe a primeira mensagem do robô no WhatsApp; quem não marca (ou se o robô
 *   estiver fora do ar) continua pelo caminho de sempre: o WhatsApp abre com as respostas.
 */
export const OFERTA = {
  roboAtivo: false,
  precoRobo: '',
  precoReuniao: '',
  leadUrl: '',
};

export function linkWhatsApp(texto = '') {
  if (!CONTATO.whatsapp) return null;
  return `https://wa.me/${CONTATO.whatsapp}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`;
}

export function linkInstagram() {
  return CONTATO.instagram ? `https://instagram.com/${CONTATO.instagram}` : null;
}
