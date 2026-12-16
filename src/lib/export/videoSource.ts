import { Input, BlobSource, ALL_FORMATS, CanvasSink, InputVideoTrack, WrappedCanvas } from 'mediabunny'

// un lienzo que se hace pasar por <video> para el compositor: lleva videoWidth y videoHeight
// además de poder dibujarse. así dibujarFotograma no necesita saber si la fuente es un elemento
// de video real o los cuadros que decodifica WebCodecs
export interface LienzoComoVideo {
  videoWidth: number
  videoHeight: number
}

// el decodificador de hardware a veces se queda mudo sin lanzar ningún error (hay equipos que solo
// dejan abrir uno y una transición necesita dos). si un cuadro tarda más que esto en salir, se
// reabre esa fuente por software y se sigue desde el mismo punto
const ESPERA_CUADRO_MS = 12_000

// holgura al comparar instantes. los cuadros caen en múltiplos exactos del ritmo y el instante pedido
// sale de una cuenta en coma flotante, así que sin esto un cuadro podía entrar un cuadro tarde
const HOLGURA = 0.0005

// ajustes compartidos por todas las fuentes de una exportación. cuando una cae a software, las que se
// abran después ya nacen por software, para no repetir la espera con cada clip
export interface ModoDecodificador {
  software: boolean
}

// un archivo de video ya abierto: se lee a trozos desde el disco, nunca entero en memoria
export interface MedioVideo {
  input: Input
  pista: InputVideoTrack
}

// abre un archivo de video (mp4, mov, webm, mkv...) y comprueba que el navegador sabe decodificarlo.
// devuelve null si el archivo no trae imagen, para que un audio o una imagen suelta no rompa nada
export async function abrirMedioVideo(archivo: Blob, nombre = 'el video'): Promise<MedioVideo | null> {
  const input = new Input({ source: new BlobSource(archivo), formats: ALL_FORMATS })
  const pista = await input.getPrimaryVideoTrack()
  if (!pista) {
    input.dispose()
    return null
  }
  if (!(await pista.canDecode())) {
    input.dispose()
    const codec = (await pista.getCodec()) ?? 'desconocido'
    throw new Error(`Este navegador no puede decodificar ${nombre} (códec ${codec}).`)
  }
  return { input, pista }
}

// proveedor de cuadros de un clip. se recorre hacia delante (la exportación avanza en el tiempo):
// se le pide el cuadro que corresponde a un instante de la fuente y lo deja disponible en `lienzo`.
// la decodificación, los saltos entre cuadros clave y el orden de presentación los resuelve
// mediabunny, así que aquí no hay temporizadores adivinando cuándo salió un cuadro
export class FuenteVideo {
  private sink: CanvasSink
  private iterador: AsyncGenerator<WrappedCanvas, void, unknown> | null = null
  private actual: WrappedCanvas | null = null
  private proximo: WrappedCanvas | null = null
  private agotado = false
  private cerrada = false

  constructor(
    private readonly medio: MedioVideo,
    private readonly modo: ModoDecodificador,
  ) {
    this.sink = this.crearSink()
  }

  private crearSink(): CanvasSink {
    return new CanvasSink(this.medio.pista, {
      // el anillo de lienzos mantiene constante la memoria de video. caben el cuadro en pantalla, el
      // siguiente que se guarda de reserva y los que el decodificador adelanta
      poolSize: 4,
      decoderOptions: this.modo.software ? { hardwareAcceleration: 'prefer-software' } : undefined,
    })
  }

  // el cuadro que se ve ahora, listo para dibujarse. null mientras no se haya pedido ninguno
  get lienzo(): (CanvasImageSource & LienzoComoVideo) | null {
    const c = this.actual?.canvas
    if (!c) return null
    // el compositor lee estas dos medidas como si fuera un <video>; el lienzo ya viene girado
    const v = c as unknown as LienzoComoVideo
    v.videoWidth = c.width
    v.videoHeight = c.height
    return c as unknown as CanvasImageSource & LienzoComoVideo
  }

  // lleva la fuente al cuadro que se ve en el segundo `s` (en segundos de la fuente)
  async irAlSegundo(s: number): Promise<void> {
    try {
      await this.avanzar(s)
    } catch (e) {
      if (!(e instanceof EsperaAgotada) || this.modo.software) throw this.explicar(e)
      // el decodificador de hardware dejó de responder: se reabre por software y se vuelve a este punto
      this.modo.software = true
      this.reabrir()
      try {
        await this.avanzar(s)
      } catch (e2) {
        throw this.explicar(e2)
      }
    }
  }

  private explicar(e: unknown): Error {
    if (e instanceof EsperaAgotada) {
      return new Error('El decodificador de video dejó de responder. Prueba con otro navegador o reduce el tamaño del video.')
    }
    return e instanceof Error ? e : new Error(String(e))
  }

  private async avanzar(s: number): Promise<void> {
    if (!this.iterador) {
      // el iterador arranca en el cuadro que se ve en `s`; mediabunny salta al cuadro clave anterior
      // y decodifica hacia delante descartando lo que sobra
      this.iterador = this.sink.canvases(Math.max(0, s))
    }
    if (!this.actual && !this.agotado) {
      const r = await this.siguiente()
      if (r) this.actual = r
    }
    // mientras el siguiente cuadro ya deba verse en `s`, se avanza. sale en orden de presentación
    while (!this.agotado) {
      if (!this.proximo) {
        const r = await this.siguiente()
        if (!r) break
        this.proximo = r
      }
      if (this.proximo.timestamp <= s + HOLGURA) {
        this.actual = this.proximo
        this.proximo = null
      } else {
        break
      }
    }
  }

  private async siguiente(): Promise<WrappedCanvas | null> {
    const it = this.iterador
    if (!it) return null
    let temporizador = 0
    const limite = new Promise<never>((_, rechazar) => {
      temporizador = window.setTimeout(() => rechazar(new EsperaAgotada()), ESPERA_CUADRO_MS)
    })
    try {
      const r = await Promise.race([it.next(), limite])
      if (r.done) {
        this.agotado = true
        return null
      }
      return r.value
    } finally {
      window.clearTimeout(temporizador)
    }
  }

  // tira lo decodificado y vuelve a empezar con un sink nuevo, conservando el cuadro que ya se veía
  private reabrir(): void {
    void this.iterador?.return()
    this.iterador = null
    this.proximo = null
    this.agotado = false
    this.sink = this.crearSink()
  }

  cerrar(): void {
    if (this.cerrada) return
    this.cerrada = true
    void this.iterador?.return()
    this.iterador = null
    this.actual = null
    this.proximo = null
  }
}

class EsperaAgotada extends Error {
  constructor() {
    super('espera agotada')
  }
}
