"use client";

import { MessageError } from "@/components/chat/message-error";
import { isChatFailure } from "@/lib/chat/user-facing-error";
import { useState, useMemo } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { CalendarEventCard } from "@/components/chat/calendar-event-card";
import { DataTableCard } from "@/components/chat/data-table-card";
import { SmartCard } from "@/components/chat/smart-cards";
import { RichMessageContent } from "@/components/chat/rich-message-content";
import { StreamingMessage } from "@/components/chat/streaming-message";
import { AgentTraceTimeline, type TraceEvent, type ThinkingEvent } from "@/components/chat/agent-trace";
import { buildToolStatusPills } from "@/lib/chat/tool-status";
import { WorkLog } from "@/components/chat/work-log";
import { ScheduleViewCard } from "@/components/chat/schedule-view-card";
import { TaskPlanCard } from "@/components/chat/task-plan-card";
import { MessageActions } from "@/components/chat/message-actions";
import { FollowUpChips } from "@/components/chat/follow-up-chips";
import { ActionApprovalCard } from "@/components/chat/action-approval-card";
import { IntegrationErrorCard } from "@/components/chat/integration-error-card";
import { UnreadSourcesNote } from "@/components/chat/unread-sources-note";
import type { TaskPlan, UnreadSourceInfo } from "@/lib/types/database";
import type {
  CalendarEventCardData,
  CalendarEventCardPayload,
  ChatCard,
  DataTableCardPayload,
  IntegrationErrorCardPayload,
  ScheduleBlock,
  ScheduleViewCardPayload,
} from "@/lib/types/cards";
import { Send, Sun, Workflow } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/** Where a message came from, when it wasn't typed here in the web chat. */
export type ChatMessageOrigin = "telegram" | "scheduled" | "briefing";

export interface ChatMessageRowMessage {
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
  streamSegments?: Array<{
    id: string;
    text: string;
  }>;
  isError?: boolean;
  isStreaming?: boolean;
  isFinalizing?: boolean;
  created_at: string;
}

interface ChatMessageRowProps {
  message: ChatMessageRowMessage;
  userName?: string;
  isLoading?: boolean;
  onQuickReply: (text: string) => void;
  onCopy: (messageId: string, content: string) => Promise<void>;
  onRegenerate: (messageId: string) => Promise<void>;
  onFeedback: (messageId: string, value: "up" | "down") => Promise<void>;
  onSaveToDoc: (messageId: string, content: string) => void;
  onOpenArtifact: (messageId: string, content: string) => void;
  onDelete: (messageId: string) => void;
  onConfirmAction: (messageId: string, decision: "approve" | "reject", editedArgs?: Record<string, unknown>) => Promise<void>;
}

function isCalendarEventData(value: unknown): value is CalendarEventCardData {
  if (!value || typeof value !== "object") {
    return false;
  }

  const event = value as Record<string, unknown>;
  return (
    typeof event.id === "string" &&
    typeof event.summary === "string" &&
    typeof event.start === "string" &&
    typeof event.end === "string"
  );
}


const ORIGIN_LABELS: Record<ChatMessageOrigin, { label: string; icon: typeof Send }> = {
  telegram: { label: "via Telegram", icon: Send },
  scheduled: { label: "From a workflow", icon: Workflow },
  briefing: { label: "Morning briefing", icon: Sun },
};

/** Small marker above messages that arrived from Telegram, a workflow or the morning briefing. */
function OriginLabel({ origin }: { origin: ChatMessageOrigin }) {
  const { label, icon: Icon } = ORIGIN_LABELS[origin];
  return (
    <p className="!mt-0 flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
      <Icon className="h-3 w-3" aria-hidden />
      {label}
    </p>
  );
}

function UserMessageContent({ content }: { content: string }) {
  return (
    <div className="min-w-0 w-full max-w-full overflow-hidden text-base leading-relaxed space-y-1 [overflow-wrap:anywhere] [&>*]:min-w-0 [&>*:last-child]:mb-0">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => (
            <p className="mb-2 last:mb-0 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{children}</p>
          ),
          ul: ({ children }) => (
            <ul className="mb-2 list-disc space-y-1 pl-5 break-words [overflow-wrap:anywhere]">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="mb-2 list-decimal space-y-1 pl-5 break-words [overflow-wrap:anywhere]">{children}</ol>
          ),
          li: ({ children }) => <li className="leading-snug break-words [overflow-wrap:anywhere]">{children}</li>,
          h1: ({ children }) => (
            <p className="mt-3 mb-2 text-lg font-bold text-zinc-900 first:mt-0 dark:text-zinc-100">{children}</p>
          ),
          h2: ({ children }) => (
            <p className="mt-3 mb-1.5 text-base font-bold text-zinc-900 first:mt-0 dark:text-zinc-100">{children}</p>
          ),
          h3: ({ children }) => (
            <p className="mt-2 mb-1 font-semibold text-zinc-900 first:mt-0 dark:text-zinc-100">{children}</p>
          ),
          h4: ({ children }) => (
            <p className="mt-2 mb-1 font-semibold text-zinc-700 first:mt-0 dark:text-zinc-300">{children}</p>
          ),
          h5: ({ children }) => (
            <p className="font-medium mb-1 text-zinc-600 dark:text-zinc-400">{children}</p>
          ),
          h6: ({ children }) => (
            <p className="font-medium mb-1 text-zinc-500 dark:text-zinc-500">{children}</p>
          ),
          pre: ({ children }) => (
            <pre className="mb-2 max-w-full overflow-x-auto rounded-lg bg-zinc-100 p-3 font-mono text-sm whitespace-pre dark:bg-zinc-800">
              {children}
            </pre>
          ),
          code: ({ className, children }) => {
            const isBlock = !!className;
            return isBlock ? (
              <code className={`${className} break-words`}>{children}</code>
            ) : (
              <code className="break-all rounded bg-zinc-100 px-1 py-0.5 font-mono text-sm dark:bg-zinc-800">
                {children}
              </code>
            );
          },
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="break-all text-blue-600 underline hover:no-underline dark:text-blue-400"
            >
              {children}
            </a>
          ),
          blockquote: ({ children }) => (
            <blockquote className="mb-2 border-l-4 border-zinc-300 pl-4 italic break-words text-zinc-500 [overflow-wrap:anywhere] dark:border-zinc-600 dark:text-zinc-400">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="my-2 max-w-full overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
              <table className="w-full table-fixed border-collapse text-sm">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border-b border-zinc-200 bg-zinc-50 px-3 py-2 text-left text-xs font-semibold uppercase tracking-wider break-words text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-b border-zinc-100 px-3 py-2 break-words align-top text-zinc-700 dark:border-zinc-800/60 dark:text-zinc-300">
              {children}
            </td>
          ),
          hr: () => <hr className="my-3 border-zinc-200 dark:border-zinc-700" />,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

export function ChatMessageRow({
  message,
  userName,
  isLoading,
  onQuickReply,
  onCopy,
  onRegenerate,
  onFeedback,
  onSaveToDoc,
  onOpenArtifact,
  onDelete,
  onConfirmAction,
}: ChatMessageRowProps) {
  const [copied, setCopied] = useState(false);

  const pills = useMemo(
    () =>
      message.isStreaming
        ? buildToolStatusPills({
            isStreaming: true,
            traces: message.traceEvents ?? [],
            thinkingCount: message.thinkingEvents?.length ?? 0,
            hasVisibleContent: (message.content?.length ?? 0) > 0,
            backgroundJobPending: message.backgroundJob?.pending ?? false,
          })
        : [],
    [message.isStreaming, message.traceEvents, message.thinkingEvents, message.content, message.backgroundJob],
  );

  const handleCopy = async () => {
    await onCopy(message.id, message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRegenerate = async () => {
    await onRegenerate(message.id);
  };

  const handleFeedback = async (value: "up" | "down") => {
    await onFeedback(message.id, value);
  };

  const handleSaveToDoc = () => onSaveToDoc(message.id, message.content);
  const handleOpenArtifact = () => onOpenArtifact(message.id, message.content);
  const handleDelete = () => onDelete(message.id);

  const failed = message.role === "assistant" && !message.isStreaming && (message.isError || isChatFailure(message.content));
  const isLong = message.content.length > 900;

  return (
    <div className="group flex min-w-0 gap-2 sm:gap-3">
      {/* Avatar */}
      {message.role === "assistant" ? (
        <div className="h-8 w-8 shrink-0 rounded-full avatar-accent-ring">
          <Avatar className="h-full w-full">
            <AvatarFallback className="gradient-brand text-white text-xs font-bold">
              H
            </AvatarFallback>
          </Avatar>
        </div>
      ) : (
        <Avatar className="h-8 w-8 shrink-0">
          <AvatarFallback className="bg-zinc-200 dark:bg-zinc-700">
            {userName?.[0] || "U"}
          </AvatarFallback>
        </Avatar>
      )}

      {/* Content */}
      <div className="min-w-0 flex-1 pt-1 space-y-3" style={{ minWidth: 0 }}>
        {message.origin ? <OriginLabel origin={message.origin} /> : null}

        {/* Live work log while streaming; the collapsible trace once finished */}
        {message.role === "assistant" && message.isStreaming ? (
          <WorkLog traces={message.traceEvents ?? []} pills={pills} />
        ) : message.role === "assistant" &&
          (message.traceEvents?.length || message.thinkingEvents?.length) ? (
          <AgentTraceTimeline
            traces={message.traceEvents || []}
            thinking={message.thinkingEvents || []}
            isStreaming={message.isStreaming}
          />
        ) : null}

        {/* Task plan */}
        {message.role === "assistant" && message.plan ? (
          <TaskPlanCard plan={message.plan} activeStepId={message.activeStepId} />
        ) : null}

        {/* Message content */}
        <div
          className={`min-w-0 overflow-hidden ${message.isError ? "text-red-500 dark:text-red-400" : ""}`}
        >
          {message.isStreaming && !message.content && pills.length === 0 ? (
            <div className="mb-3 inline-flex items-center gap-2.5 text-sm text-zinc-500 dark:text-zinc-400">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-500 dark:bg-brand-400" aria-hidden />
              <span>Starting…</span>
            </div>
          ) : null}
          {failed ? <MessageError details={message.content} busy={isLoading || message.isFinalizing} onRetry={handleRegenerate} onDelete={handleDelete} /> : message.role === "assistant" ? (
            message.isStreaming && !message.content && message.streamSegments?.length ? (
              <StreamingMessage segments={message.streamSegments} />
            ) : (
              <RichMessageContent content={message.content} isStreaming={message.isStreaming} />
            )
          ) : (
            <UserMessageContent content={message.content} />
          )}
          {message.isStreaming && message.content && (
            <span className="ml-0.5 inline-block h-4 w-0.5 translate-y-0.5 animate-pulse bg-brand-500 dark:bg-brand-400" aria-hidden />
          )}
        </div>

        {/* Cards */}
        {message.cards?.map((card, idx) => {
          if (card.type === "calendar_event" && isCalendarEventData(card.data)) {
            return (
              <CalendarEventCard
                key={`${message.id}-card-${idx}`}
                event={card.data}
                actions={(card as CalendarEventCardPayload).actions}
              />
            );
          }
          if (
            card.type === "calendar_events_list" &&
            Array.isArray((card.data as { events?: unknown[] } | undefined)?.events)
          ) {
            const events = (card.data as { events: unknown[] }).events;
            return events
              .filter((event) => isCalendarEventData(event))
              .map((event, eventIdx: number) => (
                <CalendarEventCard
                  key={`${message.id}-card-${idx}-event-${eventIdx}`}
                  event={event}
                  actions={["reschedule", "cancel"]}
                />
              ));
          }
          if (card.type === "schedule_view") {
            const data = card.data as ScheduleViewCardPayload["data"] | undefined;
            if (data?.blocks?.length) {
              return (
                <ScheduleViewCard
                  key={`${message.id}-card-${idx}`}
                  title={data.title || "Schedule"}
                  timeframe={data.timeframe || ""}
                  blocks={data.blocks as ScheduleBlock[]}
                />
              );
            }
          }
          if (card.type === "data_table") {
            const data = card.data as DataTableCardPayload["data"] | undefined;
            if (data?.headers?.length && data?.rows?.length) {
              return (
                <DataTableCard
                  key={`${message.id}-card-${idx}`}
                  title={data.title}
                  headers={data.headers}
                  rows={data.rows}
                />
              );
            }
          }
          if (
            card.type === "comparison" ||
            card.type === "steps" ||
            card.type === "checklist"
          ) {
            return (
              <SmartCard
                key={`${message.id}-card-${idx}`}
                type={card.type}
                data={card.data}
                onAction={(msg) => onQuickReply(msg)}
              />
            );
          }
          if (card.type === "integration_error") {
            const data = card.data as IntegrationErrorCardPayload["data"] | undefined;
            if (data?.message && data?.actionHref) {
              return (
                <IntegrationErrorCard
                  key={`${message.id}-card-${idx}`}
                  title={data.title}
                  message={data.message}
                  actionLabel={data.actionLabel}
                  actionHref={data.actionHref}
                />
              );
            }
          }
          return null;
        })}

        {/* Pages that couldn't be opened, said in the reply itself */}
        {message.role === "assistant" && !message.isStreaming && !failed && message.unreadSources?.length ? (
          <UnreadSourcesNote
            sources={message.unreadSources}
            disabled={isLoading}
            onRetry={(prompt) => onQuickReply(prompt)}
          />
        ) : null}

        {/* Action approval card (human-in-the-loop) */}
        {message.role === "assistant" &&
          message.confirmation?.pending &&
          message.confirmation.function?.name && (
            <ActionApprovalCard
              functionName={message.confirmation.function.name}
              args={message.confirmation.function.arguments ?? {}}
              disabled={isLoading}
              onDecision={(decision, editedArgs) => onConfirmAction(message.id, decision, editedArgs)}
            />
          )}

        {/* Message actions */}
        {message.role === "assistant" && !failed && message.content.trim().length > 0 && (
          <div className="mt-2 min-h-[32px]">
            <div
              className={`inline-flex items-center gap-2 transition-opacity duration-150 ${
                message.isStreaming
                  ? "opacity-0 pointer-events-none"
                  : "opacity-100 pointer-events-auto"
              }`}
            >
              <MessageActions
                copied={copied}
                feedbackValue={message.feedback?.value}
                isLong={isLong}
                isPersisted={!message.isFinalizing}
                canRegenerate={message.origin !== "briefing"}
                onCopy={handleCopy}
                onRegenerate={handleRegenerate}
                onFeedback={handleFeedback}
                onSaveToDoc={handleSaveToDoc}
                onOpenArtifact={handleOpenArtifact}
                onDelete={handleDelete}
              />
            </div>
          </div>
        )}

        {/* Follow-up chips */}
        {message.role === "assistant" &&
          !message.isStreaming && !failed &&
          message.followUpSuggestions?.length ? (
          <FollowUpChips
            suggestions={message.followUpSuggestions}
            disabled={isLoading}
            onSelect={(value) => onQuickReply(value)}
          />
        ) : null}
      </div>
    </div>
  );
}
