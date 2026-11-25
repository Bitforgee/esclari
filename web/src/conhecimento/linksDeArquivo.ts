const Dominios = ['drive.google.com', 'docs.google.com', 'dropbox.com', 'dropboxusercontent.com', 'onedrive.live.com', '1drv.ms', 'sharepoint.com', 'box.com', 'mega.nz', 'wetransfer.com', 'we.tl', 'icloud.com', 'scribd.com']
const Extensoes = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.odt', '.ods', '.odp', '.rtf', '.zip']

export const PrefixoDoPdf = 'documento:'

export function linkDeTerceiros(link: string) {
  let url: URL
  try {
    url = new URL(link)
  } catch {
    return false
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false
  const host = url.hostname.toLowerCase().replace(/^www\./, '')
  const formulario = host === 'docs.google.com' && url.pathname.startsWith('/forms/')
  const dominio = Dominios.some((d) => host === d || host.endsWith(`.${d}`))
  return (dominio && !formulario) || Extensoes.some((e) => url.pathname.toLowerCase().endsWith(e))
}

export const idDoPdf = (link: string) => (link.startsWith(PrefixoDoPdf) ? Number(link.slice(PrefixoDoPdf.length)) : null)
