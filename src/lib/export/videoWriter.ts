import {
  Output,
  BufferTarget,
  StreamTarget,
  Mp4OutputFormat,
  WebMOutputFormat,
  MkvOutputFormat,
  CanvasSource,
  AudioBufferSource,
  canEncodeVideo,
  type VideoCodec,
  type Target,
} from 'mediabunny'

// contenedores y códecs de salida. el mp4 con h264 es lo habitual; vp9 solo tiene sentido en webm y
// h265 en mp4 o mkv
export type Contenedor = 'mp4' | 'webm' | 'mkv'
export type CodecVideo = 'h264' | 'h265' | 'vp9'

const CODEC_MB: Record<CodecVideo, VideoCodec> = { h264: 'avc', h265: 'hevc', vp9: 'vp9' }

const MIME: Record<Contenedor, string> = {
  mp4: 'video/mp4',
  webm: 'video/webm',
  mkv: 'video/x-matroska',
}

// ¿puede este equipo codificar h265? no todos traen el codificador por hardware (chrome no ofrece
// software de respaldo para hevc), así que se consulta antes de ofrecerlo en la interfaz
export async function soportaH265(ancho: number, alto: number): Promise<boolean> {
  try {
    return await canEncodeVideo('hevc', { width: ancho, height: alto })
  } catch {
    return false
  }
}

// prefijo de los archivos temporales que esta exportación deja en el almacenamiento privado del origen
const PREFIJO_TEMP = 'export-'

// borra los temporales de exportaciones anteriores. se llama al empezar una nueva, cuando ya nadie
// puede estar leyendo el archivo de la vez pasada
export async function limpiarTemporales(): Promise<void> {
  try {
    const raiz = await navigator.storage.getDirectory()
    for await (const nombre of raiz.keys()) {
      if (nombre.startsWith(PREFIJO_TEMP)) await raiz.removeEntry(nombre).catch(() => undefined)
    }
  } catch {
    // sin sistema de archivos privado no hay nada que limpiar
  }
}

// a dónde se escribe el archivo. lo normal es un archivo en el almacenamiento privado del navegador, que
// vive en disco y no en memoria: así un video de una hora no obliga a tener varios gigas libres de RAM.
// si el navegador no lo permite se cae a memoria, que es lo que se hacía siempre
interface Destino {
  target: Target
  // el archivo ya terminado, listo para descargar
  resultado: () => Promise<Blob>
  descartar: () => Promise<void>
}

async function crearDestino(mime: string): Promise<Destino> {
  try {
    const raiz = await navigator.storage.getDirectory()
    const nombre = `${PREFIJO_TEMP}${Date.now()}.tmp`
    const handle = await raiz.getFileHandle(nombre, { create: true })
    const escritura = await handle.createWritable()
    return {
      target: new StreamTarget(escritura as unknown as WritableStream, { chunked: true, chunkSize: 8 * 1024 * 1024 }),
      // el File que da getFile está respaldado por el disco; se le pone el tipo real para la descarga
      resultado: async () => new Blob([await handle.getFile()], { type: mime }),
      descartar: async () => {
        await raiz.removeEntry(nombre).catch(() => undefined)
      },
    }
  } catch {
    const target = new BufferTarget()
    return {
      target,
      resultado: async () => {
        if (!target.buffer) throw new Error('No se pudo empaquetar el archivo.')
        return new Blob([target.buffer], { type: mime })
      },
      descartar: async () => undefined,
    }
  }
}

export interface OpcionesEscritor {
  canvas: HTMLCanvasElement
  fps: number
  bitrate: number
  contenedor: Contenedor
  codec: CodecVideo
  // si el proyecto lleva sonido, se declara la pista antes de arrancar
  conAudio: boolean
}

// escribe el archivo final con mediabunny: recibe cada cuadro ya compuesto en el lienzo y el audio ya
// mezclado por bloques, los codifica con WebCodecs y los empaqueta directo a disco
export class EscritorVideo {
  private videoSource: CanvasSource
  private audioSource: AudioBufferSource | null = null
  private cuadroDuracion: number
  private terminado = false

  private constructor(
    private readonly output: Output,
    private readonly destino: Destino,
    canvas: HTMLCanvasElement,
    o: OpcionesEscritor,
  ) {
    this.cuadroDuracion = 1 / o.fps
    // keyframe cada dos segundos, lo habitual para poder saltar por el archivo sin descargarlo entero.
    // el bitrate es el objetivo y el codificador lo gasta donde hace falta (variable)
    this.videoSource = new CanvasSource(canvas, {
      codec: CODEC_MB[o.codec],
      bitrate: o.bitrate,
      bitrateMode: 'variable',
      keyFrameInterval: 2,
    })
    output.addVideoTrack(this.videoSource, { frameRate: o.fps })
    if (o.conAudio) {
      // aac en mp4 y mkv, opus en webm, que es su códec estándar
      this.audioSource = new AudioBufferSource({ codec: o.contenedor === 'webm' ? 'opus' : 'aac', bitrate: 160_000 })
      output.addAudioTrack(this.audioSource)
    }
  }

  static async crear(o: OpcionesEscritor): Promise<EscritorVideo> {
    const destino = await crearDestino(MIME[o.contenedor])
    const enDisco = destino.target instanceof StreamTarget
    // con escritura directa a disco la cabecera (moov) va al final, que no cuesta memoria. en memoria sí
    // se puede dejar al principio, que es lo cómodo para reproducir mientras se descarga
    const mp4 = new Mp4OutputFormat({ fastStart: enDisco ? false : 'in-memory' })
    const format = o.contenedor === 'webm' ? new WebMOutputFormat() : o.contenedor === 'mkv' ? new MkvOutputFormat() : mp4
    const output = new Output({ format, target: destino.target })
    const esc = new EscritorVideo(output, destino, o.canvas, o)
    // las pistas se declaran antes de arrancar; una vez arrancado ya se pueden ir sumando cuadros
    await output.start()
    return esc
  }

  // agrega el cuadro actual del lienzo en el instante `t` (segundos). espera si el codificador o el
  // disco van atrasados, para no acumular cuadros en memoria
  async agregar(t: number): Promise<void> {
    await this.videoSource.add(t, this.cuadroDuracion)
  }

  // suma un bloque de audio ya mezclado. los bloques se colocan uno tras otro, así que todos menos el
  // último deben medir exactamente lo mismo (la mezcla lo garantiza)
  async escribirAudio(buffer: AudioBuffer): Promise<void> {
    if (this.audioSource) await this.audioSource.add(buffer)
  }

  // cierra codificadores, empaqueta y devuelve el archivo con su tipo real
  async finalizar(): Promise<Blob> {
    await this.output.finalize()
    this.terminado = true
    return this.destino.resultado()
  }

  // aborta sin dejar basura: libera los codificadores y borra el temporal
  async cancelar(): Promise<void> {
    if (this.terminado) return
    this.terminado = true
    await this.output.cancel().catch(() => undefined)
    await this.destino.descartar()
  }
}
