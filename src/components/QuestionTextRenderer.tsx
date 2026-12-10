import * as React from "react";
import { cn } from "@/lib/utils";

interface QuestionTextRendererProps {
  text: string;
  className?: string;
}

type ContentBlock =
  | { type: "text"; content: string }
  | { type: "table"; headers: string[]; rows: string[][] };

function parseTableLine(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
  if (trimmed.endsWith("|")) trimmed = trimmed.slice(0, -1);
  return trimmed.split("|").map((cell) => cell.trim());
}

function isSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.includes("-") && /^[\s|:-]+$/.test(trimmed);
}

function isNumericCell(val: string): boolean {
  if (!val) return false;
  return /^[-+]?[\d.,]+%?$/.test(val.trim());
}

function parseQuestionContent(raw: string): ContentBlock[] {
  const lines = raw.split(/\r?\n/);
  const blocks: ContentBlock[] = [];
  let textBuffer: string[] = [];
  let i = 0;

  const flushText = () => {
    while (textBuffer.length > 0 && textBuffer[0].trim() === "") {
      textBuffer.shift();
    }
    while (
      textBuffer.length > 0 &&
      textBuffer[textBuffer.length - 1].trim() === ""
    ) {
      textBuffer.pop();
    }
    if (textBuffer.length > 0) {
      blocks.push({ type: "text", content: textBuffer.join("\n") });
    }
    textBuffer = [];
  };

  while (i < lines.length) {
    if (lines[i].includes("|")) {
      const candidateLines: string[] = [];
      let j = i;
      while (j < lines.length && lines[j].includes("|")) {
        candidateLines.push(lines[j]);
        j++;
      }

      const dataLines = candidateLines.filter((l) => !isSeparatorLine(l));
      if (dataLines.length >= 2) {
        flushText();
        const parsedRows = dataLines.map(parseTableLine);
        const colCount = Math.max(...parsedRows.map((r) => r.length));
        const normalized = parsedRows.map((r) => {
          const copy = [...r];
          while (copy.length < colCount) copy.push("");
          return copy;
        });

        blocks.push({
          type: "table",
          headers: normalized[0],
          rows: normalized.slice(1),
        });
        i = j;
        continue;
      }
    }

    textBuffer.push(lines[i]);
    i++;
  }

  flushText();
  return blocks;
}

export function QuestionTextRenderer({
  text,
  className,
}: QuestionTextRendererProps) {
  const blocks = React.useMemo(() => parseQuestionContent(text || ""), [text]);

  if (blocks.length === 1 && blocks[0].type === "text") {
    return (
      <div className={cn("whitespace-pre-line", className)}>
        {blocks[0].content}
      </div>
    );
  }

  return (
    <div className={cn("space-y-3", className)}>
      {blocks.map((block, idx) => {
        if (block.type === "text") {
          return (
            <div key={idx} className="whitespace-pre-line">
              {block.content}
            </div>
          );
        }

        const numericCols = block.headers.map(
          (_, colIdx) =>
            block.rows.length > 0 &&
            block.rows.every((row) => isNumericCell(row[colIdx]))
        );

        return (
          <div
            key={idx}
            className="my-2 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-2xs"
          >
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead className="border-b border-slate-200 bg-slate-100 text-slate-900">
                <tr>
                  {block.headers.map((header, hIdx) => (
                    <th
                      key={hIdx}
                      className={cn(
                        "px-3.5 py-2.5 font-bold whitespace-nowrap",
                        numericCols[hIdx] && "text-right tabular-nums"
                      )}
                    >
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-700">
                {block.rows.map((row, rIdx) => {
                  const firstCell = (row[0] || "").trim().toLowerCase();
                  const isSummaryRow =
                    firstCell === "jumlah" ||
                    firstCell === "total" ||
                    firstCell.startsWith("jumlah ") ||
                    firstCell.startsWith("total ");

                  return (
                    <tr
                      key={rIdx}
                      className={cn(
                        "transition-colors hover:bg-slate-50/70",
                        isSummaryRow && "bg-slate-50 font-bold text-slate-900"
                      )}
                    >
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className={cn(
                            "px-3.5 py-2",
                            numericCols[cIdx] &&
                              "text-right tabular-nums whitespace-nowrap"
                          )}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}
