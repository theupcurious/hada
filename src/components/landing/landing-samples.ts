import type { AppLocale } from "@/lib/i18n";

/**
 * Sample results for the landing-page examples, one per example in the same
 * order as `LANDING_COPY[locale].examples`. They are written for the page and
 * shortened (the dialog says so); they are not output from real runs.
 */
export interface LandingSample {
  title: string;
  sections: Array<{ heading: string; lines: string[] }>;
  sources?: string[];
}

const EN: LandingSample[] = [
  {
    title: "EU AI rules: quarterly briefing",
    sections: [
      { heading: "In short", lines: ["Most of what changed this quarter is guidance, not new law: how the AI Act's existing duties should be read in practice.", "For a small software company that uses AI models rather than building them, the main duties are transparency and keeping records."] },
      { heading: "What to do this quarter", lines: ["List every feature that uses an AI model and who supplies the model.", "Tell users when they are talking to an AI or reading AI-written content.", "Ask your model suppliers for their technical documentation and keep it on file."] },
    ],
    sources: ["European Commission: AI Act overview", "EU AI Office: guidance for providers", "Two law-firm briefings and six news reports"],
  },
  {
    title: "Watchlist, week in review",
    sections: [
      { heading: "Results this week", lines: ["Two of your five companies reported. Both beat revenue estimates; one lowered its full-year outlook.", "The other three report over the next two weeks. Dates are in the table below."] },
      { heading: "Worth a closer look", lines: ["The lowered outlook was blamed on currency moves, not demand. Analysts on the call pushed back on that twice."] },
    ],
    sources: ["Company press releases", "Earnings-call transcripts", "Eleven news reports"],
  },
  {
    title: "Draft: call with Sam",
    sections: [
      { heading: "Open times next week", lines: ["Tuesday 10:00–10:30", "Wednesday 14:00–14:30", "Thursday 16:30–17:00"] },
      { heading: "Invite (not sent)", lines: ["Hi Sam, could we do 30 minutes next week? I've put Tuesday at 10:00 on hold; Wednesday 14:00 or Thursday 16:30 work too.", "Waiting for your OK before it goes to Sam."] },
    ],
  },
  {
    title: "About page, two drafts",
    sections: [
      { heading: "Draft A: warm", lines: ["We're a small studio that builds tools we wanted for ourselves. We answer our own email, ship often, and say no to features that make things harder to use."] },
      { heading: "Draft B: direct", lines: ["Five people, one product, no sales team. If something's broken, you'll hear from the person who fixes it."] },
    ],
  },
  {
    title: "CRM comparison",
    sections: [
      { heading: "Recommendation", lines: ["For five people who mostly work from email, pick the simplest of the three: setup is an afternoon, and it connects to the mail and calendar you already use."] },
      { heading: "How they compare", lines: ["Price for five seats: lowest to highest spread of about 3×.", "Setup: from an afternoon to a couple of weeks with outside help.", "Integrations: all three connect to Gmail and Outlook; only one has a usable free plan."] },
    ],
    sources: ["Each vendor's pricing page", "Three review sites", "Five forum threads from small teams"],
  },
  {
    title: "4 reply drafts",
    sections: [
      { heading: "Needs you today", lines: ["Invoice question from a client: drafted a reply with the corrected total.", "Interview time: drafted an acceptance for Thursday.", "Contract renewal: drafted a request for one more week.", "Team lunch: drafted a yes."] },
      { heading: "Left alone", lines: ["17 newsletters and notifications. Nothing is sent until you approve each draft."] },
    ],
  },
];

const KO: LandingSample[] = [
  {
    title: "EU AI 규제 분기 브리핑",
    sections: [
      { heading: "요약", lines: ["이번 분기의 변화는 대부분 새 법이 아니라 지침이에요. AI 법의 기존 의무를 실제로 어떻게 해석할지에 관한 내용이에요.", "AI 모델을 직접 만들지 않고 쓰기만 하는 작은 소프트웨어 회사라면 핵심 의무는 투명성과 기록 보관이에요."] },
      { heading: "이번 분기에 할 일", lines: ["AI 모델을 쓰는 기능과 모델 공급사를 모두 정리하세요.", "사용자가 AI와 대화하거나 AI가 쓴 내용을 볼 때 알려 주세요.", "모델 공급사에 기술 문서를 요청해 보관하세요."] },
    ],
    sources: ["유럽연합 집행위원회: AI 법 개요", "EU AI 사무국: 공급자 지침", "로펌 브리핑 2건, 뉴스 6건"],
  },
  {
    title: "관심 종목 주간 리뷰",
    sections: [
      { heading: "이번 주 실적", lines: ["관심 종목 5개 중 2개가 실적을 발표했어요. 둘 다 매출 예상치를 넘었고, 한 곳은 연간 전망을 낮췄어요.", "나머지 3곳은 앞으로 2주 안에 발표해요."] },
      { heading: "눈여겨볼 점", lines: ["전망 하향 이유는 수요가 아니라 환율이라고 했지만, 컨퍼런스콜에서 애널리스트들이 두 번이나 반박했어요."] },
    ],
    sources: ["회사 보도자료", "컨퍼런스콜 녹취록", "뉴스 11건"],
  },
  {
    title: "초안: Sam과 통화",
    sections: [
      { heading: "다음 주 빈 시간", lines: ["화요일 10:00–10:30", "수요일 14:00–14:30", "목요일 16:30–17:00"] },
      { heading: "초대장 (보내지 않음)", lines: ["Sam, 다음 주에 30분 통화 가능할까요? 화요일 10시를 잡아 뒀고, 수요일 14시나 목요일 16시 30분도 괜찮아요.", "승인하시면 Sam에게 보내요."] },
    ],
  },
  {
    title: "소개 페이지 초안 2개",
    sections: [
      { heading: "초안 A: 따뜻하게", lines: ["저희는 직접 쓰고 싶었던 도구를 만드는 작은 스튜디오예요. 메일은 저희가 직접 답하고, 자주 출시하고, 쓰기 어려워지는 기능은 거절해요."] },
      { heading: "초안 B: 간결하게", lines: ["다섯 명, 제품 하나, 영업팀 없음. 문제가 생기면 고치는 사람이 직접 연락드려요."] },
    ],
  },
  {
    title: "CRM 비교",
    sections: [
      { heading: "추천", lines: ["주로 메일로 일하는 5인 팀이라면 셋 중 가장 단순한 것을 고르세요. 설정은 오후 한나절이면 되고, 지금 쓰는 메일과 캘린더에 연결돼요."] },
      { heading: "비교", lines: ["5인 기준 가격: 가장 싼 것과 비싼 것이 약 3배 차이.", "설정: 반나절부터 외부 도움을 받아 2주까지.", "연동: 셋 다 Gmail과 Outlook 지원, 쓸 만한 무료 요금제는 하나뿐."] },
    ],
    sources: ["각 회사 요금 페이지", "리뷰 사이트 3곳", "소규모 팀 포럼 글 5개"],
  },
  {
    title: "답장 초안 4개",
    sections: [
      { heading: "오늘 답해야 할 메일", lines: ["고객의 청구서 문의: 수정된 금액으로 답장 초안 작성.", "면접 일정: 목요일 수락 초안 작성.", "계약 갱신: 일주일 연장 요청 초안 작성.", "팀 점심: 참석 답장 초안 작성."] },
      { heading: "그대로 둔 메일", lines: ["뉴스레터와 알림 17개. 초안은 하나씩 승인하기 전까지 보내지 않아요."] },
    ],
  },
];

const JA: LandingSample[] = [
  {
    title: "EU AI 規制：四半期ブリーフ",
    sections: [
      { heading: "要点", lines: ["今四半期の変化の多くは新しい法律ではなくガイダンスで、AI 法の既存の義務を実務でどう読むかについてです。", "AI モデルを自社で作らず利用するだけの小さなソフトウェア会社にとって、主な義務は透明性と記録の保管です。"] },
      { heading: "今四半期にやること", lines: ["AI モデルを使う機能と、そのモデルの提供元をすべて洗い出す。", "ユーザーが AI と話している、または AI が書いた内容を読んでいるときはそれを伝える。", "モデル提供元に技術文書を求め、保管しておく。"] },
    ],
    sources: ["欧州委員会：AI 法の概要", "EU AI オフィス：提供者向けガイダンス", "法律事務所のブリーフ2件、ニュース6件"],
  },
  {
    title: "ウォッチリスト週間まとめ",
    sections: [
      { heading: "今週の決算", lines: ["5社のうち2社が決算を発表。どちらも売上予想を上回り、1社は通期見通しを引き下げました。", "残りの3社は今後2週間で発表予定です。"] },
      { heading: "注目点", lines: ["見通し引き下げの理由は需要ではなく為替とされましたが、説明会でアナリストが2度反論しました。"] },
    ],
    sources: ["各社プレスリリース", "決算説明会の書き起こし", "ニュース11件"],
  },
  {
    title: "下書き：Sam との通話",
    sections: [
      { heading: "来週の空き時間", lines: ["火曜 10:00–10:30", "水曜 14:00–14:30", "木曜 16:30–17:00"] },
      { heading: "招待（未送信）", lines: ["Sam さん、来週30分ほどお時間いただけますか。火曜10時を仮押さえしています。水曜14時か木曜16時半でも大丈夫です。", "承認されたら Sam さんに送ります。"] },
    ],
  },
  {
    title: "自己紹介ページ 2案",
    sections: [
      { heading: "案 A：あたたかく", lines: ["私たちは、自分たちが欲しかった道具を作る小さなスタジオです。メールには自分たちで返事をし、こまめにリリースし、使いにくくなる機能はお断りしています。"] },
      { heading: "案 B：率直に", lines: ["5人、プロダクトは1つ、営業チームなし。何か壊れたら、直す本人から連絡します。"] },
    ],
  },
  {
    title: "CRM 比較",
    sections: [
      { heading: "おすすめ", lines: ["メール中心で働く5人チームなら、3つの中で一番シンプルなものを。設定は半日で終わり、今のメールとカレンダーにつながります。"] },
      { heading: "比較", lines: ["5人分の価格：最安と最高で約3倍の差。", "設定：半日から、外部の支援込みで2週間まで。", "連携：3つとも Gmail と Outlook に対応。使える無料プランがあるのは1つだけ。"] },
    ],
    sources: ["各社の料金ページ", "レビューサイト3つ", "小規模チームのフォーラム投稿5件"],
  },
  {
    title: "返信の下書き4件",
    sections: [
      { heading: "今日対応が必要", lines: ["顧客からの請求書の質問：訂正後の金額で返信を下書き。", "面接の日程：木曜で承諾の下書き。", "契約更新：1週間の延長をお願いする下書き。", "チームランチ：参加の返信を下書き。"] },
      { heading: "そのままにしたもの", lines: ["ニュースレターと通知17件。下書きは1件ずつ承認するまで送信しません。"] },
    ],
  },
];

const ZH: LandingSample[] = [
  {
    title: "欧盟 AI 法规季度简报",
    sections: [
      { heading: "要点", lines: ["本季度的变化大多是指南而非新法律，说明《AI 法案》现有义务在实践中应如何理解。", "对于只使用而不自研 AI 模型的小型软件公司，主要义务是透明度和留存记录。"] },
      { heading: "本季度要做的事", lines: ["列出所有用到 AI 模型的功能，以及模型的供应商。", "当用户在与 AI 对话或阅读 AI 生成的内容时，明确告知。", "向模型供应商索取技术文档并存档。"] },
    ],
    sources: ["欧盟委员会：《AI 法案》概览", "欧盟 AI 办公室：提供者指南", "两份律所简报和六篇新闻报道"],
  },
  {
    title: "关注列表周报",
    sections: [
      { heading: "本周财报", lines: ["五家公司中有两家发布财报，营收都超出预期，其中一家下调了全年指引。", "其余三家将在未来两周内发布。"] },
      { heading: "值得关注", lines: ["下调指引被归因于汇率而非需求，但电话会上分析师两次提出质疑。"] },
    ],
    sources: ["公司新闻稿", "财报电话会记录", "11 篇新闻报道"],
  },
  {
    title: "草稿：与 Sam 通话",
    sections: [
      { heading: "下周空闲时间", lines: ["周二 10:00–10:30", "周三 14:00–14:30", "周四 16:30–17:00"] },
      { heading: "邀请（未发送）", lines: ["Sam 你好，下周能聊 30 分钟吗？我先预留了周二 10 点，周三 14 点或周四 16:30 也可以。", "你批准后才会发给 Sam。"] },
    ],
  },
  {
    title: "关于页面两版草稿",
    sections: [
      { heading: "版本 A：亲切", lines: ["我们是一家小工作室，做的是自己也想用的工具。邮件由我们亲自回复，经常发布更新，也会拒绝让产品更难用的功能。"] },
      { heading: "版本 B：直接", lines: ["五个人，一个产品，没有销售团队。出了问题，修复的人会直接联系你。"] },
    ],
  },
  {
    title: "CRM 对比",
    sections: [
      { heading: "推荐", lines: ["对于主要靠邮件工作的五人团队，选三款中最简单的那款：半天就能配置好，并能连接你现在用的邮箱和日历。"] },
      { heading: "对比", lines: ["五个席位的价格：最低和最高相差约 3 倍。", "配置：从半天到需要外部协助的两周。", "集成：三款都支持 Gmail 和 Outlook，只有一款有好用的免费版。"] },
    ],
    sources: ["各家价格页面", "三个评测网站", "五个小团队论坛帖子"],
  },
  {
    title: "4 封回复草稿",
    sections: [
      { heading: "今天需要你处理", lines: ["客户的发票问题：按更正后的金额起草了回复。", "面试时间：起草了接受周四的回复。", "合同续签：起草了请求延期一周的回复。", "团队午餐：起草了参加的回复。"] },
      { heading: "未处理", lines: ["17 封新闻通讯和通知。每份草稿都要你批准后才会发送。"] },
    ],
  },
];

export const LANDING_SAMPLES: Record<AppLocale, LandingSample[]> = { en: EN, ko: KO, ja: JA, zh: ZH };
