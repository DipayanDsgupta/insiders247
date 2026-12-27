import type { ReactNode } from "react";

interface RichDescriptionProps {
  content: string;
}

function renderInlineMarkdown(text: string): ReactNode[] {
  const tokenRe = /(\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^)]+\))/g;
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(
        <strong key={`b-${keyIdx++}`} className="font-semibold text-[#0f172a]">
          {token.slice(2, -2)}
        </strong>
      );
    } else {
      const linkMatch = token.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
      if (linkMatch) {
        parts.push(
          <a
            key={`a-${keyIdx++}`}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[#4f46e5] underline underline-offset-2 hover:text-[#4338ca]"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        parts.push(token);
      }
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts.length > 0 ? parts : [text];
}

function unescapeMarkdownPunctuation(text: string): string {
  return text.replace(/\\([\\`*_{}[\]()#+\-.!>~|&])/g, "$1");
}

function cleanHeadingTitle(raw: string): string {
  return unescapeMarkdownPunctuation(raw)
    .replace(/^\*{1,2}(.+?)\*{1,2}$/, "$1")
    .replace(/^__(.+?)__$/, "$1")
    .replace(/^\d+[.)]\s+/, "")
    .replace(/:$/, "")
    .trim();
}

export function RichDescription({ content }: RichDescriptionProps) {
  const rawLines = content.split(/\r?\n/).map((raw) => unescapeMarkdownPunctuation(raw).trim());

  // Trim leading/trailing blank lines or dividers and collapse consecutive blank lines
  const compactLines: string[] = [];
  for (const line of rawLines) {
    const isBlank = !line || /^(?:-{3,}|\*{3,}|_{3,})$/.test(line);
    if (isBlank) {
      if (compactLines.length > 0 && compactLines[compactLines.length - 1] !== "") {
        compactLines.push("");
      }
    } else {
      compactLines.push(line);
    }
  }
  while (compactLines.length > 0 && compactLines[compactLines.length - 1] === "") {
    compactLines.pop();
  }

  return (
    <div className="space-y-2 text-[14.5px] leading-[1.6] text-[#2f3337] break-words">
      {compactLines.map((line, index) => {
        if (!line) {
          return <div key={index} className="h-0.5" />;
        }

        const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
        if (headingMatch?.[2]) {
          const title = cleanHeadingTitle(headingMatch[2]);
          if (!title) return null;
          return (
            <h3
              key={index}
              className="mt-3.5 border-b border-[#e2e8f0] pb-1 text-[15px] font-bold tracking-tight text-[#0f172a] first:mt-0"
            >
              {title}
            </h3>
          );
        }

        if (/^(?:[-*•●◦])\s+/.test(line)) {
          const itemText = line.replace(/^(?:[-*•●◦])\s+/, "");
          return (
            <div key={index} className="flex items-start gap-2.5 pl-1">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#4f46e5]" />
              <span className="flex-1 min-w-0">{renderInlineMarkdown(itemText)}</span>
            </div>
          );
        }

        return <p key={index}>{renderInlineMarkdown(line)}</p>;
      })}
    </div>
  );
}
