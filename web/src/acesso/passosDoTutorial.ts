export type Passo = { alvo?: string; titulo: string; texto: string }
type ItemDeMenu = { caminho: string; rotulo: string }
type Contexto = { celular: boolean; emGerir: string[]; noAssistente: boolean }

export const VersaoDosPassos = 1
export const chaveDoTutorial = (usuarioId: number) => `esclari-tutorial-${VersaoDosPassos}-${usuarioId}`

const Textos: Record<string, string> = {
  assistente: 'Tire suas dúvidas aqui. O assistente responde com as orientações publicadas pela instituição.',
  solicitacoes: 'Acompanhe aqui os atendimentos que você abriu e responda quando a equipe pedir.',
  fila: 'Os chamados do seu setor chegam aqui. Abra um, toque em Assumir para ficar responsável e responda ao aluno; se não for com o seu setor, use Encaminhar.',
  chamados: 'Todos os chamados da instituição, com busca e filtros, para consulta.',
  indicadores: 'Os números do atendimento: quanto o assistente resolve, quanto chega e se a equipe responde no prazo.',
  artigos: 'A base de conhecimento: os artigos que o assistente usa como fonte para responder.',
  documentos: 'Os documentos em PDF da instituição, também usados como fonte pelo assistente.',
  usuarios: 'Cadastre as pessoas da equipe e defina o tipo de cada uma.',
  tipos: 'Os tipos de usuário e as funções que cada tipo libera.',
  matriculas: 'Importe as matrículas dos alunos por planilha CSV.',
  cadastros: 'Setores, categorias, cursos, respostas prontas e os fluxos que levam cada chamado ao setor certo.',
  aparencia: 'O nome, a cor e o logotipo da instituição no Esclari.',
  integracoes: 'A ligação com o Moodle e com outros sistemas.',
}

const DaConversa: Passo[] = [
  { alvo: 'mensagem', titulo: 'Escreva sua pergunta', texto: 'Escreva aqui e aperte Enter para enviar. Shift+Enter quebra a linha.' },
  { alvo: 'anexar', titulo: 'Anexar arquivo', texto: 'Envie uma foto ou um PDF de até 10 MB junto com a pergunta.' },
  { alvo: 'atendente', titulo: 'Falar com atendente', texto: 'A qualquer momento, peça para falar com uma pessoa da equipe.' },
  { alvo: 'nova-conversa', titulo: 'Nova conversa', texto: 'Comece outra conversa quando quiser. A atual não poderá ser retomada aqui.' },
]

export function passosDo(itens: ItemDeMenu[], { celular, emGerir, noAssistente }: Contexto): Passo[] {
  const doItem = ({ caminho, rotulo }: ItemDeMenu): Passo[] => {
    const naGerir = celular && emGerir.includes(caminho)
    const passo: Passo = { alvo: naGerir ? 'menu-gerir' : `menu-${caminho}`, titulo: rotulo, texto: `${naGerir ? 'Em Gerir: ' : ''}${Textos[caminho] ?? ''}` }
    return caminho === 'assistente' && noAssistente ? [passo, ...DaConversa] : [passo]
  }
  return [
    { titulo: 'Bem-vindo ao Esclari', texto: 'Vamos mostrar em poucos passos onde fica cada coisa. Use Próximo, ou as setas do teclado, para avançar.' },
    ...itens.flatMap(doItem),
    { alvo: celular ? 'menu-conta' : 'menu-usuario', titulo: 'Pronto', texto: 'Você pode rever este tutorial quando quiser em Conta › Tutorial.' },
  ]
}

export function jaViu(usuarioId: number): 'visto' | 'novo' | 'erro' {
  try {
    return localStorage.getItem(chaveDoTutorial(usuarioId)) === null ? 'novo' : 'visto'
  } catch {
    return 'erro'
  }
}

export function marcarComoVisto(usuarioId: number) {
  try {
    localStorage.setItem(chaveDoTutorial(usuarioId), 'visto')
  } catch {
    return
  }
}
