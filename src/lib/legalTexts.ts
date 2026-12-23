/**
 * Textos legais da OneMedia (Termos de Uso e Política de Privacidade).
 * Ao mudar qualquer texto, atualize LEGAL_UPDATED_AT com a data da publicação.
 */
export const LEGAL_UPDATED_AT = '23/12/2026';
/** Versão gravada com o aceite no cadastro: a mesma data, em AAAA-MM-DD. */
export const LEGAL_VERSION = LEGAL_UPDATED_AT.split('/').reverse().join('-');

export const LEGAL_COMPANY = {
  name: 'THIFI SOLUÇÕES DIGITAIS LTDA',
  cnpj: '66.703.366/0001-35',
  address: 'Quadra 205, Lote 9, Águas Claras (Sul), Brasília-DF, CEP 71.925-000',
  email: 'contato@onemediaap.com.br',
  whatsapp: '(61) 98254-1672',
};

export type LegalSection = {
  title: string;
  paragraphs?: string[];
  bullets?: string[];
  /** Parágrafos depois da lista. */
  after?: string[];
  /** Destaca o bloco (usado nas regras de cobrança do teste). */
  highlight?: boolean;
};

const C = LEGAL_COMPANY;

export const TERMS_SECTIONS: LegalSection[] = [
  {
    title: '1. Quem somos',
    paragraphs: [
      `A OneMedia é uma plataforma on-line (software como serviço) de gestão de mídia exterior, operada por ${C.name}, CNPJ ${C.cnpj}, com sede em ${C.address} ("OneMedia", "nós"). Contato: ${C.email} e WhatsApp ${C.whatsapp}.`,
    ],
  },
  {
    title: '2. Aceite',
    paragraphs: [
      'Ao criar uma conta, contratar um plano ou usar a plataforma, você declara que leu e aceita estes Termos e a Política de Privacidade. Se usar a plataforma em nome de uma empresa, você declara ter poderes para aceitá-los por ela. Se não concordar, não use a plataforma.',
    ],
  },
  {
    title: '3. O que a plataforma oferece',
    paragraphs: [
      'Ferramentas para cadastrar pontos e telas de mídia (OOH e DOOH), montar propostas, reservas e campanhas, emitir cobranças, acompanhar finanças, compartilhar mídia kit e mapas, revender pontos entre empresas parceiras, operar telas digitais (player, mídias, programação e relatórios) e publicar pontos no Marketplace.',
      'Os recursos de cada plano e seus limites (pontos, telas, usuários, armazenamento, automações e pontos no Marketplace) estão na página de planos e em Configurações › Plano e pagamento.',
    ],
  },
  {
    title: '4. Conta e segurança',
    paragraphs: [
      'Você deve informar dados verdadeiros e mantê-los atualizados. Login e senha são pessoais; o titular da conta responde pelo que for feito com eles. A verificação em duas etapas é obrigatória para o perfil Administrativo a partir de 15/01/2027. Avise-nos imediatamente se suspeitar de uso indevido.',
      'Quem cadastra a empresa é o Dono da conta: ele convida usuários, define permissões e responde pelos acessos que concede.',
    ],
  },
  {
    title: '5. Teste grátis e primeira cobrança',
    highlight: true,
    paragraphs: [
      'Contas novas têm 14 dias de teste grátis, com os limites do plano Start, qualquer que seja o plano escolhido.',
      'Não é preciso informar cartão para começar o teste, e nenhum valor é cobrado durante ele. Avisamos por e-mail 2 dias antes do fim.',
      'O teste não vira assinatura paga automaticamente. Para continuar usando a plataforma depois dele, é preciso contratar um plano e pagar na página segura do nosso parceiro de pagamento (Asaas), com cartão, Pix ou boleto; a partir daí a cobrança se repete a cada mês (ou a cada ano, na oferta anual). Sem pagamento, a conta fica só para consulta até a contratação.',
      'Quem cadastrou um cartão durante o teste, quando ele era exigido (até 23/12/2026), continua com a 1ª cobrança agendada para o fim do teste e pode cancelá-la antes, sem custo, em Configurações › Plano e pagamento.',
    ],
  },
  {
    title: '6. Planos, preços e pagamento',
    paragraphs: [
      'Os preços vigentes estão na página de planos. A cobrança é feita pelo Asaas, por Pix, boleto ou cartão, de forma antecipada e recorrente. Na oferta anual, você paga à vista 12 meses pelo valor de 10.',
      'Adicionais (armazenamento, usuários, pontos no Marketplace, telas avulsas e proprietários extras) somam-se à mensalidade.',
      'Podemos reajustar os preços com aviso de pelo menos 30 dias; o novo valor vale a partir da renovação seguinte.',
    ],
  },
  {
    title: '7. Troca de plano',
    paragraphs: [
      'Ao subir de plano, a diferença proporcional aos dias restantes do período é cobrada na hora e os novos limites valem em seguida.',
      'Ao descer de plano, a mudança vale a partir da próxima renovação; se o uso estiver acima dos novos limites, será preciso ajustá-lo (por exemplo, tirar pontos do Marketplace).',
    ],
  },
  {
    title: '8. Atraso no pagamento',
    paragraphs: [
      'Sem a confirmação do pagamento da renovação, a conta tem um prazo de regularização informado no painel. Depois dele, a conta fica com acesso restrito (somente leitura) até o pagamento. Os dados não são apagados por atraso.',
    ],
  },
  {
    title: '9. Cancelamento e reembolso',
    paragraphs: [
      'Você pode cancelar a assinatura a qualquer momento em Configurações › Plano e pagamento; o acesso segue até o fim do período já pago e não há nova cobrança.',
      'Não há reembolso proporcional de período já iniciado, salvo o direito de arrependimento de 7 dias previsto no art. 49 do Código de Defesa do Consumidor, quando aplicável, contado da primeira cobrança.',
    ],
  },
  {
    title: '10. Encerramento da empresa e exclusão de usuário',
    paragraphs: [
      'O Dono pode encerrar a empresa em Configurações › Minha conta › Encerrar empresa, desde que não haja campanha em andamento, contrato vigente ou fatura em aberto. A conta fica só para consulta por 90 dias, com download de todos os dados e possibilidade de reativação.',
      'Depois disso, apagamos clientes, mensagens, mídias e o anúncio no Marketplace. Contratos, propostas aprovadas, faturas, notas fiscais e registros financeiros são guardados por 5 anos, como exige a legislação fiscal.',
      'Cada usuário pode excluir a própria conta em Minha conta: nome, e-mail, telefone e senha são apagados e o histórico de ações fica sem identificação.',
    ],
  },
  {
    title: '11. Seus dados e os dados dos seus clientes',
    paragraphs: [
      'Os dados que você cadastra (pontos, clientes, propostas, mídias etc.) são seus.',
      'Você é o controlador dos dados pessoais dos seus clientes e contatos e deve ter base legal para tratá-los (por exemplo, para enviar e-mail marketing). A OneMedia atua como operadora desses dados, tratando-os só para prestar o serviço, conforme a Política de Privacidade.',
    ],
  },
  {
    title: '12. Marketplace',
    paragraphs: [
      'Pontos publicados no Marketplace ficam visíveis ao público. A empresa que publica responde pela veracidade das informações, fotos, preços e disponibilidade e pelo atendimento aos interessados.',
      'A OneMedia não é parte nas negociações entre anunciantes e empresas, não garante o fechamento de negócios e pode suspender anúncios que violem estes Termos ou recebam denúncias procedentes.',
    ],
  },
  {
    title: '13. Revenda entre empresas',
    paragraphs: [
      'As condições de revenda (percentual de repasse, prazo de pré-reserva e preços) são acordadas entre as empresas parceiras, que respondem uma perante a outra pelos pedidos aceitos. A OneMedia apenas fornece a ferramenta.',
    ],
  },
  {
    title: '14. Telas digitais (DOOH)',
    paragraphs: [
      'O conteúdo exibido nas telas é de responsabilidade de quem o envia e programa. Os relatórios de exibição são registrados pelo próprio aparelho e não substituem a verificação física da tela. O funcionamento depende de energia, internet e do aparelho do cliente.',
    ],
  },
  {
    title: '15. Recursos com inteligência artificial',
    paragraphs: [
      'Alguns recursos (assistente, leitura de PI, sugestão de textos, ponto por foto) usam inteligência artificial de terceiros. As respostas podem conter erros; revise antes de usar. Ações que alteram dados pedem a sua confirmação.',
    ],
  },
  {
    title: '16. Uso proibido',
    paragraphs: ['É proibido:'],
    bullets: [
      'usar a plataforma para atividade ilegal ou fraude;',
      'publicar conteúdo ofensivo, enganoso ou que viole direitos de terceiros;',
      'tentar acessar dados de outras empresas ou áreas restritas;',
      'fazer engenharia reversa ou copiar a plataforma;',
      'sobrecarregar ou atacar os servidores;',
      'revender o acesso à plataforma sem autorização.',
    ],
    after: ['O descumprimento pode levar à suspensão ou ao encerramento da conta.'],
  },
  {
    title: '17. Disponibilidade e suporte',
    paragraphs: [
      'Trabalhamos para manter a plataforma disponível, mas pode haver interrupções para manutenção ou por falhas de terceiros (hospedagem, internet, meios de pagamento). Suporte pelo WhatsApp e e-mail informados no item 1, em dias úteis.',
    ],
  },
  {
    title: '18. Responsabilidade',
    paragraphs: [
      'A plataforma é uma ferramenta de gestão: decisões comerciais, preços, contratos com clientes e obrigações fiscais são de responsabilidade de cada empresa.',
      'Na máxima extensão permitida em lei, a responsabilidade da OneMedia fica limitada ao valor pago pela assinatura nos 12 meses anteriores ao evento e não inclui lucros cessantes ou danos indiretos. Esta limitação não se aplica a dolo ou culpa grave nem aos direitos do consumidor que não podem ser afastados.',
    ],
  },
  {
    title: '19. Propriedade intelectual',
    paragraphs: [
      'A marca, o software e o design da OneMedia pertencem à OneMedia. Você recebe uma licença de uso não exclusiva e intransferível enquanto a assinatura estiver ativa.',
    ],
  },
  {
    title: '20. Mudanças nestes Termos',
    paragraphs: [
      'Podemos atualizar estes Termos. Mudanças relevantes serão avisadas por e-mail e no painel com pelo menos 15 dias de antecedência; continuar usando a plataforma depois disso significa aceitar a nova versão. A data da última atualização fica no fim desta página.',
    ],
  },
  {
    title: '21. Lei e foro',
    paragraphs: [
      'Estes Termos seguem a lei brasileira. Fica eleito o foro de Brasília-DF, salvo quando a lei garantir ao consumidor o foro do seu domicílio.',
    ],
  },
];

export const PRIVACY_SECTIONS: LegalSection[] = [
  {
    title: '1. Controlador e canal de atendimento',
    paragraphs: [
      `${C.name}, CNPJ ${C.cnpj}, com sede em ${C.address}, é a controladora dos dados das contas da plataforma.`,
      `Por ser agente de tratamento de pequeno porte (Resolução CD/ANPD nº 2/2022), a OneMedia mantém um canal de atendimento ao titular em vez de um encarregado nomeado: ${C.email}.`,
    ],
  },
  {
    title: '2. Quais dados tratamos',
    bullets: [
      'Cadastro: nome, e-mail, telefone, cargo e senha (guardada só de forma cifrada).',
      'Empresa e cobrança: razão social, CNPJ/CPF, endereço e responsável financeiro. Dados de cartão são digitados direto na página do Asaas; a OneMedia não recebe número, validade nem código do cartão.',
      'Uso e segurança: endereço IP, aparelho e navegador, data e hora de acesso, ações realizadas (histórico) e tentativas de login.',
      'Conteúdo que você cadastra: pontos, fotos e vídeos, clientes, propostas, campanhas, mensagens e arquivos.',
      'Marketplace: dados de anunciantes que pedem orçamento (nome, e-mail, telefone, empresa e mensagens).',
      'Telas digitais: identificação do aparelho, versão do player e registros de exibição.',
    ],
  },
  {
    title: '3. Para que usamos e com qual base legal (LGPD, art. 7º)',
    bullets: [
      'Prestar o serviço contratado, cobrar e emitir nota fiscal: execução de contrato e cumprimento de obrigação legal.',
      'Segurança, prevenção a fraude e verificação em duas etapas: legítimo interesse e obrigação legal.',
      'Avisos sobre a conta (vencimentos, aprovações, segurança): execução de contrato.',
      'Melhorar a plataforma com estatísticas de uso: legítimo interesse.',
      'Contar visitas das páginas públicas com o Google Analytics: consentimento, pedido no aviso de cookies.',
      'Comunicações de marketing da OneMedia: consentimento, que pode ser retirado a qualquer momento pelo link de descadastro.',
    ],
  },
  {
    title: '4. Com quem compartilhamos',
    paragraphs: [
      'Não vendemos dados. Compartilhamos apenas o necessário com fornecedores que nos ajudam a prestar o serviço: Amazon Web Services (hospedagem, banco de dados e arquivos), Asaas (pagamentos e notas fiscais), Google (login com Google, quando você escolhe, e medição de visitas do site, se você aceitar), OpenAI (recursos de inteligência artificial), Cloudflare (entrega e proteção do site, proteção contra robôs no login e no cadastro e encaminhamento dos e-mails enviados ao nosso contato) e o nosso provedor de envio de e-mails. Também compartilhamos quando exigido por lei ou ordem judicial.',
      'Dados que você publica no Marketplace ou envia por link (propostas, mídia kit, mapas, acompanhamento de campanha) ficam visíveis para quem recebe o link ou acessa a página pública.',
    ],
  },
  {
    title: '5. Transferência internacional',
    paragraphs: [
      'Parte dos fornecedores (AWS, OpenAI, Google e Cloudflare) processa dados fora do Brasil, principalmente nos Estados Unidos. Essas transferências seguem o art. 33 da LGPD, com cláusulas contratuais e garantias de proteção oferecidas por esses fornecedores.',
    ],
  },
  {
    title: '6. Por quanto tempo guardamos',
    bullets: [
      'Dados da conta: enquanto a conta existir.',
      'Após encerrar a empresa: 90 dias para consulta e reativação; depois, clientes, mensagens e mídias são apagados.',
      'Documentos fiscais e financeiros (contratos, propostas aprovadas, faturas, notas fiscais): 5 anos.',
      'Registros de acesso (IP, data e hora): pelo menos 6 meses, como exige o Marco Civil da Internet (art. 15).',
      'Usuário excluído: nome, e-mail, telefone e senha apagados na hora; o histórico fica sem identificação.',
    ],
  },
  {
    title: '7. Seus direitos (LGPD, art. 18)',
    paragraphs: [
      'Você pode confirmar se tratamos seus dados, acessá-los, corrigi-los, pedir anonimização, bloqueio ou eliminação de dados desnecessários, pedir portabilidade, saber com quem compartilhamos, revogar o consentimento e reclamar à ANPD.',
      `Você pode baixar seus dados e excluir sua conta em Configurações › Minha conta, ou pedir pelo e-mail ${C.email}. Respondemos em até 15 dias.`,
    ],
  },
  {
    title: '8. Dados dos clientes das empresas',
    paragraphs: [
      'Quando uma empresa cadastra os próprios clientes e contatos na plataforma, ela é a controladora desses dados e a OneMedia é operadora. Pedidos desses titulares devem ser feitos à empresa; ajudamos a empresa a atendê-los.',
    ],
  },
  {
    title: '9. Segurança',
    paragraphs: [
      'Conexão cifrada (HTTPS), senhas cifradas, verificação em duas etapas, limite de tentativas de login, isolamento dos dados de cada empresa, registro de ações e cópias de segurança. Em caso de incidente de segurança relevante, avisaremos os afetados e a ANPD, como prevê a lei.',
    ],
  },
  {
    title: '10. Cookies e armazenamento no navegador',
    paragraphs: [
      'Usamos o armazenamento local do navegador para manter você conectado, lembrar preferências e o andamento dos tutoriais. Não usamos cookies de publicidade de terceiros.',
      'Nas páginas públicas, se você aceitar no aviso de cookies, o Google Analytics grava cookies (_ga) para contar visitas, cadastros e cliques no WhatsApp. Ele não é usado dentro do painel. Você pode recusar ou mudar de ideia a qualquer momento em "Cookies", no rodapé do site.',
    ],
  },
  {
    title: '11. Menores de idade',
    paragraphs: ['A plataforma é para uso profissional e não se destina a menores de 18 anos.'],
  },
  {
    title: '12. Mudanças nesta Política',
    paragraphs: [
      'Mudanças relevantes nesta Política serão avisadas por e-mail e no painel. A data da última atualização fica no fim desta página.',
    ],
  },
];
