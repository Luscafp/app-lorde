import { commitApi, versaoApi, VERSAO_API } from './versao'

const SHA = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678'

describe('commitApi', () => {
  it('7 primeiros caracteres do GIT_COMMIT_SHA', () => {
    expect(commitApi({ GIT_COMMIT_SHA: SHA, RENDER_GIT_COMMIT: 'f'.repeat(40) })).toBe('a1b2c3d')
  })

  it('RENDER_GIT_COMMIT sem GIT_COMMIT_SHA', () => {
    expect(commitApi({ RENDER_GIT_COMMIT: SHA })).toBe('a1b2c3d')
  })

  it('RENDER_GIT_COMMIT com GIT_COMMIT_SHA vazia, como a imagem construída sem o build-arg', () => {
    expect(commitApi({ GIT_COMMIT_SHA: '', RENDER_GIT_COMMIT: SHA })).toBe('a1b2c3d')
  })

  it('"desconhecido" com as duas vazias', () => {
    expect(commitApi({ GIT_COMMIT_SHA: '', RENDER_GIT_COMMIT: '' })).toBe('desconhecido')
  })

  it('"desconhecido" sem nenhuma das duas', () => {
    expect(commitApi({})).toBe('desconhecido')
  })
})

describe('versaoApi', () => {
  it('<versao>+<commit>', () => {
    expect(versaoApi({ GIT_COMMIT_SHA: SHA })).toBe(`${VERSAO_API}+a1b2c3d`)
  })
})
