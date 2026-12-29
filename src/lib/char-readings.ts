import { splitPinyin } from "./pinyin.ts";

// Las otras lecturas de los caracteres sueltos que tienen más de una (教 es jiāo y jiào). En «¿Cómo se lee?» un
// carácter solo, sin frase, no dice cuál toca: ninguna de ellas puede salir como respuesta falsa. Lista escrita a mano
// (2026-12-29) sobre las palabras de un carácter de HSK 1 a 3 y otros frecuentes; al añadir niveles, hay que ampliarla.
// Dentro de una palabra (教室) la lectura es una sola y esto no se mira.
const LIST = `
啊 a ā á ǎ à
吧 ba bā
把 bǎ bà
背 bèi bēi
便 biàn pián
别 bié biè
不 bù bú bu
查 chá zhā
差 chà chā chāi cī
长 cháng zhǎng
车 chē jū
处 chù chǔ
打 dǎ dá
大 dà dài
当 dāng dàng
倒 dǎo dào
得 de dé děi
的 de dí dì dī
地 de dì
都 dōu dū
读 dú dòu
发 fā fà
分 fēn fèn
干 gàn gān
个 gè gě ge
给 gěi jǐ
更 gèng gēng
过 guò guo guō
还 hái huán
行 xíng háng
好 hǎo hào
号 hào háo
喝 hē hè
和 hé hè hú huó huò huo
会 huì kuài
划 huà huá
几 jǐ jī
家 jiā jie
假 jiǎ jià
间 jiān jiàn
见 jiàn xiàn
教 jiāo jiào
角 jiǎo jué
节 jié jiē
觉 jué jiào
卡 kǎ qiǎ
看 kàn kān
可 kě kè
空 kōng kòng
乐 lè yuè
累 lèi léi lěi
里 lǐ li
量 liàng liáng
了 le liǎo
六 liù lù
吗 ma má mǎ
没 méi mò
哪 nǎ něi na
那 nà nèi nā
难 nán nàn
呢 ne ní
胖 pàng pán
跑 pǎo páo
片 piàn piān
切 qiē qiè
扫 sǎo sào
上 shàng shǎng shang
少 shǎo shào
谁 shéi shuí
石 shí dàn
数 shù shǔ
刷 shuā shuà
说 shuō shuì yuè
提 tí dī
调 tiáo diào
头 tóu tou
万 wàn mò
往 wǎng wàng
为 wèi wéi
喂 wèi wéi
下 xià xia
相 xiāng xiàng
要 yào yāo
一 yī yí yì
应 yīng yìng
有 yǒu yòu
雨 yǔ yù
着 zhe zháo zhāo zhuó
这 zhè zhèi
正 zhèng zhēng
只 zhī zhǐ
中 zhōng zhòng
种 zhǒng zhòng chóng
重 zhòng chóng
转 zhuǎn zhuàn
子 zǐ zi
`;

const READINGS = new Map(LIST.trim().split("\n").map((line) => {
  const [char, ...readings] = line.trim().split(" ");
  return [char, new Set(readings)] as const;
}));

/** El pinyin sin espacios ni mayúsculas: dos con el mismo son la misma lectura. */
export const readingKey = (pinyin: string) => splitPinyin(pinyin).join("").toLowerCase();

/** ¿También se puede leer `hanzi`, suelto, como `pinyin`? */
export const alsoReads = (hanzi: string, pinyin: string): boolean => READINGS.get(hanzi)?.has(readingKey(pinyin)) ?? false;
