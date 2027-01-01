// Mide la IA de Gramática con las frases de HSK 2 y 3 para escribir: 108 frases, una correcta que no está en la base y una
// mala por consigna; con «sentido», 30 más, casi todas bien escritas pero que dicen otra cosa. Usa las mismas instrucciones que la app. No toca la base. Gasta DeepSeek (≈ USD 0,05): pide GO.
// Uso: node --experimental-strip-types --env-file=.env.local scripts/sondeo-escribir-hsk23.mjs [tope en USD=0.07] [sentido]
import { composeVerdict, costUsd, grammarAiMessages, needsAi, parseJudgement } from "../src/lib/grammar-ai.ts";
import { writeItemsOf } from "../src/lib/grammar-write.ts";

const CAP = Number(process.argv[2] ?? 0.07);
// punto: [correcta, mala]. La mala es «mal», salvo que el tercer dato diga otra cosa.
const CASES = {
  "h2-guo": ["我从来没吃过鱼", "我没过吃鱼"], "h2-zhe": ["她穿着黑裤子", "她穿黑色的裤子着"], "h2-yijing-le": ["我们考试已经开始了", "我们的考试已经了开始"],
  "h2-yao-le": ["火车就要开了", "火车快要了开"], "h2-shiliang": ["我睡了八小时", "我八个小时了睡"], "h2-ci": ["一天吃两次药", "你每天两吃次药"],
  "h2-de-estado": ["我爷爷游泳游得很好", "爷爷游得泳很好"], "h2-resultado": ["我读完这本书了", "我看了完这本书"], "h2-direccion": ["他站了起来", "他起站来了"],
  "h2-cong": ["我们从明天起上课", "我们上课明天从开始"], "h2-wang": ["请往右走", "请走右边往"], "h2-gei": ["我常常给爷爷打电话", "我打电话经常给爷爷"],
  "h2-gen": ["他每天都跟朋友去跑步", "他跟朋友跑步每天"], "h2-bi": ["今天比昨天冷一点", "今天冷一点儿比昨天"], "h2-shi-de": ["我是坐地铁过来的", "我是来的坐地铁"],
  "h2-jianyu": ["妈妈叫我去买鱼", "妈妈让去我买鱼"], "h2-cunxian": ["本子上写着我的名字", "本子上面着写我的名字"], "h2-haishi-pregunta": ["你喝绿茶还是喝咖啡", "你还是喝绿茶咖啡"],
  "h2-haishi-ba": ["咱们还是坐地铁吧", "我们坐地铁还是吧"], "h2-bie": ["别喝那么多咖啡", "你喝别太多咖啡"], "h2-keneng": ["这个星期可能会下雨", "这周下雨可能会"],
  "h2-yi-jiu": ["他一回家就睡觉", "他到家一就睡觉"], "h2-suiran-danshi": ["虽然房间很小但是很舒服", "房间小虽然但是很舒服"], "h2-yinwei-suoyi": ["因为他头疼所以他没来", "所以他没来因为头疼"],
  "h3-ba": ["请你把菜单给我", "请把菜单我给"], "h3-bei": ["我的啤酒被他喝光了", "我的啤酒被喝完他了"], "h3-bi-cantidad": ["这件大衣比衬衫贵两百块", "大衣贵两百块比衬衫"],
  "h3-meiyou-bi": ["我没有他忙", "我那么忙没有他"], "h3-yiyang": ["我弟弟跟我一样高", "弟弟一样高跟我"], "h3-bi-geng": ["今天比昨天还冷", "今天更冷比昨天"],
  "h3-keneng": ["我听不懂这个对话", "我听懂不这段对话"], "h3-quxiang-compuesto": ["经理从外面进来了", "经理走从外面进来了"], "h3-resultado-2": ["我没找到护照", "我找没到我的护照"],
  "h3-qilai-xiaqu": ["我们都想听你继续说下去", "我们都想听你下去说"], "h3-grado": ["北方冬天冷极了", "北方的冬天极了冷"], "h3-yuelaiyue": ["这个国家我越来越喜欢了", "我喜欢越来越这个国家"],
  "h3-yue-yue": ["这本书越看越喜欢", "这本书我看越喜欢越"], "h3-budan-erqie": ["他不但会唱歌而且还会跳舞", "她会不但唱歌而且跳舞"], "h3-ruguo-jiu": ["如果明天下雨我们就不去球场了", "我们就不去球场如果明天下雨"],
  "h3-zhiyao-jiu": ["只要天气好他就骑车上班", "他就骑自行车上班只要天气好"], "h3-zhiyou-cai": ["他只有周末才有休息的时间", "他才有时间休息只有周末"], "h3-weile": ["为了学中文她来中国留学", "她为了来中国留学学习汉语", "meaning"],
  "h3-yibian": ["他一边看着电视一边吃饭", "他吃饭一边看电视一边"], "h3-zhe-accion": ["爷爷经常坐着看报纸", "爷爷常常看报纸坐着"], "h3-xian-zai": ["我们先吃饭然后去看电影", "我们吃饭先再去看电影"],
  "h3-chule": ["除了咖啡他也喜欢喝茶", "除了咖啡以外他喜欢还喝茶"], "h3-you-you": ["这西瓜又大又甜", "这个西瓜大又甜又"], "h3-cai-jiu": ["我爷爷去年才学会用手机", "爷爷才去年学会用手机"],
  "h3-you-zai": ["我爷爷最近又住院了", "爷爷又最近住院了"], "h3-renzhi": ["奶奶什么也不怕", "奶奶都不怕什么"], "h3-yidianr-ye": ["这个蛋糕一点都不甜", "这个蛋糕不一点儿也甜"],
  "h3-fanwen": ["他不是出院了吗", "他已经不是出院了吗"], "h3-huozhe": ["周末我打网球或游泳", "周末我或者打网球游泳"], "h3-dui-laishuo": ["对我来说汉字非常难", "对我汉字来说太难了"],
};

const SENSE = [
  ["h2-shiliang", "我睡了七个小时"], ["h2-de-estado", "爷爷游泳游得很快"], ["h2-resultado", "我看完那本书了"], ["h2-wang", "请往左边走"], ["h2-bi", "今天比昨天热一点儿"], ["h2-shi-de", "我是坐火车来的"],
  ["h2-jianyu", "妈妈不让我去买鱼"], ["h2-bie", "你别喝咖啡"], ["h2-gen", "他每天跟朋友跳舞"], ["h2-yi-jiu", "他一到家就吃饭"], ["h2-yao-le", "火车快要到了"], ["h2-zhe", "她穿着白色的裤子"],
  ["h3-quxiang-compuesto", "客人从外面走进来了"], ["h3-grado", "北方的夏天热极了"], ["h3-yuelaiyue", "我越来越不喜欢这个国家"], ["h3-zhiyou-cai", "只有周末他才没有时间休息"], ["h3-chule", "除了茶以外他还喜欢喝咖啡"], ["h3-renzhi", "奶奶什么都怕"],
  ["h3-cai-jiu", "爷爷今年才学会用手机"], ["h3-fanwen", "他不是已经住院了吗"], ["h3-xian-zai", "我们先看电影再去吃饭"], ["h3-yiyang", "弟弟跟我不一样高"], ["h3-bi-cantidad", "衬衫比大衣贵两百块"], ["h3-qilai-xiaqu", "我们都不想听你说下去"],
  ["h3-bei", "我的啤酒被他喝", "wrong"], ["h3-yiyang", "弟弟跟我高一样", "wrong"], ["h3-ba", "请给我把菜单", "wrong"], ["h3-budan-erqie", "她不但会唱歌而且会跳", "right"], ["h3-ruguo-jiu", "要是明天下雨我们就不去球场", "right"], ["h2-suiran-danshi", "房间虽然小可是很舒服", "right"],
];

const jobs = process.argv[3] === "sentido" ? SENSE.map(([id, text, as = "meaning"]) => [[...writeItemsOf(2), ...writeItemsOf(3)].find((i) => i.point.id === id), text, as]) : [...writeItemsOf(2), ...writeItemsOf(3)].flatMap((item) => {
  const [good, bad, as = "wrong"] = CASES[item.point.id];
  return [[item, good, "right"], [item, bad, as]];
});
let usd = 0, failed = 0, off = 0;
const times = [];
async function one([item, text, expected]) {
  const need = needsAi(text, item.prompt);
  if (!need) return console.log(`· ${item.prompt.id} ${text}: la decide el código`);
  // Parar antes de pasarse: cada llamada cuesta menos de USD 0,001.
  if (usd > CAP - 0.006) { failed++; return console.log(`✗ ${item.prompt.id} ${text}: sin probar, tope de gasto`); }
  const t = Date.now();
  let j = null;
  try {
    const r = await fetch("https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "deepseek-flash", messages: grammarAiMessages(item, need.answer, need.usesPattern), max_tokens: 400, temperature: 0, thinking: { type: "disabled" }, response_format: { type: "json_object" } }),
      signal: AbortSignal.timeout(8000),
    });
    const body = await r.json();
    usd += costUsd(body.usage?.prompt_tokens ?? 0, body.usage?.completion_tokens ?? 0);
    j = parseJudgement(body.choices?.[0]?.message?.content ?? "");
  } catch { /* cuenta como sin respuesta */ }
  times.push(Date.now() - t);
  if (!j) { failed++; return console.log(`✗ ${item.prompt.id} ${text}: sin respuesta`); }
  const got = composeVerdict(need.usesPattern, j);
  if (got !== expected) off++;
  console.log(`${got === expected ? "✓" : "✗"} ${item.prompt.id} · ${item.prompt.es} → ${text} · ${got}${got === expected ? "" : ` (esperaba ${expected})`}\n     ${j.explanation} ⟶ ${j.suggested}`);
}
const queue = [...jobs];
await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) await one(queue.shift()); }));
times.sort((a, b) => a - b);
console.log(`\n${jobs.length} frases · ${off} distintas de lo esperado · ${failed} sin respuesta · mediana ${times[times.length >> 1]} ms, máxima ${times.at(-1)} ms · USD ${usd.toFixed(4)}`);
