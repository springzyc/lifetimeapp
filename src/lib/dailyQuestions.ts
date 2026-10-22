// 30 paired daily memory prompts (ZH + EN), selected deterministically by day-of-year
const QUESTIONS: Array<{ zh: string; en: string }> = [
  { zh: '7年前的你正在担心什么？现在看来那种担心有意义吗？', en: 'What were you worried about 7 years ago? Does that worry still make sense now?' },
  { zh: '你人生中最意外的一次转折是什么？', en: 'What was the most unexpected turning point in your life?' },
  { zh: '有没有一个你从未告诉任何人的重要决定？', en: 'Is there an important decision you\'ve never told anyone about?' },
  { zh: '哪一次"失败"其实悄悄改变了你的方向？', en: 'Which "failure" quietly changed your direction?' },
  { zh: '你人生中最轻松的一段时光是什么时候？', en: 'When was the most carefree period of your life?' },
  { zh: '有没有一句话，是某个人说的，让你记到了现在？', en: 'Is there a sentence someone said that you still remember today?' },
  { zh: '你人生中第一次感受到"我长大了"是什么时候？', en: 'When did you first feel "I\'ve grown up"?' },
  { zh: '如果你能回去见10年前的自己5分钟，你会说什么？', en: 'If you could visit your 10-years-ago self for 5 minutes, what would you say?' },
  { zh: '你最感激的一段经历是什么？当时感激吗？', en: 'What experience are you most grateful for? Were you grateful at the time?' },
  { zh: '你什么时候第一次感觉到"这个城市是我的家"？', en: 'When did you first feel "this city is my home"?' },
  { zh: '你有没有一段"本来可以不一样"的故事？', en: 'Do you have a story of "it could have been different"?' },
  { zh: '你人生中最勇敢的一个瞬间是什么？', en: 'What was your bravest moment?' },
  { zh: '哪一段友谊对你影响最深，但已经渐渐疏远了？', en: 'Which friendship influenced you most deeply, but has slowly faded?' },
  { zh: '你第一次"真正"赚到钱是什么时候？那种感觉是什么？', en: 'When did you first earn money that felt truly your own? What did that feel like?' },
  { zh: '你有没有一个坚持了很久最终放弃的梦想？', en: 'Is there a dream you held onto for a long time before finally letting go?' },
  { zh: '最近一次让你感到"我真的在活着"的时刻是什么？', en: 'What was the most recent moment that made you feel truly alive?' },
  { zh: '你什么时候意识到父母也是普通人？', en: 'When did you realize your parents were just ordinary people too?' },
  { zh: '你人生中最长的一次旅程，改变了你什么？', en: 'What was the longest journey of your life, and what did it change in you?' },
  { zh: '有没有一段你不太愿意回忆但其实塑造了你的经历？', en: 'Is there a memory you\'d rather not revisit but that actually shaped you?' },
  { zh: '你什么时候感受到"我终于找到了自己的位置"？', en: 'When did you feel "I\'ve finally found my place"?' },
  { zh: '你有没有一首歌，每次听到都会回到某一年？是哪一年？', en: 'Is there a song that takes you back to a specific year every time? What year?' },
  { zh: '你什么时候开始认真思考"我想成为什么样的人"？', en: 'When did you first seriously think about "what kind of person do I want to be"?' },
  { zh: '你做过的最自发、最不计划的一件事是什么？', en: 'What\'s the most spontaneous, unplanned thing you\'ve ever done?' },
  { zh: '你人生中有没有一个"如果那天没有出门就好了"的时刻？', en: 'Is there a moment in your life where you wished you hadn\'t stepped out that day?' },
  { zh: '哪一年是你"蜕变"最大的一年？为什么？', en: 'Which year did you change the most? Why?' },
  { zh: '你有没有某件事，当时以为是坏事，后来发现是礼物？', en: 'Is there something that seemed bad at the time but turned out to be a gift?' },
  { zh: '你第一次独自生活是什么感觉？最难的是什么？', en: 'What was it like the first time you lived alone? What was the hardest part?' },
  { zh: '你什么时候第一次感受到"时间真的很快"？', en: 'When did you first feel "time really does go fast"?' },
  { zh: '你有没有一个"如果重来一次，我还会做同样的选择"的决定？', en: 'Is there a decision where you\'d make the exact same choice if you could do it again?' },
  { zh: '今天，有什么一句话值得记录下来？', en: 'Today, is there one sentence worth recording?' },
];

export function getDailyQuestion(): { zh: string; en: string } {
  // Deterministic per calendar day
  const dayOfYear = Math.floor(
    (Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000
  );
  return QUESTIONS[dayOfYear % QUESTIONS.length];
}
