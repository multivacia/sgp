/**
 * Kiosk 2.0 — ícone da parte do carro a partir do nome da Tarefa.
 *
 * Os nomes de Tarefa variam por modelo ("VOLANTE GOL GTI - REVESTIR COURO", "16 - VOLANTE"),
 * mas a peça aparece no nome. O casamento é por palavra-chave, sem acento e sem maiúscula,
 * e a ordem das regras importa (ex.: "tampão" antes de "tampa", "porta-malas" antes de "porta").
 * Sem casamento → ícone genérico.
 */
export type KioskV2PartIconKey =
  | 'retirada'
  | 'limpeza'
  | 'isolante'
  | 'teto'
  | 'painel'
  | 'cinto'
  | 'carpete'
  | 'acabamentos'
  | 'console'
  | 'porta-malas'
  | 'tampao'
  | 'tampa'
  | 'laterais'
  | 'ombreira'
  | 'forro-porta'
  | 'banco-tras'
  | 'banco-diant'
  | 'volante'
  | 'montagem'
  | 'inspecao'
  | 'generico'

const RULES: ReadonlyArray<readonly [RegExp, KioskV2PartIconKey]> = [
  [/retirada|desmont/, 'retirada'],
  [/limpeza/, 'limpeza'],
  [/isolante|feltro/, 'isolante'],
  [/teto|capota/, 'teto'],
  [/painel/, 'painel'],
  [/caixa de roda/, 'porta-malas'],
  [/acabamento|quebra|coifa/, 'acabamentos'],
  [/cinto/, 'cinto'],
  [/carpete|assoalho|tapete/, 'carpete'],
  [/console|cambio/, 'console'],
  [/porta.?malas/, 'porta-malas'],
  [/tampao/, 'tampao'],
  [/tampa/, 'tampa'],
  [/lateral|laterais/, 'laterais'],
  [/ombreira/, 'ombreira'],
  [/forro|porta/, 'forro-porta'],
  [/banco.*tras/, 'banco-tras'],
  [/banco|recaro/, 'banco-diant'],
  [/volante/, 'volante'],
  [/montagem/, 'montagem'],
  [/inspe|qualidade/, 'inspecao'],
]

export function foldKioskV2Text(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

export function resolveKioskV2PartIconKey(taskTitle: string): KioskV2PartIconKey {
  const folded = foldKioskV2Text(taskTitle)
  for (const [pattern, key] of RULES) {
    if (pattern.test(folded)) return key
  }
  return 'generico'
}

const ICON_URLS = import.meta.glob<string>('../../assets/kiosk-v2/parts/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
})

function iconUrl(fileKey: string): string {
  return ICON_URLS[`../../assets/kiosk-v2/parts/${fileKey}.svg`] ?? ''
}

export function resolveKioskV2PartIconUrl(taskTitle: string): string {
  return iconUrl(resolveKioskV2PartIconKey(taskTitle)) || iconUrl('generico')
}

export const KIOSK_V2_CAR_ICON_URL = iconUrl('carro')
