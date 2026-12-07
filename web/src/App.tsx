import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'motion/react'
import { useState } from 'react'
import { Route, Routes } from 'react-router'
import { DoisFatores } from './acesso/DoisFatores'
import { DefinirSenha, Login, NaoEncontrada, PrimeiroAcesso, Raiz, TrocarSenha } from './acesso/Acesso'
import { Conta } from './acesso/Conta'
import { Gerir } from './administracao/cadastros/Gerir'
import { AplicaAparencia } from './aparencia'
import { Aparencia } from './administracao/aparencia/Aparencia'
import { Cadastros } from './administracao/cadastros/Cadastros'
import { PaginaDoFluxo } from './administracao/fluxos/PaginaDoFluxo'
import { Matriculas } from './administracao/cadastros/Matriculas'
import { Integracoes } from './administracao/integracoes/Integracoes'
import { Tipos } from './administracao/cadastros/Tipos'
import { Usuarios } from './administracao/cadastros/Usuarios'
import { Assistente } from './assistente/Assistente'
import { Autenticado } from './Autenticado'
import { ChamadoDetalhe } from './chamados/ChamadoDetalhe'
import { Fila, Solicitacoes, TodosOsChamados } from './chamados/Chamados'
import { Artigos } from './conhecimento/Artigos'
import { Documentos } from './conhecimento/Documentos'
import { Indicadores } from './indicadores/Indicadores'
import { Auditoria } from './plataforma/Auditoria'
import { DefinirSenhaDaPlataforma } from './plataforma/DefinirSenha'
import { DetalheDaInstituicao } from './plataforma/Detalhe'
import { Instituicoes } from './plataforma/Instituicoes'
import { Plataforma } from './plataforma/Plataforma'
import { Toaster } from './ui/sonner'
import { ThemeProvider } from './ui/theme-provider'

function novoCliente() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, refetchOnWindowFocus: false, networkMode: 'always' },
      mutations: { networkMode: 'always' },
    },
  })
}

export function App() {
  const [cliente] = useState(novoCliente)
  return (
    <QueryClientProvider client={cliente}>
      <ThemeProvider defaultTheme="system" storageKey="esclari-tema">
        <MotionConfig reducedMotion="user">
          <Rotas />
          <Toaster containerAriaLabel="Notificações" offset={{ bottom: 'calc(var(--base-ocupada, 0px) + 24px)' }} mobileOffset={{ bottom: 'calc(var(--base-ocupada, 0px) + 16px)' }} />
        </MotionConfig>
      </ThemeProvider>
    </QueryClientProvider>
  )
}

function Rotas() {
  return (
    <>
      <AplicaAparencia />
      <Routes>
        <Route path="/" element={<Raiz />} />
        <Route path="plataforma/definir-senha" element={<DefinirSenhaDaPlataforma />} />
        <Route path="plataforma" element={<Plataforma />}>
          <Route path="instituicoes" element={<Instituicoes />} />
          <Route path="instituicoes/:slug" element={<DetalheDaInstituicao />} />
          <Route path="auditoria" element={<Auditoria />} />
        </Route>
        <Route path="/:slug">
          <Route index element={<Login />} />
          <Route path="primeiro-acesso" element={<PrimeiroAcesso />} />
          <Route path="definir-senha" element={<DefinirSenha />} />
          <Route element={<Autenticado />}>
            <Route path="trocar-senha" element={<TrocarSenha />} />
            <Route path="verificacao" element={<DoisFatores />} />
            <Route path="assistente" element={<Assistente />} />
            <Route path="conta" element={<Conta />} />
            <Route path="gerir" element={<Gerir />} />
            <Route path="solicitacoes" element={<Solicitacoes />} />
            <Route path="chamados" element={<TodosOsChamados />} />
            <Route path="chamados/:numero" element={<ChamadoDetalhe />} />
            <Route path="fila" element={<Fila />} />
            <Route path="artigos" element={<Artigos />} />
            <Route path="documentos" element={<Documentos />} />
            <Route path="indicadores" element={<Indicadores />} />
            <Route path="usuarios" element={<Usuarios />} />
            <Route path="tipos" element={<Tipos />} />
            <Route path="matriculas" element={<Matriculas />} />
            <Route path="cadastros" element={<Cadastros />} />
            <Route path="cadastros/fluxos/:id" element={<PaginaDoFluxo />} />
            <Route path="aparencia" element={<Aparencia />} />
            <Route path="integracoes" element={<Integracoes />} />
          </Route>
          <Route path="*" element={<NaoEncontrada />} />
        </Route>
      </Routes>
    </>
  )
}
