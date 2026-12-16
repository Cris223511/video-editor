import type { Ajustar, Obtener } from './types'
import type { Documento, EstadoEditor } from './state'

// ayudas del historial de deshacer y rehacer que la raíz crea una sola vez y comparte con los
// slices que las necesiten, para que el estado del gesto (capturado, ultimoSello y gestoContinuo)
// exista en un único sitio
export interface AyudasHistorial {
  preparar: () => void
  abrirGesto: () => void
  finGesto: () => void
  deshacer: () => void
  rehacer: () => void
}

// toma la foto del documento a partir del estado. como el store siempre sustituye
// objetos y arrays en lugar de mutarlos, basta con quedarse con las referencias:
// nadie va a cambiarlas por debajo
export function tomarDocumento(s: EstadoEditor): Documento {
  return {
    pista: s.pista,
    numPistas: s.numPistas,
    altosPista: s.altosPista,
    pistasMeta: s.pistasMeta,
    nivelesTexto: s.nivelesTexto,
    nivelesAudio: s.nivelesAudio,
    nombreCarrilTexto: s.nombreCarrilTexto,
    nombreCarrilAudio: s.nombreCarrilAudio,
    altoFilaAudio: s.altoFilaAudio,
    altoFilaTexto: s.altoFilaTexto,
    ordenCarriles: s.ordenCarriles,
    audios: s.audios,
    capas: s.capas,
    impactos: s.impactos,
    marco: s.marco,
    volumenGlobal: s.volumenGlobal,
    audioRegiones: s.audioRegiones,
    resolucion: s.resolucion,
    resolucionAuto: s.resolucionAuto,
    lienzoManual: s.lienzoManual,
    colorFondo: s.colorFondo,
    fondo: s.fondo,
    desenfoqueFondo: s.desenfoqueFondo,
    fondoGiro: s.fondoGiro,
  }
}

// vuelca una foto en el estado. si el elemento que estaba seleccionado ya no
// existe en la foto restaurada, la selección se limpia para no dejar apuntando a
// algo que desapareció; el resto de la selección y el cabezal se respetan
export function restaurarDocumento(doc: Documento, s: EstadoEditor): Partial<EstadoEditor> {
  const clip = s.clipSeleccionado && doc.pista.clips.some((c) => c.id === s.clipSeleccionado)
    ? s.clipSeleccionado
    : null
  const capa = s.capaSeleccionada && doc.capas.some((c) => c.id === s.capaSeleccionada)
    ? s.capaSeleccionada
    : null
  const region = s.regionSeleccionada && doc.audioRegiones.some((r) => r.id === s.regionSeleccionada)
    ? s.regionSeleccionada
    : null
  return {
    ...doc,
    clipSeleccionado: clip,
    capaSeleccionada: capa,
    regionSeleccionada: region,
  }
}

// el historial de deshacer no tiene tope. cada paso guarda una foto del documento, y como
// el estado se actualiza de forma inmutable esas fotos comparten casi todo con la anterior,
// así que miles de pasos pesan poco. se reinicia solo al abrir otro proyecto, que es cuando
// el usuario espera empezar de cero

// nombres de las acciones que tocan el documento. son las únicas que se envuelven
// para capturar antes de mutar. seleccionar, mover el cabezal, el zoom o cambiar
// de herramienta no entran, porque no son parte de lo que se deshace
export const ACCIONES_DOCUMENTO: (keyof EstadoEditor)[] = [
  'agregarDesdeAsset',
  'quitarClip',
  'separarAudio',
  'duplicarClip',
  'moverClip',
  'recortarClip',
  'estirarVelocidad',
  'setVelocidadClip',
  'setTono',
  'resetTono',
  'actualizarEncuadre',
  'girarClip',
  'resetEncuadre',
  'recortarClipImagen',
  'resetRecorteClipImagen',
  'agregarEfecto',
  'actualizarEfecto',
  'quitarEfecto',
  'reordenarEfecto',
  'moverEfectoA',
  'reemplazarEfecto',
  'ponerEfectoEncima',
  'setTransicion',
  'setTransicionEfecto',
  'setTransicionSalida',
  'agregarImpacto',
  'moverImpacto',
  'recortarImpacto',
  'actualizarImpacto',
  'quitarImpacto',
  'duplicarImpacto',
  'dividirEnCabezal',
  'cerrarHueco',
  'agregarPista',
  'insertarPistaEn',
  'quitarPista',
  'setAltoPista',
  'moverClipAPista',
  'moverClipAPistaEmpujando',
  'duplicarClipEnNuevaPista',
  'alternarSilencioClip',
  'setVolumenClip',
  'setFundido',
  'quitarBloques',
  'moverBloques',
  'moverBloquesDesde',
  'moverCarril',
  'agregarNivelTexto',
  'agregarNivelAudio',
  'duplicarPista',
  'podarPistasVacias',
  'podarNivelesAudioVacios',
  'podarNivelesTextoVacios',
  'quitarNivelTexto',
  'quitarNivelAudio',
  'intercambiarNivelAudio',
  'moverCapaNivel',
  'insertarNivelTexto',
  'insertarNivelAudio',
  'moverAudioNivel',
  'alternarSilencioPista',
  'alternarOcultarPista',
  'alternarBloquearPista',
  'reordenarPista',
  'renombrarPista',
  'renombrarCarril',
  'setAltoCarril',
  'agregarTexto',
  'agregarImagen',
  'agregarCensura',
  'agregarFigura',
  'agregarTrazo',
  'actualizarCapa',
  'quitarCapa',
  'duplicarCapa',
  'duplicarAudio',
  'borrarEn',
  'traerAlFrente',
  'enviarAtras',
  'pegar',
  'alinearCapas',
  'distribuirCapas',
  'moverCapaLienzo',
  'moverCapaTiempo',
  'recortarCapaTiempo',
  'desplazarCapa',
  'registrarPunto',
  'guardarGrabacion',
  'cancelarGrabacion',
  'quitarMovimiento',
  'escalarTrazo',
  'moverKeyframe',
  'quitarKeyframe',
  'insertarKeyframe',
  'suavizarCapa',
  'setTiradorNodo',
  'simplificarCapa',
  'anadirTrazo',
  'limpiarTrazos',
  'anadirTrazoDibujo',
  'deshacerTrazoDibujo',
  'limpiarDibujo',
  'setVolumenGlobal',
  'agregarRegionAudio',
  'actualizarRegionAudio',
  'quitarRegionAudio',
  'duplicarRegionAudio',
  'moverRegionAudio',
  'recortarRegionAudio',
  'moverAudio',
  'recortarAudio',
  'quitarAudio',
  'setVolumenAudio',
  'setFundidoAudio',
  'quitarUsosDeAsset',
  'setLienzo',
  'setLienzoAuto',
  'setColorFondo',
  'setFondo',
  'setDesenfoqueFondo',
  'setFondoGiro',
  'setMarco',
]

// crea las ayudas del historial sobre el set y el get del store
export function crearAyudasHistorial(set: Ajustar, get: Obtener): AyudasHistorial {
  // bandera del gesto en curso y sello de tiempo de la última captura. mientras
  // un gesto sigue abierto (por ejemplo, un arrastre) las capturas repetidas se
  // ignoran, así cientos de fotogramas de movimiento cuentan como un solo paso.
  // el tiempo es una red de seguridad por si el soltar del ratón no llega
  let capturado = false
  let ultimoSello = 0
  // mientras un campo de escritura tiene el foco se abre un gesto continuo: todas
  // las teclas cuentan como un solo paso aunque haya pausas largas, para que
  // deshacer no vaya letra a letra sino que revierta la edición entera de una vez
  let gestoContinuo = false

  // empuja la foto actual a la pila de pasado y borra el futuro, porque tras una
  // edición nueva ya no tiene sentido rehacer lo que se había deshecho
  const preparar = () => {
    const ahora = performance.now()
    if (capturado && (gestoContinuo || ahora - ultimoSello < 500)) {
      ultimoSello = ahora
      return
    }
    const s = get()
    const pasado = [...s.pasado, tomarDocumento(s)]
    set({ pasado, futuro: [] })
    capturado = true
    ultimoSello = ahora
  }

  // al entrar en un campo de texto se arranca el gesto continuo. capturado vuelve
  // a false para que el primer cambio guarde la foto de antes de editar; a partir
  // de ahí todo se agrupa hasta que el campo pierde el foco
  const abrirGesto = () => {
    gestoContinuo = true
    capturado = false
  }

  const finGesto = () => {
    capturado = false
    gestoContinuo = false
  }

  const deshacer = () => {
    const s = get()
    if (s.pasado.length === 0) return
    const anterior = s.pasado[s.pasado.length - 1]
    // lo que se ve ahora pasa al futuro por si el usuario quiere rehacer
    const actual = tomarDocumento(s)
    capturado = false
    set({
      ...restaurarDocumento(anterior, s),
      pasado: s.pasado.slice(0, -1),
      futuro: [...s.futuro, actual],
    })
  }

  const rehacer = () => {
    const s = get()
    if (s.futuro.length === 0) return
    const siguiente = s.futuro[s.futuro.length - 1]
    const actual = tomarDocumento(s)
    capturado = false
    set({
      ...restaurarDocumento(siguiente, s),
      pasado: [...s.pasado, actual],
      futuro: s.futuro.slice(0, -1),
    })
  }

  return { preparar, abrirGesto, finGesto, deshacer, rehacer }
}

// cada acción que toca el documento se envuelve para que tome la foto justo
// antes de mutar. así el historial se llena solo, sin salpicar de llamadas a
// capturar() por toda la interfaz, y la lógica de coalescencia decide si el
// gesto merece un paso nuevo o se funde con el anterior
export function envolverAcciones(acciones: EstadoEditor, set: Ajustar, get: Obtener, preparar: () => void) {
  const tabla = acciones as unknown as Record<string, (...args: unknown[]) => unknown>
  for (const nombre of ACCIONES_DOCUMENTO) {
    const original = tabla[nombre]
    tabla[nombre] = (...args: unknown[]) => {
      // tocar el clip mientras corre (ponerle un efecto, cambiarle el color, moverlo,
      // lo que sea) detiene la reproducción: uno quiere ver el cambio quieto, no que
      // siga pasando el video por debajo. la grabación de movimiento se queda fuera a
      // propósito, porque ahí sí se edita a la vez que se reproduce
      const st = get()
      if (st.reproduciendo && !st.grabandoMovimiento && !st.grabacionActiva) {
        set({ reproduciendo: false })
      }
      preparar()
      return original(...args)
    }
  }
}
