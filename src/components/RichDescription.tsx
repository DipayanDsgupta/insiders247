interface RichDescriptionProps {
  content: string;
}

export function RichDescription({ content }: RichDescriptionProps) {
  const lines = content.split(/\r?\n/);

  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-[#333333]">
      {lines.map((rawLine, index) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={index} className="h-1" />;
        }

        if (line.startsWith("### ")) {
          return (
            <h3
              key={index}
              className="pt-2 text-base font-semibold text-[#191919]"
            >
              {line.slice(4)}
            </h3>
          );
        }

        if (line.startsWith("## ")) {
          return (
            <h2
              key={index}
              className="pt-2 text-lg font-bold text-[#191919]"
            >
              {line.slice(3)}
            </h2>
          );
        }

        if (line.startsWith("- ") || line.startsWith("* ")) {
          return (
            <div key={index} className="flex items-start gap-2.5 pl-1">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0a66c2]" />
              <span>{line.slice(2)}</span>
            </div>
          );
        }

        return <p key={index}>{line}</p>;
      })}
    </div>
  );
}
