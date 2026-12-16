// reduce el ruido de fondo del audio con RNNoise (una red pequeña, pensada para la voz: quita zumbidos,
// siseo, ventilador y demás ruido constante). la librería wasm es grande, así que se carga con import
// dinámico: solo se descarga cuando de verdad se activa esta mejora, no en el arranque.
// el audio llega a 48 kHz, que es justo lo que RNNoise espera, por eso no hace falta remuestrear

type Rnnoise = Awaited<ReturnType<(typeof import('@shiguredo/rnnoise-wasm'))['Rnnoise']['load']>>
type Estado = ReturnType<Rnnoise['createDenoiseState']>

// procesa el audio bloque a bloque conservando la memoria de la red entre uno y el siguiente. si cada
// bloque arrancara con la red en blanco, se oiría un pequeño salto justo en la unión. los bloques de la
// exportación miden un múltiplo de 480 muestras, así que los tramos de la red nunca quedan partidos
export class ReductorRuido {
  private estados: Estado[] = []
  private frame: Float32Array

  private constructor(private readonly rnnoise: Rnnoise) {
    this.frame = new Float32Array(rnnoise.frameSize)
  }

  static async crear(): Promise<ReductorRuido> {
    const { Rnnoise } = await import('@shiguredo/rnnoise-wasm')
    return new ReductorRuido(await Rnnoise.load())
  }

  // devuelve un AudioBuffer nuevo con el ruido reducido. trabaja canal por canal, en tramos del tamaño
  // que pide la red, escalando a PCM de 16 bits (RNNoise asume ese formato) y volviendo a [-1, 1]
  procesar(buffer: AudioBuffer): AudioBuffer {
    const tam = this.rnnoise.frameSize
    const salida = new AudioBuffer({
      length: buffer.length,
      numberOfChannels: buffer.numberOfChannels,
      sampleRate: buffer.sampleRate,
    })
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      // cada canal lleva su propio estado, porque la red arrastra memoria de un tramo al siguiente
      if (!this.estados[c]) this.estados[c] = this.rnnoise.createDenoiseState()
      const estado = this.estados[c]
      const entrada = buffer.getChannelData(c)
      const salidaCanal = salida.getChannelData(c)
      for (let i = 0; i < buffer.length; i += tam) {
        const n = Math.min(tam, buffer.length - i)
        // se llena el tramo escalado a 16 bits; si el último queda corto, el resto va en cero
        for (let j = 0; j < tam; j++) this.frame[j] = j < n ? entrada[i + j] * 32768 : 0
        // processFrame limpia el ruido MODIFICANDO el propio tramo; devuelve la probabilidad de voz, que
        // aquí no se usa
        estado.processFrame(this.frame)
        for (let j = 0; j < n; j++) salidaCanal[i + j] = this.frame[j] / 32768
      }
    }
    return salida
  }

  cerrar(): void {
    this.estados.forEach((e) => e.destroy())
    this.estados = []
  }
}
