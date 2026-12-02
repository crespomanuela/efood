export const formataPreco = (preco: number) =>
  new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(preco)

// ---------- Máscaras ----------

export const somenteNumeros = (valor: string) => valor.replace(/\D/g, '')

// 00000-000
export const mascaraCep = (valor: string) => {
  const n = somenteNumeros(valor).slice(0, 8)
  return n.length > 5 ? `${n.slice(0, 5)}-${n.slice(5)}` : n
}

// 0000 0000 0000 0000
export const mascaraCartao = (valor: string) =>
  somenteNumeros(valor)
    .slice(0, 16)
    .replace(/(\d{4})(?=\d)/g, '$1 ')

export const limitaNumeros = (valor: string, tamanho: number) =>
  somenteNumeros(valor).slice(0, tamanho)

// ---------- Validação ----------

export type DadosCheckout = {
  receiver: string
  description: string
  city: string
  zipCode: string
  number: string
  complement: string
  cardName: string
  cardNumber: string
  cardCode: string
  expiresMonth: string
  expiresYear: string
}

export type Erros = Partial<Record<keyof DadosCheckout, string>>

const temNomeValido = (valor: string) =>
  /^[A-Za-zÀ-ÿ]+(?: [A-Za-zÀ-ÿ]+)+$/.test(valor.trim())

export const validaEntrega = (d: DadosCheckout): Erros => {
  const erros: Erros = {}

  if (!temNomeValido(d.receiver))
    erros.receiver = 'Informe nome e sobrenome de quem vai receber'

  if (d.description.trim().length < 5)
    erros.description = 'Informe o endereço completo'

  if (d.city.trim().length < 2 || /\d/.test(d.city))
    erros.city = 'Informe uma cidade válida'

  if (somenteNumeros(d.zipCode).length !== 8)
    erros.zipCode = 'O CEP deve ter 8 dígitos'

  if (!/^\d{1,6}$/.test(d.number) || Number(d.number) === 0)
    erros.number = 'Número inválido'

  return erros
}

export const validaPagamento = (d: DadosCheckout): Erros => {
  const erros: Erros = {}

  if (!temNomeValido(d.cardName))
    erros.cardName = 'Informe o nome como está no cartão'

  if (somenteNumeros(d.cardNumber).length !== 16)
    erros.cardNumber = 'O cartão deve ter 16 dígitos'

  if (!/^\d{3}$/.test(d.cardCode)) erros.cardCode = 'CVV com 3 dígitos'

  const mes = Number(d.expiresMonth)
  const ano = Number(d.expiresYear)
  const hoje = new Date()
  const anoAtual = hoje.getFullYear()
  const mesAtual = hoje.getMonth() + 1

  if (!/^\d{2}$/.test(d.expiresMonth) || mes < 1 || mes > 12)
    erros.expiresMonth = 'Mês entre 01 e 12'

  if (!/^\d{4}$/.test(d.expiresYear) || ano < anoAtual || ano > anoAtual + 20)
    erros.expiresYear = 'Ano inválido'
  else if (!erros.expiresMonth && ano === anoAtual && mes < mesAtual)
    erros.expiresMonth = 'Cartão vencido'

  return erros
}