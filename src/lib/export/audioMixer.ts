import { Input, BlobSource, ALL_FORMATS, AudioBufferSink } from 'mediabunny'
import { DatosExport } from './types'
import { gananciaEn, fundidoAudioEn } from '../audio/gain'
import { resolverSolapes } from '../timeline/clips'
import { fundidoTransicionAudio } from '../transitions/paint'
import { Clip } from '../../types/timeline'

export const SR = 48_000

// el audio se mezcla por bloques de este largo en vez de todo de golpe. una hora de sonido estéreo
// a 48 kHz son casi 1,4 GB sin comprimir, y además hay que tener decodificada la fuente. por bloques la
// memoria queda fija sin importar cuánto dure el proyecto. diez segundos son 480 000 muestras, que
// caben justo en tramos de 480 (lo que pide el reductor de ruido)
const VENTANA_S = 10
const VENTANA = VENTANA_S * SR

// cada cuánto se recalcula la ganancia (automatización de la curva)
const DT = 1 / 60
// micro-rampa de entrada y salida de cada fuente. sin ella, si el clip arranca o corta con la onda fuera
// de un cruce por cero (lo normal en un corte seco), el salto instantáneo de amplitud se oye como un
// "pup". seis milésimas llevan el borde a cero sin que se note
const DECLICK = 0.006
// margen de lectura alrededor del tramo pedido, para que el remuestreo del borde no quede sin datos
const MARGEN = 0.05

// de dónde se leen las muestras de un medio: o por tramos desde el archivo, o entero ya decodificado
interface LectorAudio {
  // devuelve el audio de [a, b) segundos de la fuente y en qué segundo de la fuente empieza
  leer(a: number, b: number): Promise<{ buffer: AudioBuffer; base: number } | null>
}

// lectura por tramos con mediabunny: solo se decodifica lo que el bloque necesita
class LectorPorTramos implements LectorAudio {
  constructor(private readonly sink: AudioBufferSink) {}

  async leer(a: number, b: number) {
    const desde = Math.max(0, a - MARGEN)
    const hasta = b + MARGEN
    const partes: { buffer: AudioBuffer; timestamp: number }[] = []
    for await (const p of this.sink.buffers(desde, hasta)) partes.push(p)
    if (!partes.length) return null
    const sr = partes[0].buffer.sampleRate
    const canales = partes[0].buffer.numberOfChannels
    // se pega todo en un solo buffer en su posición exacta por tiempo, así los huecos o solapes que
    // deje el códec no corren el sonido
    const largo = Math.ceil((hasta - desde) * sr) + 1
    const salida = new AudioBuffer({ length: largo, numberOfChannels: canales, sampleRate: sr })
    for (const p of partes) {
      const inicio = Math.round((p.timestamp - desde) * sr)
      for (let c = 0; c < canales; c++) {
        const origen = p.buffer.getChannelData(Math.min(c, p.buffer.numberOfChannels - 1))
        const destino = salida.getChannelData(c)
        const saltar = inicio < 0 ? -inicio : 0
        const n = Math.min(origen.length - saltar, largo - Math.max(0, inicio))
        if (n > 0) destino.set(origen.subarray(saltar, saltar + n), Math.max(0, inicio))
      }
    }
    return { buffer: salida, base: desde }
  }
}

// respaldo para archivos de audio que mediabunny no sabe decodificar pero el navegador sí: se
// decodifica el archivo completo una sola vez
class LectorCompleto implements LectorAudio {
  private promesa: Promise<AudioBuffer | null> | null = null
  constructor(private readonly archivo: Blob) {}

  async leer() {
    this.promesa ??= (async () => {
      try {
        const ctx = new OfflineAudioContext(2, 1, SR)
        return await ctx.decodeAudioData(await this.archivo.arrayBuffer())
      } catch {
        return null
      }
    })()
    const buffer = await this.promesa
    return buffer ? { buffer, base: 0 } : null
  }
}

// abre el audio de un medio. null si no tiene pista de sonido o no hay forma de decodificarla
async function abrirLector(archivo: Blob): Promise<LectorAudio | null> {
  try {
    const input = new Input({ source: new BlobSource(archivo), formats: ALL_FORMATS })
    const pista = await input.getPrimaryAudioTrack()
    if (!pista) return null
    if (await pista.canDecode()) return new LectorPorTramos(new AudioBufferSink(pista))
  } catch {
    // mediabunny no entiende el archivo; se prueba el camino del navegador
  }
  return new LectorCompleto(archivo)
}

export interface Mezclador {
  // cuántos bloques hay en total
  bloques: number
  // los bloques son de VENTANA_S segundos, salvo el último que lleva el resto
  duracionBloque: number
  // mezcla el bloque `i` (de 0 a bloques - 1) y lo devuelve ya estéreo a 48 kHz
  renderizar(i: number): Promise<AudioBuffer>
}

interface Fuente {
  lector: LectorAudio
  inicio: number
  duracion: number
  recorteInicio: number
  velocidad: number
  ganancia: (t: number) => number
}

// prepara la mezcla de todo el audio del proyecto (el de los clips de video y los audios importados,
// con sus volúmenes, franjas de ganancia y fundidos). no mezcla nada todavía: devuelve un objeto que
// mezcla un bloque cuando se le pide. null si no hay nada que oír
export async function prepararMezcla(datos: DatosExport, total: number): Promise<Mezclador | null> {
  const largoTotal = Math.ceil(total * SR)
  if (largoTotal <= 0) return null

  // cada archivo se abre una sola vez y se reparte entre los clips del mismo medio
  const lectores = new Map<string, LectorAudio | null>()
  const lectorDe = async (assetId: string) => {
    if (lectores.has(assetId)) return lectores.get(assetId) ?? null
    const blob = datos.fileDeAsset(assetId)
    const l = blob ? await abrirLector(blob) : null
    lectores.set(assetId, l)
    return l
  }

  const fuentes: Fuente[] = []
  // clips de video: aportan su audio salvo que el nivel esté silenciado, el clip esté en mudo o tenga
  // su audio separado a la pista de sonido. se usan las posiciones con los solapes resueltos para que el
  // sonido de cada clip caiga donde cae su imagen tras el acortamiento del cruce
  const clipsRes: Clip[] = resolverSolapes(datos.clips)
  for (const c of clipsRes) {
    const silenciada = (datos.pistasMeta[c.pista]?.silenciada ?? false) || !!c.mudo || !!c.silenciado
    if (silenciada) continue
    const lector = await lectorDe(c.assetId)
    if (!lector) continue
    fuentes.push({
      lector,
      inicio: c.inicio,
      duracion: c.duracion,
      recorteInicio: c.recorteInicio,
      velocidad: c.velocidad,
      ganancia: (t) =>
        gananciaEn(datos.audioRegiones, datos.volumenGlobal, t) *
        (c.volumen ?? 1) *
        fundidoAudioEn(t, c.inicio, c.duracion, c.fundidoEntrada, c.fundidoSalida) *
        // el cruce de audio de la transición: en el solape, el que sale se mantiene y el que entra
        // sube recién desde el medio, para no oír los dos planos encima todo el rato
        fundidoTransicionAudio(clipsRes, t, c.id),
    })
  }
  // audios importados: su volumen propio por el general del proyecto, con su fundido. las franjas de
  // ganancia no los tocan, igual que en el grafo en vivo
  for (const a of datos.audios) {
    const lector = await lectorDe(a.assetId)
    if (!lector) continue
    fuentes.push({
      lector,
      inicio: a.inicio,
      duracion: a.duracion,
      recorteInicio: a.recorteInicio,
      velocidad: 1,
      ganancia: (t) =>
        (a.volumen ?? 1) * datos.volumenGlobal * fundidoAudioEn(t, a.inicio, a.duracion, a.fundidoEntrada, a.fundidoSalida),
    })
  }
  if (!fuentes.length) return null

  const bloques = Math.ceil(largoTotal / VENTANA)

  const renderizar = async (i: number): Promise<AudioBuffer> => {
    const desdeMuestra = i * VENTANA
    const largo = Math.min(VENTANA, largoTotal - desdeMuestra)
    const t0 = desdeMuestra / SR
    const t1 = t0 + largo / SR
    const ctx = new OfflineAudioContext(2, largo, SR)
    for (const f of fuentes) {
      const fin = f.inicio + f.duracion
      // tramo de la línea de tiempo en el que esta fuente suena dentro del bloque
      const tA = Math.max(f.inicio, t0)
      const tB = Math.min(fin, t1)
      if (tB - tA <= 0.0001) continue
      const srcA = f.recorteInicio + (tA - f.inicio) * f.velocidad
      const srcB = f.recorteInicio + (tB - f.inicio) * f.velocidad
      const leido = await f.lector.leer(srcA, srcB)
      if (!leido) continue

      const src = ctx.createBufferSource()
      src.buffer = leido.buffer
      src.playbackRate.value = f.velocidad
      const g = ctx.createGain()
      const seguro = (t: number) => Math.max(0, f.ganancia(t))
      // los instantes del bloque van relativos a su inicio, pero la ganancia se evalúa en tiempo real
      // de la línea, así que un fundido que cruza dos bloques sigue siendo continuo
      const r = (t: number) => t - t0
      const empiezaAqui = f.inicio >= t0
      const terminaAqui = fin <= t1
      if (fin - f.inicio <= 2 * DECLICK) {
        // fuente más corta que las dos rampas juntas: un triángulo simple 0 -> pico -> 0
        const medio = (f.inicio + fin) / 2
        g.gain.setValueAtTime(0, r(f.inicio))
        g.gain.linearRampToValueAtTime(seguro(medio), r(medio))
        g.gain.linearRampToValueAtTime(0, r(fin))
      } else {
        const finEntrada = f.inicio + DECLICK
        const inicioSalida = fin - DECLICK
        if (empiezaAqui) {
          // entra desde cero en los primeros 6 ms
          g.gain.setValueAtTime(0, r(f.inicio))
          g.gain.linearRampToValueAtTime(seguro(finEntrada), r(finEntrada))
        } else {
          // el bloque arranca con la fuente ya sonando: se parte del valor que le toca en ese instante
          g.gain.setValueAtTime(seguro(tA), r(tA))
        }
        // automatización de la curva en el tramo central, sobre la misma rejilla de siempre (anclada al
        // inicio de la fuente) para que los cortes entre bloques no muevan los escalones
        const primero = Math.max(finEntrada, tA)
        const k0 = Math.ceil((primero - finEntrada) / DT - 1e-9)
        const limite = Math.min(inicioSalida, tB)
        for (let tt = finEntrada + k0 * DT; tt < limite; tt += DT) g.gain.setValueAtTime(seguro(tt), r(tt))
        if (terminaAqui) {
          // baja a cero en los últimos 6 ms para no chasquear al cortar
          g.gain.setValueAtTime(seguro(inicioSalida), r(inicioSalida))
          g.gain.linearRampToValueAtTime(0, r(fin))
        }
      }
      src.connect(g).connect(ctx.destination)
      src.start(r(tA), Math.max(0, srcA - leido.base))
      src.stop(r(tB))
    }
    return ctx.startRendering()
  }

  return { bloques, duracionBloque: VENTANA_S, renderizar }
}
