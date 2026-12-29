// Lote §6 del plan (contenido/PLAN-CORRECCION-EJEMPLOS.md), HSK 1: cobertura. Añade una frase libre por entrada.
// Clave: sourceOrder. Simula por defecto. Uso: node scripts/completar-ejemplos-lote6-hsk1.mjs [--aplicar]
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const aplicar = process.argv.includes('--aplicar')
const ruta = join(dirname(fileURLToPath(import.meta.url)), '..', 'contenido', 'ejemplos-hsk1-curados-codex.json')
const f = (zh, pinyin, es, en) => ({ zh, pinyin, es, en, origin: 'ai', source: 'codex-editorial' })

const A = {
  86: f('我家有五口人。', 'Wǒ jiā yǒu wǔ kǒu rén.', 'En mi casa somos cinco.', 'There are five people in my family.'),
  97: f('请开门。', 'Qǐng kāi mén.', 'Abre la puerta, por favor.', 'Please open the door.'),
  99: f('我看书。', 'Wǒ kàn shū.', 'Leo un libro.', 'I read a book.'),
  131: f('你是哪国人？', 'Nǐ shì nǎ guó rén?', '¿De qué país eres?', 'What country are you from?'),
  226: f('桌子下有猫。', 'Zhuōzi xià yǒu māo.', 'Hay un gato debajo de la mesa.', 'There is a cat under the table.'),
  5: f('白天我在学校。', 'Báitiān wǒ zài xuéxiào.', 'De día estoy en la escuela.', 'I am at school during the day.'),
  6: f('这里有三百人。', 'Zhèlǐ yǒu sān bǎi rén.', 'Aquí hay trescientas personas.', 'There are three hundred people here.'),
  8: f('他每天吃两个包子。', 'Tā měitiān chī liǎng ge bāozi.', 'Cada día come dos baozi.', 'He eats two baozi every day.'),
  9: f('桌子上有一个杯子。', 'Zhuōzi shàng yǒu yí ge bēizi.', 'Hay un vaso sobre la mesa.', 'There is a cup on the table.'),
  14: f('谢谢你！不客气！', 'Xièxie nǐ! Bú kèqi!', '¡Gracias! ¡De nada!', "Thank you! You're welcome!"),
  15: f('不要走！', 'Búyào zǒu!', '¡No te vayas!', "Don't go!"),
  19: f('超市在学校那边。', 'Chāoshì zài xuéxiào nàbiān.', 'El supermercado está por la escuela.', 'The supermarket is over by the school.'),
  27: f('我哥哥是大学生。', 'Wǒ gēge shì dàxuéshēng.', 'Mi hermano es universitario.', 'My older brother is a university student.'),
  35: f('你的电话是多少？', 'Nǐ de diànhuà shì duōshao?', '¿Cuál es tu teléfono?', 'What is your phone number?'),
  45: f('对不起，我不知道。', 'Duìbuqǐ, wǒ bù zhīdào.', 'Perdón, no lo sé.', "Sorry, I don't know."),
  51: f('这家饭店的菜很好吃。', 'Zhè jiā fàndiàn de cài hěn hǎochī.', 'La comida de este restaurante es muy rica.', 'The food at this restaurant is delicious.'),
  70: f('我在学汉字。', 'Wǒ zài xué Hànzì.', 'Estoy aprendiendo caracteres chinos.', 'I am learning Chinese characters.'),
  72: f('妈妈做的饭很好吃。', 'Māma zuò de fàn hěn hǎochī.', 'La comida que hace mamá es muy rica.', "The food Mom makes is delicious."),
  74: f('你的名字很好听。', 'Nǐ de míngzi hěn hǎotīng.', 'Tu nombre suena muy bonito.', 'Your name sounds lovely.'),
  75: f('今天很好玩儿。', 'Jīntiān hěn hǎowánr.', 'Hoy fue muy divertido.', 'Today was a lot of fun.'),
  89: f('我有三件衣服。', 'Wǒ yǒu sān jiàn yīfu.', 'Tengo tres prendas.', 'I have three pieces of clothing.'),
  90: f('你吃饺子吗？', 'Nǐ chī jiǎozi ma?', '¿Comes jiaozi?', 'Do you eat dumplings?'),
  93: f('你今年多大？', 'Nǐ jīnnián duō dà?', '¿Cuántos años tienes este año?', 'How old are you this year?'),
  95: f('今天是九月九日。', 'Jīntiān shì jiǔ yuè jiǔ rì.', 'Hoy es 9 de septiembre.', 'Today is September 9th.'),
  100: f('你去医院看病吗？', 'Nǐ qù yīyuàn kànbìng ma?', '¿Vas al hospital a consulta?', 'Are you going to the hospital to see a doctor?'),
  104: f('你家有几口人？', 'Nǐ jiā yǒu jǐ kǒu rén?', '¿Cuántos son en tu familia?', 'How many people are in your family?'),
  105: f('这个五块钱。', 'Zhège wǔ kuài qián.', 'Esto cuesta cinco yuanes.', 'This one is five yuan.'),
  112: f('我的房间是二零五。', 'Wǒ de fángjiān shì èr líng wǔ.', 'Mi habitación es la 205.', 'My room is 205.'),
  121: f('他没事。', 'Tā méishì.', 'Él está bien.', 'He is fine.'),
  127: f('我中午吃面条儿。', 'Wǒ zhōngwǔ chī miàntiáor.', 'Al mediodía como fideos.', 'I eat noodles at noon.'),
  132: f('你要哪个？', 'Nǐ yào nǎge?', '¿Cuál quieres?', 'Which one do you want?'),
  135: f('哪些是你的？', 'Nǎxiē shì nǐ de?', '¿Cuáles son tuyos?', 'Which ones are yours?'),
  137: f('那边是我家。', 'Nàbiān shì wǒ jiā.', 'Mi casa está allá.', 'My home is over there.'),
  139: f('那里有很多人。', 'Nàlǐ yǒu hěn duō rén.', 'Allí hay mucha gente.', 'There are a lot of people there.'),
  141: f('那些是我的书。', 'Nàxiē shì wǒ de shū.', 'Esos son mis libros.', 'Those are my books.'),
  143: f('她有一个男朋友。', 'Tā yǒu yí ge nánpéngyou.', 'Ella tiene novio.', 'She has a boyfriend.'),
  155: f('这位女士是我的老师。', 'Zhè wèi nǚshì shì wǒ de lǎoshī.', 'Esta señora es mi profesora.', 'This lady is my teacher.'),
  157: f('这里的东西很便宜。', 'Zhèlǐ de dōngxi hěn piányi.', 'Aquí las cosas son baratas.', 'Things here are cheap.'),
  168: f('我去年去了北京。', 'Wǒ qùnián qù le Běijīng.', 'El año pasado fui a Pekín.', 'I went to Beijing last year.'),
  177: f('你几点上课？', 'Nǐ jǐ diǎn shàngkè?', '¿A qué hora tienes clase?', 'What time is your class?'),
  178: f('我上午去学校。', 'Wǒ shàngwǔ qù xuéxiào.', 'Por la mañana voy a la escuela.', 'I go to school in the morning.'),
  179: f('我明天不上学。', 'Wǒ míngtiān bú shàngxué.', 'Mañana no voy a la escuela.', "I'm not going to school tomorrow."),
  183: f('你生病了吗？', 'Nǐ shēngbìng le ma?', '¿Estás enfermo?', 'Are you sick?'),
  191: f('我去书店买书。', 'Wǒ qù shūdiàn mǎi shū.', 'Voy a la librería a comprar libros.', 'I go to the bookstore to buy books.'),
  204: f('它们在桌子上。', 'Tāmen zài zhuōzi shàng.', 'Están sobre la mesa.', 'They are on the table.'),
  210: f('我没听见。', 'Wǒ méi tīngjiàn.', 'No oí.', "I didn't hear it."),
  213: f('外边很冷。', 'Wàibian hěn lěng.', 'Afuera hace mucho frío.', "It's very cold outside."),
  214: f('孩子们在玩。', 'Háizimen zài wán.', 'Los niños están jugando.', 'The children are playing.'),
  228: f('你几点下班？', 'Nǐ jǐ diǎn xiàbān?', '¿A qué hora sales del trabajo?', 'What time do you get off work?'),
  229: f('下课了。', 'Xiàkè le.', 'Se acabó la clase.', 'Class is over.'),
  235: f('小朋友，你好！', 'Xiǎopéngyǒu, nǐ hǎo!', '¡Hola, pequeño!', 'Hello, little one!'),
  237: f('他在小学工作。', 'Tā zài xiǎoxué gōngzuò.', 'Trabaja en una primaria.', 'He works at a primary school.'),
  238: f('这个小学生八岁。', 'Zhège xiǎoxuéshēng bā suì.', 'Este escolar tiene ocho años.', 'This primary school pupil is eight.'),
  258: f('水只有一半。', 'Shuǐ zhǐ yǒu yíbàn.', 'Solo hay la mitad del agua.', 'There is only half the water.'),
  259: f('请等一下。', 'Qǐng děng yíxià.', 'Espera un momento, por favor.', 'Please wait a moment.'),
  261: f('我会写一点儿汉字。', 'Wǒ huì xiě yìdiǎnr Hànzì.', 'Sé escribir un poco de caracteres.', 'I can write a few characters.'),
  262: f('我有一些朋友。', 'Wǒ yǒu yìxiē péngyou.', 'Tengo algunos amigos.', 'I have some friends.'),
  264: f('有的人会说汉语。', 'Yǒude rén huì shuō Hànyǔ.', 'Algunas personas hablan chino.', 'Some people can speak Chinese.'),
  266: f('我有些热。', 'Wǒ yǒuxiē rè.', 'Tengo algo de calor.', "I'm a bit hot."),
  268: f('这本书三十元。', 'Zhè běn shū sānshí yuán.', 'Este libro cuesta treinta yuanes.', 'This book costs thirty yuan.'),
  280: f('这边有人吗？', 'Zhèbiān yǒu rén ma?', '¿Hay alguien por aquí?', 'Is anyone over here?'),
  291: f('中午你吃什么？', 'Zhōngwǔ nǐ chī shénme?', '¿Qué comes al mediodía?', 'What do you eat at noon?'),
  292: f('他在中学学习。', 'Tā zài zhōngxué xuéxí.', 'Estudia en secundaria.', 'He studies at a middle school.'),
  293: f('他的女儿是中学生。', 'Tā de nǚ’ér shì zhōngxuéshēng.', 'Su hija es estudiante de secundaria.', 'His daughter is a middle school student.'),
  300: f('谁做饭？', 'Shéi zuò fàn?', '¿Quién cocina?', 'Who is cooking?'),
}

const json = JSON.parse(readFileSync(ruta, 'utf8'))
const nuevas = []
const vistos = new Set()
for (const e of json.examples) {
  const nueva = A[e.sourceOrder]
  if (!nueva) continue
  vistos.add(e.sourceOrder)
  if (e.sentences.some((s) => s.zh === nueva.zh)) throw new Error(`${e.hanzi}: ya existe ${nueva.zh}`)
  e.sentences.push(nueva)
  nuevas.push(nueva.zh)
  console.log(`${e.hanzi}: + ${nueva.zh} · ${nueva.es}`)
}
for (const k of Object.keys(A)) if (!vistos.has(Number(k))) throw new Error(`sourceOrder ${k} no encontrado`)
if (aplicar) writeFileSync(ruta, JSON.stringify(json, null, 2).replace(/\n/g, '\r\n') + '\r\n')
console.log(`\n${aplicar ? '[aplicado]' : '[simulación]'} frases nuevas: ${nuevas.length}\nTEXTOS: ${nuevas.join('|')}`)
