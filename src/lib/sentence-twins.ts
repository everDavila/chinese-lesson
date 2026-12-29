// Frases que dicen lo mismo o casi lo mismo: en «Frases» nunca salen juntas como respuestas, porque una respuesta
// buena saldría mal. Lista revisada a mano sobre HSK 1 a 3 y aprobada por Ever (2026-12-29); lo que se parece por
// las palabras lo quita ya la regla automática (listen-sentence.ts). Las que separa una sola palabra no van aquí:
// oírla es el ejercicio. Detalle en design/practicar/frases/respuestas-parecidas.md.
const PAIRS = `
今天是几月几号？ | 今天几月几日？
书在桌子上面。 | 桌子上有书。
这家饭馆的菜很好吃。 | 这家饭店的菜很好吃。
猫在桌子下面。 | 桌子下有猫。
我们班级有二十个学生。 | 我们班有二十个学生。
天气变冷了。 | 天气冷起来了。
你会讲汉语吗？ | 你会说中文吗？
我很关心他的健康。 | 我担心他的健康。
过马路时请小心。 | 过马路要注意安全。
她比我更高。 | 他的个子比我高。
你叫什么名字？ | 请问你的名字是？
他叫什么名字？ | 请问你的名字是？
是的，他几乎和我一样高。 | 他和我身高一样。
天好像要下雨了。 | 天快要下雨了。
看来明天要下雨。 | 明天可能下雨。
我渴了，想喝水。 | 我的嘴很干，想喝水。
我妻子正在做饭。 | 我妻子现在在准备晚饭。
你是从哪个国家来的？ | 你从哪里来？
这个网站可以学汉语。 | 你可以在网上学汉语。
你最喜欢的饮料是什么？ | 你喜欢喝什么饮料？
你最喜爱的水果是什么？ | 你喜欢哪些水果？
只要努力，就能学好。 | 只有努力，才能学好。
天气太热，把空调打开吧。 | 请打开空调。
请认真听我说。 | 请注意听。
女士们，你们好！ | 女士，你好。
春天到了，到处都是花。 | 春天到了，树都开花了。
这里有药店吗？ | 最近的药店在哪里？
`;

export const SENTENCE_TWINS: readonly (readonly [string, string])[] = PAIRS.trim().split("\n").map((line) => {
  const [a, b] = line.trim().split(" | ");
  return [a, b] as const;
});

const keys = new Set(SENTENCE_TWINS.flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`]));

/** ¿Están en la lista como frases que dicen lo mismo? Da igual el orden. */
export const saySame = (a: string, b: string): boolean => keys.has(`${a}|${b}`);
