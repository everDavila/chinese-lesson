// Normaliza el pinyin de las frases de ejemplo HSK 1-3 según la doctrina de la app
// (contenido/aprende/paso-02-tonos.md y el matiz de 不):
//   1. 一 y 不 con el cambio de tono marcado: yí/yì ante 4.º/otros tonos, bú ante 4.º tono.
//      一 se queda en yī en ordinales, fechas, cifras y al final (第一, 一月, 十一, 星期一, 唯一).
//   2. Tokens pegados que no son una palabra («Míngtiānjiàn», «Shénmeshíhou») se separan.
//   3. Apóstrofo ante sílaba que empieza por a/o/e dentro de una palabra («nǚ'ér»).
// Alinea cada sílaba con su carácter; si no cuadra (cifras, letras latinas), no toca la frase y
// la lista al final. Simula por defecto. Uso: node scripts/normalizar-pinyin.mjs [--aplicar] [--detalle]
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const aplicar = process.argv.includes('--aplicar')
const detalle = process.argv.includes('--detalle')
const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')

const SILABAS = new Set(`a ai an ang ao ba bai ban bang bao bei ben beng bi bian biao bie bin bing bo bu
ca cai can cang cao ce cen ceng cha chai chan chang chao che chen cheng chi chong chou chu chua chuai chuan chuang chui chun chuo ci cong cou cu cuan cui cun cuo
da dai dan dang dao de dei den deng di dia dian diao die ding diu dong dou du duan dui dun duo e ei en eng er
fa fan fang fei fen feng fo fou fu ga gai gan gang gao ge gei gen geng gong gou gu gua guai guan guang gui gun guo
ha hai han hang hao he hei hen heng hong hou hu hua huai huan huang hui hun huo ji jia jian jiang jiao jie jin jing jiong jiu ju juan jue jun
ka kai kan kang kao ke kei ken keng kong kou ku kua kuai kuan kuang kui kun kuo
la lai lan lang lao le lei leng li lia lian liang liao lie lin ling liu lo long lou lu luan lun luo lv lve
ma mai man mang mao me mei men meng mi mian miao mie min ming miu mo mou mu
na nai nan nang nao ne nei nen neng ni nian niang niao nie nin ning niu nong nou nu nuan nuo nv nve o ou
pa pai pan pang pao pei pen peng pi pian piao pie pin ping po pou pu qi qia qian qiang qiao qie qin qing qiong qiu qu quan que qun
ran rang rao re ren reng ri rong rou ru rua ruan rui run ruo
sa sai san sang sao se sen seng sha shai shan shang shao she shei shen sheng shi shou shu shua shuai shuan shuang shui shun shuo si song sou su suan sui sun suo
ta tai tan tang tao te teng ti tian tiao tie ting tong tou tu tuan tui tun tuo wa wai wan wang wei wen weng wo wu
xi xia xian xiang xiao xie xin xing xiong xiu xu xuan xue xun ya yan yang yao ye yi yin ying yo yong you yu yuan yue yun
za zai zan zang zao ze zei zen zeng zha zhai zhan zhang zhao zhe zhei zhen zheng zhi zhong zhou zhu zhua zhuai zhuan zhuang zhui zhun zhuo zi zong zou zu zuan zui zun zuo`.split(/\s+/))

const TONOS = { ā: ['a', 1], á: ['a', 2], ǎ: ['a', 3], à: ['a', 4], ē: ['e', 1], é: ['e', 2], ě: ['e', 3], è: ['e', 4],
  ī: ['i', 1], í: ['i', 2], ǐ: ['i', 3], ì: ['i', 4], ō: ['o', 1], ó: ['o', 2], ǒ: ['o', 3], ò: ['o', 4],
  ū: ['u', 1], ú: ['u', 2], ǔ: ['u', 3], ù: ['u', 4], ǖ: ['v', 1], ǘ: ['v', 2], ǚ: ['v', 3], ǜ: ['v', 4], ü: ['v', 0] }
const base = (c) => { const l = c.toLowerCase(); return TONOS[l]?.[0] ?? l }
const tonoDe = (sil) => { for (const c of sil.toLowerCase()) if (TONOS[c]?.[1]) return TONOS[c][1]; return 0 }
const esHan = (c) => /\p{Script=Han}/u.test(c)
const vocal = (c) => 'aoe'.includes(c)

// Léxico para decidir si un token pegado es una palabra.
const lexico = new Set(['这个', '那个', '哪个', '这些', '那些', '哪些', '这里', '那里', '哪里', '这儿', '那儿', '哪儿', '什么', '怎么',
  '我们', '你们', '他们', '她们', '它们', '咱们', '一下', '一点儿', '一点', '一些', '一起', '一样', '一定', '一直', '一共', '一会儿', '不要', '不是', '不用', '不会', '不能', '不好', '为什么', '怎么样', '对不起', '没关系', '不客气', '好意思', '不好意思', '有点', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日', '星期天', '周日', '上海', '鞋子', '西兰花', '西蓝花', '早上好', '好久不见', '日本', '日本人', '加拿大', '小孩子', '帮帮忙', '语言学', '火车票', '洗发水', '两千'])
// Nunca se usan para partir: «一个人» es yí ge rén, no yí gèrén.
const noPartirCon = new Set(['个人', '个子'])
const tonoChar = new Map()
for (const f of ['1', '2', '3', '4', '5', '6', '7-9']) {
  for (const w of JSON.parse(readFileSync(join(raiz, 'contenido', `hsk3-level${f}.json`), 'utf8')).words) {
    for (const h of w.hanzi.split(/[/（(）)|｜]/)) if (h) { lexico.add(h.trim()); lexico.add(h.trim().replace(/儿$/, '')) }
    if ([...w.hanzi].length === 1 && w.pinyin && !tonoChar.has(w.hanzi)) tonoChar.set(w.hanzi, tonoDe(w.pinyin.split(/[\s/|]/)[0]))
  }
}
if (existsSync(join(raiz, 'data', 'hsk-levels.json'))) for (const w of Object.keys(JSON.parse(readFileSync(join(raiz, 'data', 'hsk-levels.json'), 'utf8')))) lexico.add(w)
// Tono subyacente de sílabas que suelen escribirse sin marca (neutro) tras 一/不.
for (const [c, t] of Object.entries({ 个: 4, 下: 4, 会: 4, 是: 4, 客: 4, 用: 4, 要: 4, 过: 4, 去: 4, 对: 4 })) tonoChar.set(c, t)

// Divide un token en sílabas: [{ ini, fin, er }] sobre el texto original (mismos índices que la base).
function silabear(tok) {
  const b = [...tok].map(base).join('')
  const n = b.length
  const best = Array(n + 1).fill(null); best[0] = { coste: 0, prev: -1 }
  for (let i = 0; i < n; i++) {
    if (!best[i]) continue
    const tras = i > 0 && b[i - 1] === "'"
    if (b[i] === "'") { if (!best[i + 1] || best[i].coste < best[i + 1].coste) best[i + 1] = { coste: best[i].coste, prev: i, apos: true }; continue }
    for (let len = 1; len <= 6 && i + len <= n; len++) {
      const s = b.slice(i, i + len)
      let er = false
      if (!SILABAS.has(s)) { if (len > 1 && s.endsWith('r') && s !== 'er' && SILABAS.has(s.slice(0, -1))) er = true; else continue }
      const coste = best[i].coste + 1 + (er ? 0.5 : 0) + (i > 0 && !tras && vocal(s[0]) ? 10 : 0)
      if (!best[i + len] || coste < best[i + len].coste) best[i + len] = { coste, prev: i, er }
    }
  }
  if (!best[n]) return null
  const out = []
  for (let k = n; k > 0; k = best[k].prev) if (!best[k].apos) out.unshift({ ini: best[k].prev, fin: k, er: best[k].er })
  return out
}

const informe = { sandhi: [], separados: [], apostrofos: [], sinAlinear: [], dudosos: [] }

// Casos que la regla no resuelve: 一 como cifra y 不 en complemento potencial (neutro).
const MANUAL = {
  '零在一前面。': 'Líng zài yī qiánmiàn.',
  '我只能走路，因为打不到出租车。': 'Wǒ zhǐnéng zǒulù, yīnwèi dǎ bu dào chūzūchē.',
  '让我想一想。': 'Ràng wǒ xiǎng yi xiǎng.',
}

function normalizar(s, etiqueta) {
  if (MANUAL[s.zh]) return MANUAL[s.zh] !== s.pinyin ? MANUAL[s.zh] : null
  // Erhua mal escrita como sílaba aparte: «nǎér» → «nǎr».
  const py = s.pinyin.normalize('NFC').replace(/\b(n[ǎà]|zh[èe])'?ér\b/g, '$1r')
  const partes = py.split(/([\p{L}']+)/u)
  const tokens = [] // { idx en partes, sils: [{txt, er}] }
  for (let p = 1; p < partes.length; p += 2) {
    const sil = silabear(partes[p])
    if (!sil) return informe.sinAlinear.push(`${etiqueta}: token «${partes[p]}»`)
    tokens.push({ p, sils: sil.map((x) => ({ txt: [...partes[p]].slice(x.ini, x.fin).join(''), er: x.er })) })
  }
  const han = [...s.zh].map((c, i) => ({ c, i })).filter((x) => esHan(x.c))
  if (/[0-9A-Za-z]/.test(s.zh)) return informe.sinAlinear.push(`${etiqueta}: cifras o letras en el chino`)
  // Alinear sílabas → caracteres.
  const todas = tokens.flatMap((t) => t.sils.map((x) => ({ t, x })))
  let k = 0
  for (const u of todas) {
    if (k >= han.length) return informe.sinAlinear.push(`${etiqueta}: sobran sílabas`)
    u.h = k; u.c = han[k].c
    k += u.x.er && han[k + 1]?.c === '儿' ? 2 : 1
    if (u.x.er && han[u.h + 1]?.c !== '儿') return informe.sinAlinear.push(`${etiqueta}: «${u.x.txt}» sin 儿`)
  }
  if (k !== han.length) return informe.sinAlinear.push(`${etiqueta}: ${todas.length} sílabas para ${han.length} caracteres`)
  const charEn = (u, d) => han[u.h + d]?.c
  // ¿Hay puntuación entre dos caracteres? (no aplicar sandhi a través de una pausa)
  const pegado = (a, b) => b && han[b.h] && han[b.h].i - han[a.h + (a.x.er ? 1 : 0)].i === 1 + (a.x.er ? 0 : 0) ? true : b && /^[\p{Script=Han}]*$/u.test(s.zh.slice(han[a.h].i + 1, han[b.h].i))

  // 1. Sandhi.
  todas.forEach((u, j) => {
    const b = [...u.x.txt].map(base).join('')
    if (!((u.c === '一' && b === 'yi') || (u.c === '不' && b === 'bu'))) return
    const sig = todas[j + 1] && pegado(u, todas[j + 1]) ? todas[j + 1] : null
    const prev = charEn(u, -1), next = charEn(u, 1)
    const actual = tonoDe(u.x.txt)
    if (actual === 0) return // neutro escrito a propósito (看一看, 是不是, 对不起)
    if (prev && prev === next && sig) return // A一A, A不A
    let tono
    if (u.c === '不') {
      if (!sig) tono = 4
      else { const t = tonoDe(sig.x.txt) || tonoChar.get(sig.c) || 0; if (!t) return informe.dudosos.push(`${etiqueta}: 不 ante «${sig.x.txt}»`); tono = t === 4 ? 2 : 4 }
    } else {
      const numeros = '零一二三四五六七八九十百千万两'
      const ordinal = !sig || prev === '第' || /(星期|礼拜|周)$/.test(s.zh.slice(0, han[u.h].i)) || prev === '唯' || prev === '统' || prev === '万' || (prev && '十'.includes(prev)) ||
        ['月', '号', '楼', '年级'].some((x) => s.zh.slice(han[u.h].i + 1).startsWith(x)) || (next === '日' && prev === '月') ||
        (next && numeros.includes(next) && next !== '千' && next !== '百' && next !== '万') // 一二三
      if (ordinal) tono = 1
      else if (next === '点' && !/^一点(儿|也|都|点|吧|吗|！|。|，|？)|一点[\p{Script=Han}]/u.test(s.zh.slice(han[u.h].i)) ) return informe.dudosos.push(`${etiqueta}: 一点 ¿hora o «un poco»?`)
      else if (next === '点' && /(上午|下午|晚上|早上|中午|凌晨|现在|已经)一点/.test(s.zh) || /一点(钟|半|了。|了！|了？|十|零)/.test(s.zh)) tono = 1
      else { const t = tonoDe(sig.x.txt) || tonoChar.get(sig.c) || 0; if (!t) return informe.dudosos.push(`${etiqueta}: 一 ante «${sig.x.txt}»`); tono = t === 4 ? 2 : 4 }
    }
    if (tono === actual) return
    const V = { 1: 'ī', 2: 'í', 3: 'ǐ', 4: 'ì' }, U = { 1: 'ū', 2: 'ú', 3: 'ǔ', 4: 'ù' }
    const nuevo = [...u.x.txt].map((c) => (TONOS[c.toLowerCase()] ? (u.c === '一' ? V : U)[tono] : c)).join('')
    const final = u.x.txt[0] === u.x.txt[0].toUpperCase() && u.x.txt[0] !== u.x.txt[0].toLowerCase() ? nuevo[0].toUpperCase() + nuevo.slice(1) : nuevo
    informe.sandhi.push(`${etiqueta}: ${u.c}${next ?? ''} ${u.x.txt} → ${final}`)
    u.x.txt = final
  })

  // 2. Separar tokens pegados que no son palabra; 3. apóstrofos.
  for (const t of tokens) {
    const us = todas.filter((u) => u.t === t)
    const palabra = us.map((u) => han.slice(u.h, u.h + (u.x.er ? 2 : 1)).map((x) => x.c).join('')).join('')
    let grupos = [us]
    // Solo se parte lo que la ortografía oficial (GB/T 16159) separa sin duda: frases de 3+ sílabas
    // que no son palabra, y pronombre o partícula pegados a otra palabra («Wǒyào», «dehěn»).
    // Se respetan números (èrshí), reduplicaciones (kànkan), A不A y gentilicios (Zhōngguórén).
    const chars = [...palabra]
    const numeral = chars.every((c) => '零一二三四五六七八九十百千万两'.includes(c))
    const redup = chars.length % 2 === 0 && palabra.slice(0, chars.length / 2) === palabra.slice(chars.length / 2)
    const aNoA = chars.length === 3 && chars[0] === chars[2] && '不没一'.includes(chars[1])
    const gentilicio = chars.length >= 3 && palabra.endsWith('人') && lexico.has(palabra.slice(0, -1))
    const partible = !numeral && !redup && !aNoA && !gentilicio && (chars.length >= 3 || '我你他她它您的得地那这'.includes(chars[0]))
    if (us.length >= 2 && partible && !lexico.has(palabra) && !lexico.has(palabra.replace(/儿$/, ''))) {
      // Máxima coincidencia por la derecha (parte mejor 不下雨 → bú xiàyǔ); 们/子 no quedan sueltos.
      const txt = (u) => han.slice(u.h, u.h + (u.x.er ? 2 : 1)).map((x) => x.c).join('')
      grupos = []
      for (let fin = us.length; fin > 0;) {
        let l = fin
        for (; l > 1; l--) {
          const w = us.slice(fin - l, fin).map(txt).join('')
          if (!noPartirCon.has(w) && (lexico.has(w) || lexico.has(w.replace(/儿$/, '')) || (/[们子]$/.test(w) && lexico.has(w.slice(0, -1))))) break
        }
        grupos.unshift(us.slice(fin - l, fin)); fin -= l
      }
      for (let g = grupos.length - 1; g > 0; g--) if (grupos[g].length === 1 && '们子'.includes(txt(grupos[g][0]))) grupos.splice(g - 1, 2, [...grupos[g - 1], ...grupos[g]])
      if (grupos.length > 1) informe.separados.push(`${etiqueta}: ${partes[t.p]} → ${grupos.map((g) => g.map((u) => u.x.txt).join('')).join(' ')}`)
    }
    partes[t.p] = grupos.map((g) => g.map((u, i) => {
      const b0 = base(u.x.txt[0])
      if (i > 0 && vocal(b0)) { informe.apostrofos.push(`${etiqueta}: …'${u.x.txt}`); return `'${u.x.txt}` }
      return u.x.txt
    }).join('')).join(' ')
  }
  // 什么 partido en dos («shén me»).
  const nuevo = partes.join('').replace(/\b(S|s)hén me\b/g, '$1hénme')
  return nuevo !== py ? nuevo : null
}

let tocadas = 0
for (const n of [1, 2, 3]) {
  const f = join(raiz, 'contenido', `ejemplos-hsk${n}-curados-codex.json`)
  const d = JSON.parse(readFileSync(f, 'utf8'))
  for (const e of d.examples) for (const s of e.sentences) {
    const r = normalizar(s, `HSK${n} ${e.hanzi} «${s.zh}»`)
    if (typeof r === 'string') { if (detalle) console.log(`${s.pinyin}\n  → ${r}`); s.pinyin = r; tocadas++ }
  }
  if (aplicar) writeFileSync(f, JSON.stringify(d, null, 2).replace(/\n/g, '\r\n') + '\r\n')
}
for (const [k, v] of Object.entries(informe)) {
  console.log(`\n## ${k}: ${v.length}`)
  if (detalle || ['sinAlinear', 'dudosos', 'separados'].includes(k)) for (const x of [...new Set(v)]) console.log(`- ${x}`)
}
console.log(`\n${aplicar ? '[aplicado]' : '[simulación]'} ${tocadas} frases con pinyin cambiado`)
