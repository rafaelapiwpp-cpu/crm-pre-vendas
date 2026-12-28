/* Mensagens, cadência e roteiro de partida. Ela troca tudo na tela Mensagens; o botão "Usar as mensagens de exemplo" grava estes. */
export function padroes() {
  const M = (id, nome, tipo, ...variantes) => ({ id, nome, tipo, variantes, arquivo: '', ativo: true });
  const I = (id, nome, etapa, temperatura, sinais, ...variantes) => ({ id, nome, etapa, temperatura, sinais, variantes });
  const ord = a => a.map((x, ordem) => ({ ...x, ordem }));
  return {
    modelos: ord([
      M('abertura', 'Abertura', 'abertura', '{Oi|Olá}, {{nome}}! {Tudo bem|Como vai}? Aqui é {{eu}}, da {{agencia}}. Vi que você se interessou em trazer mais clientes para {{empresa|o seu negócio}}. Posso te fazer duas perguntas rápidas para entender se conseguimos ajudar?', '{Oi|Olá}, {{nome}}! Sou {{eu}}, da {{agencia}}. Me conta uma coisa: hoje, de onde vem a maior parte dos clientes de {{empresa|vocês}}?'),
      M('follow1', 'Follow-up 1', 'followup1', '{Oi|Olá}, {{nome}}! Passando para saber se você viu a minha mensagem. {Faz sentido|Podemos} conversar rapidinho sobre {{empresa|o seu negócio}}?', '{{nome}}, sei que a rotina é corrida. Se preferir, me responde só com um "sim" que eu explico em um áudio curto como funciona.'),
      M('follow2', 'Follow-up 2', 'followup2', '{Oi|Olá}, {{nome}}! Atrair mais clientes ainda é uma prioridade para {{empresa|vocês}} agora ou ficou para outro momento?'),
      M('follow3', 'Follow-up 3 (último)', 'followup3', '{{nome}}, para não te incomodar, esta é a minha última mensagem por aqui. Se quiser retomar, é só me chamar. {Sucesso|Bons negócios} por aí!'),
      M('convite', 'Convite para a call', 'convite', '{{nome}}, pelo que você me contou, acho que vale uma conversa rápida com o nosso especialista. Qual período fica melhor para você, manhã ou tarde?'),
      M('confirmacao', 'Confirmação da call', 'confirmacao', 'Combinado, {{nome}}! Sua conversa com {{closer}} ficou marcada para {{data_call}}, às {{hora_call}}. Pode confirmar por aqui, por favor?'),
      M('vespera', 'Lembrete na véspera', 'lembrete_vespera', 'Oi, {{nome}}! Lembrando da nossa conversa em {{data_call}}, às {{hora_call}}, com {{closer}}. Está confirmado?'),
      M('duashoras', 'Lembrete 2 horas antes', 'lembrete_2h', '{{nome}}, daqui a pouco, às {{hora_call}}, é a sua conversa com {{closer}}. Até já!'),
      M('reativa', 'Retomar conversa', 'reativacao', '{Oi|Olá}, {{nome}}! Retomando a nossa conversa: conseguiu pensar no que falamos sobre {{empresa|o seu negócio}}?'),
    ]),
    cadencias: [{ id: 'padrao', nome: 'Cadência padrão', passos: [{ dia: 0, hora: '09:30', modelo: 'abertura' }, { dia: 1, hora: '10:30', modelo: 'follow1' }, { dia: 3, hora: '14:30', modelo: 'follow2' }, { dia: 7, hora: '10:00', modelo: 'follow3' }] }],
    intencoes: ord([
      I('saber', 'Quer saber mais', 'qualificando', 'morno', ['quero saber', 'como funciona', 'me explica', 'tenho interesse', 'pode falar', 'pode sim'], 'Que bom, {{nome}}! Para eu te orientar certo: hoje vocês já investem em anúncios ou os clientes chegam mais por indicação?'),
      I('preco', 'Pediu preço', 'qualificando', 'quente', ['preço', 'quanto custa', 'valor', 'quanto fica', 'orçamento'], 'Entendo, {{nome}}! O investimento depende do que {{empresa|o seu negócio}} precisa. Posso te fazer duas perguntas rápidas para o nosso especialista te passar algo certo?'),
      I('agencia', 'Já tem agência', 'qualificando', 'morno', ['já tenho agência', 'tenho uma agência', 'já trabalho com', 'temos agência'], 'Ótimo, {{nome}}, sinal de que você já valoriza isso. O que você gostaria que estivesse melhor no resultado de hoje?'),
      I('semtempo', 'Sem tempo agora', 'respondeu', 'morno', ['sem tempo', 'agora não', 'ocupad', 'correria', 'mais tarde'], 'Sem problema, {{nome}}! Qual o melhor dia e horário para eu te chamar de novo?'),
      I('naosou', 'Não é o responsável', 'respondeu', 'frio', ['não sou o responsável', 'não sou eu', 'falar com', 'meu sócio', 'meu chefe'], 'Obrigada por avisar, {{nome}}! Você pode me passar o contato de quem cuida dessa parte?'),
      I('marcar', 'Quer marcar a conversa', 'qualificado', 'quente', ['vamos marcar', 'pode marcar', 'quero marcar', 'agendar', 'que horas'], 'Perfeito, {{nome}}! Qual período fica melhor para você, manhã ou tarde?'),
      I('seminteresse', 'Sem interesse', 'perdido', 'frio', ['sem interesse', 'não tenho interesse', 'não preciso', 'não faz sentido'], 'Entendi, {{nome}}. Obrigada pela sinceridade! Se um dia fizer sentido, é só me chamar.'),
      I('sair', 'Pediu para sair', 'naocontatar', 'frio', []),
    ]),
    perguntas: ord([['p1', 'Hoje vocês já investem em anúncios?', 'Como os clientes chegam até vocês hoje?'], ['p2', 'Qual é o maior desafio para vender mais?', 'O que mais atrapalha o crescimento agora?'], ['p3', 'Quanto pretende investir por mês?', 'Já existe uma verba separada para marketing?'], ['p4', 'Quem decide sobre marketing aí?', 'Você decide sozinho(a) ou com mais alguém?'], ['p5', 'Para quando você precisa de resultado?', 'Existe alguma data ou meta importante?']].map(([id, texto, alt]) => ({ id, texto, alt }))),
  };
}
