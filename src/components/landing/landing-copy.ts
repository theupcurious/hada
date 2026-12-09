import type { AppLocale } from "@/lib/i18n";

export type ExampleKind = "research" | "writing" | "inbox" | "recurring";

export interface LandingExample {
  kind: ExampleKind;
  task: string;
  steps: [string, string, string];
  result: string;
  meta: string;
}

export interface LandingCopy {
  examplesNav: string;
  pricingNav: string;
  login: string;
  getStarted: string;
  eyebrow: string;
  heroTitle: string;
  heroLead: string;
  taskLabel: string;
  startTask: string;
  general: string;
  handoffNote: string;
  /** Chip label and the task it fills in. */
  starters: Array<{ label: string; task: string }>;
  examplesEyebrow: string;
  examplesTitle: string;
  filterLabel: string;
  filters: Record<"all" | ExampleKind, string>;
  kinds: Record<ExampleKind, string>;
  tryThis: string;
  examples: LandingExample[];
  howTitle: string;
  how: Array<{ title: string; body: string }>;
  trustTitle: string;
  trust: Array<{ title: string; body: string }>;
  pricingTitle: string;
  tasksPerMonth: (n: string) => string;
  workflows: (n: number) => string;
  closingTitle: string;
  closingPlaceholder: string;
  emptyHint: string;
  starting: string;
  /** Shown when the Space chip is clicked. */
  spaceHint: string;
  seeResult: string;
  sampleNote: string;
  close: string;
  freePrice: string;
  soonPrice: string;
  messageNote: string;
  startFree: string;
  privacy: string;
  terms: string;
  contact: string;
  footerTagline: string;
}

const EN: LandingCopy = {
  examplesNav: "Examples",
  pricingNav: "Pricing",
  login: "Log in",
  getStarted: "Get started",
  eyebrow: "For busy people and small teams",
  heroTitle: "What should Hada do?",
  heroLead: "Give it a task. Hada researches, writes and schedules, shows each step as it goes, and saves the result to your Docs.",
  taskLabel: "Your task",
  startTask: "Start task",
  general: "General",
  handoffNote: "Free to start. If you're new, we'll keep your task while you sign up, and Hada starts on it once you're in.",
  starters: [
    { label: "Research a topic", task: "Research the latest on solid-state batteries and save a brief with sources." },
    { label: "Write a brief", task: "Turn my notes into a one-page project update for the team." },
    { label: "Plan my week", task: "Look at my calendar and plan focus time around my meetings this week." },
    { label: "Watch my inbox", task: "Find emails that need a reply from me today and draft short answers." },
    { label: "Run every Monday", task: "Every Monday at 8am, summarise news about my watchlist and save it to Docs." },
    { label: "Compare options", task: "Compare three note-taking apps for a small team and recommend one." },
  ],
  examplesEyebrow: "Tasks people hand to Hada",
  examplesTitle: "See what it does, then try it yourself.",
  filterLabel: "Filter examples",
  filters: { all: "All", research: "Research", writing: "Writing", inbox: "Inbox & calendar", recurring: "Recurring" },
  kinds: { research: "Research", writing: "Writing", inbox: "Inbox & calendar", recurring: "Recurring" },
  tryThis: "Try this",
  examples: [
    { kind: "research", task: "What changed in EU AI rules this quarter, and what does it mean for a small software company?", steps: ["Searched the web", "Read 9 sources", "Wrote the brief"], result: "EU AI rules: quarterly briefing", meta: "Doc · 2 pages · 9 sources" },
    { kind: "recurring", task: "Every Monday, summarise earnings news for the companies on my watchlist.", steps: ["Checked your watchlist", "Read 14 sources", "Scheduled for Mondays, 8am"], result: "Watchlist, week in review", meta: "Workflow · runs weekly" },
    { kind: "inbox", task: "Find a time next week for a 30-minute call with Sam and draft the invite.", steps: ["Read your calendar", "Found 3 open slots", "Drafted the invite for your OK"], result: "Draft: call with Sam", meta: "Waits for your approval to send" },
    { kind: "writing", task: "Rewrite my About page so it sounds less corporate. Keep it under 200 words.", steps: ["Read your page", "Kept your voice notes", "Wrote two versions"], result: "About page, two drafts", meta: "Doc · 180 words" },
    { kind: "research", task: "Compare three CRMs for a five-person team on price, setup time and integrations.", steps: ["Searched the web", "Read 11 sources", "Built a comparison table"], result: "CRM comparison", meta: "Doc · table · 11 sources" },
    { kind: "inbox", task: "Go through today's email and draft replies to anything that needs me.", steps: ["Searched your inbox", "Found 4 that need you", "Drafted 4 replies"], result: "4 reply drafts", meta: "Nothing is sent without your OK" },
  ],
  howTitle: "How it works",
  how: [
    { title: "Say what you need", body: "One sentence is enough. Tasks start in General; add Spaces for projects, each with its own instructions, memory and tools." },
    { title: "Watch it work", body: "Each search, source and draft shows up as it happens. Anything risky, like sending an email, waits for your OK." },
    { title: "Keep it, or repeat it", body: "Results go to Docs with their sources. Turn any task into a workflow that runs every morning or every Monday." },
  ],
  trustTitle: "Built to be trusted with your work",
  trust: [
    { title: "Nothing sends without your OK", body: "Emails and other actions wait on your Approvals page, even from Telegram or a workflow. You choose what Hada may do on its own." },
    { title: "Every claim has a source", body: "Docs list the pages Hada read, with dates, and say which pages it couldn’t open." },
    { title: "See what it remembers", body: "Your working style, wiki and saved memories sit on one page. Edit or delete anything." },
    { title: "No ads. We never sell your data", body: "Hada is paid for by plans, not by your data. It doesn’t use your content to train its own models." },
  ],
  pricingTitle: "Start free. Upgrade when it's doing real work.",
  tasksPerMonth: (n) => `${n} messages a month`,
  workflows: (n) => (n === 1 ? "1 scheduled workflow" : `${n} scheduled workflows`),
  closingTitle: "Give it something to do.",
  closingPlaceholder: "Plan a 3-day trip to Kyoto in April and save it as a doc",
  emptyHint: "Type a task first, or pick one of the examples below.",
  starting: "Starting…",
  spaceHint: "New tasks start in General. Once you're in, add Spaces for your projects, each with its own instructions, memory and tools.",
  seeResult: "See the result",
  sampleNote: "Sample result, shortened for this page. Real tasks use live sources and your own accounts.",
  close: "Close",
  freePrice: "No card needed",
  soonPrice: "Coming soon",
  messageNote: "A message is one request to Hada: something you send, a regenerated answer, or a workflow run. The searches and steps inside it don't count extra.",
  startFree: "Start free",
  privacy: "Privacy",
  terms: "Terms",
  contact: "Contact",
  footerTagline: "Hada (하다) means “to do”.",
};

const KO: LandingCopy = {
  examplesNav: "예시",
  pricingNav: "요금",
  login: "로그인",
  getStarted: "시작하기",
  eyebrow: "바쁜 개인과 작은 팀을 위해",
  heroTitle: "Hada에게 무엇을 맡길까요?",
  heroLead: "할 일을 알려주세요. Hada가 조사하고, 쓰고, 일정을 잡으며 모든 단계를 보여주고, 결과는 문서에 저장해요.",
  taskLabel: "할 일",
  startTask: "시작하기",
  general: "일반",
  handoffNote: "무료로 시작할 수 있어요. 처음이라면 가입하는 동안 작업을 보관했다가, 로그인하면 바로 시작해요.",
  starters: [
    { label: "주제 조사", task: "전고체 배터리의 최신 동향을 조사해서 출처와 함께 브리핑으로 저장해 줘." },
    { label: "브리핑 작성", task: "내 메모를 팀용 한 페이지 프로젝트 업데이트로 정리해 줘." },
    { label: "한 주 계획", task: "이번 주 캘린더를 보고 회의 사이에 집중 시간을 잡아 줘." },
    { label: "메일 확인", task: "오늘 내가 답해야 할 메일을 찾아서 짧은 답장 초안을 써 줘." },
    { label: "매주 월요일 실행", task: "매주 월요일 오전 8시에 관심 종목 뉴스를 요약해서 문서에 저장해 줘." },
    { label: "옵션 비교", task: "소규모 팀용 노트 앱 세 개를 비교하고 하나를 추천해 줘." },
  ],
  examplesEyebrow: "사람들이 Hada에게 맡기는 일",
  examplesTitle: "어떻게 하는지 보고, 직접 해 보세요.",
  filterLabel: "예시 필터",
  filters: { all: "전체", research: "조사", writing: "글쓰기", inbox: "메일·캘린더", recurring: "반복" },
  kinds: { research: "조사", writing: "글쓰기", inbox: "메일·캘린더", recurring: "반복" },
  tryThis: "이걸로 해보기",
  examples: [
    { kind: "research", task: "이번 분기 EU AI 규제에서 무엇이 바뀌었고, 작은 소프트웨어 회사에는 어떤 의미가 있을까?", steps: ["웹 검색", "출처 9개 읽음", "브리핑 작성"], result: "EU AI 규제 분기 브리핑", meta: "문서 · 2쪽 · 출처 9개" },
    { kind: "recurring", task: "매주 월요일, 관심 종목 회사들의 실적 뉴스를 요약해 줘.", steps: ["관심 종목 확인", "출처 14개 읽음", "매주 월요일 오전 8시로 예약"], result: "관심 종목 주간 리뷰", meta: "워크플로 · 매주 실행" },
    { kind: "inbox", task: "다음 주에 Sam과 30분 통화할 시간을 찾고 초대장 초안을 써 줘.", steps: ["캘린더 확인", "빈 시간 3개 찾음", "승인 대기 중인 초대장 작성"], result: "초안: Sam과 통화", meta: "보내기 전에 승인을 기다려요" },
    { kind: "writing", task: "내 소개 페이지를 덜 딱딱하게 다시 써 줘. 200단어 이내로.", steps: ["페이지 읽음", "말투 메모 반영", "두 가지 버전 작성"], result: "소개 페이지 초안 2개", meta: "문서 · 180단어" },
    { kind: "research", task: "5인 팀용 CRM 세 개를 가격, 설정 시간, 연동 기준으로 비교해 줘.", steps: ["웹 검색", "출처 11개 읽음", "비교표 작성"], result: "CRM 비교", meta: "문서 · 표 · 출처 11개" },
    { kind: "inbox", task: "오늘 메일을 훑어보고 내가 답해야 할 것에 답장 초안을 써 줘.", steps: ["받은편지함 검색", "답이 필요한 메일 4개", "답장 초안 4개 작성"], result: "답장 초안 4개", meta: "승인 없이는 보내지 않아요" },
  ],
  howTitle: "이렇게 작동해요",
  how: [
    { title: "필요한 걸 말하세요", body: "한 문장이면 충분해요. 작업은 ‘일반’에서 시작하고, 프로젝트별 스페이스를 만들면 각각의 지침, 기억, 도구로 일해요." },
    { title: "일하는 과정을 보세요", body: "검색, 출처, 초안이 진행되는 대로 보여요. 메일 보내기처럼 위험한 작업은 승인을 기다려요." },
    { title: "저장하거나 반복하세요", body: "결과는 출처와 함께 문서에 저장돼요. 어떤 작업이든 매일 아침이나 매주 월요일에 실행되는 워크플로로 만들 수 있어요." },
  ],
  trustTitle: "믿고 맡길 수 있도록",
  trust: [
    { title: "승인 없이는 보내지 않아요", body: "이메일 같은 작업은 텔레그램이나 워크플로우에서 시작돼도 승인 페이지에서 기다려요. Hada가 스스로 할 일은 직접 정하세요." },
    { title: "모든 내용에 출처가 있어요", body: "문서에는 Hada가 읽은 페이지와 날짜가 표시되고, 열지 못한 페이지도 알려줘요." },
    { title: "기억하는 내용을 확인하세요", body: "작업 방식, 위키, 저장된 메모리를 한 페이지에서 보고 수정하거나 삭제할 수 있어요." },
    { title: "광고 없음. 데이터를 팔지 않아요", body: "Hada는 요금제로 운영돼요. 내 콘텐츠로 자체 모델을 학습시키지 않아요." },
  ],
  pricingTitle: "무료로 시작하고, 실제로 일을 맡길 때 업그레이드하세요.",
  tasksPerMonth: (n) => `월 ${n}개 메시지`,
  workflows: (n) => `예약 워크플로 ${n}개`,
  closingTitle: "할 일을 맡겨 보세요.",
  closingPlaceholder: "4월 교토 3일 여행 계획을 세워서 문서로 저장해 줘",
  emptyHint: "먼저 할 일을 입력하거나 아래 예시 중 하나를 고르세요.",
  starting: "시작하는 중…",
  spaceHint: "새 작업은 ‘일반’에서 시작해요. 로그인한 뒤 프로젝트별 스페이스를 만들면 각각의 지침, 기억, 도구로 일해요.",
  seeResult: "결과 보기",
  sampleNote: "이 페이지용으로 줄인 예시 결과예요. 실제 작업은 실시간 출처와 내 계정을 사용해요.",
  close: "닫기",
  freePrice: "카드 등록 없이",
  soonPrice: "곧 출시",
  messageNote: "메시지는 Hada에게 보내는 요청 한 번이에요. 보낸 메시지, 다시 생성한 답변, 워크플로 실행이 각각 1개로 계산되고, 그 안의 검색과 단계는 따로 세지 않아요.",
  startFree: "무료로 시작",
  privacy: "개인정보 처리방침",
  terms: "이용약관",
  contact: "문의",
  footerTagline: "하다: 일을 해내다.",
};

const JA: LandingCopy = {
  examplesNav: "例",
  pricingNav: "料金",
  login: "ログイン",
  getStarted: "はじめる",
  eyebrow: "忙しい個人と小さなチームのために",
  heroTitle: "Hada に何を頼みますか？",
  heroLead: "タスクを伝えるだけ。Hada が調べ、書き、予定を組み、各ステップを見せながら、結果を文書に保存します。",
  taskLabel: "タスク",
  startTask: "開始",
  general: "一般",
  handoffNote: "無料で始められます。初めての方は登録中もタスクを保存し、ログイン後すぐに Hada が取りかかります。",
  starters: [
    { label: "トピックを調べる", task: "全固体電池の最新動向を調べて、出典付きのブリーフとして保存して。" },
    { label: "ブリーフを書く", task: "私のメモをチーム向けの1ページのプロジェクト報告にまとめて。" },
    { label: "今週の計画", task: "今週のカレンダーを見て、会議の合間に集中時間を確保して。" },
    { label: "受信箱を見る", task: "今日返信が必要なメールを探して、短い返信の下書きを作って。" },
    { label: "毎週月曜に実行", task: "毎週月曜の朝8時に、ウォッチリストのニュースを要約して文書に保存して。" },
    { label: "比較する", task: "小さなチーム向けのノートアプリを3つ比較して、1つおすすめして。" },
  ],
  examplesEyebrow: "Hada に任されている仕事",
  examplesTitle: "やり方を見て、自分でも試してみましょう。",
  filterLabel: "例を絞り込む",
  filters: { all: "すべて", research: "リサーチ", writing: "執筆", inbox: "メール・カレンダー", recurring: "定期実行" },
  kinds: { research: "リサーチ", writing: "執筆", inbox: "メール・カレンダー", recurring: "定期実行" },
  tryThis: "これを試す",
  examples: [
    { kind: "research", task: "今四半期の EU の AI 規制で何が変わり、小さなソフトウェア会社にとって何を意味する？", steps: ["ウェブを検索", "9件の出典を読了", "ブリーフを作成"], result: "EU AI 規制：四半期ブリーフ", meta: "文書 · 2ページ · 出典9件" },
    { kind: "recurring", task: "毎週月曜に、ウォッチリストの企業の決算ニュースを要約して。", steps: ["ウォッチリストを確認", "14件の出典を読了", "毎週月曜8時に予約"], result: "ウォッチリスト週間まとめ", meta: "ワークフロー · 毎週実行" },
    { kind: "inbox", task: "来週 Sam と30分通話できる時間を探して、招待の下書きを作って。", steps: ["カレンダーを確認", "空き枠を3つ発見", "承認待ちの招待を作成"], result: "下書き：Sam との通話", meta: "送信前に承認を待ちます" },
    { kind: "writing", task: "自己紹介ページを堅すぎない文章に書き直して。200語以内で。", steps: ["ページを読了", "口調のメモを反映", "2つの案を作成"], result: "自己紹介ページ 2案", meta: "文書 · 180語" },
    { kind: "research", task: "5人チーム向けの CRM を3つ、価格・導入時間・連携で比較して。", steps: ["ウェブを検索", "11件の出典を読了", "比較表を作成"], result: "CRM 比較", meta: "文書 · 表 · 出典11件" },
    { kind: "inbox", task: "今日のメールに目を通して、私が返すべきものに返信の下書きを作って。", steps: ["受信箱を検索", "要対応4件を発見", "返信の下書き4件"], result: "返信の下書き4件", meta: "承認なしでは送信しません" },
  ],
  howTitle: "使い方",
  how: [
    { title: "やりたいことを伝える", body: "一文で十分です。タスクは「一般」で始まり、プロジェクトごとのスペースではそれぞれの指示・記憶・ツールで動きます。" },
    { title: "作業を見守る", body: "検索、出典、下書きが進むたびに表示されます。メール送信などのリスクのある操作は承認を待ちます。" },
    { title: "残す、または繰り返す", body: "結果は出典付きで文書に保存。どんなタスクも毎朝や毎週月曜に動くワークフローにできます。" },
  ],
  trustTitle: "仕事を任せられる安心感",
  trust: [
    { title: "承認なしでは送信しません", body: "メールなどの操作は、Telegram やワークフローから始まっても承認ページで待機します。Hada が自分で行えることはあなたが決めます。" },
    { title: "すべての内容に出典", body: "ドキュメントには Hada が読んだページと日付が載り、開けなかったページも明記されます。" },
    { title: "覚えている内容が見える", body: "仕事のスタイル、Wiki、保存されたメモリを1ページで確認し、編集や削除ができます。" },
    { title: "広告なし。データは売りません", body: "Hada はプランの料金で運営されています。あなたのコンテンツで独自モデルを学習させることはありません。" },
  ],
  pricingTitle: "無料で始めて、本格的に任せるときにアップグレード。",
  tasksPerMonth: (n) => `月 ${n} メッセージ`,
  workflows: (n) => `定期ワークフロー ${n} 件`,
  closingTitle: "何か頼んでみましょう。",
  closingPlaceholder: "4月の京都3日間の旅行プランを作って文書に保存して",
  emptyHint: "まずタスクを入力するか、下の例から選んでください。",
  starting: "開始しています…",
  spaceHint: "新しいタスクは「一般」で始まります。ログイン後、プロジェクトごとにスペースを作ると、それぞれの指示・記憶・ツールで動きます。",
  seeResult: "結果を見る",
  sampleNote: "このページ用に短くしたサンプル結果です。実際のタスクはリアルタイムの出典とご自身のアカウントを使います。",
  close: "閉じる",
  freePrice: "カード登録不要",
  soonPrice: "近日公開",
  messageNote: "メッセージは Hada への依頼1回分です。送信したメッセージ、再生成した回答、ワークフローの実行がそれぞれ1回。その中の検索や手順は別に数えません。",
  startFree: "無料ではじめる",
  privacy: "プライバシー",
  terms: "利用規約",
  contact: "お問い合わせ",
  footerTagline: "Hada（하다）は韓国語で「する」という意味です。",
};

const ZH: LandingCopy = {
  examplesNav: "示例",
  pricingNav: "价格",
  login: "登录",
  getStarted: "开始使用",
  eyebrow: "为忙碌的个人和小团队打造",
  heroTitle: "想让 Hada 做什么？",
  heroLead: "交给它一个任务。Hada 会搜索、撰写和安排日程，每一步都清晰可见，结果保存到你的文档。",
  taskLabel: "你的任务",
  startTask: "开始任务",
  general: "通用",
  handoffNote: "免费开始。如果你是新用户，注册期间我们会保存你的任务，登录后 Hada 会立即开始。",
  starters: [
    { label: "研究一个主题", task: "研究固态电池的最新进展，并保存一份带来源的简报。" },
    { label: "写一份简报", task: "把我的笔记整理成一页给团队的项目进展。" },
    { label: "规划本周", task: "看看我本周的日历，在会议之间安排专注时间。" },
    { label: "处理收件箱", task: "找出今天需要我回复的邮件，并起草简短回复。" },
    { label: "每周一运行", task: "每周一早上 8 点，总结我关注列表的新闻并保存到文档。" },
    { label: "比较方案", task: "为小团队比较三款笔记应用，并推荐一款。" },
  ],
  examplesEyebrow: "大家交给 Hada 的任务",
  examplesTitle: "看看它怎么做，然后自己试试。",
  filterLabel: "筛选示例",
  filters: { all: "全部", research: "研究", writing: "写作", inbox: "邮件与日历", recurring: "定期" },
  kinds: { research: "研究", writing: "写作", inbox: "邮件与日历", recurring: "定期" },
  tryThis: "试试这个",
  examples: [
    { kind: "research", task: "本季度欧盟 AI 法规有哪些变化？对一家小型软件公司意味着什么？", steps: ["搜索网页", "阅读 9 个来源", "撰写简报"], result: "欧盟 AI 法规季度简报", meta: "文档 · 2 页 · 9 个来源" },
    { kind: "recurring", task: "每周一，总结我关注列表中公司的财报新闻。", steps: ["查看关注列表", "阅读 14 个来源", "定于每周一 8 点"], result: "关注列表周报", meta: "工作流 · 每周运行" },
    { kind: "inbox", task: "下周找个时间和 Sam 通话 30 分钟，并起草邀请。", steps: ["查看日历", "找到 3 个空档", "起草邀请，等待你确认"], result: "草稿：与 Sam 通话", meta: "发送前等待你的批准" },
    { kind: "writing", task: "把我的关于页面改写得不那么官方，控制在 200 字以内。", steps: ["阅读页面", "保留你的语气", "写了两个版本"], result: "关于页面两版草稿", meta: "文档 · 180 字" },
    { kind: "research", task: "从价格、上手时间和集成三方面，为五人团队比较三款 CRM。", steps: ["搜索网页", "阅读 11 个来源", "制作对比表"], result: "CRM 对比", meta: "文档 · 表格 · 11 个来源" },
    { kind: "inbox", task: "看一遍今天的邮件，为需要我处理的邮件起草回复。", steps: ["搜索收件箱", "找到 4 封需要处理", "起草 4 封回复"], result: "4 封回复草稿", meta: "未经你批准不会发送" },
  ],
  howTitle: "如何运作",
  how: [
    { title: "说出你的需求", body: "一句话就够了。任务从“通用”开始；为项目创建空间后，Hada 会使用该空间的指令、记忆和工具。" },
    { title: "看它工作", body: "每次搜索、每个来源和草稿都会实时显示。发送邮件等有风险的操作会等待你的确认。" },
    { title: "保存或重复", body: "结果连同来源保存到文档。任何任务都能变成每天早上或每周一运行的工作流。" },
  ],
  trustTitle: "放心把工作交给它",
  trust: [
    { title: "未经你同意不会发送", body: "邮件等操作即使来自 Telegram 或工作流，也会在审批页面等你确认。Hada 能自行做什么由你决定。" },
    { title: "每个结论都有来源", body: "文档会列出 Hada 读过的页面和日期，并注明哪些页面无法打开。" },
    { title: "看得到它记住了什么", body: "你的工作方式、知识库和已保存的记忆都在一个页面，可随时编辑或删除。" },
    { title: "没有广告，绝不出售数据", body: "Hada 靠订阅运营，不靠你的数据。不会用你的内容训练自己的模型。" },
  ],
  pricingTitle: "免费开始，真正派上用场时再升级。",
  tasksPerMonth: (n) => `每月 ${n} 条消息`,
  workflows: (n) => `${n} 个定时工作流`,
  closingTitle: "交给它一件事吧。",
  closingPlaceholder: "规划一次四月京都三日游，并保存为文档",
  emptyHint: "先输入一个任务，或从下面的示例中选一个。",
  starting: "正在开始…",
  spaceHint: "新任务从“通用”开始。登录后可以为项目创建空间，每个空间有自己的指令、记忆和工具。",
  seeResult: "查看结果",
  sampleNote: "为本页缩短的示例结果。真实任务会使用实时来源和你自己的账户。",
  close: "关闭",
  freePrice: "无需绑定银行卡",
  soonPrice: "即将推出",
  messageNote: "一条消息就是一次对 Hada 的请求：你发送的内容、重新生成的回答或一次工作流运行。其中的搜索和步骤不额外计数。",
  startFree: "免费开始",
  privacy: "隐私",
  terms: "条款",
  contact: "联系我们",
  footerTagline: "Hada（하다）在韩语中意为“做”。",
};

export const LANDING_COPY: Record<AppLocale, LandingCopy> = { en: EN, ko: KO, ja: JA, zh: ZH };
