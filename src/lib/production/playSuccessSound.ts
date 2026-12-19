/**
 * Som de sucesso do Kiosk 2.0, gerado pelo navegador (Web Audio), sem arquivo de áudio.
 * - apontamento salvo: duas notas subindo;
 * - atividade concluída: três notas subindo.
 * Falha de áudio nunca interfere no apontamento.
 */
type AudioContextCtor = new () => AudioContext

const SAVED_NOTES = [783.99, 1046.5] as const
const COMPLETED_NOTES = [659.25, 830.61, 987.77] as const

export function kioskSuccessNotes(completed: boolean): readonly number[] {
  return completed ? COMPLETED_NOTES : SAVED_NOTES
}

export function playSuccessSound(completed: boolean): void {
  try {
    if (typeof window === 'undefined') return
    const w = window as unknown as {
      AudioContext?: AudioContextCtor
      webkitAudioContext?: AudioContextCtor
    }
    const Ctor = w.AudioContext ?? w.webkitAudioContext
    if (!Ctor) return
    const ctx = new Ctor()
    kioskSuccessNotes(completed).forEach((freq, i) => {
      const t = ctx.currentTime + i * 0.12
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, t)
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.35, t + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.4)
    })
    window.setTimeout(() => {
      void ctx.close().catch(() => undefined)
    }, 1200)
  } catch {
    // sem áudio disponível: segue sem som
  }
}
