import React from "react";

/**
 * Small markdown-lite renderer for lesson content and AI answers.
 * Supports: ## headings, paragraphs, "- " lists, numbered lists, code fences, tables, blockquotes,
 * **bold**, `inline code`, links. No raw HTML is rendered (safe against XSS).
 */

function inline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\((https?:\/\/[^)\s]+|\/[^)\s]*)\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith("**")) nodes.push(<strong key={`${keyPrefix}-b${i}`}>{tok.slice(2, -2)}</strong>);
    else if (tok.startsWith("`")) nodes.push(<code key={`${keyPrefix}-c${i}`}>{tok.slice(1, -1)}</code>);
    else {
      const mm = tok.match(/^\[([^\]]+)\]\((.+)\)$/);
      if (mm) {
        const href = mm[2];
        const internal = href.startsWith("/");
        nodes.push(
          <a key={`${keyPrefix}-a${i}`} href={href} className="link" {...(internal ? {} : { target: "_blank", rel: "noopener noreferrer" })}>
            {mm[1]}
          </a>,
        );
      }
    }
    last = m.index + tok.length;
    i++;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

export function Markdown({ text, className }: { text: string; className?: string }) {
  const lines = String(text ?? "").replace(/\r/g, "").split("\n");
  const out: React.ReactNode[] = [];
  let i = 0;
  let key = 0;
  const isTableRow = (s: string) => /^\s*\|.*\|\s*$/.test(s);
  const cells = (s: string) => s.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    // Code fence
    if (/^\s*```/.test(line)) {
      const buf: string[] = [];
      i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      out.push(
        <pre key={key++}>
          <code>{buf.join("\n")}</code>
        </pre>,
      );
      continue;
    }
    // Heading
    if (/^\s*#{1,4}\s+/.test(line)) {
      const textOnly = line.replace(/^\s*#{1,4}\s+/, "");
      out.push(<h2 key={key++}>{inline(textOnly, `h${key}`)}</h2>);
      i++;
      continue;
    }
    // Table
    if (isTableRow(line) && i + 1 < lines.length && /^\s*\|?\s*-{2,}/.test(lines[i + 1])) {
      const header = cells(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && isTableRow(lines[i])) rows.push(cells(lines[i++]));
      out.push(
        <div key={key++} className="mb-4 overflow-x-auto">
          <table>
            <thead>
              <tr>
                {header.map((h, hi) => (
                  <th key={hi}>{inline(h, `th${key}-${hi}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri}>
                  {r.map((c, ci) => (
                    <td key={ci}>{inline(c, `td${key}-${ri}-${ci}`)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }
    // Unordered list
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*]\s+/, ""));
      out.push(
        <ul key={key++}>
          {items.map((it, ii) => (
            <li key={ii}>{inline(it, `ul${key}-${ii}`)}</li>
          ))}
        </ul>,
      );
      continue;
    }
    // Ordered list
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length) {
        if (/^\s*\d+[.)]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+[.)]\s+/, ""));
        else if (lines[i].trim() && /^\s{2,}\S/.test(lines[i]) && items.length) items[items.length - 1] += " " + lines[i++].trim();
        else break;
      }
      out.push(
        <ol key={key++} className="mb-3 list-decimal space-y-1.5 pl-5 text-body/90">
          {items.map((it, ii) => (
            <li key={ii}>{inline(it, `ol${key}-${ii}`)}</li>
          ))}
        </ol>,
      );
      continue;
    }
    // Blockquote
    if (/^\s*>\s?/.test(line)) {
      const buf: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ""));
      out.push(<blockquote key={key++}>{inline(buf.join(" "), `bq${key}`)}</blockquote>);
      continue;
    }
    // Paragraph: gather until blank or a block start
    const buf: string[] = [line];
    i++;
    while (i < lines.length && lines[i].trim() && !/^\s*(```|#{1,4}\s|[-*]\s|\d+[.)]\s|>\s?|\|)/.test(lines[i])) buf.push(lines[i++]);
    out.push(<p key={key++}>{inline(buf.join(" "), `p${key}`)}</p>);
  }
  return <div className={className ?? "prose-lesson"}>{out}</div>;
}

export default Markdown;
