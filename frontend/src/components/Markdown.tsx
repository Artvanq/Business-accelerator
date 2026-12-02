import React from 'react';

function renderInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRe = /(\*\*[^*]+\*\*|`[^`]+`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|https?:\/\/[^\s)<>]+)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const raw = match[0];
    if (raw.startsWith('**') && raw.endsWith('**')) {
      nodes.push(
        <strong key={key++} className="font-semibold text-zinc-950 dark:text-white">
          {raw.slice(2, -2)}
        </strong>
      );
    } else if (raw.startsWith('`') && raw.endsWith('`')) {
      nodes.push(
        <code
          key={key++}
          className="px-1.5 py-0.5 rounded bg-zinc-200/80 dark:bg-white/[0.08] font-mono text-[12px] text-emerald-700 dark:text-emerald-300"
        >
          {raw.slice(1, -1)}
        </code>
      );
    } else if (match[2] && match[3]) {
      nodes.push(
        <a
          key={key++}
          href={match[3]}
          target="_blank"
          rel="noreferrer"
          className="text-emerald-600 dark:text-emerald-400 underline underline-offset-2 hover:opacity-80 break-all"
        >
          {match[2]}
        </a>
      );
    } else {
      const cleanUrl = raw.replace(/[.,;:!?]+$/, '');
      const trailing = raw.slice(cleanUrl.length);
      nodes.push(
        <a
          key={key++}
          href={cleanUrl}
          target="_blank"
          rel="noreferrer"
          className="text-emerald-600 dark:text-emerald-400 underline underline-offset-2 hover:opacity-80 break-all"
        >
          {cleanUrl}
        </a>
      );
      if (trailing) nodes.push(trailing);
    }
    lastIndex = match.index + raw.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

export function Markdown({ text }: { text: string }) {
  const parts = String(text || '').split(/(```[\s\S]*?```)/g);
  const blocks: React.ReactNode[] = [];
  let key = 0;

  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith('```') && part.endsWith('```')) {
      const inner = part.slice(3, -3).replace(/^[a-zA-Z0-9_-]*\n/, '');
      blocks.push(
        <pre
          key={key++}
          className="my-2 rounded-lg bg-zinc-950 text-zinc-200 p-3 text-xs font-mono overflow-x-auto leading-relaxed"
        >
          <code>{inner.trimEnd()}</code>
        </pre>
      );
      continue;
    }

    const lines = part.split('\n');
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        i++;
        continue;
      }

      const heading = trimmed.match(/^(#{1,3})\s+(.+)$/);
      if (heading) {
        const level = heading[1].length;
        const cls =
          level === 1
            ? 'text-[15px] font-bold mt-3 mb-1.5 text-zinc-950 dark:text-white'
            : level === 2
              ? 'text-[14px] font-semibold mt-3 mb-1 text-zinc-950 dark:text-white'
              : 'text-[13px] font-semibold mt-2.5 mb-1 text-zinc-900 dark:text-zinc-100';
        blocks.push(
          <div key={key++} className={cls}>
            {renderInline(heading[2])}
          </div>
        );
        i++;
        continue;
      }

      if (/^[-*•]\s+/.test(trimmed)) {
        const items: string[] = [];
        while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
          i++;
        }
        blocks.push(
          <ul key={key++} className="my-1.5 space-y-1 pl-4 list-disc marker:text-emerald-500">
            {items.map((item, idx) => (
              <li key={idx}>{renderInline(item)}</li>
            ))}
          </ul>
        );
        continue;
      }

      if (/^\d+[.)]\s+/.test(trimmed)) {
        const items: string[] = [];
        while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^\d+[.)]\s+/, ''));
          i++;
        }
        blocks.push(
          <ol key={key++} className="my-1.5 space-y-1 pl-5 list-decimal marker:text-zinc-400">
            {items.map((item, idx) => (
              <li key={idx}>{renderInline(item)}</li>
            ))}
          </ol>
        );
        continue;
      }

      const paraLines: string[] = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^(#{1,3})\s+/.test(lines[i].trim()) &&
        !/^[-*•]\s+/.test(lines[i].trim()) &&
        !/^\d+[.)]\s+/.test(lines[i].trim())
      ) {
        paraLines.push(lines[i]);
        i++;
      }
      blocks.push(
        <p key={key++} className="my-1.5 first:mt-0 last:mb-0">
          {paraLines.map((pl, idx) => (
            <React.Fragment key={idx}>
              {idx > 0 && <br />}
              {renderInline(pl)}
            </React.Fragment>
          ))}
        </p>
      );
    }
  }

  return <div className="space-y-0.5 break-words">{blocks}</div>;
}
