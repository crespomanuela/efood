import {
  useState,
  type ChangeEvent,
  type FocusEvent,
  type FormEvent
} from 'react'
import styled from 'styled-components'
import { useDispatch, useSelector } from 'react-redux'
import type { RootState } from '../../store'
import { fechar, limpar } from '../../store/reducers/carrinho'
import { cores } from '../../styles'
import {
  formataPreco,
  limitaNumeros,
  mascaraCartao,
  mascaraCep,
  somenteNumeros,
  validaEntrega,
  validaPagamento,
  type DadosCheckout,
  type Erros
} from '../../utils'

const Form = styled.form`
  color: ${cores.begeEscuro};

  h3 {
    font-size: 16px;
    font-weight: bold;
    margin-bottom: 16px;
  }

  p {
    font-size: 14px;
    line-height: 22px;
    margin-bottom: 24px;
  }

  label {
    display: block;
    font-size: 14px;
    font-weight: bold;
    margin: 8px 0;
  }

  input {
    width: 100%;
    height: 32px;
    padding: 0 8px;
    border: none;
    background-color: ${cores.begeEscuro};
    color: #4b4b4b;
    font-size: 14px;
    font-weight: bold;
  }

  .linha {
    display: flex;
    gap: 34px;

    > div {
      flex: 1;
    }

    .menor {
      flex: 0 0 87px;
    }
  }

  .botoes {
    margin-top: 24px;
  }

  button {
    display: block;
    width: 100%;
    background-color: ${cores.begeEscuro};
    color: ${cores.salmao};
    border: none;
    font-size: 14px;
    font-weight: bold;
    padding: 4px;
    margin-bottom: 8px;
    cursor: pointer;
  }

  input.invalido {
    outline: 2px solid #e66767;
    background-color: #fff3f3;
  }

  .erro {
    display: block;
    color: #fff;
    font-size: 12px;
    margin-top: 4px;
    min-height: 14px;
  }

  button:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
`

type Etapa = 'entrega' | 'pagamento' | 'confirmacao'

type Props = {
  aoVoltarAoCarrinho: () => void
}

const Checkout = ({ aoVoltarAoCarrinho }: Props) => {
  const { itens } = useSelector((state: RootState) => state.carrinho)
  const dispatch = useDispatch()

  const [etapa, setEtapa] = useState<Etapa>('entrega')
  const [enviando, setEnviando] = useState(false)
  const [pedidoId, setPedidoId] = useState('')
  const [erros, setErros] = useState<Erros>({})
  const [tocados, setTocados] = useState<
    Partial<Record<keyof DadosCheckout, boolean>>
  >({})
  const [dados, setDados] = useState<DadosCheckout>({
    receiver: '',
    description: '',
    city: '',
    zipCode: '',
    number: '',
    complement: '',
    cardName: '',
    cardNumber: '',
    cardCode: '',
    expiresMonth: '',
    expiresYear: ''
  })

  const total = itens.reduce((acumulador, item) => acumulador + item.preco, 0)

  const validarEtapa = (novosDados: DadosCheckout) =>
    etapa === 'pagamento'
      ? validaPagamento(novosDados)
      : validaEntrega(novosDados)

  const aplicaMascara = (campo: keyof DadosCheckout, valor: string) => {
    switch (campo) {
      case 'zipCode':
        return mascaraCep(valor)
      case 'cardNumber':
        return mascaraCartao(valor)
      case 'number':
        return limitaNumeros(valor, 6)
      case 'cardCode':
        return limitaNumeros(valor, 3)
      case 'expiresMonth':
        return limitaNumeros(valor, 2)
      case 'expiresYear':
        return limitaNumeros(valor, 4)
      default:
        return valor
    }
  }

  const atualizar = (e: ChangeEvent<HTMLInputElement>) => {
    const campo = e.target.name as keyof DadosCheckout
    const novosDados = {
      ...dados,
      [campo]: aplicaMascara(campo, e.target.value)
    }
    setDados(novosDados)
    setErros(validarEtapa(novosDados))
  }

  const marcarTocado = (e: FocusEvent<HTMLInputElement>) => {
    setTocados({ ...tocados, [e.target.name]: true })
    setErros(validarEtapa(dados))
  }

  // Mostra o erro só depois que o usuário saiu do campo (ou tentou enviar)
  const erroDe = (campo: keyof DadosCheckout) =>
    tocados[campo] ? erros[campo] : undefined

  const propsCampo = (campo: keyof DadosCheckout) => ({
    id: campo,
    name: campo,
    value: dados[campo],
    onChange: atualizar,
    onBlur: marcarTocado,
    className: erroDe(campo) ? 'invalido' : '',
    'aria-invalid': !!erroDe(campo)
  })

  const mensagemErro = (campo: keyof DadosCheckout) => (
    <small className="erro">{erroDe(campo) ?? ''}</small>
  )

  // Marca todos os campos como tocados e diz se há erros
  const temErros = (errosEtapa: Erros, campos: (keyof DadosCheckout)[]) => {
    setErros(errosEtapa)
    setTocados((atual) => {
      const novo = { ...atual }
      campos.forEach((c) => (novo[c] = true))
      return novo
    })
    return Object.keys(errosEtapa).length > 0
  }

  const irParaPagamento = (e: FormEvent) => {
    e.preventDefault()
    const errosEntrega = validaEntrega(dados)
    if (
      temErros(errosEntrega, [
        'receiver',
        'description',
        'city',
        'zipCode',
        'number'
      ])
    )
      return
    setErros({})
    setEtapa('pagamento')
  }

  const finalizar = async (e: FormEvent) => {
    e.preventDefault()

    // Valida as duas etapas antes de enviar para a API
    const errosPagamento = validaPagamento(dados)
    if (
      temErros(errosPagamento, [
        'cardName',
        'cardNumber',
        'cardCode',
        'expiresMonth',
        'expiresYear'
      ])
    )
      return
    if (Object.keys(validaEntrega(dados)).length > 0) {
      setEtapa('entrega')
      return
    }

    setEnviando(true)

    try {
      const resposta = await fetch(
        'https://api-ebac.vercel.app/api/efood/checkout',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            products: itens.map((item) => ({ id: item.id, price: item.preco })),
            delivery: {
              receiver: dados.receiver.trim(),
              address: {
                description: dados.description.trim(),
                city: dados.city.trim(),
                zipCode: somenteNumeros(dados.zipCode),
                number: Number(dados.number),
                complement: dados.complement.trim()
              }
            },
            payment: {
              card: {
                name: dados.cardName.trim(),
                number: somenteNumeros(dados.cardNumber),
                code: Number(dados.cardCode),
                expires: {
                  month: Number(dados.expiresMonth),
                  year: Number(dados.expiresYear)
                }
              }
            }
          })
        }
      )

      if (!resposta.ok) throw new Error('Erro na API')

      const json = await resposta.json()
      setPedidoId(json.orderId)
      setEtapa('confirmacao')
    } catch {
      alert('Não foi possível finalizar o pedido. Tente novamente.')
    } finally {
      setEnviando(false)
    }
  }

  const concluir = (e: FormEvent) => {
    e.preventDefault()
    dispatch(limpar())
    dispatch(fechar())
    aoVoltarAoCarrinho()
  }

  if (etapa === 'confirmacao') {
    return (
      <Form onSubmit={concluir}>
        <h3>Pedido realizado - {pedidoId}</h3>
        <p>
          Estamos felizes em informar que seu pedido já está em processo de
          preparação e, em breve, será entregue no endereço fornecido.
        </p>
        <p>
          Gostaríamos de ressaltar que nossos entregadores não estão autorizados
          a realizar cobranças extras.
        </p>
        <p>
          Lembre-se da importância de higienizar as mãos após o recebimento do
          pedido, garantindo assim sua segurança e bem-estar durante a refeição.
        </p>
        <p>
          Esperamos que desfrute de uma deliciosa e agradável experiência
          gastronômica. Bom apetite!
        </p>
        <button type="submit">Concluir</button>
      </Form>
    )
  }

  if (etapa === 'pagamento') {
    return (
      <Form onSubmit={finalizar} noValidate>
        <h3>Pagamento - Valor a pagar {formataPreco(total)}</h3>

        <label htmlFor="cardName">Nome no cartão</label>
        <input {...propsCampo('cardName')} />
        {mensagemErro('cardName')}

        <div className="linha">
          <div>
            <label htmlFor="cardNumber">Número do cartão</label>
            <input
              {...propsCampo('cardNumber')}
              inputMode="numeric"
              placeholder="0000 0000 0000 0000"
            />
            {mensagemErro('cardNumber')}
          </div>
          <div className="menor">
            <label htmlFor="cardCode">CVV</label>
            <input {...propsCampo('cardCode')} inputMode="numeric" />
            {mensagemErro('cardCode')}
          </div>
        </div>

        <div className="linha">
          <div>
            <label htmlFor="expiresMonth">Mês de vencimento</label>
            <input
              {...propsCampo('expiresMonth')}
              inputMode="numeric"
              placeholder="MM"
            />
            {mensagemErro('expiresMonth')}
          </div>
          <div>
            <label htmlFor="expiresYear">Ano de vencimento</label>
            <input
              {...propsCampo('expiresYear')}
              inputMode="numeric"
              placeholder="AAAA"
            />
            {mensagemErro('expiresYear')}
          </div>
        </div>

        <div className="botoes">
          <button type="submit" disabled={enviando}>
            {enviando ? 'Finalizando...' : 'Finalizar pagamento'}
          </button>
          <button
            type="button"
            onClick={() => {
              setErros({})
              setEtapa('entrega')
            }}
          >
            Voltar para a edição de endereço
          </button>
        </div>
      </Form>
    )
  }

  return (
    <Form onSubmit={irParaPagamento} noValidate>
      <h3>Entrega</h3>

      <label htmlFor="receiver">Quem irá receber</label>
      <input {...propsCampo('receiver')} />
      {mensagemErro('receiver')}

      <label htmlFor="description">Endereço</label>
      <input {...propsCampo('description')} />
      {mensagemErro('description')}

      <label htmlFor="city">Cidade</label>
      <input {...propsCampo('city')} />
      {mensagemErro('city')}

      <div className="linha">
        <div>
          <label htmlFor="zipCode">CEP</label>
          <input
            {...propsCampo('zipCode')}
            inputMode="numeric"
            placeholder="00000-000"
          />
          {mensagemErro('zipCode')}
        </div>
        <div>
          <label htmlFor="number">Número</label>
          <input {...propsCampo('number')} inputMode="numeric" />
          {mensagemErro('number')}
        </div>
      </div>

      <label htmlFor="complement">Complemento (opcional)</label>
      <input {...propsCampo('complement')} />

      <div className="botoes">
        <button type="submit">Continuar com o pagamento</button>
        <button type="button" onClick={aoVoltarAoCarrinho}>
          Voltar para o carrinho
        </button>
      </div>
    </Form>
  )
}

export default Checkout