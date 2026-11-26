import { test as base, type BrowserContext } from '@playwright/test'

export * from '@playwright/test'

const tutorialJaVisto = () => {
  const ler = Storage.prototype.getItem
  Storage.prototype.getItem = function (chave: string) {
    const valor = ler.call(this, chave)
    return valor === null && chave.startsWith('esclari-tutorial-') ? 'visto' : valor
  }
}

const semTutorial = async (contexto: BrowserContext) => {
  await contexto.addInitScript(tutorialJaVisto)
  return contexto
}

export const test = base.extend({
  browser: [
    async ({ browser }, use) => {
      const novo = browser.newContext.bind(browser)
      browser.newContext = async (opcoes) => semTutorial(await novo(opcoes))
      await use(browser)
    },
    { scope: 'worker' },
  ],
  context: async ({ context }, use) => {
    await use(await semTutorial(context))
  },
})
