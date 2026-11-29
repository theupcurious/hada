import type { AgentTool } from "@/lib/chat/agent-loop";
import type { ToolContext } from "@/lib/chat/tools/types";
import type { ToolManifest } from "@/lib/chat/tools/tool-registry";
import type {
  ChecklistCardPayload,
  ComparisonCardPayload,
  DataTableCardPayload,
  StepsCardPayload,
} from "@/lib/types/cards";

type SmartCardPayload = ComparisonCardPayload | StepsCardPayload | ChecklistCardPayload;
type SupportedCardType = SmartCardPayload["type"];
/** A row-per-aspect comparison renders as a table. */
type RenderedCard = SmartCardPayload | DataTableCardPayload;
type NormalizeResult = { card: RenderedCard } | { error: string };

const ROW_LABEL_KEYS = ["aspect", "attribute", "feature", "criterion", "criteria", "dimension", "metric", "category", "label"];

export const renderCardManifest: ToolManifest = {
  name: "render_card",
  displayName: "Render Card",
  description:
    "Render a structured smart card for comparisons, step-by-step plans, and checklists. Always include a brief text response alongside the card.",
  category: "custom",
  riskLevel: "low",
  parameters: {
    type: "object",
    properties: {
      type: {
        type: "string",
        enum: ["comparison", "steps", "checklist"],
        description: "The smart card type to render.",
      },
      title: {
        type: "string",
        description: "Card title. Required for every smart card.",
      },
      data: {
        type: "object",
        description:
          "Optional nested card payload. You may also provide the type-specific fields at the top level.",
      },
      items: {
        type: "array",
        description:
          "Comparison cards. Either one item per option: {name, subtitle?, pros?: string[], cons?: string[], scores?: {criterion: number}} (at least 2), " +
          "or one row per aspect for a side-by-side table: {aspect, values: string[]} with `options` naming the columns.",
        items: { type: "object" },
      },
      options: {
        type: "array",
        description: "Column names for a side-by-side comparison (e.g. [\"QuantumScape\", \"Toyota\"]), in the same order as each row's values.",
        items: { type: "string" },
      },
      verdict: {
        type: "string",
        description: "Optional summary verdict for a comparison card.",
      },
      steps: {
        type: "array",
        description: "Steps cards: ordered steps, each {title, detail?, time?}.",
        items: { type: "object" },
      },
      groups: {
        type: "array",
        description: "Checklist cards: groups, each {name, items: string[]}.",
        items: { type: "object" },
      },
    },
    required: ["type", "title"],
  },
};

export function createRenderCardTool(context: ToolContext): AgentTool {
  void context;

  return {
    name: renderCardManifest.name,
    description: renderCardManifest.description,
    parameters: renderCardManifest.parameters,
    async execute(args) {
      const normalized = normalizeSmartCardArgs(args);

      if ("error" in normalized) {
        // Say exactly what's wrong so the model can fix the call in one retry.
        return JSON.stringify({ success: false, error: normalized.error });
      }

      return JSON.stringify({
        success: true,
        card: normalized.card,
      });
    },
  };
}

export function normalizeSmartCardArgs(args: Record<string, unknown>): NormalizeResult {
  const type = typeof args.type === "string" ? args.type.trim() : "";
  const data = asRecord(args.data);
  const title = requiredString(args.title) || requiredString(data?.title);

  if (!isSupportedCardType(type)) {
    return { error: `Unsupported card type "${type}". Use comparison, steps, or checklist.` };
  }
  if (!title) {
    return { error: "Every card needs a non-empty `title`." };
  }

  switch (type) {
    case "comparison": {
      const source = data ?? args;
      const rows = Array.isArray(source.items) ? source.items : [];
      if (rows.length && rows.every(isAspectRow)) {
        const table = normalizeAspectTable(title, rows, source.options ?? args.options);
        if (table) return { card: table };
        return {
          error: "Side-by-side comparison rows need {aspect, values: string[]} and `options` naming each column.",
        };
      }
      const card = normalizeComparisonCard(title, args, data);
      return card
        ? { card }
        : {
            error:
              "Comparison cards need at least 2 items, each with a `name` (plus optional pros, cons, scores) — " +
              "or rows of {aspect, values} with `options` for a side-by-side table.",
          };
    }
    case "steps": {
      const card = normalizeStepsCard(title, args, data);
      return card ? { card } : { error: "Steps cards need `steps`: [{title, detail?, time?}, ...]." };
    }
    case "checklist": {
      const card = normalizeChecklistCard(title, args, data);
      return card ? { card } : { error: "Checklist cards need `groups`: [{name, items: string[]}, ...]." };
    }
  }
}

function rowLabelKey(record: Record<string, unknown>): string | null {
  return ROW_LABEL_KEYS.find((key) => typeof record[key] === "string" && record[key].trim()) ?? null;
}

/** A row describes one aspect across options rather than one option. */
function isAspectRow(value: unknown): boolean {
  const record = asRecord(value);
  return Boolean(record && !requiredString(record.name) && rowLabelKey(record));
}

/**
 * Turn rows like {aspect, values: [...]} or {aspect, optionA, optionB} into a
 * table. Column names come from `options`, else from an "A vs B" title, else
 * from the keys themselves.
 */
function normalizeAspectTable(
  title: string,
  rawRows: unknown[],
  rawOptions: unknown,
): DataTableCardPayload | null {
  const records = rawRows.map(asRecord).filter((row): row is Record<string, unknown> => Boolean(row));
  const first = records[0];
  if (!first) return null;

  const labelKey = rowLabelKey(first)!;
  const valueKeys = Array.isArray(first.values)
    ? null
    : Object.keys(first).filter((key) => key !== labelKey && !ROW_LABEL_KEYS.includes(key) && isCellValue(first[key]));
  const columnCount = valueKeys ? valueKeys.length : (first.values as unknown[]).length;
  if (columnCount < 1) return null;

  const options = stringArray(rawOptions);
  const fromTitle = title.split(/\s+(?:vs\.?|versus)\s+/i).map((part) => part.trim()).filter(Boolean);
  const columnNames = Array.from({ length: columnCount }, (_, index) =>
    options[index]
      ?? (fromTitle.length === columnCount ? fromTitle[index] : undefined)
      ?? (valueKeys ? humanizeKey(valueKeys[index]) : `Option ${index + 1}`),
  );

  const rows = records.flatMap((record) => {
    const label = requiredString(record[rowLabelKey(record) ?? labelKey]);
    if (!label) return [];
    const cells = valueKeys
      ? valueKeys.map((key) => cellText(record[key]))
      : Array.from({ length: columnCount }, (_, index) => cellText((record.values as unknown[] | undefined)?.[index]));
    return [[label, ...cells]];
  });
  if (!rows.length) return null;

  return {
    type: "data_table",
    data: { title, headers: [humanizeKey(labelKey), ...columnNames], rows },
  };
}

function isCellValue(value: unknown): boolean {
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean";
}

/** Tables drop empty cells, which would shift columns, so missing values show as a dash. */
function cellText(value: unknown): string {
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return requiredString(value) || "—";
}

function humanizeKey(key: string): string {
  const spaced = key
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function normalizeComparisonCard(
  title: string,
  args: Record<string, unknown>,
  data: Record<string, unknown> | null,
): ComparisonCardPayload | null {
  const source = data ?? args;
  const items = Array.isArray(source.items)
    ? source.items
        .map(normalizeComparisonItem)
        .filter((item): item is ComparisonCardPayload["data"]["items"][number] => Boolean(item))
    : [];

  if (items.length < 2) {
    return null;
  }

  return {
    type: "comparison",
    data: {
      title,
      items,
      ...(optionalString(source.verdict) ? { verdict: optionalString(source.verdict) } : {}),
    },
  };
}

function normalizeComparisonItem(
  value: unknown,
): ComparisonCardPayload["data"]["items"][number] | null {
  const record = asRecord(value);
  if (!record) {
    return null;
  }

  const name = requiredString(record.name);

  if (!name) {
    return null;
  }

  const scoresRecord = asRecord(record.scores);
  const scoreEntries = scoresRecord
    ? Object.entries(scoresRecord).flatMap(([key, rawValue]) => {
        const normalizedKey = key.trim();
        const normalizedValue = finiteNumber(rawValue);

        return normalizedKey && normalizedValue != null
          ? [[normalizedKey, normalizedValue] as const]
          : [];
      })
    : [];
  const scores = scoreEntries.length
    ? Object.fromEntries(scoreEntries)
    : undefined;
  const pros = stringArray(record.pros);
  const cons = stringArray(record.cons);

  return {
    name,
    ...(optionalString(record.subtitle) ? { subtitle: optionalString(record.subtitle) } : {}),
    ...(scores && Object.keys(scores).length ? { scores } : {}),
    ...(pros.length ? { pros } : {}),
    ...(cons.length ? { cons } : {}),
  };
}

function normalizeStepsCard(
  title: string,
  args: Record<string, unknown>,
  data: Record<string, unknown> | null,
): StepsCardPayload | null {
  const source = data ?? args;
  const steps = Array.isArray(source.steps)
    ? source.steps
        .map(normalizeStep)
        .filter((step): step is StepsCardPayload["data"]["steps"][number] => Boolean(step))
    : [];

  if (!steps.length) {
    return null;
  }

  return {
    type: "steps",
    data: {
      title,
      steps,
    },
  };
}

function normalizeStep(value: unknown): StepsCardPayload["data"]["steps"][number] | null {
  const record = asRecord(value);
  if (!record) {
    return null;
  }

  const title = requiredString(record.title);

  if (!title) {
    return null;
  }

  return {
    title,
    ...(optionalString(record.detail) ? { detail: optionalString(record.detail) } : {}),
    ...(optionalString(record.time) ? { time: optionalString(record.time) } : {}),
  };
}

function normalizeChecklistCard(
  title: string,
  args: Record<string, unknown>,
  data: Record<string, unknown> | null,
): ChecklistCardPayload | null {
  const source = data ?? args;
  const groups = Array.isArray(source.groups)
    ? source.groups
        .map(normalizeChecklistGroup)
        .filter((group): group is ChecklistCardPayload["data"]["groups"][number] => Boolean(group))
    : [];

  if (!groups.length) {
    return null;
  }

  return {
    type: "checklist",
    data: {
      title,
      groups,
    },
  };
}

function normalizeChecklistGroup(
  value: unknown,
): ChecklistCardPayload["data"]["groups"][number] | null {
  const record = asRecord(value);
  if (!record) {
    return null;
  }

  const name = requiredString(record.name);
  const items = stringArray(record.items);

  if (!name || !items.length) {
    return null;
  }

  return { name, items };
}

function isSupportedCardType(value: string): value is SupportedCardType {
  return value === "comparison" || value === "steps" || value === "checklist";
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function requiredString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function optionalString(value: unknown): string | undefined {
  const normalized = requiredString(value);
  return normalized || undefined;
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.map(requiredString).filter((item): item is string => Boolean(item))
    : [];
}

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
