export type Passo = { alvo?: string; titulo: string; texto: string }
type ItemDeMenu = { caminho: string; rotulo: string }
type Contexto = { celular: boolean; emGerir: string[]; noAssistente: boolean }

export const VersaoDosPassos = 1
export const chaveDoTutorial = (usuarioId: number) => `esclari-tutorial-${VersaoDosPassos}-${usuarioId}`

const Textos: Record<string, string> = {
  assistente: 'Pergunte aqui. O assistente responde só com o que a instituição publicou.',
  solicitacoes: 'Veja o andamento dos seus atendimentos e responda quando a equipe pedir mais informações.',
  fila: 'Os chamados do seu setor chegam aqui. Abra um, toque em Assumir e responda; se não for seu, use Encaminhar.',
  chamados: 'Consulte todos os chamados da instituição, com busca e filtros.',
  indicadores: 'Acompanhe quanto o assistente resolve, quanto chega e se a equipe responde no prazo.',
  artigos: 'Mantenha aqui os artigos que o assistente usa como fonte das respostas.',
  documentos: 'Envie os PDFs da instituição que o assistente também usa como fonte.',
  usuarios: 'Cadastre a equipe e escolha o tipo de cada pessoa.',
  tipos: 'Veja os tipos de usuário e as funções que cada um libera.',
  matriculas: 'Importe as matrículas dos alunos por planilha CSV.',
  cadastros: 'Defina setores, categorias, cursos, respostas prontas e os fluxos que levam cada chamado ao setor certo.',
  aparencia: 'Ajuste nome, cor e logotipo da instituição no Esclari.',
  integracoes: 'Conecte o Moodle e outros sistemas.',
}

const DaConversa: Passo[] = [
  { alvo: 'mensagem', titulo: 'Escreva sua pergunta', texto: 'Digite aqui e aperte Enter para enviar. Shift+Enter pula uma linha.' },
  { alvo: 'anexar', titulo: 'Anexar arquivo', texto: 'Envie uma foto ou PDF de até 10 MB junto com a pergunta.' },
  { alvo: 'atendente', titulo: 'Falar com atendente', texto: 'Prefere uma pessoa? Peça a qualquer momento para falar com a equipe.' },
  { alvo: 'nova-conversa', titulo: 'Nova conversa', texto: 'Comece outra conversa quando quiser. A atual não poderá ser retomada aqui.' },
]

export function passosDo(itens: ItemDeMenu[], { celular, emGerir, noAssistente }: Contexto): Passo[] {
  const naGerir = (i: ItemDeMenu) => celular && emGerir.includes(i.caminho)
  const doItem = (item: ItemDeMenu): Passo[] => {
    const passo: Passo = { alvo: `menu-${item.caminho}`, titulo: item.rotulo, texto: Textos[item.caminho] ?? '' }
    return item.caminho === 'assistente' && noAssistente ? [passo, ...DaConversa] : [passo]
  }
  const dentroDeGerir = itens.filter(naGerir)
  const gerir: Passo[] = dentroDeGerir.length
    ? [{ alvo: 'menu-gerir', titulo: 'Gerir', texto: `Aqui ficam ${dentroDeGerir.map((i) => i.rotulo).join(', ')}.` }]
    : []
  const fora = itens.filter((i) => !naGerir(i)).flatMap(doItem)
  const passos: Passo[] = [...fora, ...gerir]
  return [
    { titulo: 'Bem-vindo ao Esclari', texto: 'Em {N} passos você vê onde fica cada coisa. Use Próximo ou as setas do teclado, e pule quando quiser.' },
    ...passos,
    { alvo: celular ? 'menu-conta' : 'menu-usuario', titulo: 'Pronto', texto: 'Para rever este tutorial, abra Conta › Tutorial.' },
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
