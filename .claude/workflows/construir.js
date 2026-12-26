export const meta = {
  name: 'construir',
  description: 'Equipo de Renshi: programa, revisa (código, seguridad, privacidad), corrige, prueba y deja el commit en la rama',
  whenToUse: 'Cuando Ever dice «corre construir» con una tarea o un brief. args: { tarea, brief?, rama?, disenar?, sensible?, integrar? }',
  phases: [
    { title: 'Diseño', detail: 'arquitecto (Fable), solo si se pide o el cambio es sensible', model: 'fable' },
    { title: 'Programar', detail: 'programador (Opus)' },
    { title: 'Revisar', detail: 'revisor y seguridad (Opus o Fable), privacidad (Sonnet), en paralelo' },
    { title: 'Corregir', detail: 'programador aplica lo bloqueante; revisor confirma' },
    { title: 'Probar', detail: 'pruebas (Sonnet): tsc, eslint, unitarias, Xiaomo, capturas' },
    { title: 'Integrar', detail: 'integrador (Sonnet): bitácora y commit; master y push solo con integrar: master' },
  ],
}

// args: { tarea: string, brief?: string (ruta), rama?: string, disenar?: boolean, sensible?: boolean,
//         integrar?: 'no' | 'rama' | 'master' }   (por defecto 'rama': commit en la rama, sin push)
const A = args || {}
if (!A.tarea) throw new Error('Falta args.tarea: qué hay que construir.')
const rama = A.rama || 'la rama actual (comprueba que no sea master; si lo es, para y dilo)'
const integrar = A.integrar || 'rama'
const brief = A.brief ? ` Brief: ${A.brief} (léelo entero).` : ''
const contexto = `Tarea de Ever: ${A.tarea}.${brief} Rama de trabajo: ${rama}.`

const FINDINGS = {
  type: 'object',
  properties: {
    hallazgos: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          archivo: { type: 'string' },
          linea: { type: 'integer' },
          problema: { type: 'string' },
          escenario: { type: 'string' },
          severidad: { type: 'string', enum: ['bloqueante', 'menor'] },
        },
        required: ['archivo', 'problema', 'escenario', 'severidad'],
      },
    },
    resumen: { type: 'string' },
  },
  required: ['hallazgos', 'resumen'],
}
const BUILT = {
  type: 'object',
  properties: {
    archivos: { type: 'array', items: { type: 'string' } },
    resumen: { type: 'string' },
    sensible: { type: 'boolean', description: 'toca sesión, base, src/actions, migraciones o datos personales' },
    visual: { type: 'boolean', description: 'cambia algo que se ve' },
    pendiente: { type: 'string' },
  },
  required: ['archivos', 'resumen', 'sensible', 'visual'],
}
const TESTED = {
  type: 'object',
  properties: {
    ok: { type: 'boolean' },
    resultados: { type: 'string', description: 'cada comando con su resultado real' },
    fallos: { type: 'array', items: { type: 'string' } },
    capturas: { type: 'array', items: { type: 'string' } },
  },
  required: ['ok', 'resultados', 'fallos'],
}

let plan = ''
if (A.disenar || A.sensible) {
  phase('Diseño')
  plan = await agent(`${contexto} Haz el plan para el programador.`, { agentType: 'arquitecto', label: 'arquitecto', phase: 'Diseño' })
}

phase('Programar')
const built = await agent(
  `${contexto}${plan ? `\n\nPlan del arquitecto:\n${plan}` : ''}\n\nImpleméntalo. No hagas commit.`,
  { agentType: 'programador', label: 'programador', phase: 'Programar', schema: BUILT },
)
if (!built) throw new Error('El programador no entregó: revisa la tarea.')
const sensible = !!(A.sensible || built.sensible)
log(`Programado: ${built.archivos.length} archivos${sensible ? ' · sensible: seguridad con Fable' : ''}`)

const diffNote = `Cambio de esta tarea: ${built.resumen}. Archivos: ${built.archivos.join(', ')}. Revisa con git diff (sin commit todavía) y el código alrededor.`
const review = async (round) => {
  const [rev, seg, priv] = await parallel([
    () => agent(`${contexto}\n${diffNote}`, { agentType: 'revisor', label: `revisor ${round}`, phase: 'Revisar', schema: FINDINGS }),
    () => agent(`${contexto}\n${diffNote}`, { agentType: 'seguridad', label: `seguridad ${round}`, phase: 'Revisar', schema: FINDINGS, ...(sensible ? { model: 'fable' } : {}) }),
    () => agent(`${contexto}\n${diffNote}`, { agentType: 'privacidad', label: `privacidad ${round}`, phase: 'Revisar', schema: FINDINGS }),
  ])
  const all = [['revisor', rev], ['seguridad', seg], ['privacidad', priv]]
  const missing = all.filter(([, r]) => !r).map(([n]) => n)
  if (missing.length) log(`Sin respuesta de: ${missing.join(', ')} (cuenta como no revisado)`)
  return { all, missing, blocking: all.flatMap(([n, r]) => (r ? r.hallazgos.filter((h) => h.severidad === 'bloqueante').map((h) => ({ ...h, de: n })) : [])), minor: all.flatMap(([n, r]) => (r ? r.hallazgos.filter((h) => h.severidad === 'menor').map((h) => ({ ...h, de: n })) : [])) }
}

phase('Revisar')
let r = await review(1)
const minorFindings = r.minor
let rounds = 0
while (r.blocking.length && rounds < 2) {
  rounds++
  phase('Corregir')
  log(`Ronda ${rounds}: ${r.blocking.length} hallazgos bloqueantes`)
  await agent(`${contexto}\nCorrige estos hallazgos bloqueantes (si uno no es real, dilo y no lo toques):\n${JSON.stringify(r.blocking, null, 2)}`, { agentType: 'programador', label: `corrige ${rounds}`, phase: 'Corregir' })
  r = await review(rounds + 1)
}
const unresolved = r.blocking

phase('Probar')
let tested = await agent(`${contexto}\n${diffNote}\nVisual: ${built.visual ? 'sí, haz capturas antes/después si hay base, o solo después' : 'no'}.`, { agentType: 'pruebas', label: 'pruebas 1', phase: 'Probar', schema: TESTED })
let testRounds = 0
while (tested && !tested.ok && testRounds < 2) {
  testRounds++
  await agent(`${contexto}\nLas pruebas fallaron. Corrige la causa, no la prueba (salvo que la prueba esté mal y lo expliques):\n${tested.fallos.join('\n')}`, { agentType: 'programador', label: `arregla pruebas ${testRounds}`, phase: 'Probar' })
  tested = await agent(`${contexto}\n${diffNote}\nVuelve a probar todo.`, { agentType: 'pruebas', label: `pruebas ${testRounds + 1}`, phase: 'Probar', schema: TESTED })
}

phase('Integrar')
const ready = tested && tested.ok && unresolved.length === 0 && r.missing.length === 0
let integration = 'No se integró: '
if (!ready) {
  integration += [!tested ? 'pruebas sin respuesta' : !tested.ok ? 'pruebas en rojo' : '', unresolved.length ? `${unresolved.length} bloqueantes sin resolver` : '', r.missing.length ? `sin revisión de ${r.missing.join(', ')}` : ''].filter(Boolean).join('; ')
} else if (integrar === 'no') {
  integration = 'Listo sin commit (integrar: no).'
} else {
  integration = await agent(
    `${contexto}\nCierra el cambio. Resumen: ${built.resumen}. Archivos: ${built.archivos.join(', ')}. Pruebas: ${tested.resultados}. Capturas: ${(tested.capturas || []).join(', ') || 'ninguna'}. Hallazgos menores no corregidos (anótalos como pendientes en la bitácora): ${JSON.stringify(minorFindings)}.\nintegrar: ${integrar}${integrar === 'master' ? ' (Ever lo autorizó: integra a master y sube las dos ramas)' : ' (solo commit en la rama; sin merge ni push)'}.`,
    { agentType: 'integrador', label: 'integrador', phase: 'Integrar' },
  )
}

return {
  resumen: built.resumen,
  archivos: built.archivos,
  sensible,
  rondasDeCorreccion: rounds,
  bloqueantesSinResolver: unresolved,
  menores: minorFindings,
  pruebas: tested ? tested.resultados : 'sin respuesta',
  capturas: tested ? tested.capturas || [] : [],
  integracion: integration,
  pendiente: built.pendiente || '',
}
