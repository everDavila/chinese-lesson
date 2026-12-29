// Tanda 2 de la auditoría integral 2026-12-10 (reports/AUDITORIA-INTEGRAL-2026-12-10.md §6.1):
// entradas sin uso libre, primeras frases negadas, traducciones rotas, frases por encima del nivel
// y español peninsular (perfecto compuesto y léxico). El pinyin de 一/不 va aparte
// (scripts/normalizar-pinyin.mjs).
// Simula por defecto. Uso: node scripts/corregir-ejemplos-tanda2.mjs [--aplicar]
//
// Operaciones:
//   G(zh, campos)          cambia la frase en TODAS las entradas donde aparece (zh, pinyin, es, en).
//   R(n, o, zh, nueva)     reemplaza una frase en una entrada concreta.
//   ORD(n, o, [zh, ...])   reordena una entrada (permutación exacta de sus frases).
// Nunca se reduce el número de frases de una entrada: el sync actualiza por posición y no borra.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const aplicar = process.argv.includes('--aplicar')
const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', 'contenido')
const nueva = (zh, pinyin, es, en) => ({ zh, pinyin, es, en, origin: 'ai', source: 'codex-editorial', license: null })
const G = (zh, set) => ({ tipo: 'G', zh, set })
const R = (n, o, zh, s) => ({ tipo: 'R', n, o, zh, s })
const ORD = (n, o, orden) => ({ tipo: 'ORD', n, o, orden })

const OPS = [
  // ── Entradas sin uso libre o que empiezan por la negada (§6.1, flecos del §3) ──
  ORD(1, 44, ['对！', '你说对了。', '对，是我的。', '不对。']),
  R(1, 172, '他回日本了。', nueva('六月一日是星期几？', 'Liù yuè yī rì shì xīngqī jǐ?', '¿Qué día de la semana es el 1 de junio?', 'What day of the week is June 1st?')),
  R(1, 287, '我是只猫吗？', nueva('我家有两只狗。', 'Wǒ jiā yǒu liǎng zhī gǒu.', 'En mi casa hay dos perros.', 'We have two dogs at home.')),
  R(1, 80, '后天来。', nueva('下课后我去你家。', 'Xià kè hòu wǒ qù nǐ jiā.', 'Después de clase voy a tu casa.', "After class I'll go to your place.")),
  R(1, 80, '请后天来吧。', nueva('三天后见。', 'Sān tiān hòu jiàn.', 'Nos vemos en tres días.', 'See you in three days.')),
  ORD(1, 80, ['下课后我去你家。', '三天后见。', '后天见。']),
  R(1, 81, '请回来。', nueva('他回学校了。', 'Tā huí xuéxiào le.', 'Volvió a la escuela.', 'He went back to school.')),
  R(1, 81, '明天回来。', nueva('你什么时候回中国？', 'Nǐ shénme shíhou huí Zhōngguó?', '¿Cuándo vuelves a China?', 'When are you going back to China?')),
  ORD(1, 81, ['他回学校了。', '你什么时候回中国？', '我回来了！']),
  R(1, 110, '看那里。', nueva('学校里有很多人。', 'Xuéxiào lǐ yǒu hěn duō rén.', 'En la escuela hay mucha gente.', 'There are a lot of people at school.')),
  R(1, 110, '哪里？', nueva('书里有一个字我不认识。', 'Shū lǐ yǒu yí ge zì wǒ bú rènshi.', 'En el libro hay un carácter que no conozco.', "There's a character in the book I don't know.")),
  R(1, 267, '下雨吗？', nueva('雨很大。', 'Yǔ hěn dà.', 'Llueve muy fuerte.', "It's raining hard.")),
  R(1, 267, '下雨了。', nueva('雨小了。', 'Yǔ xiǎo le.', 'Ya llueve menos.', 'The rain has let up.')),
  ORD(1, 267, ['雨很大。', '今天下雨。', '雨小了。']),
  R(2, 345, '我不跟你要好了。', nueva('我跟妈妈去商店。', 'Wǒ gēn māma qù shāngdiàn.', 'Voy a la tienda con mi mamá.', "I'm going to the store with my mom.")),
  R(2, 345, '跟我们来。', nueva('你跟他说了吗？', 'Nǐ gēn tā shuō le ma?', '¿Ya se lo dijiste?', 'Did you tell him?')),
  R(2, 327, '打电话回家！', nueva('他很喜欢打球。', 'Tā hěn xǐhuan dǎ qiú.', 'Le encanta jugar a la pelota.', 'He loves playing ball.')),
  R(2, 327, '打开电脑。', nueva('别打他！', 'Bié dǎ tā!', '¡No le pegues!', "Don't hit him!")),
  ORD(2, 327, ['他很喜欢打球。', '别打他！', '打电话给我！']),
  R(2, 431, '我有时间。', nueva('我上课时不说话。', 'Wǒ shàngkè shí bù shuōhuà.', 'Cuando estoy en clase, no hablo.', "I don't talk during class.")),
  R(2, 431, '我时间不多。', nueva('下雨时，路上人很少。', 'Xià yǔ shí, lùshang rén hěn shǎo.', 'Cuando llueve, hay poca gente en la calle.', 'When it rains, there are few people out.')),
  R(2, 442, '好问题。', nueva('这个题你会吗？', 'Zhège tí nǐ huì ma?', '¿Sabes resolver este ejercicio?', 'Can you do this problem?')),
  R(2, 316, '我不出名。', nueva('出了什么事？', 'Chū le shénme shì?', '¿Qué pasó?', 'What happened?')),
  G('我出去了。', { en: 'I went out.' }),
  R(2, 304, '你九点上班。', nueva('我们班有二十个学生。', 'Wǒmen bān yǒu èrshí ge xuésheng.', 'En nuestra clase hay veinte estudiantes.', 'There are twenty students in our class.')),
  ORD(2, 304, ['我们班有二十个学生。', '你在上班吗？', '你什么时候上班？']),
  R(2, 442, '你有什么问题？', nueva('第三题我不会。', 'Dì sān tí wǒ bú huì.', 'No sé resolver la tercera pregunta.', "I can't do question three.")),
  ORD(2, 442, ['这个题你会吗？', '第三题我不会。', '有什么问题吗？']),
  R(2, 499, '我六点左右起床。', nueva('往左走就到了。', 'Wǎng zuǒ zǒu jiù dào le.', 'Ve a la izquierda y ya llegas.', "Go left and you're there.")),
  R(2, 499, '他五点左右会回来。', nueva('你往左看，看见了吗？', 'Nǐ wǎng zuǒ kàn, kànjiàn le ma?', 'Mira a la izquierda. ¿Lo ves?', 'Look to the left. Do you see it?')),
  ORD(2, 499, ['往左走就到了。', '你往左看，看见了吗？', '出口在左边。']),
  G('出口在左边。', { es: 'La salida está a la izquierda.', en: 'The exit is on the left.' }),
  R(2, 481, '我六点左右起床。', nueva('往右走。', 'Wǎng yòu zǒu.', 'Ve a la derecha.', 'Go right.')),
  R(2, 481, '他五点左右会回来。', nueva('他往右看了看。', 'Tā wǎng yòu kàn le kàn.', 'Miró hacia la derecha.', 'He glanced to the right.')),
  ORD(2, 481, ['往右走。', '他往右看了看。', '他左右看了看。']),
  R(3, 706, '我不接受。', nueva('我去机场接你。', 'Wǒ qù jīchǎng jiē nǐ.', 'Voy a recogerte al aeropuerto.', "I'll pick you up at the airport.")),
  R(3, 706, '不要接近我。', nueva('你怎么不接电话？', 'Nǐ zěnme bù jiē diànhuà?', '¿Por qué no contestas el teléfono?', "Why aren't you answering the phone?")),
  R(3, 706, '你们不接受信用卡？', nueva('妈妈来学校接我了。', 'Māma lái xuéxiào jiē wǒ le.', 'Mi mamá vino a recogerme a la escuela.', 'Mom came to pick me up from school.')),
  R(3, 838, '他接受了她的礼物。', nueva('这本书很受学生喜欢。', 'Zhè běn shū hěn shòu xuésheng xǐhuan.', 'Este libro les gusta mucho a los estudiantes.', 'This book is very popular with students.')),
  R(3, 589, '我们见面的地点是学校门口。', nueva('地很干净。', 'Dì hěn gānjìng.', 'El piso está muy limpio.', 'The floor is very clean.')),
  R(3, 589, '从草地里出来。', nueva('东西都放在地上。', 'Dōngxi dōu fàng zài dì shang.', 'Todas las cosas están en el suelo.', 'Everything is on the floor.')),
  ORD(3, 589, ['地很干净。', '东西都放在地上。', '你必须扫地。']),
  R(3, 708, '这是我们多雨的季节。', nueva('今天我有三节课。', 'Jīntiān wǒ yǒu sān jié kè.', 'Hoy tengo tres clases.', 'I have three classes today.')),
  R(3, 708, '秋天是我最喜爱的季节。', nueva('这节课很有意思。', 'Zhè jié kè hěn yǒu yìsi.', 'Esta clase es muy interesante.', 'This class is very interesting.')),
  ORD(3, 708, ['今天我有三节课。', '这节课很有意思。', '我最喜欢的季节是秋天。']),
  R(3, 981, '她在中间。', nueva('我们三个人中，他最高。', 'Wǒmen sān ge rén zhōng, tā zuì gāo.', 'De nosotros tres, él es el más alto.', 'Of the three of us, he is the tallest.')),
  R(3, 981, '欢迎来到中国！', nueva('这些书中，我最喜欢这本。', 'Zhèxiē shū zhōng, wǒ zuì xǐhuan zhè běn.', 'De estos libros, este es el que más me gusta.', 'Of these books, I like this one best.')),
  ORD(3, 981, ['我们三个人中，他最高。', '这些书中，我最喜欢这本。', '我在中国。']),

  R(1, 147, '我会给点你好东西。', nueva('老师，你好！', 'Lǎoshī, nǐ hǎo!', '¡Hola, profesor!', 'Hello, teacher!')),
  ORD(1, 147, ['你好！', '老师，你好！', '你好吗？']),
  G('再检查一边。', { zh: '再检查一遍。', pinyin: 'Zài jiǎnchá yí biàn.' }),

  // ── Traducciones rotas o erróneas (§6.1) ──
  G('我是这里的外地人。', { es: 'No soy de aquí; vengo de otra ciudad.', en: "I'm not from around here." }),
  G('我下个月要搬家了。', { es: 'Me mudo el mes que viene.', pinyin: 'Wǒ xià ge yuè yào bānjiā le.' }),
  G('我前年去了中国。', { es: 'Fui a China hace dos años.' }),
  G('前年夏天我们去了海边。', { es: 'Hace dos veranos fuimos a la playa.' }),
  G('他不但会说汉语，还会说中文。', { zh: '他不但会说汉语，还会写汉字。', pinyin: 'Tā búdàn huì shuō Hànyǔ, hái huì xiě Hànzì.', es: 'No solo habla chino: también sabe escribir caracteres.', en: 'He not only speaks Chinese, he can also write characters.', origin: 'ai', source: 'codex-editorial', license: null }),
  G('你最近是不是身体有点不舒服？', { pinyin: 'Nǐ zuìjìn shì bu shì shēntǐ yǒudiǎn bù shūfu?', es: '¿Últimamente no te sientes bien?', en: "Haven't you been feeling well lately?" }),
  G('我有一些书。', { pinyin: 'Wǒ yǒu yìxiē shū.', es: 'Tengo algunos libros.', en: 'I have some books.' }),
  G('我的书被他拿走了。', { es: 'Mi libro se lo llevó él.' }),
  G('门被他关上了。', { es: 'La puerta la cerró él.' }),
  G('苹果被他吃完了。', { es: 'La manzana se la comió él.' }),
  G('我们换一下吧。', { es: 'Intercambiemos.', en: "Let's swap." }),
  G('我在去医院的路上。', { en: "I'm on my way to the hospital." }),
  G('我正在去第四医院的路上。', { es: 'Voy de camino al hospital número cuatro.', en: "I'm on my way to Hospital No. 4." }),
  G('快点！', { es: '¡Apúrate!' }),
  G('你不懂这句句子，不是吗？', { zh: '你不懂这个句子，不是吗？', pinyin: 'Nǐ bù dǒng zhège jùzi, bú shì ma?' }),
  G('我们一起游戏吧。', { zh: '我们一起玩游戏吧。', pinyin: 'Wǒmen yìqǐ wán yóuxì ba.', es: 'Juguemos juntos.', en: "Let's play a game together.", origin: 'ai', source: 'codex-editorial', license: null }),
  G('我在休假。', { es: 'Estoy de vacaciones.' }),
  G('我没有遇见她。', { es: 'No me la encontré.' }),

  // ── Frases por encima del nivel (validate-content.mjs) ──
  G('他每天吃两个包子。', { zh: '他早上吃了两个包子。', pinyin: 'Tā zǎoshang chī le liǎng ge bāozi.', es: 'En la mañana se comió dos baozi.', en: 'He had two steamed buns this morning.' }),
  G('不要走！', { zh: '不要去！', pinyin: 'Búyào qù!', es: '¡No vayas!', en: "Don't go!" }),
  G('请开门。', { zh: '请开一下电脑。', pinyin: 'Qǐng kāi yíxià diànnǎo.', es: 'Enciende la computadora, por favor.', en: 'Please turn on the computer.' }),
  G('这位女士是我的老师。', { zh: '女士们，你们好！', pinyin: 'Nǚshìmen, nǐmen hǎo!', es: '¡Hola, señoras!', en: 'Hello, ladies!' }),
  G('我去年去了北京。', { zh: '我去年去了中国。', pinyin: 'Wǒ qùnián qù le Zhōngguó.', es: 'El año pasado fui a China.', en: 'I went to China last year.' }),
  G('请等一下。', { zh: '请看一下。', pinyin: 'Qǐng kàn yíxià.', es: 'Échale un vistazo, por favor.', en: 'Please take a look.' }),
  G('你怎么过周末？', { zh: '你怎么过生日？', pinyin: 'Nǐ zěnme guò shēngrì?', es: '¿Cómo vas a pasar tu cumpleaños?', en: 'How are you spending your birthday?' }),
  G('这碗面很好吃。', { zh: '这个面很好吃。', pinyin: 'Zhège miàn hěn hǎochī.' }),
  G('我先下去买东西。', { zh: '我下去买水。', pinyin: 'Wǒ xiàqù mǎi shuǐ.', es: 'Bajo a comprar agua.', en: "I'm going down to buy water." }),
  G('你的样子一点也没变化。', { zh: '你一点也没变化。', pinyin: 'Nǐ yìdiǎn yě méi biànhuà.', es: 'No cambiaste nada.', en: "You haven't changed at all." }),
  G('他今天穿了一件白衬衫。', { zh: '他今天穿了一件新衬衫。', pinyin: 'Tā jīntiān chuān le yí jiàn xīn chènshān.', es: 'Hoy se puso una camisa nueva.', en: 'He is wearing a new shirt today.' }),
  G('你这次的成绩进步了。', { zh: '你这次的成绩很好。', pinyin: 'Nǐ zhè cì de chéngjì hěn hǎo.', es: 'Esta vez sacaste muy buenas notas.', en: 'Your grades are very good this time.' }),
  G('我得到了一份礼物。', { zh: '我得到了老师的帮助。', pinyin: 'Wǒ dédào le lǎoshī de bāngzhù.', es: 'Recibí la ayuda del profesor.', en: 'I got help from the teacher.' }),
  G('他的耳朵很红。', { zh: '他的耳朵很大。', pinyin: 'Tā de ěrduo hěn dà.', es: 'Tiene las orejas muy grandes.', en: 'His ears are very big.' }),
  G('我们每个星期都复习生词。', { zh: '我们每个星期都复习。', pinyin: 'Wǒmen měi ge xīngqī dōu fùxí.', es: 'Repasamos todas las semanas.', en: 'We review every week.' }),
  G('这里的环境很好，空气也干净。', { zh: '这里的环境很好，也很干净。', pinyin: 'Zhèlǐ de huánjìng hěn hǎo, yě hěn gānjìng.', es: 'Aquí el entorno es muy bueno y también muy limpio.', en: "The environment here is good, and it's clean too." }),
  G('这道难题谁会做？', { zh: '这个难题谁会做？', pinyin: 'Zhège nántí shéi huì zuò?', es: '¿Quién sabe resolver este problema difícil?', en: 'Who can solve this hard problem?' }),
  G('我明天想请一天假。', { zh: '我明天想请假。', pinyin: 'Wǒ míngtiān xiǎng qǐngjià.', es: 'Mañana quiero pedir permiso para faltar.', en: 'I want to ask for tomorrow off.' }),
  G('你的行李重吗？', { zh: '你的行李多吗？', pinyin: 'Nǐ de xíngli duō ma?', es: '¿Traes mucho equipaje?', en: 'Do you have a lot of luggage?' }),
  G('天气会影响我的心情。', { zh: '天气不会影响我们的旅游。', pinyin: 'Tiānqì bú huì yǐngxiǎng wǒmen de lǚyóu.', es: 'El clima no afectará nuestro viaje.', en: "The weather won't affect our trip." }),
  G('我的邮箱满了。', { zh: '这是我的邮箱。', pinyin: 'Zhè shì wǒ de yóuxiāng.', es: 'Este es mi correo electrónico.', en: 'This is my email address.' }),

  // ── Español: perfecto compuesto → pretérito simple (registro latinoamericano) ──
  G('他到了吗？', { es: '¿Ya llegó?' }),
  G('我回国后很忙。', { es: 'Desde que volví a mi país estoy muy ocupado.' }),
  G('我回来了！', { es: '¡Ya volví!' }),
  G('看！火车来了！', { es: '¡Mira, ya llegó el tren!' }),
  G('我今天看见她了。', { es: 'Hoy la vi.' }),
  G('她来了！', { es: '¡Ya vino!' }),
  G('下了一个上午的大雨。', { es: 'Llovió fuerte toda la mañana.' }),
  G('他怎么了？', { es: '¿Qué le pasó?' }),
  G('听见你说的了。', { es: 'Te oí.' }),
  G('你吃晚饭了吗？', { es: '¿Ya cenaste?' }),
  G('你还没有吃晚饭？', { es: '¿Todavía no cenaste?' }),
  G('还没有吃午饭吗？', { es: '¿Todavía no almorzaste?' }),
  G('你睡得好吗？', { es: '¿Dormiste bien?' }),
  G('我见过。', { es: 'Ya lo vi antes.' }),
  G('吃过饭了没有？', { es: '¿Ya comiste?' }),
  G('你吃过晚饭了吗？', { es: '¿Ya cenaste?' }),
  G('天气冷起来了。', { es: 'Empezó a hacer frío.' }),
  G('卖完了！', { es: '¡Se vendió todo!' }),
  G('我写完了。', { es: 'Terminé de escribir.' }),
  G('爷爷买给我的！', { es: '¡Me lo compró el abuelo!' }),
  G('我等了你半天了！', { es: '¡Llevo un buen rato esperándote!' }),
  G('我变了这么多吗？', { es: '¿Cambié tanto?' }),
  G('这几年上海的变化很快。', { es: 'En estos años Shanghái cambió muy rápido.' }),
  G('我的书不见了，你看到了吗？', { es: 'Mi libro desapareció. ¿Lo viste?' }),
  G('春天到了。', { es: 'Llegó la primavera.' }),
  G('你打扫你的房间了吗？', { es: '¿Limpiaste tu habitación?' }),
  G('谁做的这个蛋糕？', { es: '¿Quién hizo este pastel?' }),
  G('我丢了手表。', { es: 'Perdí mi reloj.' }),
  G('那里发生什么了？', { es: '¿Qué pasó ahí?' }),
  G('这家公司发展得很好。', { es: 'A esta empresa le fue muy bien.' }),
  G('你放假的时候做了什么？', { es: '¿Qué hiciste en tus vacaciones?' }),
  G('谁写了这两封信？', { es: '¿Quién escribió estas dos cartas?' }),
  G('你干得很好。', { es: 'Lo hiciste muy bien.' }),
  G('你去过哪些国家？', { es: '¿Qué países conoces?' }),
  G('现在假期结束了。', { es: 'Las vacaciones ya terminaron.' }),
  G('我的假期一下就过完了。', { es: 'Las vacaciones se me pasaron volando.' }),
  G('你结束了吗？', { es: '¿Ya terminaste?' }),
  G('你明白了吗？', { es: '¿Entendiste?' }),
  G('他胖起来了。', { es: 'Él engordó.' }),
  G('可不容易。', { es: 'No fue nada fácil.' }),
  G('我收到了您的信。', { es: 'Recibí su carta.' }),
  G('我听说你病了。', { es: 'Me dijeron que estabas enfermo.' }),
  G('听说你不来。', { es: 'Me dijeron que no vienes.' }),
  G('听说她结婚了。', { es: 'Me dijeron que se casó.' }),
  G('我在外地生活了很久。', { es: 'Viví mucho tiempo fuera de mi ciudad.' }),
  G('我现在已经习惯它了。', { es: 'Ya me acostumbré.' }),
  G('我们以前见过吗？', { es: '¿Nos conocemos de antes?' }),
  G('月亮已经出来了。', { es: 'Ya salió la luna.' }),
  G('终于不下雨了。', { es: 'Por fin dejó de llover.' }),
  G('你最近忙不忙？', { es: '¿Estás muy ocupado estos días?' }),
  G('他去那儿了吗？', { es: '¿Fue allá?' }),
  G('你去过上海吗？', { es: '¿Alguna vez fuiste a Shanghái?' }),

  // ── Español: léxico peninsular → latino neutro ──
  G('我的爱好是看书。', { es: 'Mi pasatiempo es leer.' }),
  G('你的爱好是什么？', { es: '¿Cuál es tu pasatiempo?' }),
  G('我的爱好是打羽毛球。', { es: 'Mi pasatiempo es jugar bádminton.' }),
  G('你有什么兴趣？', { es: '¿Qué cosas te interesan?' }),
  G('火车票贵吗？', { es: '¿Los boletos de tren son caros?' }),
  G('她没有票。', { es: 'Ella no tiene boleto.' }),
  G('我是服务员。', { es: 'Soy mesero.' }),
  G('需要服务员。', { es: 'Se necesita mesero.' }),
  G('妈妈做蛋糕。', { es: 'Mamá está haciendo un pastel.' }),
  G('这块蛋糕很甜。', { es: 'Este pastel está muy dulce.' }),
]

const datos = {}
for (const n of [1, 2, 3]) datos[n] = JSON.parse(readFileSync(join(raiz, `ejemplos-hsk${n}-curados-codex.json`), 'utf8'))
const entrada = (n, o) => {
  const e = datos[n].examples.find((x) => x.sourceOrder === o)
  if (!e) throw new Error(`HSK${n} ${o} no existe`)
  return e
}
const nuevas = new Set()
let cambios = 0
for (const op of OPS) {
  if (op.tipo === 'G') {
    let hits = 0
    for (const n of [1, 2, 3]) for (const e of datos[n].examples) for (const s of e.sentences) {
      if (s.zh !== op.zh) continue
      // Si cambia el chino, la frase deja de ser la de la fuente abierta: pasa a editorial.
      if (op.set.zh && op.set.zh !== s.zh) { Object.assign(s, { origin: 'ai', source: 'codex-editorial', license: null }); delete s.sourceSentenceId }
      Object.assign(s, op.set); hits++
    }
    if (!hits) throw new Error(`G: no encuentro «${op.zh}»`)
    if (op.set.zh) nuevas.add(op.set.zh)
    console.log(`G ×${hits} ${op.zh} → ${JSON.stringify(op.set)}`)
    cambios += hits
  } else if (op.tipo === 'R') {
    const e = entrada(op.n, op.o)
    const i = e.sentences.findIndex((s) => s.zh === op.zh)
    if (i < 0) throw new Error(`R: ${e.hanzi} no tiene «${op.zh}»`)
    e.sentences[i] = op.s; nuevas.add(op.s.zh); cambios++
    console.log(`R ${e.hanzi}: ${op.zh} → ${op.s.zh} · ${op.s.es}`)
  } else {
    const e = entrada(op.n, op.o)
    const actual = e.sentences.map((s) => s.zh)
    if (actual.length !== op.orden.length || op.orden.some((z) => !actual.includes(z)))
      throw new Error(`ORD ${e.hanzi}: ${actual.join(' | ')} ≠ ${op.orden.join(' | ')}`)
    e.sentences = op.orden.map((z) => e.sentences.find((s) => s.zh === z)); cambios++
    console.log(`ORD ${e.hanzi}: ${op.orden.join(' | ')}`)
  }
}
if (aplicar) for (const n of [1, 2, 3]) writeFileSync(join(raiz, `ejemplos-hsk${n}-curados-codex.json`), JSON.stringify(datos[n], null, 2).replace(/\n/g, '\r\n') + '\r\n')
console.log(`\n${aplicar ? '[aplicado]' : '[simulación]'} ${OPS.length} operaciones, ${cambios} cambios, ${nuevas.size} textos chinos nuevos`)
console.log(`TEXTOS: ${[...nuevas].join('|')}`)
