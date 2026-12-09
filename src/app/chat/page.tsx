"use client";

export const dynamic = "force-dynamic";

import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { useHealthStatus } from "@/lib/hooks/use-health-status";
import { type TraceEvent, type ThinkingEvent } from "@/components/chat/agent-trace";
import { AccountMenu } from "@/components/chat/account-menu";
import { ChatMessageRow, type ChatMessageOrigin } from "@/components/chat/chat-message-row";
import { ArtifactMobileSheet, ArtifactPanel, type ArtifactData } from "@/components/chat/artifact-panel";
import { SaveToDocModal } from "@/components/chat/save-to-doc-modal";
import { AttachedDocChips, type AttachedDoc } from "@/components/chat/doc-attach-picker";
import { AttachMenu } from "@/components/chat/attach-menu";
import { HistoryPanel } from "@/components/chat/history-panel";
import { SpaceSwitcher, type Space } from "@/components/chat/space-switcher";
import type { SegmentListItem } from "@/lib/db/segments";
import { continueTitle } from "@/lib/chat/continue-title";
import { AppHeader } from "@/components/app/app-header";
import { FirstRunSetup, type FirstRunSetupValues } from "@/components/chat/first-run-setup";
import { WelcomeHome, type WelcomeSpaceIdentity } from "@/components/chat/welcome-home";
import { WelcomeSpacesStrip } from "@/components/chat/welcome-spaces-strip";
import { CommandPalette, type CommandItem } from "@/components/chat/command-palette";
import { WelcomeBriefing } from "@/components/chat/welcome-briefing";
import { OPEN_COMMAND_EVENT } from "@/components/app/app-sidebar";
import type { WelcomeStarterAction } from "@/components/chat/welcome-starter-actions";
import type { WelcomeRecentDocItem } from "@/components/chat/welcome-recent-docs";
import { ThreadStarters } from "@/components/chat/thread-starters";
import type { TaskPlan, UnreadSourceInfo, UserSettings } from "@/lib/types/database";
import { parseUnreadSources } from "@/lib/chat/sources";
import type { ChatCard } from "@/lib/types/cards";
import { takePendingTask } from "@/lib/pending-task";
import type { StreamingSegment } from "@/components/chat/streaming-message";
import {
  detectPreferredLocale,
  normalizeLocale,
  setLocaleCookie,
  toLocaleLanguageTag,
  type AppLocale,
} from "@/lib/i18n";
import { motion, AnimatePresence } from "framer-motion";
import { Activity, ArrowRight, Calendar, FileText, FolderKanban, History, Mail, PenLine, Plus, Search, Settings2, Sparkles, Square } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { TODOS_CHANGED_EVENT } from "@/lib/todos";
import { useEffect, useState, useRef, useCallback, useMemo, Suspense, type MutableRefObject } from "react";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  origin?: ChatMessageOrigin;
  backgroundJob?: {
    id: string;
    status: "queued" | "running" | "completed" | "failed" | "timeout";
    pending: boolean;
  };
  thinking?: string;
  cards?: ChatCard[];
  traceEvents?: TraceEvent[];
  thinkingEvents?: ThinkingEvent[];
  plan?: TaskPlan;
  activeStepId?: string;
  confirmation?: {
    pending: boolean;
    function?: {
      name: string;
      arguments: Record<string, unknown>;
    };
  };
  followUpSuggestions?: string[];
  unreadSources?: UnreadSourceInfo[];
  feedback?: {
    value?: "up" | "down";
    updated_at?: string;
  };
  streamSegments?: StreamingSegment[];
  isError?: boolean;
  isStreaming?: boolean;
  // The model has finished producing text, but the server has not yet
  // acknowledged the persisted message ID. Copy and Save remain safe during
  // this brief window; actions that require the real ID stay hidden.
  isFinalizing?: boolean;
  created_at: string;
}

interface ApiMessage {
  id: string;
  conversation_id: string;
  role: "user" | "assistant";
  content: string;
  metadata: {
    source?: unknown;
    type?: unknown;
    thinking?: string;
    cards?: ChatCard[];
    backgroundJob?: {
      id?: string;
      status?: "queued" | "running" | "completed" | "failed" | "timeout";
      pending?: boolean;
    };
    gatewayError?: { code: string; message: string };
    confirmation?: {
      pending?: boolean;
      function?: {
        name?: string;
        arguments?: Record<string, unknown>;
      };
    };
    followUpSuggestions?: unknown;
    unreadSources?: unknown;
    feedback?: {
      value?: unknown;
      updated_at?: unknown;
    };
  } | null;
  created_at: string;
}

interface BackgroundJobPollResponse {
  job?: {
    id: string;
    status: "queued" | "running" | "completed" | "failed" | "timeout";
    last_error?: string | null;
  };
  events?: Array<{
    seq: number;
    event: Record<string, unknown>;
  }>;
  assistantMessage?: {
    id: string;
    content: string;
    metadata: {
      backgroundJob?: {
        id?: string;
        status?: "queued" | "running" | "completed" | "failed" | "timeout";
        pending?: boolean;
      };
      cards?: ChatCard[];
      followUpSuggestions?: unknown;
      unreadSources?: unknown;
      gatewayError?: { code?: string; message?: string };
    } | null;
  } | null;
  error?: string;
}

interface RecentRunSummary {
  id: string;
  input_preview: string | null;
  source: string;
  status: string;
  started_at: string;
}

interface HomeDocumentSummary {
  id: string;
  title: string;
  folder: string | null;
  content: string;
  preview: string;
  updated_at: string;
}

interface HomeTaskSummary {
  id: string;
  description: string;
  enabled: boolean;
  next_run_at: string | null;
}

interface ChatLocaleCopy {
  greetingMorning: string;
  greetingAfternoon: string;
  greetingEvening: string;
  greetingFallbackName: string;
  defaultWelcomeSubtitle: string;
  welcomeReadyPrefix: string;
  styleDecisionFirst: string;
  styleContextFirst: string;
  styleMorningDeepWork: string;
  styleAfternoonDeepWork: string;
  styleFlexibleWorkRhythm: string;
  workspaceReady: string;
  welcomeContinueLastWorkspace: string;
  welcomeYourSpaces: string;
  welcomeSpaceSubtitleFallback: string;
  welcomeRecentDocs: string;
  starterSpaceAskLabel: string;
  starterSpaceAskPrompt: string;
  starterSpaceAddPromptsLabel: string;
  actionContinue: string;
  actionOpenChat: string;
  actionOpen: string;
  updatedPrefix: string;
  viewDocs: string;
  viewTasks: string;
  inputPlaceholder: string;
  inputHint: string;
  loadingEarlierMessages: string;
  loading: string;
  statusPrefix: string;
  statusOnline: string;
  statusFallback: string;
  statusConnecting: string;
  statusOffline: string;
  openDocsAria: string;
  docsLabel: string;
  openProjectsAria: string;
  projectsLabel: string;
  openSettingsAria: string;
  settingsLabel: string;
  accountAria: string;
  themeLabel: string;
  signOutAria: string;
  signOutLabel: string;
  responseTitle: string;
  defaultErrorMessage: string;
  connectionErrorMessage: string;
  interruptedMessage: string;
  stopResponseLabel: string;
  sendLabel: string;
  attachFileLabel: string;
  projectActivePrefix: string;
  projectExit: string;
  starterPlanMyDayLabel: string;
  starterPlanMyDayPrompt: string;
  starterSummarizeEmailLabel: string;
  starterSummarizeEmailPrompt: string;
  starterDraftEmailLabel: string;
  starterDraftEmailPrompt: string;
  starterResearchTopicLabel: string;
  starterResearchTopicPrompt: string;
  historyLabel: string;
  historyAria: string;
  historySearchPlaceholder: string;
  historyLoading: string;
  historyEmpty: string;
  historyNoMatches: string;
  historyCurrent: string;
  historyMessageSuffix: string;
  historyClose: string;
  historyUntitled: string;
  historyTopicsGroup: string;
  historyMessagesGroup: string;
  historyDocsGroup: string;
  historySearching: string;
  viewingTopicPrefix: string;
  returnToLatest: string;
  activityLabel: string;
  openActivityAria: string;
  spacesGeneral: string;
  spacesNew: string;
  spacesSwitchAria: string;
  commandPlaceholder: string;
  commandOpenLabel: string;
  commandGroupSpaces: string;
  commandGroupGoTo: string;
}

const CHAT_COPY: Record<AppLocale, ChatLocaleCopy> = {
  en: {
    greetingMorning: "Good morning",
    greetingAfternoon: "Good afternoon",
    greetingEvening: "Good evening",
    greetingFallbackName: "there",
    defaultWelcomeSubtitle: "What do you want to move forward today?",
    welcomeReadyPrefix: "Ready to work in your style:",
    styleDecisionFirst: "decision-first",
    styleContextFirst: "context-first",
    styleMorningDeepWork: "morning deep work",
    styleAfternoonDeepWork: "afternoon deep work",
    styleFlexibleWorkRhythm: "a flexible work rhythm",
    workspaceReady: "Your workspace is ready.",
    welcomeContinueLastWorkspace: "Pick up where you left off",
    welcomeYourSpaces: "Your Spaces",
    welcomeSpaceSubtitleFallback: "A focused space with its own memory and instructions.",
    welcomeRecentDocs: "Recent docs",
    starterSpaceAskLabel: "What can you help with here?",
    starterSpaceAskPrompt:
      "Based on this Space's instructions and memory, briefly tell me what you can help with here and suggest three concrete things we could start on.",
    starterSpaceAddPromptsLabel: "Add starter prompts",
    actionContinue: "Continue",
    actionOpenChat: "Open chat",
    actionOpen: "Open",
    updatedPrefix: "Updated",
    viewDocs: "View docs",
    viewTasks: "View tasks",
    inputPlaceholder: "Message Hada...",
    inputHint:
      "Enter to send, Shift+Enter for a new line. Hada can make mistakes — verify important information.",
    loadingEarlierMessages: "Loading earlier messages...",
    loading: "Loading...",
    statusPrefix: "Status",
    statusOnline: "Online",
    statusFallback: "Fallback",
    statusConnecting: "Connecting",
    statusOffline: "Offline",
    openDocsAria: "Open docs",
    docsLabel: "Docs",
    openProjectsAria: "Open spaces",
    projectsLabel: "Spaces",
    openSettingsAria: "Open settings",
    settingsLabel: "Settings",
    accountAria: "Account menu",
    themeLabel: "Toggle theme",
    signOutAria: "Sign out",
    signOutLabel: "Sign out",
    responseTitle: "Response",
    defaultErrorMessage: "Sorry, I encountered an error.",
    connectionErrorMessage: "Sorry, I'm having trouble connecting. Please try again.",
    interruptedMessage: "Response interrupted before completion. Please try again.",
    stopResponseLabel: "Stop",
    sendLabel: "Send",
    attachFileLabel: "Attach a PDF, Word, Excel/CSV, or text file",
    projectActivePrefix: "Project:",
    projectExit: "Exit",
    starterPlanMyDayLabel: "Plan my day",
    starterPlanMyDayPrompt:
      "Review my calendar and tasks for today. Give me a practical day plan with top priorities, conflict warnings, and the best deep-work block to protect before 3 PM.",
    starterSummarizeEmailLabel: "Summarize my email",
    starterSummarizeEmailPrompt:
      "Summarize my unread email from the last day. Group it by sender or topic, flag anything urgent or that needs a reply from me, and keep it skimmable.",
    starterDraftEmailLabel: "Draft something",
    starterDraftEmailPrompt:
      "Help me draft something — an email, a message, a doc, or a post. Ask what it is and who it's for, then write it in my voice for me to review. Don't send or publish anything until I approve it.",
    starterResearchTopicLabel: "Research a topic",
    starterResearchTopicPrompt:
      "Help me research a topic. First ask what topic I want to investigate, then use current sources and produce a concise source-backed brief with what matters most.",
    historyLabel: "History",
    historyAria: "Browse chat history",
    historySearchPlaceholder: "Search topics, messages, docs…",
    historyLoading: "Loading history…",
    historyEmpty: "No past topics yet.",
    historyNoMatches: "Nothing matches your search.",
    historyCurrent: "Viewing",
    historyMessageSuffix: "messages",
    historyClose: "Close history",
    historyUntitled: "Untitled topic",
    historyTopicsGroup: "Topics",
    historyMessagesGroup: "In messages",
    historyDocsGroup: "Documents",
    historySearching: "Searching…",
    viewingTopicPrefix: "Viewing topic:",
    returnToLatest: "Return to latest",
    activityLabel: "Activity",
    openActivityAria: "Open activity",
    spacesGeneral: "General",
    spacesNew: "New space",
    spacesSwitchAria: "Switch space",
    commandPlaceholder: "Search spaces and actions…",
    commandOpenLabel: "Search & switch",
    commandGroupSpaces: "Spaces",
    commandGroupGoTo: "Go to",
  },
  ko: {
    greetingMorning: "좋은 아침입니다",
    greetingAfternoon: "좋은 오후입니다",
    greetingEvening: "좋은 저녁입니다",
    greetingFallbackName: "거기",
    defaultWelcomeSubtitle: "오늘 무엇을 먼저 진행할까요?",
    welcomeReadyPrefix: "당신의 스타일에 맞춰 준비됐어요:",
    styleDecisionFirst: "결론 우선",
    styleContextFirst: "맥락 우선",
    styleMorningDeepWork: "오전 집중 근무",
    styleAfternoonDeepWork: "오후 집중 근무",
    styleFlexibleWorkRhythm: "유연한 작업 리듬",
    workspaceReady: "워크스페이스가 준비되었습니다.",
    welcomeContinueLastWorkspace: "이어서 계속하기",
    welcomeYourSpaces: "내 스페이스",
    welcomeSpaceSubtitleFallback: "고유한 메모리와 지침을 갖춘 전용 스페이스입니다.",
    welcomeRecentDocs: "최근 문서",
    starterSpaceAskLabel: "여기서 무엇을 도와줄 수 있나요?",
    starterSpaceAskPrompt:
      "이 스페이스의 지침과 메모리를 바탕으로, 여기서 어떤 도움을 줄 수 있는지 간단히 알려주고 바로 시작할 수 있는 구체적인 일 세 가지를 제안해 주세요.",
    starterSpaceAddPromptsLabel: "시작 프롬프트 추가",
    actionContinue: "계속",
    actionOpenChat: "채팅 열기",
    actionOpen: "열기",
    updatedPrefix: "업데이트",
    viewDocs: "문서 보기",
    viewTasks: "작업 보기",
    inputPlaceholder: "Hada에게 메시지 보내기...",
    inputHint:
      "Enter로 전송하고 Shift+Enter로 줄바꿈하세요. Hada는 실수할 수 있으니 중요한 정보는 확인하세요.",
    loadingEarlierMessages: "이전 메시지를 불러오는 중...",
    loading: "불러오는 중...",
    statusPrefix: "상태",
    statusOnline: "온라인",
    statusFallback: "대체 경로",
    statusConnecting: "연결 중",
    statusOffline: "오프라인",
    openDocsAria: "문서 열기",
    docsLabel: "문서",
    openProjectsAria: "스페이스 열기",
    projectsLabel: "스페이스",
    openSettingsAria: "설정 열기",
    settingsLabel: "설정",
    accountAria: "계정 메뉴",
    themeLabel: "테마 전환",
    signOutAria: "로그아웃",
    signOutLabel: "로그아웃",
    responseTitle: "응답",
    defaultErrorMessage: "죄송합니다. 오류가 발생했습니다.",
    connectionErrorMessage: "죄송합니다. 연결에 문제가 있습니다. 다시 시도해 주세요.",
    interruptedMessage: "응답이 완료되기 전에 중단되었습니다. 다시 시도해 주세요.",
    stopResponseLabel: "중단",
    sendLabel: "보내기",
    attachFileLabel: "PDF, Word, Excel/CSV, 텍스트 파일 첨부",
    projectActivePrefix: "프로젝트:",
    projectExit: "나가기",
    starterPlanMyDayLabel: "오늘 일정 계획",
    starterPlanMyDayPrompt:
      "오늘의 일정과 작업을 검토해 주세요. 최우선 순위, 충돌 가능성, 그리고 오후 3시 이전에 보호할 최적의 집중 업무 시간을 포함한 실용적인 하루 계획을 만들어 주세요.",
    starterSummarizeEmailLabel: "이메일 요약",
    starterSummarizeEmailPrompt:
      "지난 하루 동안의 읽지 않은 이메일을 요약해 주세요. 보낸 사람이나 주제별로 묶고, 급하거나 제 답장이 필요한 항목을 표시하며, 한눈에 보기 쉽게 정리해 주세요.",
    starterDraftEmailLabel: "초안 작성",
    starterDraftEmailPrompt:
      "무언가 초안 작성을 도와주세요 — 이메일, 메시지, 문서, 게시글 등. 무엇을 누구에게 쓰는지 먼저 물어본 뒤, 제 말투로 작성해 검토할 수 있게 해 주세요. 제가 승인하기 전에는 보내거나 게시하지 마세요.",
    starterResearchTopicLabel: "주제 리서치",
    starterResearchTopicPrompt:
      "특정 주제를 리서치하고 싶어요. 먼저 어떤 주제를 조사할지 물어보고, 최신 소스를 활용해 핵심만 담긴 간결한 근거 기반 브리프를 만들어 주세요.",
    historyLabel: "기록",
    historyAria: "대화 기록 보기",
    historySearchPlaceholder: "주제, 메시지, 문서 검색…",
    historyLoading: "기록 불러오는 중…",
    historyEmpty: "아직 지난 주제가 없습니다.",
    historyNoMatches: "검색과 일치하는 항목이 없습니다.",
    historyCurrent: "보는 중",
    historyMessageSuffix: "개 메시지",
    historyClose: "기록 닫기",
    historyUntitled: "제목 없는 주제",
    historyTopicsGroup: "주제",
    historyMessagesGroup: "메시지에서",
    historyDocsGroup: "문서",
    historySearching: "검색 중…",
    viewingTopicPrefix: "보는 주제:",
    returnToLatest: "최신으로 돌아가기",
    activityLabel: "활동",
    openActivityAria: "활동 열기",
    spacesGeneral: "일반",
    spacesNew: "새 스페이스",
    spacesSwitchAria: "스페이스 전환",
    commandPlaceholder: "스페이스와 작업 검색…",
    commandOpenLabel: "검색 및 전환",
    commandGroupSpaces: "스페이스",
    commandGroupGoTo: "이동",
  },
  ja: {
    greetingMorning: "おはようございます",
    greetingAfternoon: "こんにちは",
    greetingEvening: "こんばんは",
    greetingFallbackName: "そこ",
    defaultWelcomeSubtitle: "今日は何を前に進めますか？",
    welcomeReadyPrefix: "あなたのスタイルで進める準備ができています:",
    styleDecisionFirst: "結論先行",
    styleContextFirst: "背景先行",
    styleMorningDeepWork: "午前の集中作業",
    styleAfternoonDeepWork: "午後の集中作業",
    styleFlexibleWorkRhythm: "柔軟な作業リズム",
    workspaceReady: "ワークスペースの準備ができました。",
    welcomeContinueLastWorkspace: "続きから始める",
    welcomeYourSpaces: "あなたのスペース",
    welcomeSpaceSubtitleFallback: "独自のメモリと指示を持つ専用スペースです。",
    welcomeRecentDocs: "最近のドキュメント",
    starterSpaceAskLabel: "ここでは何を手伝えますか？",
    starterSpaceAskPrompt:
      "このスペースの指示とメモリをもとに、ここで手伝えることを簡潔に説明し、すぐに始められる具体的なことを3つ提案してください。",
    starterSpaceAddPromptsLabel: "スタータープロンプトを追加",
    actionContinue: "続ける",
    actionOpenChat: "チャットを開く",
    actionOpen: "開く",
    updatedPrefix: "更新",
    viewDocs: "ドキュメントを見る",
    viewTasks: "タスクを見る",
    inputPlaceholder: "Hada にメッセージ...",
    inputHint:
      "Enter で送信、Shift+Enter で改行できます。Hada は誤る可能性があるため、重要な情報は確認してください。",
    loadingEarlierMessages: "以前のメッセージを読み込み中...",
    loading: "読み込み中...",
    statusPrefix: "ステータス",
    statusOnline: "オンライン",
    statusFallback: "フォールバック",
    statusConnecting: "接続中",
    statusOffline: "オフライン",
    openDocsAria: "ドキュメントを開く",
    docsLabel: "ドキュメント",
    openProjectsAria: "スペースを開く",
    projectsLabel: "スペース",
    openSettingsAria: "設定を開く",
    settingsLabel: "設定",
    accountAria: "アカウントメニュー",
    themeLabel: "テーマ切り替え",
    signOutAria: "サインアウト",
    signOutLabel: "サインアウト",
    responseTitle: "応答",
    defaultErrorMessage: "申し訳ありません。エラーが発生しました。",
    connectionErrorMessage: "接続に問題があります。もう一度お試しください。",
    interruptedMessage: "応答が完了前に中断されました。もう一度お試しください。",
    stopResponseLabel: "停止",
    sendLabel: "送信",
    attachFileLabel: "PDF・Word・Excel/CSV・テキストファイルを添付",
    projectActivePrefix: "プロジェクト:",
    projectExit: "終了",
    starterPlanMyDayLabel: "今日の計画",
    starterPlanMyDayPrompt:
      "今日のカレンダーとタスクを確認してください。優先順位、競合リスク、15時までに確保すべき最適な集中時間を含む実用的な1日の計画を作ってください。",
    starterResearchTopicLabel: "トピック調査",
    starterResearchTopicPrompt:
      "あるテーマを調査したいです。まず何を調べるか確認し、最新ソースを使って重要点を押さえた簡潔な根拠付きブリーフを作成してください。",
    starterSummarizeEmailLabel: "メールを要約",
    starterSummarizeEmailPrompt:
      "直近1日の未読メールを要約してください。送信者やトピックごとにまとめ、急ぎのものや私の返信が必要なものを示し、ひと目で分かるようにしてください。",
    starterDraftEmailLabel: "下書きを作る",
    starterDraftEmailPrompt:
      "何かの下書きを手伝ってください — メール、メッセージ、ドキュメント、投稿など。何を誰宛てに書くのかをまず確認し、私の口調で作成して確認できるようにしてください。私が承認するまで送信・公開しないでください。",
    historyLabel: "履歴",
    historyAria: "チャット履歴を見る",
    historySearchPlaceholder: "トピック・メッセージ・文書を検索…",
    historyLoading: "履歴を読み込み中…",
    historyEmpty: "まだ過去のトピックはありません。",
    historyNoMatches: "検索に一致する項目がありません。",
    historyCurrent: "表示中",
    historyMessageSuffix: "件のメッセージ",
    historyClose: "履歴を閉じる",
    historyUntitled: "無題のトピック",
    historyTopicsGroup: "トピック",
    historyMessagesGroup: "メッセージ内",
    historyDocsGroup: "ドキュメント",
    historySearching: "検索中…",
    viewingTopicPrefix: "表示中のトピック:",
    returnToLatest: "最新に戻る",
    activityLabel: "アクティビティ",
    openActivityAria: "アクティビティを開く",
    spacesGeneral: "一般",
    spacesNew: "新しいスペース",
    spacesSwitchAria: "スペースを切り替え",
    commandPlaceholder: "スペースと操作を検索…",
    commandOpenLabel: "検索して切り替え",
    commandGroupSpaces: "スペース",
    commandGroupGoTo: "移動",
  },
  zh: {
    greetingMorning: "早上好",
    greetingAfternoon: "下午好",
    greetingEvening: "晚上好",
    greetingFallbackName: "你好",
    defaultWelcomeSubtitle: "你今天想推进什么？",
    welcomeReadyPrefix: "已按你的风格准备好：",
    styleDecisionFirst: "先给结论",
    styleContextFirst: "先讲背景",
    styleMorningDeepWork: "上午深度工作",
    styleAfternoonDeepWork: "下午深度工作",
    styleFlexibleWorkRhythm: "灵活的工作节奏",
    workspaceReady: "你的工作区已准备就绪。",
    welcomeContinueLastWorkspace: "从上次的地方继续",
    welcomeYourSpaces: "你的空间",
    welcomeSpaceSubtitleFallback: "拥有独立记忆和指令的专属空间。",
    welcomeRecentDocs: "最近的文档",
    starterSpaceAskLabel: "在这里你能帮我做什么？",
    starterSpaceAskPrompt:
      "根据这个空间的指令和记忆，简要说明你在这里能帮上什么忙，并提出三件可以马上开始的具体事情。",
    starterSpaceAddPromptsLabel: "添加起始提示",
    actionContinue: "继续",
    actionOpenChat: "打开聊天",
    actionOpen: "打开",
    updatedPrefix: "更新于",
    viewDocs: "查看文档",
    viewTasks: "查看任务",
    inputPlaceholder: "给 Hada 发消息...",
    inputHint:
      "按 Enter 发送，Shift+Enter 换行。Hada 也会出错，重要信息请自行核实。",
    loadingEarlierMessages: "正在加载更早的消息...",
    loading: "加载中...",
    statusPrefix: "状态",
    statusOnline: "在线",
    statusFallback: "备用",
    statusConnecting: "连接中",
    statusOffline: "离线",
    openDocsAria: "打开文档",
    docsLabel: "文档",
    openProjectsAria: "打开空间",
    projectsLabel: "空间",
    openSettingsAria: "打开设置",
    settingsLabel: "设置",
    accountAria: "账户菜单",
    themeLabel: "切换主题",
    signOutAria: "退出登录",
    signOutLabel: "退出登录",
    responseTitle: "回复",
    defaultErrorMessage: "抱歉，发生了错误。",
    connectionErrorMessage: "抱歉，连接出现问题。请再试一次。",
    interruptedMessage: "回复在完成前被中断了。请再试一次。",
    stopResponseLabel: "停止",
    sendLabel: "发送",
    attachFileLabel: "附加 PDF、Word、Excel/CSV 或文本文件",
    projectActivePrefix: "项目:",
    projectExit: "退出",
    starterPlanMyDayLabel: "规划今天",
    starterPlanMyDayPrompt:
      "查看我今天的日历和任务。给我一个务实的日程安排，包含最高优先级、冲突提醒，以及下午 3 点前最值得保护的深度工作时段。",
    starterResearchTopicLabel: "研究一个主题",
    starterResearchTopicPrompt:
      "帮我研究一个主题。先问我想研究什么，然后使用最新资料，整理一份简洁、带来源依据的重点摘要。",
    starterSummarizeEmailLabel: "总结我的邮件",
    starterSummarizeEmailPrompt:
      "总结我过去一天的未读邮件。按发件人或主题分组，标出紧急或需要我回复的内容，保持简洁易读。",
    starterDraftEmailLabel: "起草内容",
    starterDraftEmailPrompt:
      "帮我起草一些内容 — 邮件、消息、文档或帖子。先问我写什么、给谁，然后用我的语气起草，让我审阅。在我确认之前不要发送或发布。",
    historyLabel: "历史",
    historyAria: "浏览聊天记录",
    historySearchPlaceholder: "搜索话题、消息、文档…",
    historyLoading: "正在加载历史…",
    historyEmpty: "暂无过往话题。",
    historyNoMatches: "没有匹配的结果。",
    historyCurrent: "查看中",
    historyMessageSuffix: "条消息",
    historyClose: "关闭历史",
    historyUntitled: "未命名话题",
    historyTopicsGroup: "话题",
    historyMessagesGroup: "消息中",
    historyDocsGroup: "文档",
    historySearching: "搜索中…",
    viewingTopicPrefix: "正在查看话题：",
    returnToLatest: "返回最新",
    activityLabel: "活动",
    openActivityAria: "打开活动",
    spacesGeneral: "通用",
    spacesNew: "新建空间",
    spacesSwitchAria: "切换空间",
    commandPlaceholder: "搜索空间和操作…",
    commandOpenLabel: "搜索并切换",
    commandGroupSpaces: "空间",
    commandGroupGoTo: "前往",
  },
};

const STREAM_FOLLOW_BOTTOM_THRESHOLD_PX = 160;

/** Whether the viewer asked the OS to minimize non-essential motion. */
function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

const FINALIZATION_RECOVERY_ATTEMPTS = 16;
const FINALIZATION_RECOVERY_INTERVAL_MS = 500;

// Beyond a working session, re-orient to the Space's welcome (with its
// "Continue" bridge) instead of dropping into a cold thread. Within it, resume
// the conversation directly. 6h spans a normal gap (lunch, meetings) without
// treating yesterday's thread as "current".
const SPACE_STALE_AFTER_MS = 6 * 60 * 60 * 1000;
/** Telegram, workflow and briefing messages get a marker in the thread. */
function messageOrigin(metadata: ApiMessage["metadata"]): ChatMessageOrigin | undefined {
  if (metadata?.type === "briefing") return "briefing";
  if (metadata?.source === "telegram") return "telegram";
  if (metadata?.source === "scheduled") return "scheduled";
  return undefined;
}

function isRecentlyActive(messages: { created_at?: string }[]): boolean {
  const last = messages[messages.length - 1];
  if (!last?.created_at) return false;
  const t = new Date(last.created_at).getTime();
  return Number.isFinite(t) && Date.now() - t < SPACE_STALE_AFTER_MS;
}

function ChatPageContent() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showConversation, setShowConversation] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [user, setUser] = useState<{ email?: string; name?: string; id?: string } | null>(null);
  const [userSettings, setUserSettings] = useState<UserSettings | null>(null);
  const [showFirstRunSetup, setShowFirstRunSetup] = useState(false);
  const [setupSaving, setSetupSaving] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [setupDismissed, setSetupDismissed] = useState(false);
  const [greetingText, setGreetingText] = useState("Hello");
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [recentRuns, setRecentRuns] = useState<RecentRunSummary[]>([]);
  // A reply may have added or ticked off to-dos; have the sidebar reload them.
  const wasLoadingRef = useRef(false);
  useEffect(() => {
    if (wasLoadingRef.current && !isLoading) window.dispatchEvent(new Event(TODOS_CHANGED_EVENT));
    wasLoadingRef.current = isLoading;
  }, [isLoading]);
  // Seed the active space synchronously from ?project=<id> so the switcher's
  // selection matches the thread that loads on a deep link from the first
  // render. The name-fetch effect fills in the display name.
  const [activeProject, setActiveProject] = useState<Space | null>(() => {
    if (typeof window === "undefined") return null;
    const id = new URL(window.location.href).searchParams.get("project");
    return id ? { id, name: "" } : null;
  });
  const [spaces, setSpaces] = useState<Space[]>([]);
  // Mirrors the active space id for async history loads, which must not wait for
  // the activeProject state/name round-trip to resolve.
  const activeProjectIdRef = useRef<string | null>(null);
  const [recentDocuments, setRecentDocuments] = useState<HomeDocumentSummary[]>([]);
  const [upcomingTasks, setUpcomingTasks] = useState<HomeTaskSummary[]>([]);
  const [hasMoreHistory, setHasMoreHistory] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [artifactContent, setArtifactContent] = useState<ArtifactData | null>(null);
  const [saveModalContent, setSaveModalContent] = useState<string | null>(null);
  const [attachedDocs, setAttachedDocs] = useState<AttachedDoc[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [segments, setSegments] = useState<SegmentListItem[]>([]);
  const [segmentsLoading, setSegmentsLoading] = useState(false);
  const [viewingSegment, setViewingSegment] = useState<{ id: string; title: string } | null>(null);
  // Marks the end of the message list in the DOM. No longer the scroll target
  // (scrollToBottom scrolls the document to scrollHeight); kept as a structural
  // end marker.
  const endOfMessagesRef = useRef<HTMLDivElement>(null);
  // The message list container; observed for late height changes (entry
  // animation settling, markdown/code highlighting, image loads, card/chip
  // mounts) that land after the SSE-driven follow calls have run.
  const messageListRef = useRef<HTMLDivElement>(null);
  // This is opt-in per response: streaming text follows the viewport until the
  // reader scrolls away. Tool and status updates never request a scroll.
  const shouldFollowStreamRef = useRef(false);
  const streamFollowRafRef = useRef<number | null>(null);
  // Set when a follow is requested while a scroll rAF is already in flight, so
  // the burst of terminal events (complete → message_saved → follow-up chips)
  // and any post-commit height growth get one more pass instead of being dropped.
  const streamFollowPendingRef = useRef(false);
  // Tracks the last observed scrollY so the scroll listener can tell a genuine
  // upward scroll (the reader taking control) from content growing below or our
  // own programmatic bottom-scroll — neither of which decreases scrollY.
  const lastScrollYRef = useRef(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const eventOrderRef = useRef(0);
  const backgroundJobPollersRef = useRef(new Map<string, number>());
  const backgroundJobCursorRef = useRef(new Map<string, number>());
  const pendingResponsePollRef = useRef<number | null>(null);
  const activeRequestControllerRef = useRef<AbortController | null>(null);
  const activeAssistantMessageIdRef = useRef<string | null>(null);
  const didUserAbortRef = useRef(false);
  // Invalidates in-flight history loads when the user changes what the message
  // list represents (for example, leaving a past topic to send a new message).
  const messageListRevisionRef = useRef(0);
  // Token drain queue: buffer text_delta tokens and release at a steady pace to smooth
  // out network bursts (TCP delivers batches of tokens at once → visually choppy).
  const pendingTokensRef = useRef<Map<string, string>>(new Map());
  const drainRafRef = useRef<number | null>(null);
  const router = useRouter();
  const chatSearchParams = useSearchParams();
  useEffect(() => {
    if (chatSearchParams.get("setup") === "1") { setShowFirstRunSetup(true); setShowConversation(false); }
  }, [chatSearchParams]);
  const supabase = createClient();
  const { status: connectionStatus } = useHealthStatus(30000); // Poll every 30s
  const locale = useMemo(() => normalizeLocale(userSettings?.locale), [userSettings]);
  const copy = CHAT_COPY[locale];
  const localeTag = toLocaleLanguageTag(locale);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "auto") => {
    // Scroll the document to its true bottom rather than the end-of-messages
    // anchor: the anchor sits above the composer-clearing padding (pb-32), so
    // aligning to it lands short of the bottom (which would disable following)
    // and tucks the last line behind the sticky composer. This matches how the
    // history-load paths scroll and keeps isNearPageBottom's frame consistent.
    // Honor reduced-motion: a requested smooth scroll falls back to instant.
    const resolved = behavior === "smooth" && prefersReducedMotion() ? "auto" : behavior;
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: resolved });
  }, []);

  const requestStreamFollow = useCallback(() => {
    if (!shouldFollowStreamRef.current) return;
    if (streamFollowRafRef.current !== null) {
      // A follow is already scheduled; record that more content landed so the
      // in-flight pass re-arms itself instead of swallowing this request.
      streamFollowPendingRef.current = true;
      return;
    }

    // Run after React commits the freshly drained text, so we follow the new
    // response content rather than repeatedly scrolling stale layout.
    const run = () => {
      streamFollowRafRef.current = null;
      if (!shouldFollowStreamRef.current) {
        streamFollowPendingRef.current = false;
        return;
      }
      scrollToBottom();
      // Content that arrived (or grew) during this frame — terminal events and
      // late-settling markdown/code/card height — gets one more follow pass.
      if (streamFollowPendingRef.current) {
        streamFollowPendingRef.current = false;
        streamFollowRafRef.current = requestAnimationFrame(run);
      }
    };
    streamFollowRafRef.current = requestAnimationFrame(run);
  }, [scrollToBottom]);

  const isNearPageBottom = () =>
    window.innerHeight + window.scrollY >=
    document.documentElement.scrollHeight - STREAM_FOLLOW_BOTTOM_THRESHOLD_PX;

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "auto" });
  };

  const apiMessageToMessage = (msg: ApiMessage): Message => ({
    id: msg.id,
    role: msg.role,
    content: msg.content,
    origin: messageOrigin(msg.metadata),
    thinking: msg.metadata?.thinking,
    cards: msg.metadata?.cards,
    confirmation: msg.metadata?.confirmation?.pending
      ? {
          pending: true,
          function: msg.metadata?.confirmation?.function
            ? {
                name: msg.metadata.confirmation.function.name || "",
                arguments: msg.metadata.confirmation.function.arguments || {},
              }
            : undefined,
        }
      : undefined,
    backgroundJob: msg.metadata?.backgroundJob?.id
      ? {
          id: msg.metadata.backgroundJob.id,
          status: msg.metadata.backgroundJob.status || "queued",
          pending: msg.metadata.backgroundJob.pending !== false,
        }
      : undefined,
    followUpSuggestions: Array.isArray(msg.metadata?.followUpSuggestions)
      ? msg.metadata.followUpSuggestions.filter((value): value is string => typeof value === "string")
      : undefined,
    unreadSources: parseUnreadSources(msg.metadata?.unreadSources),
    feedback:
      msg.metadata?.feedback && typeof msg.metadata.feedback === "object"
        ? {
            value:
              msg.metadata.feedback.value === "up" || msg.metadata.feedback.value === "down"
                ? msg.metadata.feedback.value
                : undefined,
            updated_at:
              typeof msg.metadata.feedback.updated_at === "string"
                ? msg.metadata.feedback.updated_at
                : undefined,
          }
        : undefined,
    isError: !!msg.metadata?.gatewayError,
    created_at: msg.created_at,
  });

  const updateMessage = useCallback(
    (messageId: string, updater: (message: Message) => Message) => {
      let updated: Message[] = [];
      setMessages((prev) => {
        updated = prev.map((message) => (message.id === messageId ? updater(message) : message));
        return updated;
      });
      return updated;
    },
    [],
  );

  const recoverFinalizedMessage = useCallback(async (
    temporaryMessageId: string,
    expectedContent: string,
  ) => {
    if (!expectedContent.trim()) return;

    let messageId = temporaryMessageId;

    // Some hosting proxies can deliver the streamed answer but drop the late
    // `message_saved` / `follow_up_suggestions` SSE events. The message and its
    // metadata are already persisted, so reconcile from the normal history API
    // rather than leaving the row permanently in its temporary state.
    for (let attempt = 0; attempt < FINALIZATION_RECOVERY_ATTEMPTS; attempt += 1) {
      try {
        const response = await fetch("/api/conversations/messages?limit=10", {
          cache: "no-store",
        });
        if (response.ok) {
          const data = await response.json() as { messages?: ApiMessage[] };
          const savedMessage = [...(data.messages || [])]
            .reverse()
            .find(
              (message) =>
                message.role === "assistant" &&
                message.content.trim() === expectedContent.trim(),
            );

          if (savedMessage) {
            const metadata = savedMessage.metadata;
            const followUpSuggestions = Array.isArray(metadata?.followUpSuggestions)
              ? metadata.followUpSuggestions.filter((value): value is string => typeof value === "string")
              : undefined;

            updateMessage(messageId, (message) => ({
              ...message,
              id: savedMessage.id,
              content: savedMessage.content,
              cards: Array.isArray(metadata?.cards) ? metadata.cards : message.cards,
              followUpSuggestions: followUpSuggestions ?? message.followUpSuggestions,
              unreadSources: parseUnreadSources(metadata?.unreadSources) ?? message.unreadSources,
              confirmation: metadata?.confirmation?.pending
                ? {
                    pending: true,
                    function: metadata.confirmation.function
                      ? {
                          name: metadata.confirmation.function.name || "",
                          arguments: metadata.confirmation.function.arguments || {},
                        }
                      : undefined,
                  }
                : undefined,
              isStreaming: false,
              isFinalizing: false,
              isError: !!metadata?.gatewayError,
              streamSegments: undefined,
            }));
            messageId = savedMessage.id;
            activeAssistantMessageIdRef.current = savedMessage.id;

            // An empty array also means suggestion generation has finished.
            if (Array.isArray(metadata?.followUpSuggestions)) {
              return;
            }
          }
        }
      } catch {
        // The SSE stream remains the primary delivery path; retry the
        // non-critical reconciliation without interrupting the chat UI.
      }

      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, FINALIZATION_RECOVERY_INTERVAL_MS);
      });
    }
  }, [updateMessage]);

  // Drain buffered tokens each animation frame so fast bursts render smoothly.
  // The rate is adaptive: a large backlog (fast model, batched network delivery)
  // clears in ~6 frames so the visible text keeps up with the server, while a
  // slow trickle still animates a few characters at a time. A fixed low rate
  // capped the throughput at ~960 chars/s, which left seconds of drain latency
  // after the server had already finished — the response looked stuck.
  const DRAIN_MIN_CHARS_PER_FRAME = 16;
  const startDrainLoop = useCallback(() => {
    if (drainRafRef.current !== null) return;
    const drain = () => {
      const queue = pendingTokensRef.current;
      if (queue.size === 0) {
        drainRafRef.current = null;
        return;
      }
      const updates = new Map<string, string>();
      for (const [msgId, pending] of queue.entries()) {
        const take = Math.max(DRAIN_MIN_CHARS_PER_FRAME, Math.ceil(pending.length / 6));
        const chunk = pending.slice(0, take);
        const remaining = pending.slice(take);
        updates.set(msgId, chunk);
        if (remaining) {
          queue.set(msgId, remaining);
        } else {
          queue.delete(msgId);
        }
      }
      setMessages((prev) =>
        prev.map((msg) => {
          const chunk = updates.get(msg.id);
          return chunk ? { ...msg, content: msg.content + chunk } : msg;
        }),
      );
      requestStreamFollow();
      drainRafRef.current = requestAnimationFrame(drain);
    };
    drainRafRef.current = requestAnimationFrame(drain);
  }, [requestStreamFollow]);

  const stopBackgroundJobPolling = useCallback((jobId: string) => {
    const poller = backgroundJobPollersRef.current.get(jobId);
    if (poller != null) {
      window.clearInterval(poller);
      backgroundJobPollersRef.current.delete(jobId);
    }
  }, []);

  const loadDocumentArtifact = useCallback(
    async (
      documentId: string,
      fallbackTitle?: string,
      fallbackContent?: string,
      options: { reveal?: boolean; statusText?: string } = {},
    ) => {
      setArtifactContent({
        id: documentId,
        type: "document",
        title: fallbackTitle || "Document",
        content: fallbackContent,
        loading: true,
        statusText: options.statusText ?? "Opening document",
        reveal: options.reveal,
      });

      try {
        const { data, error } = await supabase
          .from("documents")
          .select("id, title, content")
          .eq("id", documentId)
          .single();

        if (error || !data) {
          throw error || new Error("Document not found.");
        }

        setArtifactContent({
          id: data.id,
          type: "document",
          title: data.title || fallbackTitle || "Document",
          content: typeof data.content === "string" ? data.content : fallbackContent,
          reveal: options.reveal,
        });
      } catch (error) {
        console.error("Failed to load artifact document", error);
        setArtifactContent({
          id: documentId,
          type: "document",
          title: fallbackTitle || "Document",
          content: fallbackContent || "Unable to load the document preview. Open Full View to inspect it.",
        });
      }
    },
    [supabase],
  );

  const applyAgentEventToMessage = useCallback((assistantMessageId: string, event: Record<string, unknown>) => {
    if (event.type === "text_delta" && typeof event.content === "string") {
      const existing = pendingTokensRef.current.get(assistantMessageId) ?? "";
      pendingTokensRef.current.set(assistantMessageId, existing + event.content);
      startDrainLoop();
      return;
    }

    if (event.type === "tool_call") {
      const order = nextEventOrder(eventOrderRef);
      const callId = typeof event.callId === "string" ? event.callId : `call_${Date.now()}`;
      const name = typeof event.name === "string" ? event.name : "unknown";
      const args = (event.args && typeof event.args === "object") ? event.args as Record<string, unknown> : {};

      if (name === "create_document" || name === "update_document") {
        const pendingDocumentId = typeof args.id === "string" ? args.id : undefined;
        const pendingTitle = typeof args.title === "string" && args.title.trim()
          ? args.title.trim()
          : "Document";

        // The tool call carries the full text, so show it being written right away.
        const pendingContent = typeof args.content === "string" && args.content.trim() ? args.content : undefined;
        setArtifactContent({
          id: pendingDocumentId,
          type: "document",
          title: pendingTitle,
          content: pendingContent,
          reveal: Boolean(pendingContent),
          loading: true,
          statusText: name === "create_document"
            ? "Writing document"
            : "Updating document",
        });
      }

      updateMessage(assistantMessageId, (message) => ({
        ...message,
        traceEvents: (() => {
          const traces = message.traceEvents || [];
          const existingIndex = traces.findIndex((trace) => trace.callId === callId);
          const nextTrace = {
            callId,
            name,
            args,
            agentName: typeof event.agentName === "string" ? event.agentName : undefined,
            order,
            status: "running" as const,
          };

          if (existingIndex >= 0) {
            return traces.map((trace, index) =>
              index === existingIndex
                ? {
                    ...trace,
                    ...nextTrace,
                    order: trace.order ?? nextTrace.order,
                  }
                : trace,
            );
          }

          return [...traces, nextTrace];
        })(),
      }));
      return;
    }

    if (event.type === "tool_result") {
      const callId = typeof event.callId === "string" ? event.callId : "";
      const result = typeof event.result === "string" ? event.result : "";
      const durationMs = typeof event.durationMs === "number" ? event.durationMs : undefined;
      const truncated = !!event.truncated;

      const updatedMessages = updateMessage(assistantMessageId, (message) => ({
        ...message,
        traceEvents: (message.traceEvents || []).map((trace) =>
          trace.callId === callId
            ? {
                ...trace,
                result,
                durationMs,
                truncated,
                agentName:
                  typeof event.agentName === "string" ? event.agentName : trace.agentName,
                status: isToolErrorResult(result) ? "error" as const : "done" as const,
              }
            : trace,
        ),
      }));

      // Automatically open ArtifactPanel for document creation/update
      try {
        const parsed = JSON.parse(result);
        if ((parsed.status === "created" || parsed.status === "updated") && typeof parsed.id === "string") {
          const assistantMsg = updatedMessages.find((m) => m.id === assistantMessageId);
          const trace = assistantMsg?.traceEvents?.find((t) => t.callId === callId);
          const content = typeof trace?.args?.content === "string" ? trace.args.content : undefined;

          void loadDocumentArtifact(
            parsed.id,
            typeof parsed.title === "string" ? parsed.title : undefined,
            content,
            { reveal: Boolean(content), statusText: "Saving to Docs" },
          );
        }
      } catch {
        // Not a JSON result or doesn't match our document tools
      }
      return;
    }

    if (event.type === "thinking" && typeof event.content === "string") {
      const order = nextEventOrder(eventOrderRef);
      updateMessage(assistantMessageId, (message) => ({
        ...message,
        thinkingEvents: (() => {
          const thinkingEvents = message.thinkingEvents || [];
          const lastEvent = thinkingEvents[thinkingEvents.length - 1];
          const nextThinking = {
            content: event.content as string,
            agentName: typeof event.agentName === "string" ? event.agentName : undefined,
            order,
          };
          const normalizeThinking = (value: string) => value.replace(/\s+/g, " ").trim();

          if (
            lastEvent &&
            normalizeThinking(lastEvent.content) === normalizeThinking(nextThinking.content) &&
            lastEvent.agentName === nextThinking.agentName
          ) {
            return thinkingEvents;
          }

          if (lastEvent && lastEvent.agentName === nextThinking.agentName) {
            return [
              ...thinkingEvents.slice(0, -1),
              {
                ...lastEvent,
                content: nextThinking.content,
              },
            ];
          }

          return [...thinkingEvents, nextThinking];
        })(),
      }));
      return;
    }

    if (event.type === "delegation_started") {
      const agentName = typeof event.agentName === "string" ? event.agentName : "subagent";
      updateMessage(assistantMessageId, (message) => ({
        ...message,
        traceEvents: (() => {
          const traces = [...(message.traceEvents || [])];
          for (let i = traces.length - 1; i >= 0; i -= 1) {
            const trace = traces[i];
            if (
              trace.name === "delegate_task" &&
              trace.status === "running" &&
              !trace.agentName
            ) {
              traces[i] = { ...trace, agentName };
              return traces;
            }
          }

          return [
            ...traces,
            {
              callId: `delegation-${agentName}-${Date.now()}`,
              name: "delegate_task",
              args: {
                agent: agentName,
                task: typeof event.task === "string" ? event.task : "",
              },
              agentName,
              order: nextEventOrder(eventOrderRef),
              status: "running" as const,
            },
          ];
        })(),
      }));
      return;
    }

    if (event.type === "delegation_completed") {
      return;
    }

    if (event.type === "plan_created" && isTaskPlan(event.plan)) {
      const plan = event.plan;
      updateMessage(assistantMessageId, (message) => ({
        ...message,
        plan,
        activeStepId: undefined,
      }));
      return;
    }

    if (event.type === "step_started") {
      const stepId = typeof event.stepId === "string" ? event.stepId : "";
      updateMessage(assistantMessageId, (message) => ({
        ...message,
        activeStepId: stepId,
        plan: message.plan
          ? {
              ...message.plan,
              steps: message.plan.steps.map((step) => ({
                ...step,
                status: step.id === stepId
                  ? "running"
                  : step.status === "running"
                  ? "pending"
                  : step.status,
              })),
            }
          : message.plan,
      }));
      return;
    }

    if (event.type === "step_completed") {
      const stepId = typeof event.stepId === "string" ? event.stepId : "";
      updateMessage(assistantMessageId, (message) => ({
        ...message,
        activeStepId: message.activeStepId === stepId ? undefined : message.activeStepId,
        plan: message.plan
          ? {
              ...message.plan,
              steps: message.plan.steps.map((step) =>
                step.id === stepId ? { ...step, status: "done" as const } : step,
              ),
            }
          : message.plan,
      }));
      return;
    }

    if (event.type === "step_failed") {
      const stepId = typeof event.stepId === "string" ? event.stepId : "";
      updateMessage(assistantMessageId, (message) => ({
        ...message,
        activeStepId: message.activeStepId === stepId ? undefined : message.activeStepId,
        plan: message.plan
          ? {
              ...message.plan,
              steps: message.plan.steps.map((step) =>
                step.id === stepId ? { ...step, status: "failed" as const } : step,
              ),
            }
          : message.plan,
      }));
      return;
    }

    if (event.type === "error") {
      updateMessage(assistantMessageId, (message) => ({
        ...message,
        content: String(event.message ?? copy.defaultErrorMessage),
        isStreaming: false,
        isError: true,
      }));
    }
  }, [copy.defaultErrorMessage, loadDocumentArtifact, updateMessage, startDrainLoop]);

  const pollBackgroundJob = useCallback(async (jobId: string, assistantMessageId: string) => {
    const cursor = backgroundJobCursorRef.current.get(jobId) || 0;
    const response = await fetch(`/api/background-jobs/${jobId}?after=${cursor}`, {
      cache: "no-store",
    });
    const data = (await response.json().catch(() => ({}))) as BackgroundJobPollResponse;

    if (!response.ok || !data.job) {
      throw new Error(data.error || "Failed to load background job state.");
    }

    for (const entry of data.events || []) {
      backgroundJobCursorRef.current.set(
        jobId,
        Math.max(backgroundJobCursorRef.current.get(jobId) || 0, entry.seq),
      );
      applyAgentEventToMessage(assistantMessageId, entry.event);
    }

    updateMessage(assistantMessageId, (message) => ({
      ...message,
      backgroundJob: {
        id: jobId,
        status: data.job!.status,
        pending: data.job!.status === "queued" || data.job!.status === "running",
      },
      isStreaming: data.job!.status === "queued" || data.job!.status === "running",
    }));

    if (data.job.status === "completed" || data.job.status === "failed" || data.job.status === "timeout") {
      stopBackgroundJobPolling(jobId);
      setIsLoading(false);

      if (data.assistantMessage) {
        updateMessage(assistantMessageId, (message) => ({
          ...message,
          id: data.assistantMessage?.id || message.id,
          content: data.assistantMessage?.content || message.content,
          cards: Array.isArray(data.assistantMessage?.metadata?.cards)
            ? (data.assistantMessage.metadata.cards as ChatCard[])
            : message.cards,
          followUpSuggestions: Array.isArray(data.assistantMessage?.metadata?.followUpSuggestions)
            ? (data.assistantMessage.metadata.followUpSuggestions as unknown[]).filter(
                (v): v is string => typeof v === "string",
              )
            : message.followUpSuggestions,
          unreadSources: parseUnreadSources(data.assistantMessage?.metadata?.unreadSources) ?? message.unreadSources,
          backgroundJob: {
            id: jobId,
            status: data.job!.status,
            pending: false,
          },
          isStreaming: false,
          isError:
            data.job!.status !== "completed" ||
            !!data.assistantMessage?.metadata?.gatewayError,
        }));
      }
    }
  }, [applyAgentEventToMessage, stopBackgroundJobPolling, updateMessage]);

  const ensureBackgroundJobPolling = useCallback((jobId: string, assistantMessageId: string) => {
    if (backgroundJobPollersRef.current.has(jobId)) {
      return;
    }

    void pollBackgroundJob(jobId, assistantMessageId).catch((error) => {
      console.error("Background job polling failed:", error);
    });

    const timer = window.setInterval(() => {
      void pollBackgroundJob(jobId, assistantMessageId).catch((error) => {
        console.error("Background job polling failed:", error);
      });
    }, 2500);

    backgroundJobPollersRef.current.set(jobId, timer);
  }, [pollBackgroundJob]);

  const loadHistory = useCallback(async (before?: string): Promise<Message[] | undefined> => {
    const requestedRevision = messageListRevisionRef.current;
    try {
      const url = new URL("/api/conversations/messages", window.location.origin);
      url.searchParams.set("limit", "25");
      const targetMessage = new URL(window.location.href).searchParams.get("message");
      if (targetMessage && !before) url.searchParams.set("message", targetMessage);
      if (before) {
        url.searchParams.set("before", before);
      }
      const projectId = activeProjectIdRef.current;
      if (projectId) {
        url.searchParams.set("project", projectId);
      }

      const response = await fetch(url.toString());
      if (!response.ok) {
        throw new Error("Failed to load messages");
      }

      const data = await response.json();
      const loadedMessages: Message[] = data.messages.map(apiMessageToMessage);

      if (before) {
        // Prepend older messages
        setMessages((prev) => [...loadedMessages, ...prev]);
      } else if (requestedRevision === messageListRevisionRef.current) {
        // Initial load — keep landing view even when history exists.
        setMessages(loadedMessages);
      }

      setHasMoreHistory(data.hasMore);
      return loadedMessages;
    } catch (error) {
      console.error("Failed to load history:", error);
    }
  }, []);

  const loadMoreHistory = useCallback(async () => {
    if (isLoadingMore || !hasMoreHistory || messages.length === 0 || viewingSegment) return;

    setIsLoadingMore(true);
    const oldestMessage = messages[0];

    // Store document scroll position before loading.
    const scrollHeightBefore = document.documentElement.scrollHeight;
    const scrollYBefore = window.scrollY;

    await loadHistory(oldestMessage.id);

    // Restore scroll position after messages are prepended
    requestAnimationFrame(() => {
      const scrollHeightAfter = document.documentElement.scrollHeight;
      window.scrollTo({
        top: scrollYBefore + (scrollHeightAfter - scrollHeightBefore),
        behavior: "auto",
      });
    });

    setIsLoadingMore(false);
  }, [isLoadingMore, hasMoreHistory, messages, loadHistory, viewingSegment]);

  const openHistory = useCallback(async () => {
    setHistoryOpen(true);
    setSegmentsLoading(true);
    try {
      const segmentsUrl = new URL("/api/conversations/segments", window.location.origin);
      if (activeProjectIdRef.current) {
        segmentsUrl.searchParams.set("project", activeProjectIdRef.current);
      }
      const response = await fetch(segmentsUrl.toString());
      if (!response.ok) throw new Error("Failed to load segments");
      const data = (await response.json()) as { segments?: SegmentListItem[] };
      setSegments(data.segments ?? []);
    } catch (error) {
      console.error("Failed to load history segments:", error);
      setSegments([]);
    } finally {
      setSegmentsLoading(false);
    }
  }, []);

  const handleJumpToSegment = useCallback(
    async (segment: SegmentListItem) => {
      messageListRevisionRef.current += 1;
      setHistoryOpen(false);
      setIsLoadingHistory(true);
      try {
        const url = new URL("/api/conversations/messages", window.location.origin);
        url.searchParams.set("segment", segment.id);
        const response = await fetch(url.toString());
        if (!response.ok) throw new Error("Failed to load topic");
        const data = await response.json();
        const loaded: Message[] = data.messages.map(apiMessageToMessage);
        setMessages(loaded);
        setHasMoreHistory(false);
        setViewingSegment({
          id: segment.id,
          title: segment.title?.trim() || segment.topic_key?.trim() || copy.historyUntitled,
        });
        setShowConversation(true);
        requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "auto" }));
      } catch (error) {
        console.error("Failed to jump to topic:", error);
      } finally {
        setIsLoadingHistory(false);
      }
    },
    [copy.historyUntitled],
  );

  const handleReturnToLatest = useCallback(async () => {
    messageListRevisionRef.current += 1;
    setViewingSegment(null);
    setIsLoadingHistory(true);
    try {
      await loadHistory();
      // Two frames: the first lets React commit the loaded messages, the second
      // lands after markdown/code blocks settle their height so we reach the
      // true bottom instead of stopping short.
      requestAnimationFrame(() =>
        requestAnimationFrame(() =>
          window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "auto" }),
        ),
      );
    } finally {
      setIsLoadingHistory(false);
    }
  }, [loadHistory]);

  useEffect(() => {
    if (!showConversation || !hasMoreHistory) return;

    const handleWindowScroll = () => {
      if (window.scrollY < 100 && hasMoreHistory && !isLoadingMore) {
        void loadMoreHistory();
      }
    };

    window.addEventListener("scroll", handleWindowScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleWindowScroll);
  }, [showConversation, hasMoreHistory, isLoadingMore, loadMoreHistory]);

  useEffect(() => {
    if (!showConversation) {
      shouldFollowStreamRef.current = false;
      return;
    }

    lastScrollYRef.current = window.scrollY;
    const handleWindowScroll = () => {
      const y = window.scrollY;
      const previous = lastScrollYRef.current;
      lastScrollYRef.current = y;
      // Only a genuine upward scroll hands control to the reader. Content
      // growing below the viewport and our own programmatic bottom-scrolls
      // never decrease scrollY, so they can no longer disable following (the
      // old distance check did, because the anchor lands short of the bottom).
      // A small threshold ignores momentum/rubber-band jitter.
      if (y < previous - 4) {
        shouldFollowStreamRef.current = false;
      } else if (isNearPageBottom()) {
        // Scrolling back down to the bottom re-arms following.
        shouldFollowStreamRef.current = true;
      }
    };

    window.addEventListener("scroll", handleWindowScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleWindowScroll);
  }, [showConversation]);

  // Follow late height changes the SSE-driven calls can't see: the entry
  // animation settling, markdown/code highlighting applied in effects, images
  // loading, and card/chip mounts all grow the list after the last event. The
  // observer can't self-trigger — scrolling doesn't resize the content — and
  // requestStreamFollow is a no-op whenever the reader has taken control.
  useEffect(() => {
    if (!showConversation) return;
    const el = messageListRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => requestStreamFollow());
    observer.observe(el);
    return () => observer.disconnect();
  }, [showConversation, requestStreamFollow]);

  const autosizeTextarea = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`; // cap growth to keep UX stable
  };

  useEffect(() => {
    const initialize = async () => {
      // Resolve the active space from ?project=<id> synchronously so the very
      // first history load is scoped to the right conversation.
      if (typeof window !== "undefined") {
        activeProjectIdRef.current = new URL(window.location.href).searchParams.get("project");
      }

      const { data: dbUser } = await supabase
        .from("users")
        .select("id, name, email, settings")
        .single();

      if (!dbUser) {
        router.push("/auth/login");
        return;
      }

      const dbName = (dbUser as { name?: string | null }).name;
      const settings = ((dbUser as { settings?: UserSettings }).settings || {}) as UserSettings;

      setUser({ email: dbUser.email, name: dbName ?? undefined, id: dbUser.id });
      let nextSettings = settings;
      let shouldPersistSettings = false;

      // Auto-detect and save locale for first-time users.
      const detectedLocale = detectPreferredLocale(
        typeof navigator !== "undefined" ? navigator.languages : undefined,
      );
      if (typeof settings.locale !== "string" && detectedLocale !== "en") {
        nextSettings = { ...nextSettings, locale: detectedLocale };
        shouldPersistSettings = true;
      }
      setLocaleCookie(normalizeLocale(nextSettings.locale));

      // Auto-detect and silently save timezone if not set.
      if (!nextSettings.timezone) {
        const detectedTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (detectedTimezone) {
          nextSettings = { ...nextSettings, timezone: detectedTimezone };
          shouldPersistSettings = true;
        }
      }

      if (shouldPersistSettings) {
        await supabase
          .from("users")
          .update({ settings: nextSettings })
          .eq("id", dbUser.id);
      }

      setUserSettings(nextSettings);
      // First use starts with a useful task. Preferences are opt-in after a result.
      setShowFirstRunSetup(new URL(window.location.href).searchParams.get("setup") === "1");

      // Load message history + home surface data in parallel.
      const [initialMessages] = await Promise.all([
        loadHistory(),
        fetch("/api/dashboard/activity?limit=3", { cache: "no-store" })
          .then((r) => r.ok ? r.json() : null)
          .then((d) => {
            if (!d) return;
            const runs = Array.isArray(d?.runs) ? d.runs : [];
            setRecentRuns(runs);
          })
          .catch(() => null),
        fetch("/api/documents", { cache: "no-store" })
          .then((r) => r.ok ? r.json() : null)
          .then((d) => {
            const documents = Array.isArray(d?.documents) ? d.documents : [];
            setRecentDocuments(documents);
          })
          .catch(() => null),
        fetch("/api/dashboard/tasks", { cache: "no-store" })
          .then((r) => r.ok ? r.json() : null)
          .then((d) => {
            const tasks = Array.isArray(d?.tasks) ? (d.tasks as unknown[]) : [];
            const sortedTasks = tasks
              .filter((task: unknown): task is HomeTaskSummary => !!task && typeof task === "object" && typeof (task as { id?: unknown }).id === "string")
              .sort((a, b) => {
                const aTime = a.next_run_at ? new Date(a.next_run_at).getTime() : Number.MAX_SAFE_INTEGER;
                const bTime = b.next_run_at ? new Date(b.next_run_at).getTime() : Number.MAX_SAFE_INTEGER;
                return aTime - bTime;
              });
            setUpcomingTasks(sortedTasks);
          })
          .catch(() => null),
        fetch("/api/projects", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            const list = Array.isArray(d?.projects) ? (d.projects as unknown[]) : [];
            const mapped: Space[] = list
              .filter(
                (p): p is {
                  id: string;
                  name: string;
                  emoji?: string | null;
                  color?: string | null;
                  description?: string | null;
                  suggestions?: string[] | null;
                  archived?: boolean;
                } =>
                  !!p &&
                  typeof p === "object" &&
                  typeof (p as { id?: unknown }).id === "string" &&
                  typeof (p as { name?: unknown }).name === "string" &&
                  (p as { archived?: unknown }).archived !== true,
              )
              .map((p) => ({
                id: p.id,
                name: p.name,
                emoji: p.emoji ?? null,
                color: p.color ?? null,
                description: p.description ?? null,
                suggestions: Array.isArray(p.suggestions) ? p.suggestions : null,
              }));
            setSpaces(mapped);
            // Seed the active Space fully from the list so a deep-link / refresh
            // shows the right persona + starters immediately, instead of racing
            // the per-project detail fetch (which could leave General starters).
            const urlProjectId = new URL(window.location.href).searchParams.get("project");
            if (urlProjectId) {
              const match = mapped.find((s) => s.id === urlProjectId);
              if (match) setActiveProject(match);
            }
          })
          .catch(() => null),
      ]);
      setIsLoadingHistory(false);

      // On first load, resume the thread only if the Space was recently active;
      // otherwise stay on the welcome so you re-orient to the Space (matching the
      // switch-Space behavior). A pending user turn (handled below) forces the
      // thread regardless.
      if (initialMessages && initialMessages.length > 0 && isRecentlyActive(initialMessages)) {
        setShowConversation(true);
      }

      // If the last message is from the user with no assistant reply, the server may
      // still be processing. Show a streaming placeholder and poll until the response lands.
      if (initialMessages && initialMessages.length > 0) {
        const lastMsg = initialMessages[initialMessages.length - 1];
        if (lastMsg.role === "user") {
          setShowConversation(true);
          const placeholderId = `pending-${Date.now()}`;
          setMessages((prev) => [
            ...prev,
            { id: placeholderId, role: "assistant", content: "", isStreaming: true, created_at: new Date().toISOString() },
          ]);
          setIsLoading(true);

          const pollForResponse = () => {
            pendingResponsePollRef.current = window.setTimeout(async () => {
              try {
                const res = await fetch("/api/conversations/messages?limit=10");
                if (!res.ok) return;
                const data = await res.json() as { messages: ApiMessage[] };
                const latest: Message[] = data.messages.map(apiMessageToMessage);
                const hasReply = latest.some((m) => m.role === "assistant");
                if (hasReply) {
                  setMessages(latest);
                  setIsLoading(false);
                  pendingResponsePollRef.current = null;
                } else {
                  pollForResponse();
                }
              } catch {
                pollForResponse();
              }
            }, 3000);
          };
          pollForResponse();
        }
      }
    };
    initialize();
  }, [router, supabase, loadHistory]);

  // Keep the reader's viewport stable while assistant events change the
  // message (tokens, tool traces, thinking, and finalization). There is
  // deliberately no effect that scrolls in response to `messages`; we scroll
  // once when a message is submitted instead.
  useEffect(() => {
    if (!showConversation) {
      requestAnimationFrame(scrollToTop);
    }
  }, [showConversation]);

  useEffect(() => {
    autosizeTextarea();
  }, [input]);

  useEffect(() => {
    for (const message of messages) {
      if (
        message.role === "assistant" &&
        message.backgroundJob?.id &&
        message.backgroundJob.pending
      ) {
        ensureBackgroundJobPolling(message.backgroundJob.id, message.id);
      } else if (message.backgroundJob?.id && !message.backgroundJob.pending) {
        stopBackgroundJobPolling(message.backgroundJob.id);
      }
    }
  }, [messages, ensureBackgroundJobPolling, stopBackgroundJobPolling]);

  useEffect(() => {
    const pollers = backgroundJobPollersRef.current;

    return () => {
      for (const poller of pollers.values()) {
        window.clearInterval(poller);
      }
      pollers.clear();
      if (pendingResponsePollRef.current !== null) {
        window.clearTimeout(pendingResponsePollRef.current);
      }
      if (drainRafRef.current !== null) {
        cancelAnimationFrame(drainRafRef.current);
      }
      if (streamFollowRafRef.current !== null) {
        cancelAnimationFrame(streamFollowRafRef.current);
      }
    };
  }, []);

  /**
   * Reads an SSE response stream and applies agent events to a given assistant message.
   * For sendMessage, `assistantMessageId` starts as a temp ID and is updated to the real
   * ID once a `complete` or `background_job` event arrives. For regeneration, the caller
   * passes the existing real message ID and the ID update logic still applies if the server
   * returns a fresh ID in the event.
   *
   * @param response - The fetch Response from /api/chat
   * @param assistantMessageId - The current message ID to target (may be a temp ID)
   * @param userMessageId - The current user message ID (may be a temp ID, or null for regen)
   */
  const processChatStream = useCallback(async (
    response: Response,
    assistantMessageId: string,
    userMessageId: string | null,
  ) => {
    if (!response.ok || !response.body) {
      const errData = await response.json().catch(() => ({})) as Record<string, unknown>;
      throw new Error(String(errData.error ?? `Request failed: ${response.status}`));
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let receivedTerminalEvent = false;
    // Track the current assistant message ID in case it changes from temp → real
    let currentAssistantId = assistantMessageId;
    activeAssistantMessageIdRef.current = currentAssistantId;
    eventOrderRef.current = 0;

    const processStreamEvent = (event: Record<string, unknown>) => {
      // Snapshot the target id for this event. `setMessages` updaters can run
      // lazily (after this function returns), and several branches reassign
      // `currentAssistantId` to the server id right after queueing an update —
      // an updater that read the live variable would then look for the *new*
      // id, never find the temp row, and leave it stuck on "Starting…" while
      // every later event (and background-job poll) targets a row that isn't
      // in the list.
      const eventAssistantId = currentAssistantId;
      if (event.type === "complete") {
        receivedTerminalEvent = true;
        // Drain any tokens still buffered so the visible content already equals
        // the full streamed text — then we only swap to the server's canonical
        // text if it genuinely differs, avoiding a redundant reflow/height jump.
        const pendingTail = pendingTokensRef.current.get(currentAssistantId) ?? "";
        pendingTokensRef.current.delete(currentAssistantId);
        const realAssistantId = String(event.id ?? currentAssistantId);
        const terminalResponse =
          typeof event.response === "string" ? event.response : null;
        const confRaw = event.confirmation as
          | { pending?: boolean; function?: { name?: string; arguments?: Record<string, unknown> } }
          | undefined;
        const liveConfirmation = confRaw?.pending
          ? {
              pending: true,
              function: confRaw.function
                ? {
                    name: typeof confRaw.function.name === "string" ? confRaw.function.name : "",
                    arguments:
                      confRaw.function.arguments && typeof confRaw.function.arguments === "object"
                        ? confRaw.function.arguments
                        : {},
                  }
                : undefined,
            }
          : undefined;
        setMessages((prev) =>
          prev.map((msg) => {
            if (userMessageId && msg.id === userMessageId) {
              return { ...msg, id: String(event.userMessageId ?? userMessageId) };
            }
            if (msg.id === eventAssistantId) {
              const streamed = msg.content + pendingTail;
              // Keep the already-rendered streamed text when the server's final
              // text matches it (ignoring trailing whitespace) so React doesn't
              // re-render to a slightly different height at the very end.
              const finalContent =
                terminalResponse === null
                  ? streamed
                  : terminalResponse.trim() === streamed.trim()
                    ? streamed
                    : terminalResponse;
              return {
                ...msg,
                id: realAssistantId,
                content: finalContent,
                cards: Array.isArray(event.cards) ? (event.cards as ChatCard[]) : msg.cards,
                followUpSuggestions: Array.isArray(event.followUpSuggestions)
                  ? (event.followUpSuggestions as string[]).filter((v): v is string => typeof v === "string")
                  : msg.followUpSuggestions,
                confirmation: liveConfirmation,
                isStreaming: false,
                isFinalizing: false,
                isError: !!event.isError,
                backgroundJob: undefined,
                streamSegments: undefined,
              };
            }
            return msg;
          }),
        );
        currentAssistantId = realAssistantId;
        activeAssistantMessageIdRef.current = currentAssistantId;
        // Cards, a confirmation prompt, and follow-up chips render below the
        // streamed text, so follow past them to keep the newest content in view.
        requestStreamFollow();
        // The response is fully finalized — unlock the composer now instead of
        // waiting for the stream to close, which lingers to deliver follow-up
        // suggestion chips.
        setIsLoading(false);
      } else if (event.type === "done") {
        // Generation has finished (emitted immediately after the last token,
        // before the message is saved and before follow-up suggestions run).
        // Flush any buffered tokens and swap in the authoritative terminal
        // text now so the full response is visible the instant the model
        // stops — instead of trickling out of the drain queue for another
        // second while the cursor keeps blinking. Treat this as visually
        // complete immediately: a slow or failed persistence acknowledgement
        // must not leave a finished answer stuck on "Drafting response" with
        // Copy and Save hidden. `isFinalizing` keeps ID-dependent actions
        // (regenerate, feedback, delete) unavailable until `message_saved`.
        pendingTokensRef.current.delete(currentAssistantId);
        const terminal =
          typeof event.content === "string" && event.content.length > 0 ? event.content : null;
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === eventAssistantId
              ? {
                  ...msg,
                  content: terminal ?? msg.content,
                  isStreaming: false,
                  isFinalizing: true,
                  streamSegments: undefined,
                }
              : msg,
          ),
        );
        requestStreamFollow();
        void recoverFinalizedMessage(currentAssistantId, terminal ?? "");
      } else if (event.type === "message_saved") {
        const realAssistantId = String(event.id ?? currentAssistantId);
        // Flush any still-buffered tokens into content and migrate the drain
        // queue key before the message ID changes. Without this, the temp→real
        // id swap orphans the queue entry (keyed by the old id) and the tail of
        // the response is frozen mid-stream until `complete` snaps it in.
        const pendingTail = pendingTokensRef.current.get(currentAssistantId) ?? "";
        pendingTokensRef.current.delete(currentAssistantId);
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === eventAssistantId
              ? {
                  ...msg,
                  id: realAssistantId,
                  content: msg.content + pendingTail,
                  isStreaming: false,
                  isFinalizing: false,
                }
              : msg,
          ),
        );
        currentAssistantId = realAssistantId;
        activeAssistantMessageIdRef.current = currentAssistantId;
        requestStreamFollow();
      } else if (event.type === "unread_sources") {
        const unreadSources = parseUnreadSources(event.sources);
        if (unreadSources) {
          setMessages((prev) =>
            prev.map((msg) => (msg.id === eventAssistantId ? { ...msg, unreadSources } : msg)),
          );
          requestStreamFollow();
        }
      } else if (event.type === "follow_up_suggestions") {
        const suggestions = Array.isArray(event.suggestions) ? (event.suggestions as string[]) : [];
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === eventAssistantId
              ? {
                  ...msg,
                  followUpSuggestions: suggestions,
                }
              : msg,
          ),
        );
        requestStreamFollow();
      } else if (event.type === "error") {
        receivedTerminalEvent = true;
        pendingTokensRef.current.delete(currentAssistantId);
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === eventAssistantId
              ? {
                  ...msg,
                  content: String(event.message ?? copy.defaultErrorMessage),
                  isStreaming: false,
                  isFinalizing: false,
                  isError: true,
                  streamSegments: undefined,
                }
              : msg,
          ),
        );
        setIsLoading(false);
      } else if (event.type === "background_job") {
        receivedTerminalEvent = true;
        const realAssistantId = String(event.assistantMessageId ?? currentAssistantId);
        const jobId = String(event.jobId ?? "");

        setMessages((prev) =>
          prev.map((msg) => {
            if (userMessageId && msg.id === userMessageId) {
              return { ...msg, id: String(event.userMessageId ?? userMessageId) };
            }
            if (msg.id === eventAssistantId) {
              return {
                ...msg,
                id: realAssistantId,
                backgroundJob: jobId
                  ? {
                      id: jobId,
                      status: "queued" as const,
                      pending: true,
                    }
                  : undefined,
                isStreaming: true,
                isFinalizing: false,
              };
            }
            return msg;
          }),
        );
        currentAssistantId = realAssistantId;
        activeAssistantMessageIdRef.current = currentAssistantId;

        if (jobId) {
          ensureBackgroundJobPolling(jobId, realAssistantId);
        }
      } else {
        applyAgentEventToMessage(currentAssistantId, event);
      }
    };

    const processBufferedLines = (chunk: string) => {
      buffer += chunk;
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;

        let event: Record<string, unknown>;
        try {
          event = JSON.parse(line.slice(6)) as Record<string, unknown>;
        } catch {
          continue;
        }

        processStreamEvent(event);
      }
    };

    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        processBufferedLines(decoder.decode());
        if (buffer.startsWith("data: ")) {
          try {
            processStreamEvent(JSON.parse(buffer.slice(6)) as Record<string, unknown>);
          } catch {
            // Ignore malformed trailing data.
          }
        }
        break;
      }

      processBufferedLines(decoder.decode(value, { stream: true }));
    }

    if (!receivedTerminalEvent) {
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === currentAssistantId
            ? {
                ...msg,
                content: msg.content.trim()
                  ? `${msg.content}\n\n${copy.interruptedMessage}`
                  : copy.interruptedMessage,
              isStreaming: false,
              isFinalizing: false,
              isError: true,
                streamSegments: undefined,
              }
            : msg,
        ),
      );
    }

    return currentAssistantId;
  }, [
    applyAgentEventToMessage,
    copy.defaultErrorMessage,
    copy.interruptedMessage,
    ensureBackgroundJobPolling,
    recoverFinalizedMessage,
    requestStreamFollow,
  ]);

  const handleSaveToDoc = (_messageId: string, content: string) => {
    setSaveModalContent(content);
  };

  const handleOpenArtifact = (_messageId: string, content: string) => {
    void sendMessage(`Ingest this into my wiki:\n\n${content}`);
  };

  // Switch the active space: point the ref at the target, sync the URL, and
  // reload that space's thread. null = the default "General" space.
  const switchSpace = useCallback(
    async (space: Space | null) => {
      const nextId = space?.id ?? null;
      if (nextId === activeProjectIdRef.current) return;

      // Invalidate any in-flight history load from the previous space so its
      // response can't overwrite this one's messages.
      messageListRevisionRef.current += 1;
      activeProjectIdRef.current = nextId;
      setActiveProject(space);
      setViewingSegment(null);
      setHasMoreHistory(false);
      setMessages([]);

      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        if (nextId) {
          url.searchParams.set("project", nextId);
        } else {
          url.searchParams.delete("project");
        }
        url.searchParams.delete("message");
        window.history.replaceState({}, document.title, url.toString());
      }

      setIsLoadingHistory(true);
      try {
        const loaded = await loadHistory();
        // Resume directly only if the Space was recently active; a stale/empty
        // Space opens on its welcome so you re-orient (and can "Continue").
        setShowConversation(!!loaded && loaded.length > 0 && isRecentlyActive(loaded));
        // Two frames so the landing clears markdown/code height settling (see
        // handleReturnToLatest) and reaches the true bottom.
        requestAnimationFrame(() =>
          requestAnimationFrame(() =>
            window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "auto" }),
          ),
        );
      } finally {
        setIsLoadingHistory(false);
      }
    },
    [loadHistory],
  );

  const handleAttachDoc = (doc: AttachedDoc) => {
    setAttachedDocs((prev) => [...prev, doc]);
  };

  const handleDetachDoc = (docId: string) => {
    setAttachedDocs((prev) => prev.filter((d) => d.id !== docId));
  };

  const markMessageInterrupted = useCallback((messageId: string | null) => {
    if (!messageId) return;
    setMessages((prev) =>
      prev.map((msg) =>
        msg.id === messageId
          ? {
              ...msg,
              content: msg.content.trim()
                ? `${msg.content}\n\n${copy.interruptedMessage}`
                : copy.interruptedMessage,
                isStreaming: false,
                isFinalizing: false,
                isError: false,
              streamSegments: undefined,
            }
          : msg,
      ),
    );
  }, [copy.interruptedMessage]);

  const stopStreamingResponse = useCallback(() => {
    const controller = activeRequestControllerRef.current;
    if (!controller) return;
    didUserAbortRef.current = true;
    controller.abort();
  }, []);

  // ⌘K / Ctrl+K opens the command palette from anywhere in the chat.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((v) => !v);
      }
    };
    const onOpen = () => setCommandOpen(true);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener(OPEN_COMMAND_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener(OPEN_COMMAND_EVENT, onOpen);
    };
  }, []);

  const sendMessage = async (overrideMessage?: string) => {
    const messageText = overrideMessage ?? input;
    if (!messageText.trim() || isLoading) return;
    setShowConversation(true);

    // A topic view only contains that segment's messages. Return to the latest
    // conversation before appending a new turn; otherwise the follow anchor
    // points at the old topic and the screen appears to jump backwards.
    messageListRevisionRef.current += 1;
    if (viewingSegment) {
      const latestMessages = await loadHistory();
      if (!latestMessages) {
        return;
      }
      setViewingSegment(null);
    }

    shouldFollowStreamRef.current = true;

    // Build message with attached doc context prepended
    const docsToSend = attachedDocs;
    let fullMessage = messageText.trim();
    if (docsToSend.length > 0) {
      const context = docsToSend
        .map((d) => `[Attached document: ${d.title}]\n${d.content}`)
        .join("\n\n");
      fullMessage = `${context}\n\n---\n\n${fullMessage}`;
    }

    const tempUserId = `temp-user-${Date.now()}`;
    const tempAssistantId = `temp-assistant-${Date.now()}`;

    setMessages((prev) => [
      ...prev,
      {
        id: tempUserId,
        role: "user" as const,
        content: messageText.trim(),
        created_at: new Date().toISOString(),
      },
      {
        id: tempAssistantId,
        role: "assistant" as const,
        content: "",
        isStreaming: true,
        created_at: new Date().toISOString(),
      },
    ]);
    requestStreamFollow();
    if (!overrideMessage) setInput("");
    setAttachedDocs([]);
    setIsLoading(true);
    didUserAbortRef.current = false;
    activeAssistantMessageIdRef.current = tempAssistantId;
    const requestController = new AbortController();
    activeRequestControllerRef.current = requestController;

    let resolvedAssistantId = tempAssistantId;
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: fullMessage,
          ...(activeProject ? { projectId: activeProject.id } : {}),
        }),
        signal: requestController.signal,
      });

      resolvedAssistantId = await processChatStream(response, tempAssistantId, tempUserId);
      activeAssistantMessageIdRef.current = resolvedAssistantId;
    } catch (error) {
      if (didUserAbortRef.current || isAbortError(error)) {
        markMessageInterrupted(activeAssistantMessageIdRef.current ?? resolvedAssistantId);
      } else {
        console.error("Chat error:", error);
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === resolvedAssistantId
              ? {
                  ...msg,
                  content: error instanceof Error
                    ? error.message
                    : copy.connectionErrorMessage,
                  isStreaming: false,
                  isFinalizing: false,
                  isError: true,
                  streamSegments: undefined,
                }
              : msg,
          ),
        );
      }
    } finally {
      // Only tear down if this is still the active request. The stream stays
      // open after `complete` to deliver follow-up suggestions, during which the
      // user may have already sent the next message — its controller must not be
      // reset by this one's cleanup.
      if (activeRequestControllerRef.current === requestController) {
        activeRequestControllerRef.current = null;
        activeAssistantMessageIdRef.current = null;
        didUserAbortRef.current = false;
        setIsLoading(false);
      }
    }
  };

  const handleQuickReply = (text: string) => {
    void sendMessage(text);
    requestAnimationFrame(() => {
      autosizeTextarea();
    });
  };

  const handleCopyMessage = async (_messageId: string, content: string) => {
    await navigator.clipboard.writeText(content);
  };

  const handleRegenerateMessage = async (assistantMessageId: string) => {
    if (isLoading) return;

    // Reset the existing assistant message to a clean streaming state
    updateMessage(assistantMessageId, (message) => ({
      ...message,
      isStreaming: true,
      isFinalizing: false,
      isError: false,
      followUpSuggestions: undefined,
      feedback: undefined,
      traceEvents: [],
      thinkingEvents: [],
      plan: undefined,
      activeStepId: undefined,
      content: "",
      streamSegments: [],
    }));

    shouldFollowStreamRef.current = true;
    requestStreamFollow();
    setIsLoading(true);
    didUserAbortRef.current = false;
    activeAssistantMessageIdRef.current = assistantMessageId;
    const requestController = new AbortController();
    activeRequestControllerRef.current = requestController;

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ regenerateAssistantMessageId: assistantMessageId }),
        signal: requestController.signal,
      });

      // No user message ID to update for regeneration — pass null
      await processChatStream(response, assistantMessageId, null);
    } catch (error) {
      if (didUserAbortRef.current || isAbortError(error)) {
        markMessageInterrupted(activeAssistantMessageIdRef.current ?? assistantMessageId);
      } else {
        console.error("Regenerate error:", error);
        updateMessage(assistantMessageId, (message) => ({
          ...message,
          content: error instanceof Error
            ? error.message
            : copy.connectionErrorMessage,
          isStreaming: false,
          isError: true,
          streamSegments: undefined,
        }));
      }
    } finally {
      // See sendMessage: keep cleanup scoped to the active request so a stream
      // still lingering for follow-up suggestions can't reset a newer request.
      if (activeRequestControllerRef.current === requestController) {
        activeRequestControllerRef.current = null;
        activeAssistantMessageIdRef.current = null;
        didUserAbortRef.current = false;
        setIsLoading(false);
      }
    }
  };

  const handleMessageFeedback = async (assistantMessageId: string, value: "up" | "down") => {
    // Optimistic update
    updateMessage(assistantMessageId, (message) => ({
      ...message,
      feedback: { value, updated_at: new Date().toISOString() },
    }));
    try {
      const response = await fetch(`/api/messages/${assistantMessageId}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value }),
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
    } catch {
      // Revert optimistic update on error
      updateMessage(assistantMessageId, (message) => ({
        ...message,
        feedback: message.feedback?.value === value ? undefined : message.feedback,
      }));
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    // Find the user message immediately before this assistant message.
    let precedingUserMessageId: string | null = null;
    setMessages((prev) => {
      const idx = prev.findIndex((m) => m.id === messageId);
      if (idx > 0 && prev[idx - 1].role === "user") {
        precedingUserMessageId = prev[idx - 1].id;
      }
      return prev.filter((m) => m.id !== messageId && m.id !== precedingUserMessageId);
    });
    try {
      const toDelete = [messageId, precedingUserMessageId].filter(Boolean) as string[];
      // Scope the delete to the active space so it targets the right
      // conversation (a non-General space has its own conversation row).
      const projectId = activeProjectIdRef.current;
      const suffix = projectId ? `?project=${encodeURIComponent(projectId)}` : "";
      await Promise.all(
        toDelete.map((id) =>
          fetch(`/api/conversations/messages/${id}${suffix}`, { method: "DELETE" }),
        ),
      );
    } catch (error) {
      console.error("Delete message error:", error);
    }
  };

  const handleConfirmAction = async (
    messageId: string,
    decision: "approve" | "reject",
    editedArgs?: Record<string, unknown>,
  ) => {
    try {
      const response = await fetch("/api/chat/confirm-action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId, decision, editedArgs }),
      });

      if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`);
      }

      const data = (await response.json()) as {
        status?: string;
        message?: { id?: string; content?: string; created_at?: string };
      };

      setMessages((prev) => prev.map((m) => m.id === messageId && m.confirmation
        ? { ...m, confirmation: { ...m.confirmation, pending: false } } : m));
      if (data.message?.id) {
        const appended: Message = {
          id: data.message.id,
          role: "assistant",
          content: typeof data.message.content === "string" ? data.message.content : "",
          isError: data.status === "error",
          created_at: data.message.created_at ?? new Date().toISOString(),
        };
        setMessages((prev) => [...prev, appended]);
        requestAnimationFrame(() => scrollToBottom("smooth"));
      }
    } catch (error) {
      console.error("Confirm action error:", error);
      throw error;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage();
    requestAnimationFrame(() => {
      autosizeTextarea();
    });
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push("/");
  };

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) {
      setGreetingText(copy.greetingMorning);
    } else if (hour < 18) {
      setGreetingText(copy.greetingAfternoon);
    } else {
      setGreetingText(copy.greetingEvening);
    }
  }, [copy.greetingAfternoon, copy.greetingEvening, copy.greetingMorning]);

  const shouldShowLanding = !showConversation;
  const hasLastChat = messages.length > 0 || recentRuns.length > 0;

  const handleOpenDocumentWorkspace = (document: HomeDocumentSummary) => {
    setArtifactContent({
      id: document.id,
      title: document.title,
      content: document.content,
      type: "document",
    });
    setShowConversation(true);
  };

  const handleContinueLastChat = async () => {
    if (!messages.length) {
      await loadHistory();
    }
    setShowConversation(true);
  };

  const handleStarterAction = (prompt: string) => {
    void sendMessage(prompt);
  };

  const handleFirstRunComplete = async (values: FirstRunSetupValues) => {
    if (!user?.id) {
      return;
    }

    setSetupSaving(true);
    setSetupError(null);
    const nextSettings: UserSettings = {
      ...(userSettings || {}),
      onboarding_completed: true,
      persona: values.remember.assistantVoice ? mapAssistantVoiceToPersona(values.assistantVoice) : userSettings?.persona,
      working_style: {
        writing_style: values.remember.workingStyle ? values.writingStyle : undefined,
        recommendation_style: values.remember.recommendationStyle ? values.recommendationStyle : undefined,
        planning_style: values.remember.planningStyle ? values.planningStyle : undefined,
        work_rhythm: values.remember.workRhythm ? values.workRhythm : undefined,
      },
      assistant_preferences: {
        primary_goals: values.remember.primaryGoals ? values.primaryGoals : [],
        calendar_habits: values.remember.calendarHabits ? values.calendarHabits : [],
        current_projects: values.remember.currentProjects ? values.currentProjects : [],
        voice: values.remember.assistantVoice ? values.assistantVoice : undefined,
        setup_version: 1,
      },
    };

    try {
      const { error } = await supabase.from("users").update({ settings: nextSettings }).eq("id", user.id);
      if (error) throw error;
      setUserSettings(nextSettings);
      setShowFirstRunSetup(false);
      const url = new URL(window.location.href); url.searchParams.delete("setup"); window.history.replaceState({}, "", url);
    } catch {
      setSetupError("Couldn’t save your preferences. Try again, or skip setup and keep chatting.");
    } finally { setSetupSaving(false); }
  };

  const handleFirstRunSkip = async () => {
    setShowFirstRunSetup(false);
    setSetupDismissed(true);
    setSetupError(null);
    const url = new URL(window.location.href); url.searchParams.delete("setup"); window.history.replaceState({}, "", url);
    if (!user?.id) return;
    const nextSettings = { ...(userSettings || {}), onboarding_completed: true };
    try {
      const { error } = await supabase.from("users").update({ settings: nextSettings }).eq("id", user.id);
      if (error) throw error;
      setUserSettings(nextSettings);
    } catch {
      setSetupError("You can keep chatting. Your choice to skip wasn’t saved; you may see the setup suggestion next time.");
    }
  };

  const inSpace = activeProject !== null;
  const activeSpaceName = activeProject?.name?.trim() ?? "";
  const welcomeGreeting = `${greetingText}, ${user?.name || copy.greetingFallbackName}`;
  // General keeps the personalized style line; inside a Space the subtitle is the
  // Space's own purpose, so it reads as a distinct, specialized assistant.
  const welcomeSubtitle = inSpace
    ? activeProject?.description?.trim() || copy.welcomeSpaceSubtitleFallback
    : buildWelcomeSubtitle(userSettings, copy);
  // Eyebrow identity — only once the Space's name has actually loaded.
  const welcomeSpaceIdentity: WelcomeSpaceIdentity | null =
    inSpace && activeSpaceName
      ? {
          name: activeSpaceName,
          emoji: activeProject?.emoji ?? null,
          color: activeProject?.color ?? null,
        }
      : null;
  const latestDocument = recentDocuments.find((document) => !isWikiBookkeepingDoc(document));
  // Real content beats the placeholder: last meaningful chat message, else the
  // latest run's input (Telegram/cron runs don't populate `messages`), else the
  // newest doc. Only a truly empty workspace shows the generic label.
  const chatContinueLabel =
    continueTitle(messages, "") ||
    (recentRuns[0]?.input_preview ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  const dueTodayCount = upcomingTasks.filter((task) => isTaskDueToday(task.next_run_at)).length;
  const welcomeStatusText = buildWelcomeStatusText(0, dueTodayCount, locale, copy);
  // Recent docs get real titles instead of a bare count; skip the one already in
  // the continue row so the two never duplicate.
  const welcomeRecentDocs: WelcomeRecentDocItem[] = recentDocuments
    .filter((document) => !isWikiBookkeepingDoc(document))
    .filter((document) => !(latestDocument && !chatContinueLabel && document.id === latestDocument.id))
    .slice(0, 3)
    .map((document) => ({
      id: document.id,
      title: document.title,
      meta: `${copy.updatedPrefix} ${formatShortDate(document.updated_at, localeTag)}`,
      onOpen: () => handleOpenDocumentWorkspace(document),
    }));
  // General starter cards — also the fallback for a blank/legacy Space with no
  // stored suggestions.
  const generalStarterActions: WelcomeStarterAction[] = [
    {
      id: "plan-my-day",
      label: copy.starterPlanMyDayLabel,
      icon: <Calendar className="h-4 w-4" />,
      onClick: () => handleStarterAction(copy.starterPlanMyDayPrompt),
    },
    {
      id: "summarize-email",
      label: copy.starterSummarizeEmailLabel,
      icon: <Mail className="h-4 w-4" />,
      onClick: () => handleStarterAction(copy.starterSummarizeEmailPrompt),
    },
    {
      id: "draft-email",
      label: copy.starterDraftEmailLabel,
      icon: <PenLine className="h-4 w-4" />,
      onClick: () => handleStarterAction(copy.starterDraftEmailPrompt),
    },
    {
      id: "research-topic",
      label: copy.starterResearchTopicLabel,
      icon: <Search className="h-4 w-4" />,
      onClick: () => handleStarterAction(copy.starterResearchTopicPrompt),
    },
  ];
  // A Space's own template suggestions become its starter cards — the moment the
  // assistant reads as specialized rather than "General with a colored dot".
  const spaceSuggestions =
    inSpace && Array.isArray(activeProject?.suggestions)
      ? activeProject.suggestions.map((s) => s.trim()).filter(Boolean).slice(0, 4)
      : [];
  const welcomeStarterActions: WelcomeStarterAction[] =
    spaceSuggestions.length > 0
      ? spaceSuggestions.map((prompt, i) => ({
          id: `space-suggestion-${i}`,
          label: prompt,
          icon: activeProject?.emoji?.trim() ? (
            <span className="text-base leading-none">{activeProject.emoji}</span>
          ) : (
            <Sparkles className="h-4 w-4" />
          ),
          onClick: () => handleStarterAction(prompt),
        }))
      : inSpace
      ? // A specialized Space with no starters of its own: the General starters
        // ("Summarize my email", …) read wrong here, but an empty card block reads
        // broken. Offer one neutral prompt plus a shortcut to add real ones.
        [
          {
            id: "space-ask",
            label: copy.starterSpaceAskLabel,
            icon: <Sparkles className="h-4 w-4" />,
            onClick: () => handleStarterAction(copy.starterSpaceAskPrompt),
          },
          {
            id: "space-add-prompts",
            label: copy.starterSpaceAddPromptsLabel,
            icon: <Settings2 className="h-4 w-4" />,
            onClick: () => router.push("/projects"),
          },
        ]
      : generalStarterActions;
  const welcomeSpacesStrip =
    !inSpace && spaces.length > 0 ? (
      <WelcomeSpacesStrip
        heading={copy.welcomeYourSpaces}
        newLabel={copy.spacesNew}
        spaces={spaces}
        onOpen={(id) => void switchSpace(spaces.find((s) => s.id === id) ?? null)}
        onNew={() => router.push("/projects?new=1")}
      />
    ) : null;
  const welcomeContinueRow = latestDocument && !chatContinueLabel
    ? {
        label: latestDocument.title,
        description: `${copy.updatedPrefix} ${formatShortDate(latestDocument.updated_at, localeTag)}`,
        actionLabel: copy.actionOpen,
        onContinue: () => handleOpenDocumentWorkspace(latestDocument),
      }
    : {
        label: chatContinueLabel || copy.welcomeContinueLastWorkspace,
        actionLabel: hasLastChat ? copy.actionContinue : copy.actionOpenChat,
        onContinue: () => {
          if (hasLastChat) {
            void handleContinueLastChat();
            return;
          }
          setShowConversation(true);
        },
      };

  // Persona accent: tint the composer's send button with the active Space's color
  // so context is signalled persistently, not just on the empty state.
  const composerAccent = activeProject?.color?.trim() || null;

  const spaceHref = useCallback((path: string) => {
    if (!activeProject?.id) return path;
    return `${path}${path.includes("?") ? "&" : "?"}project=${encodeURIComponent(activeProject.id)}`;
  }, [activeProject?.id]);

  // Command palette (⌘K) entries: switch to any space, plus quick navigation.
  const commandItems = useMemo<CommandItem[]>(() => {
    const dot = (color?: string | null) => (
      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color || "#c2410c" }} />
    );
    const items: CommandItem[] = [
      {
        id: "space-general",
        label: copy.spacesGeneral,
        group: copy.commandGroupSpaces,
        keywords: "space general home",
        glyph: <span className="h-2.5 w-2.5 rounded-full bg-zinc-400 dark:bg-zinc-500" />,
        onSelect: () => void switchSpace(null),
      },
      ...spaces.map((s) => ({
        id: `space-${s.id}`,
        label: s.name,
        group: copy.commandGroupSpaces,
        keywords: "space",
        glyph: s.emoji?.trim() ? <span className="text-[15px] leading-none">{s.emoji}</span> : dot(s.color),
        onSelect: () => void switchSpace(s),
      })),
      {
        id: "space-new",
        label: copy.spacesNew,
        group: copy.commandGroupSpaces,
        keywords: "create add space",
        glyph: <Plus className="h-4 w-4" />,
        onSelect: () => router.push("/projects?new=1"),
      },
      {
        id: "go-history",
        label: copy.historyLabel,
        group: copy.commandGroupGoTo,
        glyph: <History className="h-4 w-4" />,
        onSelect: () => setHistoryOpen(true),
      },
      {
        id: "go-docs",
        label: copy.docsLabel,
        group: copy.commandGroupGoTo,
        glyph: <FileText className="h-4 w-4" />,
        onSelect: () => router.push(spaceHref("/docs")),
      },
      {
        id: "go-spaces",
        label: copy.projectsLabel,
        group: copy.commandGroupGoTo,
        glyph: <FolderKanban className="h-4 w-4" />,
        onSelect: () => router.push(spaceHref("/projects")),
      },
      {
        id: "go-activity",
        label: copy.activityLabel,
        group: copy.commandGroupGoTo,
        glyph: <Activity className="h-4 w-4" />,
        onSelect: () => router.push(spaceHref("/workflows")),
      },
      {
        id: "go-settings",
        label: copy.settingsLabel,
        group: copy.commandGroupGoTo,
        glyph: <Settings2 className="h-4 w-4" />,
        onSelect: () => router.push(spaceHref("/settings")),
      },
    ];
    return items;
  }, [spaces, copy, switchSpace, router, spaceHref]);
  const inputForm = (
    <form onSubmit={handleSubmit} className="w-full flex flex-col min-w-0">
      <div className="w-full min-w-0 max-w-full overflow-hidden rounded-lg border border-zinc-300/80 bg-white shadow-[0_1px_0_rgb(26_23_20/0.03),0_12px_32px_-16px_rgb(26_23_20/0.18)] transition-[border-color,box-shadow] duration-300 focus-within:border-zinc-500 focus-within:shadow-[0_1px_0_rgb(26_23_20/0.03),0_16px_40px_-16px_rgb(26_23_20/0.24)] dark:border-zinc-700 dark:bg-zinc-900 dark:focus-within:border-zinc-500">
        {/* Attached doc chips */}
        <AttachedDocChips attachedDocs={attachedDocs} onDetach={handleDetachDoc} />
        {/* Textarea */}
        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            if (e.shiftKey) return; // newline
            if ((e.nativeEvent as unknown as { isComposing?: boolean })?.isComposing) return;
            e.preventDefault();
            void sendMessage();
          }}
          placeholder={copy.inputPlaceholder}
          aria-label={copy.inputPlaceholder}
          rows={1}
          className="w-full resize-none bg-transparent px-4 pb-2 pt-3.5 text-[15px] leading-6 outline-none placeholder:text-zinc-500 disabled:opacity-60 dark:placeholder:text-zinc-400"
          disabled={isLoading}
        />
        {/* Bottom bar: attach + send */}
        <div className="flex items-center gap-1 px-2 pb-2">
          <AttachMenu
            attachedDocs={attachedDocs}
            onAttach={handleAttachDoc}
            disabled={isLoading}
            title={copy.attachFileLabel}
          />
          <div className="flex-1" />
          {isLoading ? (
            <Button
              type="button"
              size="icon"
              variant="outline"
              onClick={stopStreamingResponse}
              aria-label={copy.stopResponseLabel}
              title={copy.stopResponseLabel}
              className="h-9 w-9 rounded-md border-zinc-300 text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
            </Button>
          ) : (
            <Button
              type="submit"
              disabled={!input.trim()}
              size="icon"
              aria-label={copy.sendLabel}
              style={composerAccent ? { backgroundColor: composerAccent } : undefined}
              className={`h-9 w-9 rounded-md border-0 text-white transition-[background-color,transform,filter,opacity] duration-300 ease-smooth active:scale-95 disabled:opacity-35 ${
                composerAccent ? "hover:brightness-95" : "bg-brand-500 hover:bg-brand-700"
              }`}
            >
              <ArrowRight className="h-4 w-4" strokeWidth={2.25} />
            </Button>
          )}
        </div>
      </div>
      <p className="mt-2 hidden text-center text-xs text-zinc-500 dark:text-zinc-400 sm:block">
        {copy.inputHint}
      </p>
    </form>
  );

  // Load the active project (from ?project=<id>) so chat is project-scoped.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const projectId = new URL(window.location.href).searchParams.get("project");
    if (!projectId) {
      setActiveProject(null);
      return;
    }
    let cancelled = false;
    void fetch(`/api/projects/${projectId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            project?: {
              id: string;
              name: string;
              emoji?: string | null;
              color?: string | null;
              description?: string | null;
              suggestions?: string[] | null;
            };
          } | null,
        ) => {
          // Only apply if the user hasn't switched away while this was in flight.
          if (!cancelled && data?.project && activeProjectIdRef.current === data.project.id) {
            setActiveProject({
              id: data.project.id,
              name: data.project.name,
              emoji: data.project.emoji ?? null,
              color: data.project.color ?? null,
              description: data.project.description ?? null,
              suggestions: Array.isArray(data.project.suggestions) ? data.project.suggestions : null,
            });
          }
        },
      )
      .catch(() => {
        /* ignore — chat still works without project context */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const hasProcessedQuery = useRef(false);
  useEffect(() => {
    if (hasProcessedQuery.current || isLoadingHistory || isLoading || showFirstRunSetup) return;
    
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (url.searchParams.get("message")) {
        hasProcessedQuery.current = true;
        setShowConversation(true);
        return;
      }
      const draft = url.searchParams.get("draft");
      const q = url.searchParams.get("q");
      if (draft) {
        hasProcessedQuery.current = true;
        url.searchParams.delete("draft");
        window.history.replaceState({}, document.title, url.toString());
        setInput(draft);
        textareaRef.current?.focus();
        return;
      }
      if (q) {
        hasProcessedQuery.current = true;
        url.searchParams.delete("q");
        window.history.replaceState({}, document.title, url.toString());
        // Small delay to ensure state and DOM are settled
        setTimeout(() => {
          void sendMessage(q);
        }, 50);
        return;
      }
      // A task typed on the landing page before signing up.
      const pending = takePendingTask();
      if (pending) {
        hasProcessedQuery.current = true;
        if (pending.sendNow) {
          setTimeout(() => {
            void sendMessage(pending.text);
          }, 50);
        } else {
          setInput(pending.text);
          textareaRef.current?.focus();
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoadingHistory, isLoading, showFirstRunSetup]);

  return (
    <div lang={localeTag} className="flex min-h-screen flex-col bg-zinc-50 dark:bg-zinc-950">
      {/* Header */}

      <AppHeader space={activeProject} spaces={spaces} onSelectSpace={(space) => void switchSpace(space)} spaceControl={<SpaceSwitcher spaces={spaces} activeId={activeProject?.id ?? null} onSwitch={(space) => void switchSpace(space)} generalLabel={copy.spacesGeneral} newSpaceHref="/projects?new=1" newSpaceLabel={copy.spacesNew} switchAria={copy.spacesSwitchAria} accent={composerAccent} />}>
        <Link href="/settings?tab=status" aria-label={`Service status: ${getConnectionStatusLabel(connectionStatus, copy)}`} className="hidden px-2 text-xs text-zinc-500 lg:block">{getConnectionStatusLabel(connectionStatus, copy)}</Link>
        <button type="button" onClick={() => setCommandOpen(true)} aria-label={copy.commandOpenLabel} className="hidden rounded-md px-2 py-2 text-xs text-zinc-500 lg:block">{copy.commandOpenLabel} ⌘K</button>
        <Button variant="ghost" size="sm" onClick={() => void openHistory()} aria-label={copy.historyAria}><History className="h-4 w-4" /><span className="ml-1 hidden sm:inline">{copy.historyLabel}</span></Button>
        <AccountMenu projectId={activeProject?.id} name={user?.name} email={user?.email} accountAria={copy.accountAria} settingsLabel={copy.settingsLabel} signOutLabel={copy.signOutLabel} themeLabel={copy.themeLabel} onSignOut={handleSignOut} />
      </AppHeader>


      {!showFirstRunSetup && setupError && <p role="alert" className="mx-auto max-w-3xl px-4 py-2 text-sm text-red-600 dark:text-red-400">{setupError}</p>}
      {!showFirstRunSetup && !setupDismissed && userSettings?.onboarding_completed !== true && !isLoading && messages.some((message) => message.role === "assistant" && !message.isError && !message.isStreaming && message.content.trim()) && (
        <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
          <span className="text-zinc-500">Make future answers fit your style.</span>
          <div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => { setShowFirstRunSetup(true); setShowConversation(false); }}>Personalize Hada</Button><Button size="sm" variant="ghost" onClick={() => void handleFirstRunSkip()}>Skip</Button></div>
        </div>
      )}
      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1">
        <div className={`flex min-w-0 w-full flex-col ${artifactContent ? "md:max-w-none md:px-3 sm:px-3" : "max-w-4xl mx-auto px-3 sm:px-4 md:px-6"}`}>

          {/* Viewing-a-past-topic banner */}
          {viewingSegment && (
            <div className="sticky top-[57px] z-20 -mx-3 mb-1 flex items-center justify-between gap-2 border-b border-brand-500/20 bg-brand-500/5 px-4 py-2 text-xs backdrop-blur-md sm:-mx-4 md:-mx-6">
              <span className="flex min-w-0 items-center gap-1.5 text-brand-700 dark:text-brand-300">
                <History className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {copy.viewingTopicPrefix} <span className="font-medium">{viewingSegment.title}</span>
                </span>
              </span>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 shrink-0 px-2 text-xs text-brand-700 hover:text-brand-800 dark:text-brand-300"
                onClick={() => void handleReturnToLatest()}
              >
                {copy.returnToLatest}
              </Button>
            </div>
          )}

          {/* Messages Area */}
          <div className="flex-1 py-4">
            <div ref={messageListRef} className={`min-w-0 w-full space-y-6 ${showConversation ? "pb-32" : "pb-4"}`}>
              {isLoadingMore && (
                <div className="flex justify-center py-2">
                  <span className="text-sm text-zinc-400">{copy.loadingEarlierMessages}</span>
                </div>
              )}
              {isLoadingHistory ? (
                <div className="flex flex-col items-center justify-center min-h-[60vh]">
                  <span className="text-sm text-zinc-400">{copy.loading}</span>
                </div>
              ) : (
                <AnimatePresence mode="wait">
                {shouldShowLanding ? (
                <motion.div
                  key="landing"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, y: -28, filter: "blur(4px)", scale: 0.985 }}
                  transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
                  className="flex min-h-full w-full min-w-0 flex-col items-center justify-start overflow-x-hidden px-4 pb-3 pt-3 sm:min-h-[54vh] sm:justify-center sm:px-4 sm:pb-4 sm:pt-4"
                >
                  {showFirstRunSetup ? (
                    <FirstRunSetup
                      saving={setupSaving}
                      error={setupError}
                      className="w-full max-w-4xl"
                      initialValues={buildInitialSetupValues(userSettings)}
                      onComplete={(values) => void handleFirstRunComplete(values)}
                      onSkip={() => void handleFirstRunSkip()}
                    />
                  ) : (
                    <div className="w-full max-w-4xl">
                      <WelcomeHome
                        greeting={welcomeGreeting}
                        subtitle={welcomeSubtitle}
                        spaceIdentity={welcomeSpaceIdentity}
                        spacesStrip={welcomeSpacesStrip}
                        briefing={welcomeSpaceIdentity ? undefined : <WelcomeBriefing onAsk={(prompt) => void sendMessage(prompt)} />}
                        starterActions={welcomeStarterActions}
                        continueRow={welcomeContinueRow}
                        recentDocs={
                          welcomeRecentDocs.length > 0
                            ? {
                                heading: copy.welcomeRecentDocs,
                                items: welcomeRecentDocs,
                                actionLabel: copy.viewDocs,
                                onViewAll: () => router.push(spaceHref("/docs")),
                              }
                            : undefined
                        }
                        statusLine={
                          // "Your workspace is ready." is filler once real content is on screen.
                          dueTodayCount > 0 || welcomeRecentDocs.length === 0
                            ? {
                                text: welcomeStatusText,
                                actionLabel: dueTodayCount > 0 ? copy.viewTasks : undefined,
                                onAction: dueTodayCount > 0 ? () => router.push(spaceHref("/workflows")) : undefined,
                              }
                            : undefined
                        }
                      />
                    </div>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="thread"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1], delay: 0.05 }}
                  className="min-w-0 w-full space-y-6"
                >
                  <AnimatePresence>
                    {messages.map((message) => (
                      <motion.div
                        key={message.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.35, ease: [0.32, 0.72, 0, 1] }}
                        className="min-w-0"
                      >
                        <ChatMessageRow
                          message={message}
                          userName={user?.name}
                          isLoading={isLoading}
                          onQuickReply={handleQuickReply}
                          onCopy={handleCopyMessage}
                          onRegenerate={handleRegenerateMessage}
                          onFeedback={handleMessageFeedback}
                          onSaveToDoc={handleSaveToDoc}
                          onOpenArtifact={handleOpenArtifact}
                          onDelete={handleDeleteMessage}
                          onConfirmAction={handleConfirmAction}
                        />
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </motion.div>
                )}
                </AnimatePresence>
              )}
              <div ref={endOfMessagesRef} />
            </div>
          </div>

          {/* Input Area — always docked at the bottom; the empty-state hero
              dissolves upward above it into the conversation. Chrome (border +
              blur) fades in only once a conversation is on screen. */}
          <div
            className={`sticky bottom-0 z-20 shrink-0 pb-[max(env(safe-area-inset-bottom),1rem)] pt-3 transition-colors duration-300 ${
              showConversation ? "border-t border-border/50 bg-background/80 backdrop-blur-md" : ""
            }`}
          >
            {/* Starters reachable from inside a thread: the active Space's prompts,
                shown only when the composer is empty so they never compete with a
                draft. Sending one starts a fresh line of work without going home. */}
            {showConversation && input.trim() === "" && !isLoading && !messages.some((message) => message.role === "assistant" && message.followUpSuggestions?.length && !message.isError) && welcomeStarterActions.length > 0 ? (
              <ThreadStarters actions={welcomeStarterActions} className="mb-1 px-0.5" />
            ) : null}
            {inputForm}
          </div>
        </div>

        {/* Artifact Panel */}
        <AnimatePresence>
          {artifactContent && (
            <motion.div
              initial={{ opacity: 0, width: 0 }}
              animate={{ opacity: 1, width: "42%" }}
              exit={{ opacity: 0, width: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="sticky top-[57px] hidden h-[calc(100vh-57px)] shrink-0 flex-col overflow-hidden md:flex"
            >
              <ArtifactPanel
                artifact={artifactContent}
                onClose={() => setArtifactContent(null)}
                contextLabel={activeProject?.name || copy.spacesGeneral}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {artifactContent ? (
        <ArtifactMobileSheet
          artifact={artifactContent}
          onClose={() => setArtifactContent(null)}
          contextLabel={activeProject?.name || copy.spacesGeneral}
        />
      ) : null}

      {/* Save to Doc modal */}
      {saveModalContent !== null && (
        <SaveToDocModal
          content={saveModalContent}
          onClose={() => setSaveModalContent(null)}
        />
      )}

      {/* Command palette (⌘K) — mounted only while open, for fresh state. */}
      {commandOpen && (
        <CommandPalette
          onClose={() => setCommandOpen(false)}
          placeholder={copy.commandPlaceholder}
          items={commandItems}
        />
      )}

      {/* Conversation history navigator */}
      <HistoryPanel
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        segments={segments}
        loading={segmentsLoading}
        activeSegmentId={viewingSegment?.id ?? null}
        onSelect={(segment) => void handleJumpToSegment(segment)}
        localeTag={localeTag}
        onSearch={async (q) => {
          const url = new URL("/api/search", window.location.origin);
          url.searchParams.set("q", q);
          const projectId = activeProjectIdRef.current;
          if (projectId) url.searchParams.set("project", projectId);
          const res = await fetch(url.toString(), { cache: "no-store" });
          if (!res.ok) return { segments: [], documents: [] };
          return (await res.json()) as { segments: { segmentId: string; snippet: string }[]; documents: { id: string; title: string; folder: string | null; snippet: string }[] };
        }}
        onSelectDocument={(id) => router.push(`/docs?id=${id}`)}
        copy={{
          title: copy.historyLabel,
          searchPlaceholder: copy.historySearchPlaceholder,
          loading: copy.historyLoading,
          empty: copy.historyEmpty,
          noMatches: copy.historyNoMatches,
          current: copy.historyCurrent,
          messageCountSuffix: copy.historyMessageSuffix,
          closeAria: copy.historyClose,
          untitled: copy.historyUntitled,
          topicsGroup: copy.historyTopicsGroup,
          messagesGroup: copy.historyMessagesGroup,
          docsGroup: copy.historyDocsGroup,
          searching: copy.historySearching,
        }}
      />
    </div>
  );
}

function isTaskPlan(value: unknown): value is TaskPlan {
  if (!value || typeof value !== "object") {
    return false;
  }

  const plan = value as TaskPlan;
  return typeof plan.id === "string" && Array.isArray(plan.steps);
}

function isToolErrorResult(result: string): boolean {
  const trimmed = result.trim();
  if (!trimmed) {
    return false;
  }

  if (trimmed === "Tool not found." || trimmed.startsWith("Tool error:")) {
    return true;
  }

  try {
    const parsed = JSON.parse(trimmed) as { success?: unknown; error?: unknown };
    return parsed.success === false || typeof parsed.error === "string";
  } catch {
    return false;
  }
}


function nextEventOrder(ref: MutableRefObject<number>): number {
  ref.current += 1;
  return ref.current;
}

function buildInitialSetupValues(settings: UserSettings | null): Partial<FirstRunSetupValues> | undefined {
  if (!settings) {
    return undefined;
  }

  return {
    writingStyle: settings.working_style?.writing_style,
    recommendationStyle: settings.working_style?.recommendation_style,
    planningStyle: settings.working_style?.planning_style,
    workRhythm: settings.working_style?.work_rhythm,
    primaryGoals: settings.assistant_preferences?.primary_goals,
    calendarHabits: settings.assistant_preferences?.calendar_habits,
    currentProjects: settings.assistant_preferences?.current_projects,
    assistantVoice: settings.assistant_preferences?.voice,
  };
}

function mapAssistantVoiceToPersona(voice: FirstRunSetupValues["assistantVoice"]): string {
  switch (voice) {
    case "friendly":
      return "friendly";
    case "professional":
      return "professional";
    case "academic":
      return "academic";
    case "pragmatic":
    default:
      return "concise";
  }
}

function buildWelcomeSubtitle(settings: UserSettings | null, copy: ChatLocaleCopy): string {
  const writingStyle = settings?.working_style?.writing_style;
  const recommendationStyle = settings?.working_style?.recommendation_style;
  const workRhythm = settings?.working_style?.work_rhythm;

  if (!writingStyle && !recommendationStyle && !workRhythm) {
    return copy.defaultWelcomeSubtitle;
  }

  const parts: string[] = [];
  if (writingStyle) {
    parts.push(formatWritingStyleLabel(writingStyle, normalizeLocale(settings?.locale)));
  }
  if (recommendationStyle) {
    parts.push(recommendationStyle === "decision_first" ? copy.styleDecisionFirst : copy.styleContextFirst);
  }
  if (workRhythm) {
    parts.push(
      workRhythm === "morning_deep_work"
        ? copy.styleMorningDeepWork
        : workRhythm === "afternoon_deep_work"
        ? copy.styleAfternoonDeepWork
        : copy.styleFlexibleWorkRhythm,
    );
  }

  return `${copy.welcomeReadyPrefix} ${parts.join(", ")}.`;
}

/**
 * `wiki/index` and `wiki/log` are maintained by the agent on every wiki edit, so
 * they'd permanently top any "recent" list without being something to resume.
 */
function isWikiBookkeepingDoc(document: Pick<HomeDocumentSummary, "title" | "folder">): boolean {
  return document.folder === "wiki" && /^(index|log)$/i.test(document.title.trim());
}

function buildWelcomeStatusText(
  documentCount: number,
  dueTodayCount: number,
  locale: AppLocale,
  copy: ChatLocaleCopy,
): string {
  if (documentCount > 0 && dueTodayCount > 0) {
    return buildDocAndReviewStatusText(documentCount, dueTodayCount, locale);
  }
  if (documentCount > 0) {
    return buildDocAndReviewStatusText(documentCount, 0, locale);
  }
  if (dueTodayCount > 0) {
    return buildDocAndReviewStatusText(0, dueTodayCount, locale);
  }
  return copy.workspaceReady;
}

function buildDocAndReviewStatusText(documentCount: number, dueTodayCount: number, locale: AppLocale): string {
  if (locale === "ko") {
    if (documentCount > 0 && dueTodayCount > 0) {
      return `저장된 문서 ${documentCount}개 • 오늘 검토 ${dueTodayCount}건`;
    }
    if (documentCount > 0) {
      return `저장된 문서 ${documentCount}개`;
    }
    return `오늘 검토 ${dueTodayCount}건`;
  }

  if (locale === "ja") {
    if (documentCount > 0 && dueTodayCount > 0) {
      return `保存済みドキュメント ${documentCount} 件 • 本日レビュー ${dueTodayCount} 件`;
    }
    if (documentCount > 0) {
      return `保存済みドキュメント ${documentCount} 件`;
    }
    return `本日レビュー ${dueTodayCount} 件`;
  }

  if (locale === "zh") {
    if (documentCount > 0 && dueTodayCount > 0) {
      return `已保存的文档 ${documentCount} 份 • 今天待复查 ${dueTodayCount} 项`;
    }
    if (documentCount > 0) {
      return `已保存的文档 ${documentCount} 份`;
    }
    return `今天待复查 ${dueTodayCount} 项`;
  }

  if (documentCount > 0 && dueTodayCount > 0) {
    return `${documentCount} saved docs • ${dueTodayCount} review${dueTodayCount === 1 ? "" : "s"} due today`;
  }
  if (documentCount > 0) {
    return `${documentCount} saved doc${documentCount === 1 ? "" : "s"}`;
  }
  return `${dueTodayCount} review${dueTodayCount === 1 ? "" : "s"} due today`;
}

function formatWritingStyleLabel(
  value: NonNullable<NonNullable<UserSettings["working_style"]>["writing_style"]>,
  locale: AppLocale,
): string {
  if (locale === "ko") {
    switch (value) {
      case "concise":
        return "간결한 스타일";
      case "balanced":
        return "균형 잡힌 스타일";
      case "detailed":
        return "상세한 스타일";
    }
  }

  if (locale === "ja") {
    switch (value) {
      case "concise":
        return "簡潔なスタイル";
      case "balanced":
        return "バランス型スタイル";
      case "detailed":
        return "詳細なスタイル";
    }
  }

  if (locale === "zh") {
    switch (value) {
      case "concise":
        return "简洁风格";
      case "balanced":
        return "平衡风格";
      case "detailed":
        return "详细风格";
    }
  }

  switch (value) {
    case "concise":
      return "concise";
    case "balanced":
      return "balanced";
    case "detailed":
      return "detailed";
  }
}

function isTaskDueToday(nextRunAt: string | null): boolean {
  if (!nextRunAt) {
    return false;
  }

  const runDate = new Date(nextRunAt);
  const now = new Date();
  return (
    runDate.getFullYear() === now.getFullYear() &&
    runDate.getMonth() === now.getMonth() &&
    runDate.getDate() === now.getDate()
  );
}

function formatShortDate(value: string, localeTag: string): string {
  return new Date(value).toLocaleDateString(localeTag, {
    month: "short",
    day: "numeric",
  });
}

function getConnectionStatusLabel(status: string, copy: ChatLocaleCopy): string {
  switch (status) {
    case "connected":
      return copy.statusOnline;
    case "degraded":
      return copy.statusFallback;
    case "connecting":
      return copy.statusConnecting;
    case "disconnected":
      return copy.statusOffline;
    default:
      return status;
  }
}

function isAbortError(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }

  return (error as { name?: string }).name === "AbortError";
}

export default function ChatPage() {
  return <Suspense><ChatPageContent /></Suspense>;
}
