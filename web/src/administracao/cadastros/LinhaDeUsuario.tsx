import { Confirmar } from '../../Confirmar'
import { Literal } from '../../Literal'
import { CelulaLargo, Detalhe, MenuAcoes, Principal } from '../../Tabela'
import { Badge } from '../../ui/badge'
import { DropdownMenuItem, DropdownMenuSeparator } from '../../ui/dropdown-menu'
import { TableCell, TableRow } from '../../ui/table'
import { cpfFormatado, type Usuario } from '../comum'

export const Colunas = [{ titulo: 'Nome' }, { titulo: 'CPF', largo: true }, { titulo: 'E-mail', largo: true }, { titulo: 'Tipo', largo: true }, { titulo: 'Situação' }, { titulo: '' }]

export function LinhaUsuario({ u, setores, editar, desativar, redefinir, pendente, propria }: { u: Usuario; setores: Map<number, string>; editar: () => void; desativar: () => void; redefinir: () => void; pendente: boolean; propria: boolean }) {
  const perfil = u.tipo.nome + (u.setores.length > 0 ? ` · ${u.setores.map((s) => setores.get(s)).join(', ')}` : '')
  return (
    <TableRow>
      <TableCell className={`font-medium ${Principal}`}>
        {u.nome}
        <Detalhe>
          <Literal>{cpfFormatado(u.cpf)}</Literal> · <Literal>{u.email}</Literal> · {perfil}
        </Detalhe>
      </TableCell>
      <CelulaLargo>
        <Literal>{cpfFormatado(u.cpf)}</Literal>
      </CelulaLargo>
      <CelulaLargo>
        <Literal>{u.email}</Literal>
      </CelulaLargo>
      <CelulaLargo>{perfil}</CelulaLargo>
      <TableCell data-celula="selo">{!u.ativo && <Badge variant="secondary">Desativado</Badge>}</TableCell>
      <TableCell data-celula="acoes" className="text-end">
        {u.ativo && (
          <MenuAcoes nome={u.nome} pendente={pendente}>
            <DropdownMenuItem onSelect={editar}>Editar</DropdownMenuItem>
            {u.doisFatores && <DropdownMenuItem onSelect={redefinir}>Redefinir verificação em 2 etapas</DropdownMenuItem>}
            {!propria && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={desativar}>
                  Desativar
                </DropdownMenuItem>
              </>
            )}
          </MenuAcoes>
        )}
      </TableCell>
    </TableRow>
  )
}

export function ConfirmarDesativacao({ usuario, fechar, confirmar }: { usuario?: Usuario; fechar: () => void; confirmar: () => void }) {
  return (
    <Confirmar aberto={!!usuario} fechar={fechar} titulo={`Desativar ${usuario?.nome}?`} botao="Desativar" destrutivo confirmar={confirmar}>
      A pessoa perde o acesso na próxima requisição. Conversas, chamados e histórico ficam guardados; os chamados em que ela era responsável voltam para a fila do setor.
    </Confirmar>
  )
}

export function ConfirmarRedefinicao({ usuario, fechar, confirmar }: { usuario?: Usuario; fechar: () => void; confirmar: () => void }) {
  return (
    <Confirmar aberto={!!usuario} fechar={fechar} titulo={`Redefinir a verificação em 2 etapas de ${usuario?.nome}?`} botao="Redefinir" destrutivo confirmar={confirmar}>
      O usuário vai entrar só com a senha até ativar de novo.
    </Confirmar>
  )
}
