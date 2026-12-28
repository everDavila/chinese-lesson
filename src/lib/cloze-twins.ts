// Palabras que en una misma frase pueden valer las dos con la misma traducción: en «Completar» nunca van juntas
// como opciones, porque una respuesta buena saldría mal. Lista revisada a mano sobre HSK 1 a 3 (2026-12-28); lo que
// comparte significado escrito lo quita ya la regla automática (cloze.ts). Las parejas que el español sí distingue
// (哥哥 / 妹妹) no van aquí: son las mejores opciones.
const GROUPS = `
爱 喜欢 喜爱 爱好
不 没 没有
别 不要 不用
穿 带
带 拿
饭店 饭馆 酒店 宾馆
房间 室 屋子 房子
房子 楼
很 非常 真 太 挺 比较 极 十分
高兴 快乐 开心
号 日 号码
好看 漂亮
会 能 可以 行
觉得 想 认为 以为 相信 信 感到
想 要 愿意 需要
看 见 看见
课 节
班 班级 年级
口 嘴
块 元
里 中 里面 中间
哪里 哪儿
那里 那儿 那边
这里 这儿 这边
这样 那样 这么 那么
怎么 怎样 怎么样
来 去
进来 进去
出来 出去 出门
上来 上去
下来 下去
回来 回去
过来 过去
走 去 离开 出发
认识 认得 知道
知道 了解 懂 懂得 明白 清楚
上午 早上
时候 时间
说 讲 说话 告诉
他 她 它
他们 她们 它们
我们 咱们
你 您
外边 外面
问题 难题 题
先生 丈夫 爱人
妻子 爱人 太太
星期 周
星期日 星期天 周日
休息 休假 放假
一下 一会儿
一些 一点儿 有些
再 又 还 也
中文 汉语
外语 语言
住 生活
字 词
做 办 干
帮忙 帮助 帮
本子 笔记本
但 但是 可 可是 只是 不过
还是 或者 或
坏 差
经常 常常
只 只有 才 就
才 刚 刚才
开始 开学 起
路 街 马路
旁边 身边 附近
一起 一块儿
前面 面前
往 向
洗手间 卫生间
运动 锻炼 体育
办法 方法
别的 别人 其他
差不多 几乎
词典 字典
得到 收 收到 受 受到 接
地点 地方
关于 有关
后来 以后 然后
旧 老
遇到 遇见 见面
照相 拍照 照
重要 主要
衬衫 上衣 衣服
小孩儿 孩子 小朋友
孩子 儿子
男孩儿 男生
女孩儿 女生
二 两
多少 几
吗 呢 吧 啊
了 过
公交车 汽车
和 跟 对
为 为了
位 名 个
次 遍
没事 没关系
对不起 不好意思
试 尝
放学 下课
名字 姓名
身高 个子
完 好 结束
今天 天气
`.trim().split("\n").map((line) => line.split(" "));

const twinsOf = new Map<string, Set<string>>();
for (const group of GROUPS) for (const word of group) twinsOf.set(word, new Set([...(twinsOf.get(word) ?? []), ...group]));

export const areTwins = (a: string, b: string) => twinsOf.get(a)?.has(b) ?? false;
