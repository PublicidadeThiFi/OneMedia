import type { TutorialDefinition, TutorialModuleKey, TutorialSession, TutorialStep } from './types';

function step(step: TutorialStep): TutorialStep {
  return step;
}

function createTutorial(definition: TutorialDefinition): TutorialDefinition {
  const orderedSteps = [...definition.steps].sort((a, b) => a.order - b.order);

  const seenIds = new Set<string>();
  const seenOrders = new Set<number>();
  for (const step of orderedSteps) {
    if (seenIds.has(step.id)) {
      console.warn(`[tutorial] passo duplicado em ${definition.moduleKey}: ${step.id}`);
    }
    if (seenOrders.has(step.order)) {
      console.warn(`[tutorial] ordem duplicada em ${definition.moduleKey}: ${step.order}`);
    }
    seenIds.add(step.id);
    seenOrders.add(step.order);
  }

  return {
    ...definition,
    steps: orderedSteps,
  };
}

export const tutorialDefinitions: Record<TutorialModuleKey, TutorialDefinition> = {
  home: createTutorial({
    moduleKey: 'home',
    title: 'Página Inicial',
    version: 4,
    steps: [
      step({
        id: 'home-welcome',
        order: 1,
        title: 'Bem-vindo à Página Inicial',
        description:
          'Esta é a nova tela de entrada da plataforma. Aqui você encontra os comunicados e conteúdos publicados pela equipe da OneMedia.',
        target: '[data-tour="home-welcome"]',
        placement: 'bottom',
      }),
      step({
        id: 'home-news-controls',
        order: 2,
        title: 'Busque e atualize as notícias',
        description:
          'Use a busca para localizar matérias por título, slug ou resumo. O botão de atualizar recarrega a central sem precisar navegar para fora da página.',
        target: '[data-tour="home-news-controls"]',
        placement: 'bottom',
      }),
      step({
        id: 'home-news-list',
        order: 3,
        title: 'Leia as matérias publicadas',
        description:
          'Nesta área ficam os cards com imagem, data, título e resumo. Ao abrir uma notícia, você vê o conteúdo completo publicado pela equipe no admin.',
        target: '[data-tour="home-news-list"]',
        placement: 'top',
      }),
      step({
        id: 'home-sidebar-navigation',
        order: 4,
        title: 'Navegação pelos módulos',
        description:
          'Use o menu lateral para ir para Inventário, Propostas, Mídia Map e os demais módulos operacionais da plataforma.',
        target: '[data-tour="home-sidebar-navigation"]',
        placement: 'right',
      }),
    ],
  }),
  dashboard: createTutorial({
    moduleKey: 'dashboard',
    title: 'Dashboard',
    version: 3,
    steps: [
      step({
        id: 'dashboard-overview',
        order: 1,
        title: 'Resumo do dia',
        description:
          'A primeira tela mostra só o essencial do seu perfil: o que fazer agora, os números do mês e o que vem por aí.',
        target: '[data-tour="dashboard-overview"]',
        placement: 'bottom',
      }),
      step({
        id: 'dashboard-actions',
        order: 2,
        title: 'O que fazer agora',
        description:
          'Cada cartão é uma pendência. O botão leva direto para a tela que resolve. Vermelho é atrasado.',
        target: '[data-tour="dashboard-actions"]',
        placement: 'bottom',
      }),
      step({
        id: 'dashboard-kpis',
        order: 3,
        title: 'Números do mês',
        description:
          'Quatro números com a comparação com o mês anterior. Em "Trocar números" você escolhe quais quer ver.',
        target: '[data-tour="dashboard-kpis"]',
        placement: 'bottom',
      }),
      step({
        id: 'dashboard-reading',
        order: 4,
        title: 'Gráfico e próximos 7 dias',
        description:
          'O gráfico mostra as últimas 12 semanas. Ao lado, as campanhas que começam ou terminam nesta semana.',
        target: '[data-tour="dashboard-reading"]',
        placement: 'top',
      }),
      step({
        id: 'dashboard-sections',
        order: 5,
        title: 'Análise detalhada',
        description:
          'Filtros, abas por área, visões salvas e exportações continuam aqui, em "Análise detalhada".',
        target: '[data-tour="dashboard-sections"]',
        placement: 'bottom',
      }),
    ],
  }),
  inventory: createTutorial({
    moduleKey: 'inventory',
    title: 'Inventário',
    version: 2,
    steps: [
      step({
        id: 'inventory-overview',
        order: 1,
        title: 'Gestão do inventário',
        description:
          'Este módulo concentra os pontos de mídia cadastrados no sistema e organiza a base que será usada comercialmente.',
        target: '[data-tour="inventory-overview"]',
        placement: 'bottom',
      }),
      step({
        id: 'inventory-filters',
        order: 2,
        title: 'Busca e filtros',
        description:
          'Filtre a lista para encontrar rapidamente pontos de mídia por critérios relevantes da operação.',
        target: '[data-tour="inventory-filters"]',
        placement: 'bottom',
      }),
      step({
        id: 'inventory-list',
        order: 3,
        title: 'Lista de pontos',
        description:
          'Aqui você visualiza os pontos cadastrados e pode abrir cada item para consultar ou editar detalhes.',
        target: '[data-tour="inventory-list"]',
        placement: 'bottom',
      }),
      step({
        id: 'inventory-create',
        order: 4,
        title: 'Cadastrar novo ponto',
        description:
          'Use esta ação para criar um novo ponto de mídia e iniciar o preenchimento dos dados principais.',
        target: '[data-tour="inventory-create"]',
        placement: 'left',
      }),
      step({
        id: 'inventory-details',
        order: 5,
        title: 'Detalhes do ponto',
        description:
          'Ao abrir um ponto, você pode consultar dados completos, editar informações e manter o cadastro atualizado.',
        target: '[data-tour="inventory-details"]',
        placement: 'right',
      }),
      step({
        id: 'inventory-faces',
        order: 6,
        title: 'Faces do ponto',
        description:
          'As faces representam as unidades comercializáveis do ponto e fazem parte da lógica de disponibilidade e venda.',
        target: '[data-tour="inventory-faces"]',
        placement: 'right',
      }),
      step({
        id: 'inventory-commercial-usage',
        order: 7,
        title: 'Uso comercial',
        description:
          'O inventário alimenta módulos como Propostas, Reservas e Mídia Map, servindo de base para a operação comercial.',
        target: '[data-tour="inventory-commercial-usage"]',
        placement: 'top',
      }),
    ],
  }),
  mediamap: createTutorial({
    moduleKey: 'mediamap',
    title: 'Mídia Map',
    version: 6,
    steps: [
      step({
        id: 'mediamap-overview',
        order: 1,
        title: 'Visão geral do mapa',
        description:
          'O Mídia Map permite explorar os pontos de mídia em uma visualização geográfica e operacional.',
        target: '[data-tour="mediamap-overview"]',
        placement: 'bottom',
      }),
      step({
        id: 'mediamap-filters',
        order: 2,
        title: 'Busca, filtros e seleção',
        description:
          'Use a busca e os filtros para reduzir a visualização aos pontos mais relevantes para a sua análise comercial ou operacional.',
        target: '[data-tour="mediamap-filters"]',
        placement: 'bottom',
      }),
      step({
        id: 'mediamap-navigation',
        order: 3,
        title: 'Navegação no mapa',
        description:
          'Arraste e dê zoom para explorar a área. O botão "Minha localização" leva o mapa até onde você está, e em Configurações › Empresa › Local padrão do mapa você escolhe onde o mapa abre.',
        target: '[data-tour="mediamap-navigation"]',
        placement: 'bottom',
      }),
      step({
        id: 'mediamap-point-details',
        order: 4,
        title: 'Detalhes de um ponto',
        description:
          'Ao selecionar um ponto, este painel mostra endereço, status das faces e ações rápidas para aprofundar o contexto operacional e comercial.',
        target: '[data-tour="mediamap-point-panel"]',
        placement: 'left',
      }),
      step({
        id: 'mediamap-create',
        order: 5,
        title: 'Criar ponto pelo mapa',
        description:
          'Este fluxo ajuda a cadastrar novos pontos já partindo da posição geográfica escolhida no mapa, acelerando o cadastro no inventário.',
        target: '[data-tour="mediamap-create-dialog"]',
        placement: 'left',
      }),
      step({
        id: 'mediamap-move',
        order: 6,
        title: 'Mover ponto no mapa',
        description:
          'Use esta ação quando precisar corrigir a localização de um ponto sem sair do mapa.',
        target: '[data-tour="mediamap-move"]',
        placement: 'left',
      }),
      step({
        id: 'mediamap-proposals',
        order: 7,
        title: 'Integração com propostas',
        description:
          'O mapa também apoia a seleção comercial de pontos, ajudando na montagem e contextualização das propostas.',
        target: '[data-tour="mediamap-proposals"]',
        placement: 'left',
      }),
    ],
  }),
  clients: createTutorial({
    moduleKey: 'clients',
    title: 'Clientes',
    version: 2,
    steps: [
      step({
        id: 'clients-overview',
        order: 1,
        title: 'Base de clientes',
        description:
          'Este módulo organiza os clientes do sistema e serve de apoio para o fluxo comercial.',
        target: '[data-tour="clients-overview"]',
        placement: 'bottom',
      }),
      step({
        id: 'clients-filters',
        order: 2,
        title: 'Busca e filtros',
        description:
          'Use os filtros para localizar clientes rapidamente e manter a operação comercial organizada.',
        target: '[data-tour="clients-filters"]',
        placement: 'bottom',
      }),
      step({
        id: 'clients-create',
        order: 3,
        title: 'Cadastrar cliente',
        description:
          'Crie um novo cliente para registrar a base comercial e dar suporte à geração de propostas e campanhas.',
        target: '[data-tour="clients-create"]',
        placement: 'left',
      }),
      step({
        id: 'clients-details',
        order: 4,
        title: 'Detalhes do cliente',
        description:
          'Abra o registro do cliente para consultar dados, histórico e informações complementares.',
        target: '[data-tour="clients-details"]',
        placement: 'right',
      }),
      step({
        id: 'clients-commercial-flow',
        order: 5,
        title: 'Uso no fluxo comercial',
        description:
          'Os clientes cadastrados se conectam a módulos como Propostas e Campanhas para sustentar a operação.',
        target: '[data-tour="clients-commercial-flow"]',
        placement: 'top',
      }),
    ],
  }),
  products: createTutorial({
    moduleKey: 'products',
    title: 'Produtos e Serviços',
    version: 2,
    steps: [
      step({
        id: 'products-overview',
        order: 1,
        title: 'Lista de produtos e serviços',
        description:
          'Aqui ficam os itens adicionais que podem ser usados para compor propostas e ofertas comerciais.',
        target: '[data-tour="products-overview"]',
        placement: 'bottom',
      }),
      step({
        id: 'products-create',
        order: 2,
        title: 'Cadastrar novo item',
        description:
          'Use esta ação para criar um novo produto ou serviço e disponibilizá-lo no fluxo comercial.',
        target: '[data-tour="products-create"]',
        placement: 'left',
      }),
      step({
        id: 'products-pricing',
        order: 3,
        title: 'Preço e tipo de cobrança',
        description:
          'Defina valores e critérios de cobrança para refletir corretamente a lógica comercial do item.',
        target: '[data-tour="products-pricing"]',
        placement: 'bottom',
      }),
      step({
        id: 'products-edit',
        order: 4,
        title: 'Edição do item',
        description:
          'Itens já cadastrados podem ser ajustados sempre que houver atualização de preço, descrição ou regra comercial.',
        target: '[data-tour="products-edit"]',
        placement: 'right',
      }),
      step({
        id: 'products-proposals',
        order: 5,
        title: 'Uso nas propostas',
        description:
          'Os produtos e serviços cadastrados podem ser adicionados às propostas para complementar a oferta comercial.',
        target: '[data-tour="products-proposals"]',
        placement: 'top',
      }),
    ],
  }),
  proposals: createTutorial({
    moduleKey: 'proposals',
    title: 'Propostas',
    version: 2,
    steps: [
      step({
        id: 'proposals-overview',
        order: 1,
        title: 'Lista de propostas',
        description:
          'Este módulo reúne as propostas comerciais e centraliza o acompanhamento do fluxo de negociação.',
        target: '[data-tour="proposals-overview"]',
        placement: 'bottom',
      }),
      step({
        id: 'proposals-filters',
        order: 2,
        title: 'Filtros e status',
        description:
          'Use os filtros para localizar propostas por etapa, responsável, cliente ou outros critérios relevantes.',
        target: '[data-tour="proposals-filters"]',
        placement: 'bottom',
      }),
      step({
        id: 'proposals-create',
        order: 3,
        title: 'Criar proposta',
        description:
          'A criação de uma proposta inicia o principal fluxo comercial do sistema, combinando mídias e itens adicionais.',
        target: '[data-tour="proposals-create"]',
        placement: 'left',
      }),
      step({
        id: 'proposals-details',
        order: 4,
        title: 'Detalhes e acompanhamento',
        description:
          'Abra uma proposta para consultar itens, status, versões e demais informações que sustentam a negociação.',
        target: '[data-tour="proposals-details"]',
        placement: 'right',
      }),
      step({
        id: 'proposals-sharing',
        order: 5,
        title: 'Envio e compartilhamento',
        description:
          'Depois de estruturada, a proposta pode ser compartilhada para análise, revisão e aprovação.',
        target: '[data-tour="proposals-sharing"]',
        placement: 'top',
      }),
    ],
  }),
  campaigns: createTutorial({
    moduleKey: 'campaigns',
    title: 'Campanhas',
    version: 2,
    steps: [
      step({
        id: 'campaigns-overview',
        order: 1,
        title: 'Lista de campanhas',
        description:
          'Este módulo concentra as campanhas e ajuda a acompanhar sua execução ao longo do tempo.',
        target: '[data-tour="campaigns-overview"]',
        placement: 'bottom',
      }),
      step({
        id: 'campaigns-filters',
        order: 2,
        title: 'Filtros e status',
        description:
          'Filtre as campanhas para acompanhar diferentes fases, contextos ou recortes operacionais.',
        target: '[data-tour="campaigns-filters"]',
        placement: 'bottom',
      }),
      step({
        id: 'campaigns-create',
        order: 3,
        title: 'Criar campanha',
        description:
          'Use este fluxo para registrar uma nova campanha e organizar sua execução dentro do sistema.',
        target: '[data-tour="campaigns-create"]',
        placement: 'left',
      }),
      step({
        id: 'campaigns-tracking',
        order: 4,
        title: 'Acompanhamento da campanha',
        description:
          'A campanha pode ser monitorada para garantir visibilidade sobre andamento, operação e entregas.',
        target: '[data-tour="campaigns-tracking"]',
        placement: 'right',
      }),
      step({
        id: 'campaigns-reports',
        order: 5,
        title: 'Operação e relatórios',
        description:
          'Use este módulo para consolidar a visão operacional e o histórico de execução das campanhas.',
        target: '[data-tour="campaigns-reports"]',
        placement: 'top',
      }),
    ],
  }),
  reservations: createTutorial({
    moduleKey: 'reservations',
    title: 'Reservas',
    version: 3,
    steps: [
      step({
        id: 'reservations-calendar',
        order: 1,
        title: 'Calendário de reservas',
        description:
          'Aqui você acompanha a ocupação dos períodos e organiza a agenda operacional dos pontos e faces.',
        target: '[data-tour="reservations-calendar"]',
        placement: 'bottom',
      }),
      step({
        id: 'reservations-status',
        order: 2,
        title: 'Legenda e status',
        description:
          'A legenda ajuda a interpretar os diferentes estados das reservas e conflitos de disponibilidade.',
        target: '[data-tour="reservations-status"]',
        placement: 'bottom',
      }),
      step({
        id: 'reservations-filters',
        order: 3,
        title: 'Filtros de visualização',
        description:
          'Use filtros para focar em períodos, pontos ou recortes específicos da agenda.',
        target: '[data-tour="reservations-filters"]',
        placement: 'bottom',
      }),
      step({
        id: 'reservations-period',
        order: 4,
        title: 'Abrir data ou período',
        description:
          'Ao selecionar uma data ou período, você pode aprofundar detalhes e tomar decisões sobre ocupação.',
        target: '[data-tour="reservations-period"]',
        placement: 'right',
      }),
      step({
        id: 'reservations-create',
        order: 5,
        title: 'Criar ou editar reserva',
        description:
          'Crie, edite ou revise reservas para manter a agenda alinhada com a operação e com o comercial.',
        target: '[data-tour="reservations-create"]',
        placement: 'left',
      }),
      step({
        id: 'reservations-conflicts',
        order: 6,
        title: 'Conflitos de disponibilidade',
        description:
          'O módulo ajuda a identificar conflitos e ajustar a alocação de forma segura.',
        target: '[data-tour="reservations-conflicts"]',
        placement: 'top',
      }),
    ],
  }),
  financial: createTutorial({
    moduleKey: 'financial',
    title: 'Financeiro',
    version: 2,
    steps: [
      step({
        id: 'financial-overview',
        order: 1,
        title: 'Visão geral do financeiro',
        description:
          'Este módulo reúne informações financeiras do sistema para apoiar controle, leitura e tomada de decisão.',
        target: '[data-tour="financial-overview"]',
        placement: 'bottom',
      }),
      step({
        id: 'financial-tabs',
        order: 2,
        title: 'Abas principais',
        description:
          'As seções internas ajudam a navegar entre diferentes perspectivas e rotinas do financeiro.',
        target: '[data-tour="financial-tabs"]',
        placement: 'bottom',
      }),
      step({
        id: 'financial-transactions',
        order: 3,
        title: 'Lançamentos',
        description:
          'Use esta área para controlar registros financeiros e manter a base operacional organizada.',
        target: '[data-tour="financial-transactions"]',
        placement: 'bottom',
      }),
      step({
        id: 'financial-payments',
        order: 4,
        title: 'Recebimentos e pagamentos',
        description:
          'Aqui você acompanha entradas e saídas para entender o fluxo financeiro do negócio.',
        target: '[data-tour="financial-payments"]',
        placement: 'right',
      }),
      step({
        id: 'financial-indicators',
        order: 5,
        title: 'Indicadores',
        description:
          'Os indicadores dão suporte à leitura gerencial e ajudam a identificar o estado financeiro da operação.',
        target: '[data-tour="financial-indicators"]',
        placement: 'top',
      }),
    ],
  }),
  messages: createTutorial({
    moduleKey: 'messages',
    title: 'Mensagens',
    version: 3,
    steps: [
      step({
        id: 'messages-list',
        order: 1,
        title: 'Lista de conversas',
        description:
          'Este módulo centraliza as conversas e organiza o histórico de comunicação dentro do sistema.',
        target: '[data-tour="messages-list"]',
        placement: 'bottom',
      }),
      step({
        id: 'messages-thread',
        order: 2,
        title: 'Conversa aberta',
        description:
          'Ao selecionar uma conversa, você pode acompanhar a thread e o contexto completo das mensagens.',
        target: '[data-tour="messages-thread"]',
        placement: 'right',
      }),
      step({
        id: 'messages-context',
        order: 3,
        title: 'Contexto vinculado',
        description:
          'As mensagens podem se relacionar com outros fluxos do sistema, ajudando a manter a comunicação contextualizada.',
        target: '[data-tour="messages-context"]',
        placement: 'right',
      }),
      step({
        id: 'messages-send',
        order: 4,
        title: 'Envio de mensagem',
        description:
          'Use esta área para responder, registrar e acompanhar a comunicação de forma centralizada.',
        target: '[data-tour="messages-send"]',
        placement: 'top',
      }),
    ],
  }),
  mediakit: createTutorial({
    moduleKey: 'mediakit',
    title: 'Mídia Kit',
    version: 3,
    steps: [
      step({
        id: 'mediakit-overview',
        order: 1,
        title: 'O que é o Mídia Kit',
        description:
          'É a vitrine dos seus pontos para clientes. Daqui você gera links que o cliente abre sem login, com mapa, fotos e as informações que você liberar.',
        target: '[data-tour="mediakit-overview"]',
        placement: 'bottom',
      }),
      step({
        id: 'mediakit-sharing',
        order: 2,
        title: 'Compartilhar o Mídia Kit completo',
        description:
          'O botão Compartilhar gera o link geral do Mídia Kit e o link do cardápio para agências (com o acréscimo definido em Configurações › Empresa).',
        target: '[data-tour="mediakit-sharing"]',
        placement: 'left',
      }),
      step({
        id: 'mediakit-share-points',
        order: 3,
        title: 'Escolha os pontos do link',
        description:
          'Em "Mapa compartilhável", escolha se o link mostra todos os pontos publicados ou só algumas cidades e estados.',
        target: '[data-tour="mediakit-share-points"]',
        placement: 'bottom',
      }),
      step({
        id: 'mediakit-share-fields',
        order: 4,
        title: 'Escolha o que o cliente vê',
        description:
          'Marque as informações liberadas: preço, fotos, disponibilidade, medidas e outros dados. O que ficar desmarcado não aparece para o cliente.',
        target: '[data-tour="mediakit-share-fields"]',
        placement: 'bottom',
      }),
      step({
        id: 'mediakit-share-generate',
        order: 5,
        title: 'Gere o link seguro',
        description:
          'Clique em "Gerar link seguro". Depois é só copiar e mandar ao cliente por WhatsApp ou e-mail.',
        target: '[data-tour="mediakit-share-generate"]',
        placement: 'top',
      }),
      step({
        id: 'mediakit-share-links',
        order: 6,
        title: 'Links criados',
        description:
          'Aqui ficam os links já criados. Você pode copiar de novo ou desativar um link quando não quiser mais que o cliente acesse.',
        target: '[data-tour="mediakit-share-links"]',
        placement: 'top',
      }),
    ],
  }),
  promotions: createTutorial({
    moduleKey: 'promotions',
    title: 'Promoções',
    version: 2,
    steps: [
      step({
        id: 'promotions-list',
        order: 1,
        title: 'Lista de promoções',
        description:
          'Este módulo concentra as promoções cadastradas e ajuda a administrar ofertas especiais.',
        target: '[data-tour="promotions-list"]',
        placement: 'bottom',
      }),
      step({
        id: 'promotions-create',
        order: 2,
        title: 'Criar promoção',
        description:
          'Use esta ação para cadastrar uma nova promoção e definir sua aplicação dentro do sistema.',
        target: '[data-tour="promotions-create"]',
        placement: 'left',
      }),
      step({
        id: 'promotions-validity',
        order: 3,
        title: 'Vigência',
        description:
          'A vigência determina por quanto tempo a promoção estará disponível e em quais períodos ela vale.',
        target: '[data-tour="promotions-validity"]',
        placement: 'bottom',
      }),
      step({
        id: 'promotions-scope',
        order: 4,
        title: 'Escopo da promoção',
        description:
          'Defina o escopo para indicar onde e como a promoção será aplicada.',
        target: '[data-tour="promotions-scope"]',
        placement: 'right',
      }),
      step({
        id: 'promotions-impact',
        order: 5,
        title: 'Impacto nas propostas',
        description:
          'As promoções influenciam a oferta comercial e podem refletir diretamente na montagem das propostas.',
        target: '[data-tour="promotions-impact"]',
        placement: 'top',
      }),
    ],
  }),
  activities: createTutorial({
    moduleKey: 'activities',
    title: 'Atividades',
    version: 2,
    steps: [
      step({
        id: 'activities-feed',
        order: 1,
        title: 'Feed de atividades',
        description:
          'Este módulo exibe o histórico de atividades relevantes do sistema para apoio operacional e auditoria.',
        target: '[data-tour="activities-feed"]',
        placement: 'bottom',
      }),
      step({
        id: 'activities-filters',
        order: 2,
        title: 'Filtros de atividade',
        description:
          'Use os filtros para localizar eventos e recortes específicos do histórico.',
        target: '[data-tour="activities-filters"]',
        placement: 'bottom',
      }),
      step({
        id: 'activities-details',
        order: 3,
        title: 'Detalhes do evento',
        description:
          'Ao abrir um evento, você pode entender melhor o que aconteceu e em qual contexto.',
        target: '[data-tour="activities-details"]',
        placement: 'right',
      }),
      step({
        id: 'activities-audit',
        order: 4,
        title: 'Uso para acompanhamento',
        description:
          'O histórico de atividades ajuda na auditoria, no acompanhamento e na rastreabilidade das ações do sistema.',
        target: '[data-tour="activities-audit"]',
        placement: 'top',
      }),
    ],
  }),
  settings: createTutorial({
    moduleKey: 'settings',
    title: 'Configurações',
    version: 2,
    steps: [
      step({
        id: 'settings-company',
        order: 1,
        title: 'Dados da empresa',
        description:
          'Nesta área você pode revisar e ajustar as principais informações da empresa.',
        target: '[data-tour="settings-company"]',
        placement: 'bottom',
      }),
      step({
        id: 'settings-profile',
        order: 2,
        title: 'Perfil do usuário',
        description:
          'As configurações de perfil ajudam a manter seus dados pessoais e preferências alinhados.',
        target: '[data-tour="settings-profile"]',
        placement: 'bottom',
      }),
      step({
        id: 'settings-users',
        order: 3,
        title: 'Usuários e acessos',
        description:
          'Aqui você acompanha usuários da empresa e gerencia permissões dentro da operação.',
        target: '[data-tour="settings-users"]',
        placement: 'bottom',
      }),
      step({
        id: 'settings-subscription',
        order: 4,
        title: 'Assinatura e plano',
        description:
          'Use esta seção para consultar e acompanhar informações relacionadas ao plano contratado.',
        target: '[data-tour="settings-subscription"]',
        placement: 'right',
      }),
      step({
        id: 'settings-preferences',
        order: 5,
        title: 'Preferências',
        description:
          'Ajuste preferências relevantes para o uso contínuo do sistema e da conta.',
        target: '[data-tour="settings-preferences"]',
        placement: 'top',
      }),
    ],
  }),
  superadmin: createTutorial({
    moduleKey: 'superadmin',
    title: 'Configurações › Empresa: cardápio e proprietárias',
    version: 4,
    steps: [
      step({
        id: 'superadmin-overview',
        order: 1,
        title: 'Cardápio para agências',
        description:
          'Aqui você define o acréscimo (%) aplicado aos preços quando uma agência pede pontos pelo link do cardápio para agências, e copia esse link para enviar.',
        target: '[data-tour="superadmin-overview"]',
        placement: 'bottom',
      }),
      step({
        id: 'superadmin-actions',
        order: 2,
        title: 'Salvar e copiar o link',
        description:
          'Depois de ajustar o acréscimo ou o horário de corte, clique em Salvar. O botão ao lado copia o link do cardápio para agências.',
        target: '[data-tour="superadmin-actions"]',
        placement: 'bottom',
      }),
      step({
        id: 'superadmin-sensitive-areas',
        order: 3,
        title: 'Empresas proprietárias',
        description:
          'Cadastre as empresas donas dos pontos (CPF/CNPJ válido é obrigatório). A estrela define qual empresa entra sozinha nos pontos novos; os pontos que já têm dono não mudam.',
        target: '[data-tour="superadmin-sensitive-areas"]',
        placement: 'right',
      }),
      step({
        id: 'superadmin-impact',
        order: 4,
        title: 'Horário de corte',
        description:
          'O horário de corte decide se o check-in conta como primeiro dia da campanha ou se ela começa a contar no dia seguinte.',
        target: '[data-tour="superadmin-impact"]',
        placement: 'top',
      }),
    ],
  }),
  'marketplace-inquiries': createTutorial({
    moduleKey: 'marketplace-inquiries',
    title: 'Solicitações do Marketplace',
    version: 1,
    steps: [
      step({
        id: 'inquiries-overview',
        order: 1,
        title: 'Pedidos dos anunciantes',
        description:
          'Aqui chegam os pedidos que anunciantes fazem pelos seus pontos publicados no Marketplace. Use Atualizar para ver os mais novos.',
        target: '[data-tour="inquiries-overview"]',
        placement: 'bottom',
      }),
      step({
        id: 'inquiries-filters',
        order: 2,
        title: 'Buscar e filtrar',
        description:
          'Procure por cliente, e-mail, ponto ou cidade e filtre pelo andamento (novo, em análise, contatado, convertido, recusado).',
        target: '[data-tour="inquiries-filters"]',
        placement: 'bottom',
      }),
      step({
        id: 'inquiries-list',
        order: 3,
        title: 'Lista de solicitações',
        description:
          'Cada linha mostra o ponto, quem pediu, o período e a situação. Clique numa solicitação para abrir os detalhes ao lado.',
        target: '[data-tour="inquiries-list"]',
        placement: 'right',
      }),
      step({
        id: 'inquiries-details',
        order: 4,
        title: 'Detalhes do pedido',
        description:
          'Veja período, tipo de campanha, contato do anunciante e as observações que ele deixou.',
        target: '[data-tour="inquiries-details"]',
        placement: 'left',
      }),
      step({
        id: 'inquiries-actions',
        order: 5,
        title: 'Atender e converter',
        description:
          'Abra a conversa, marque o andamento e, quando fechar negócio, clique em Converter em proposta: o cliente e a proposta em rascunho são criados para você revisar.',
        target: '[data-tour="inquiries-actions"]',
        placement: 'left',
      }),
    ],
  }),
  'marketplace-management': createTutorial({
    moduleKey: 'marketplace-management',
    title: 'Gestão do Marketplace',
    version: 1,
    steps: [
      step({
        id: 'mm-overview',
        order: 1,
        title: 'Seus pontos no Marketplace',
        description:
          'Esta página controla o que aparece publicamente no Marketplace da OneMedia: quais pontos, com quais textos e em que ordem.',
        target: '[data-tour="mm-overview"]',
        placement: 'bottom',
      }),
      step({
        id: 'mm-tabs',
        order: 2,
        title: 'Pontos e denúncias',
        description:
          'Alterne entre os pontos publicáveis e as denúncias recebidas. Use a busca para achar um ponto pelo nome.',
        target: '[data-tour="mm-tabs"]',
        placement: 'bottom',
      }),
      step({
        id: 'mm-points',
        order: 3,
        title: 'Escolha um ponto',
        description:
          'Cada cartão mostra se o ponto está em rascunho ou publicado e se está pronto ou com pendências. Clique para editar.',
        target: '[data-tour="mm-points"]',
        placement: 'right',
      }),
      step({
        id: 'mm-editor',
        order: 4,
        title: 'Pendências e textos públicos',
        description:
          'Se faltar algo (coordenadas, face ativa, preço, foto, descrição), clique no item ou em "Resolver tudo passo a passo": um guia leva você a cada dado e confere depois que você salvar.',
        target: '[data-tour="mm-editor"]',
        placement: 'left',
      }),
      step({
        id: 'mm-status',
        order: 5,
        title: 'Publicar',
        description:
          'Com tudo preenchido, mude o status para Publicado e salve. A prioridade define a ordem nos destaques (maior aparece antes).',
        target: '[data-tour="mm-status"]',
        placement: 'top',
      }),
    ],
  }),
  assistant: createTutorial({
    moduleKey: 'assistant',
    title: 'Assistente OneMedia',
    version: 1,
    steps: [
      step({
        id: 'assistant-header',
        order: 1,
        title: 'Seu assistente',
        description:
          'O assistente conhece os dados da sua empresa e a tela em que você está. Ele responde dúvidas, faz resumos e executa tarefas por você.',
        target: '[data-tour="assistant-header"]',
        placement: 'left',
      }),
      step({
        id: 'assistant-messages',
        order: 2,
        title: 'O que dá para pedir',
        description:
          'Exemplos: "quais faturas estão vencidas?", "monte uma proposta para a Padaria com 3 outdoors em janeiro", "quais pontos estão livres em março?", "resuma as campanhas desta semana". As respostas e os cartões aparecem aqui.',
        target: '[data-tour="assistant-messages"]',
        placement: 'left',
      }),
      step({
        id: 'assistant-composer',
        order: 3,
        title: 'Escreva ou fale',
        description:
          'Digite o pedido e aperte Enter (Shift+Enter quebra a linha). Quanto mais detalhe (cliente, pontos, datas), melhor o resultado.',
        target: '[data-tour="assistant-composer"]',
        placement: 'top',
      }),
      step({
        id: 'assistant-tools',
        order: 4,
        title: 'Anexo, voz e nova conversa',
        description:
          'O clipe anexa arquivos (planilha de pontos, PDF de PI, fotos). O microfone dita o pedido por voz. "Nova" começa uma conversa do zero.',
        target: '[data-tour="assistant-tools"]',
        placement: 'top',
      }),
      step({
        id: 'assistant-confirm',
        order: 5,
        title: 'Nada muda sem você confirmar',
        description:
          'Consultas são feitas na hora. Tudo que cria ou altera dados (proposta, cliente, reserva) aparece primeiro para você revisar e confirmar. Para rever este passo a passo, clique no "?" no topo do chat.',
        target: '[data-tour="assistant-confirm"]',
        placement: 'top',
      }),
    ],
  }),
  'proposals-create-flow': createTutorial({
    moduleKey: 'proposals-create-flow',
    scopeModuleKey: 'proposals',
    title: 'Criação de proposta',
    version: 3,
    steps: [
      step({
        id: 'proposal-flow-overview',
        order: 1,
        title: 'Fluxo rápido da proposta',
        description:
          'Este mini tutorial acompanha a criação da proposta em duas etapas: primeiro os dados gerais; depois os itens, revisão e envio.',
        target: '[data-tour="proposal-wizard-header"]',
        placement: 'bottom',
      }),
      step({
        id: 'proposal-flow-client',
        order: 2,
        title: 'Comece pelo cliente',
        description:
          'Selecione o cliente e preencha as informações gerais da proposta. Esses dados definem a base comercial e financeira do restante do fluxo.',
        target: '[data-tour="proposal-flow-client"]',
        placement: 'bottom',
      }),
      step({
        id: 'proposal-flow-next',
        order: 3,
        title: 'Avance para os itens',
        description:
          'Quando os dados obrigatórios estiverem prontos, use a área do rodapé para avançar para a etapa de itens.',
        target: '[data-tour="proposal-flow-step1-actions"]',
        placement: 'top',
      }),
      step({
        id: 'proposal-flow-add-media',
        order: 4,
        title: 'Adicione mídias do inventário',
        description:
          'Inclua faces e unidades do inventário para compor a proposta com disponibilidade, período e valores calculados.',
        target: '[data-tour="proposal-flow-add-media"]',
        placement: 'bottom',
      }),
      step({
        id: 'proposal-flow-add-product',
        order: 5,
        title: 'Some produtos e serviços',
        description:
          'Use produtos e serviços para complementar a proposta com itens adicionais de produção, instalação, logística ou apoio.',
        target: '[data-tour="proposal-flow-add-product"]',
        placement: 'bottom',
      }),
      step({
        id: 'proposal-flow-submit',
        order: 6,
        title: 'Revise e envie',
        description:
          'No rodapé, você pode salvar como rascunho ou enviar a proposta quando os itens, valores e condições estiverem revisados.',
        target: '[data-tour="proposal-flow-submit"]',
        placement: 'top',
      }),
    ],
  }),
  'mediamap-move-flow': createTutorial({
    moduleKey: 'mediamap-move-flow',
    scopeModuleKey: 'mediamap',
    title: 'Mover ponto no mapa',
    version: 4,
    steps: [
      step({
        id: 'mediamap-move-start',
        order: 1,
        title: 'Modo mover ativado',
        description:
          'Ao entrar nesse modo, o ponto fica pronto para reposicionamento sem sair do mapa.',
        target: '[data-tour="mediamap-move-active"]',
        placement: 'top',
      }),
      step({
        id: 'mediamap-move-pick',
        order: 2,
        title: 'Escolha a nova posição',
        description:
          'Clique no mapa ou arraste o pin azul para ajustar a localização exata do ponto.',
        target: '[data-tour="mediamap-navigation"]',
        placement: 'bottom',
      }),
      step({
        id: 'mediamap-move-confirm',
        order: 3,
        title: 'Confirme a alteração',
        description:
          'Depois de revisar a posição, confirme para salvar as novas coordenadas e atualizar o endereço automaticamente quando possível.',
        target: '[data-tour="mediamap-move-confirm"]',
        placement: 'top',
      }),
      step({
        id: 'mediamap-move-cancel',
        order: 4,
        title: 'Ou cancele sem salvar',
        description:
          'Se precisar desistir ou ajustar depois, cancele o modo mover sem alterar o cadastro atual.',
        target: '[data-tour="mediamap-move-cancel"]',
        placement: 'top',
      }),
    ],
  }),
  'mediamap-create-flow': createTutorial({
    moduleKey: 'mediamap-create-flow',
    scopeModuleKey: 'mediamap',
    title: 'Criar ponto pelo mapa',
    version: 4,
    steps: [
      step({
        id: 'mediamap-create-overview',
        order: 1,
        title: 'Criação a partir do mapa',
        description:
          'Este fluxo começa pela posição escolhida no mapa e já pré-preenche latitude e longitude do novo ponto.',
        target: '[data-tour="mediamap-create-dialog"]',
        placement: 'bottom',
      }),
      step({
        id: 'mediamap-create-preview',
        order: 2,
        title: 'Confira endereço e coordenadas',
        description:
          'Revise a prévia de coordenadas e endereço antes de seguir para o cadastro completo do ponto.',
        target: '[data-tour="mediamap-create-preview"]',
        placement: 'bottom',
      }),
      step({
        id: 'mediamap-create-confirm',
        order: 3,
        title: 'Continue para o formulário',
        description:
          'Ao confirmar, o sistema abre o formulário de inventário já preenchido com a localização escolhida.',
        target: '[data-tour="mediamap-create-confirm"]',
        placement: 'top',
      }),
    ],
  }),
  'campaigns-create-flow': createTutorial({
    moduleKey: 'campaigns-create-flow',
    scopeModuleKey: 'campaigns',
    title: 'Fluxo de criação da campanha',
    version: 1,
    steps: [
      step({
        id: 'campaigns-create-source',
        order: 1,
        title: 'A campanha nasce da proposta aprovada',
        description:
          'Neste sistema, a campanha não é criada manualmente aqui: ela surge quando a proposta é aprovada e entra em execução.',
        target: '[data-tour="campaigns-create"]',
        placement: 'bottom',
      }),
      step({
        id: 'campaigns-create-status',
        order: 2,
        title: 'Entenda o ciclo operacional',
        description:
          'Depois da aprovação, a campanha evolui pelos status de instalação, veiculação e encerramento conforme a operação avança.',
        target: '[data-tour="campaigns-reports"]',
        placement: 'bottom',
      }),
      step({
        id: 'campaigns-create-destination',
        order: 3,
        title: 'Onde acompanhar a campanha criada',
        description:
          'As campanhas geradas aparecem nas listas deste módulo para acompanhamento, check-in, faturamento e relatórios.',
        target: '[data-tour="campaigns-create-destination"]',
        placement: 'bottom',
      }),
    ],
  }),
  'reservations-conflicts-flow': createTutorial({
    moduleKey: 'reservations-conflicts-flow',
    scopeModuleKey: 'reservations',
    title: 'Leitura de conflitos em reservas',
    version: 2,
    steps: [
      step({
        id: 'reservations-conflicts-overview',
        order: 1,
        title: 'Comece pelo dia selecionado',
        description:
          'Escolha um dia no calendário para concentrar a análise do período e verificar tudo o que cai naquela data.',
        target: '[data-tour="reservations-conflicts-heading"]',
        placement: 'left',
      }),
      step({
        id: 'reservations-conflicts-filter',
        order: 2,
        title: 'Refine a leitura',
        description:
          'Use a busca para localizar rapidamente ponto, cliente, proposta ou campanha envolvidos na disputa de agenda.',
        target: '[data-tour="reservations-filters"]',
        placement: 'bottom',
      }),
      step({
        id: 'reservations-conflicts-list',
        order: 3,
        title: 'Analise os itens em conflito',
        description:
          'A lista reúne as reservas que tocam o dia selecionado. Abra cada cartão para entender status, cliente e valores.',
        target: '[data-tour="reservations-conflicts"]',
        placement: 'left',
      }),
    ],
  }),

  'inventory-create-point-flow': createTutorial({
    moduleKey: 'inventory-create-point-flow',
    scopeModuleKey: 'inventory',
    title: 'Cadastro de ponto no Inventário',
    version: 3,
    steps: [
      step({
        id: 'inventory-point-create-overview',
        order: 1,
        title: 'Comece pelo tipo de ponto',
        description:
          'Este formulário cria um novo ponto de mídia e o cadastro-base dele. Depois de salvar, você cria as faces (ou as telas, se o ponto for DOOH).',
        target: '[data-tour="inventory-point-dialog"]',
        placement: 'bottom',
      }),
      step({
        id: 'inventory-point-create-type',
        order: 2,
        title: 'Tipo do ponto',
        description:
          'OOH é a mídia estática (outdoor, front-light, empena). A opção DOOH, para telas digitais, só aparece para quem tem o plano DOOH ou o Completo. Sem ele, o ponto é cadastrado como OOH.',
        target: '[data-tour="inventory-point-type"]',
        placement: 'bottom',
      }),
      step({
        id: 'inventory-point-create-basic',
        order: 3,
        title: 'Preencha os dados básicos e os uploads',
        description:
          'Nome, subcategoria, imagens e vídeos ajudam a identificar o ponto e a montar a apresentação comercial com mais contexto visual.',
        target: '[data-tour="inventory-point-basic"]',
        placement: 'bottom',
      }),
      step({
        id: 'inventory-point-create-location',
        order: 4,
        title: 'Cidade, UF e endereço',
        description:
          'Preencha a UF antes da cidade e, se necessário, use o botão de adicionar para cadastrar uma nova cidade. O endereço também pode ser enriquecido automaticamente a partir das coordenadas.',
        target: '[data-tour="inventory-point-location"]',
        placement: 'top',
      }),
      step({
        id: 'inventory-point-create-map',
        order: 5,
        title: 'Crie pelo mapa ou mova o pin',
        description:
          'Você pode posicionar o ponto clicando no mapa ou arrastando o pin. Isso ajuda a definir a localização correta já dentro do cadastro do inventário.',
        target: '[data-tour="inventory-point-map"]',
        placement: 'top',
      }),
      step({
        id: 'inventory-point-create-coordinates',
        order: 6,
        title: 'Use latitude e longitude para preencher o endereço',
        description:
          'Ao informar coordenadas válidas, use a busca por latitude e longitude para preencher CEP, rua, bairro, cidade, estado e país automaticamente quando possível.',
        target: '[data-tour="inventory-point-coordinates"]',
        placement: 'top',
      }),
      step({
        id: 'inventory-point-create-financial',
        order: 7,
        title: 'Vincule informações financeiras e custos',
        description:
          'Aqui você pode registrar custos de produção e criar ou sincronizar uma transação ligada ao ponto, incluindo categoria, recorrência e vencimento.',
        target: '[data-tour="inventory-point-financial"]',
        placement: 'top',
      }),
      step({
        id: 'inventory-point-create-visibility',
        order: 8,
        title: 'Revise visibilidade e salve',
        description:
          'Defina se o ponto aparece no Mídia Kit público, confira o armazenamento do plano e salve o cadastro para depois criar as faces ou telas comercializáveis.',
        target: '[data-tour="inventory-point-visibility"]',
        placement: 'top',
      }),
    ],
  }),
  'clients-create-flow': createTutorial({
    moduleKey: 'clients-create-flow',
    scopeModuleKey: 'clients',
    title: 'Cadastro de cliente',
    version: 2,
    steps: [
      step({
        id: 'clients-create-overview',
        order: 1,
        title: 'Estruture o cadastro do cliente',
        description:
          'Este formulário reúne contato, empresa, status comercial, endereço e observações para sustentar os fluxos de propostas, campanhas e relacionamento.',
        target: '[data-tour="clients-create-dialog"]',
        placement: 'bottom',
      }),
      step({
        id: 'clients-create-contact',
        order: 2,
        title: 'Comece pelo contato principal',
        description:
          'Informe o nome da pessoa, e-mail, telefone e cargo para manter a comunicação comercial organizada desde o primeiro registro.',
        target: '[data-tour="clients-create-contact"]',
        placement: 'bottom',
      }),
      step({
        id: 'clients-create-company',
        order: 3,
        title: 'Empresa e consulta por CNPJ',
        description:
          'Ao preencher um CNPJ válido, a plataforma pode consultar e preencher automaticamente dados da empresa e parte do endereço.',
        target: '[data-tour="clients-create-company"]',
        placement: 'bottom',
      }),
      step({
        id: 'clients-create-management',
        order: 4,
        title: 'Status, origem e responsável',
        description:
          'Use esta seção para indicar o estágio comercial do cliente, a origem do lead e o responsável interno pelo relacionamento.',
        target: '[data-tour="clients-create-management"]',
        placement: 'bottom',
      }),
      step({
        id: 'clients-create-address',
        order: 5,
        title: 'Revise o endereço',
        description:
          'Confira CEP, rua, bairro, cidade, estado e país. Quando o CNPJ trouxer dados válidos, essa área tende a vir pré-preenchida.',
        target: '[data-tour="clients-create-address"]',
        placement: 'top',
      }),
      step({
        id: 'clients-create-save',
        order: 6,
        title: 'Finalize com observações e salvamento',
        description:
          'Use observações internas para registrar contexto importante e salve o cliente para utilizá-lo nos fluxos comerciais da plataforma.',
        target: '[data-tour="clients-create-save"]',
        placement: 'top',
      }),
    ],
  }),
  'products-create-flow': createTutorial({
    moduleKey: 'products-create-flow',
    scopeModuleKey: 'products',
    title: 'Cadastro de produto ou serviço',
    version: 2,
    steps: [
      step({
        id: 'products-create-overview',
        order: 1,
        title: 'Cadastre um item comercial',
        description:
          'Aqui você define um produto ou serviço que pode ser vendido sozinho ou complementar propostas com itens adicionais.',
        target: '[data-tour="products-create-dialog"]',
        placement: 'bottom',
      }),
      step({
        id: 'products-create-identity',
        order: 2,
        title: 'Defina tipo, nome e categoria',
        description:
          'Escolha se o item é produto ou serviço e preencha um nome claro com a categoria que ajuda a localizar e organizar o catálogo.',
        target: '[data-tour="products-create-identity"]',
        placement: 'bottom',
      }),
      step({
        id: 'products-create-description',
        order: 3,
        title: 'Explique o item',
        description:
          'Use a descrição para registrar detalhes importantes de entrega, escopo, composição ou aplicação comercial do item.',
        target: '[data-tour="products-create-description"]',
        placement: 'bottom',
      }),
      step({
        id: 'products-create-pricing',
        order: 4,
        title: 'Configure a precificação',
        description:
          'Defina o tipo de preço e o valor base para que o item entre nas propostas com a lógica comercial correta.',
        target: '[data-tour="products-create-pricing"]',
        placement: 'bottom',
      }),
      step({
        id: 'products-create-additional',
        order: 5,
        title: 'Marque como adicional quando fizer sentido',
        description:
          'Itens adicionais podem ser incluídos nas propostas para complementar produção, instalação, logística ou outros serviços relacionados.',
        target: '[data-tour="products-create-additional"]',
        placement: 'top',
      }),
    ],
  }),
  'financial-transaction-flow': createTutorial({
    moduleKey: 'financial-transaction-flow',
    scopeModuleKey: 'financial',
    title: 'Cadastro de transação financeira',
    version: 2,
    steps: [
      step({
        id: 'financial-transaction-overview',
        order: 1,
        title: 'Registre uma nova transação',
        description:
          'Este formulário cria receitas, despesas, impostos, transferências e outros lançamentos que alimentam o fluxo de caixa.',
        target: '[data-tour="financial-transaction-dialog"]',
        placement: 'bottom',
      }),
      step({
        id: 'financial-transaction-basics',
        order: 2,
        title: 'Tipo, data e valor',
        description:
          'Comece definindo o tipo da transação, a data base e o valor. Esses campos controlam a classificação principal do lançamento.',
        target: '[data-tour="financial-transaction-basics"]',
        placement: 'bottom',
      }),
      step({
        id: 'financial-transaction-recurring',
        order: 3,
        title: 'Use recorrência quando a despesa se repetir',
        description:
          'Ative a recorrência mensal para despesas ou receitas fixas e, se quiser, defina até quando a repetição deve acontecer.',
        target: '[data-tour="financial-transaction-recurring"]',
        placement: 'bottom',
      }),
      step({
        id: 'financial-transaction-details',
        order: 4,
        title: 'Descrição e parceiro',
        description:
          'Descreva o lançamento e registre o parceiro envolvido, como cliente, fornecedor, locador ou outro contato relevante.',
        target: '[data-tour="financial-transaction-details"]',
        placement: 'bottom',
      }),
      step({
        id: 'financial-transaction-classification',
        order: 5,
        title: 'Categoria, tags e organização',
        description:
          'Crie categorias quando necessário e use tags para facilitar filtros, relatórios e agrupamentos futuros.',
        target: '[data-tour="financial-transaction-classification"]',
        placement: 'bottom',
      }),
      step({
        id: 'financial-transaction-payment',
        order: 6,
        title: 'Pagamento e status',
        description:
          'Defina tipo e modo de pagamento e marque se já foi pago. Em recorrências, o status de pago fica controlado pelo próprio ciclo.',
        target: '[data-tour="financial-transaction-payment"]',
        placement: 'bottom',
      }),
      step({
        id: 'financial-transaction-media-links',
        order: 7,
        title: 'Vincule um ou mais pontos de mídia',
        description:
          'Para custos como energia, aluguel ou taxa DER, você pode vincular um ou vários pontos, cada um com seu vencimento específico.',
        target: '[data-tour="financial-transaction-media-links"]',
        placement: 'top',
      }),
    ],
  }),
  'promotions-create-flow': createTutorial({
    moduleKey: 'promotions-create-flow',
    scopeModuleKey: 'promotions',
    title: 'Criação de promoção',
    version: 2,
    steps: [
      step({
        id: 'promotions-create-overview',
        order: 1,
        title: 'Cadastre uma promoção comercial',
        description:
          'Neste fluxo você cria descontos por ponto inteiro ou por faces específicas, com período opcional e reflexo no comercial.',
        target: '[data-tour="promotions-create-dialog"]',
        placement: 'bottom',
      }),
      step({
        id: 'promotions-create-scope',
        order: 2,
        title: 'Escolha onde o desconto será aplicado',
        description:
          'Você pode aplicar o desconto ao ponto inteiro ou restringir para faces específicas. Primeiro selecione o ponto e depois refine o alvo.',
        target: '[data-tour="promotions-create-scope"]',
        placement: 'bottom',
      }),
      step({
        id: 'promotions-create-units',
        order: 3,
        title: 'Selecione as faces quando necessário',
        description:
          'Ao escolher o modo por faces, esta área lista as unidades do ponto para você marcar apenas as que entram na promoção.',
        target: '[data-tour="promotions-create-scope"]',
        placement: 'bottom',
      }),
      step({
        id: 'promotions-create-discount',
        order: 4,
        title: 'Defina tipo, valor e período',
        description:
          'Informe se o desconto é percentual ou valor fixo e use início e fim para limitar a validade da promoção quando necessário.',
        target: '[data-tour="promotions-create-discount"]',
        placement: 'bottom',
      }),
      step({
        id: 'promotions-create-visibility',
        order: 5,
        title: 'Controle onde a promoção aparece',
        description:
          'Você decide se a promoção aparece no Mídia Kit e também no fluxo de criação de propostas fora do Mídia Kit.',
        target: '[data-tour="promotions-create-visibility"]',
        placement: 'top',
      }),
      step({
        id: 'promotions-create-save',
        order: 6,
        title: 'Salve e atualize a oferta comercial',
        description:
          'Depois de salvar, a promoção passa a impactar os pontos ou faces escolhidos conforme as regras e o período configurados.',
        target: '[data-tour="promotions-create-save"]',
        placement: 'top',
      }),
    ],
  }),
};

// Tutoriais ativos nesta versão da plataforma.
const activeTutorialModuleKeys = new Set<TutorialModuleKey>([
  'home',
  'dashboard',
  'inventory',
  'mediamap',
  'clients',
  'products',
  'proposals',
  'campaigns',
  'reservations',
  'financial',
  'messages',
  'mediakit',
  'promotions',
  'activities',
  'settings',
  'superadmin',
  'marketplace-inquiries',
  'marketplace-management',
  'assistant',
  'proposals-create-flow',
  'mediamap-move-flow',
  'mediamap-create-flow',
  'campaigns-create-flow',
  'reservations-conflicts-flow',
  'inventory-create-point-flow',
  'clients-create-flow',
  'products-create-flow',
  'financial-transaction-flow',
  'promotions-create-flow',
]);

export function listTutorialDefinitions(): TutorialDefinition[] {
  return Object.values(tutorialDefinitions).filter((definition) =>
    activeTutorialModuleKeys.has(definition.moduleKey),
  );
}

export function getTutorialDefinition(moduleKey: string | null | undefined): TutorialDefinition | null {
  if (!moduleKey) return null;

  const normalizedModuleKey = moduleKey as TutorialModuleKey;
  if (!activeTutorialModuleKeys.has(normalizedModuleKey)) return null;

  return tutorialDefinitions[normalizedModuleKey] ?? null;
}

export function hasTutorialDefinition(moduleKey: string | null | undefined): boolean {
  return Boolean(getTutorialDefinition(moduleKey));
}

export function buildTutorialSession(
  moduleKey: string | null | undefined,
  options?: Pick<TutorialSession, 'onClose' | 'onComplete'>,
): TutorialSession | null {
  const definition = getTutorialDefinition(moduleKey);
  if (!definition) return null;

  return {
    ...definition,
    onClose: options?.onClose,
    onComplete: options?.onComplete,
  };
}
