import React, { useState } from "react";
import { Check, Copy, Download, Info } from "lucide-react";
import { cn } from "../lib/utils";
import { toast } from "../lib/api";

export interface CodeLineHint {
  line: string;
  text: string;
}

/** Lightweight Arduino/C++ token highlighter. Safe: renders text nodes only. */
function highlight(code: string): React.ReactNode[] {
  const keywords = /\b(void|int|float|long|unsigned|const|bool|boolean|char|byte|String|if|else|for|while|do|return|break|continue|switch|case|default|true|false|HIGH|LOW|INPUT|OUTPUT|INPUT_PULLUP|LED_BUILTIN|static|volatile|struct|class|new|delete|nullptr|sizeof)\b/;
  const builtins = /\b(pinMode|digitalWrite|digitalRead|analogRead|analogWrite|delay|delayMicroseconds|millis|micros|tone|noTone|attachInterrupt|detachInterrupt|map|constrain|setup|loop|Serial|Wire|SPI)\b/;
  const out: React.ReactNode[] = [];
  const lines = code.replace(/\r/g, "").split("\n");
  lines.forEach((line, li) => {
    let rest = line;
    let key = 0;
    const push = (node: React.ReactNode) => out.push(<React.Fragment key={`${li}-${key++}`}>{node}</React.Fragment>);
    while (rest.length) {
      // comment
      const ci = rest.indexOf("//");
      const si = rest.indexOf('"');
      const qi = rest.indexOf("'");
      const first = [ci, si, qi].filter((x) => x >= 0).sort((a, b) => a - b)[0];
      const seg = first === undefined ? rest : rest.slice(0, first);
      // tokenize seg
      const re = /(\b\d+(\.\d+)?\b|\b(?:void|int|float|long|unsigned|const|bool|boolean|char|byte|String|if|else|for|while|do|return|break|continue|switch|case|default|true|false|HIGH|LOW|INPUT|OUTPUT|INPUT_PULLUP|LED_BUILTIN|static|volatile|struct|class|new|sizeof)\b|\b(?:pinMode|digitalWrite|digitalRead|analogRead|analogWrite|delay|delayMicroseconds|millis|micros|tone|noTone|attachInterrupt|map|constrain|setup|loop|Serial|Wire|SPI)\b|#[a-z]+)/g;
      let last = 0;
      let m: RegExpExecArray | null;
      while ((m = re.exec(seg))) {
        if (m.index > last) push(seg.slice(last, m.index));
        const tok = m[0];
        const cls = tok.startsWith("#")
          ? "text-rose-700"
          : keywords.test(tok)
            ? "text-sky-700"
            : builtins.test(tok)
              ? "text-amber-700"
              : "text-orange-700";
        push(<span className={cls}>{tok}</span>);
        last = m.index + tok.length;
      }
      if (last < seg.length) push(seg.slice(last));
      if (first === undefined) break;
      if (first === ci) {
        push(<span className="text-muted">{rest.slice(ci)}</span>);
        break;
      }
      // string literal
      const q = rest[first];
      let end = first + 1;
      while (end < rest.length && rest[end] !== q) {
        if (rest[end] === "\\") end++;
        end++;
      }
              push(<span className="text-emerald-700">{rest.slice(first, end + 1)}</span>);
      rest = rest.slice(end + 1);
    }
    if (li < lines.length - 1) out.push("\n");
  });
  return out;
}

export function CodeBlock({
  code,
  title,
  filename,
  lines,
  className,
  maxHeight,
  onDownload,
}: {
  code: string;
  title?: string;
  filename?: string;
  lines?: CodeLineHint[];
  className?: string;
  maxHeight?: number;
  onDownload?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [activeLine, setActiveLine] = useState<number | null>(null);
  const codeLines = code.replace(/\r/g, "").split("\n");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success("Code copied to clipboard");
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Could not copy. Select the code and copy it manually.");
    }
  };

  const download = () => {
    if (onDownload) return onDownload();
    const blob = new Blob([code], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename || `${(title || "sketch").toLowerCase().replace(/[^a-z0-9]+/g, "_")}.ino`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const active = activeLine !== null ? codeLines[activeLine]?.trim() : null;
  const hint = lines?.find((l) => active && l.line.trim() === active && (l.line.trim().length > 3 || l.line.trim() === active));

  return (
    <div className={cn("overflow-hidden rounded-2xl border border-line bg-raised", className)}>
      <div className="flex items-center justify-between gap-2 border-b border-line bg-black/5 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
          </span>
          <span className="ml-1 truncate font-mono text-xs text-muted">{filename || title || "sketch.ino"}</span>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={copy} className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-muted transition hover:bg-black/10 hover:text-body">
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy"}
          </button>
          <button onClick={download} className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-muted transition hover:bg-black/10 hover:text-body" title="Download .ino file">
            <Download className="h-3.5 w-3.5" /> .ino
          </button>
        </div>
      </div>
      <div className="overflow-auto" style={maxHeight ? { maxHeight } : undefined}>
        <pre className="min-w-full p-0 font-mono text-[12.5px] leading-6 text-body">
          {codeLines.map((line, i) => {
            const hintRow = lines?.find((l) => l.line.trim() === line.trim() && line.trim().length > 2);
            return (
              <div
                key={i}
                onClick={() => hintRow && setActiveLine(activeLine === i ? null : i)}
                className={cn("flex", hintRow && "cursor-pointer hover:bg-black/5", activeLine === i && "bg-electric-500/15")}
              >
                <span className="w-10 shrink-0 select-none pr-3 text-right text-muted">{i + 1}</span>
                <code className="whitespace-pre pr-4">{line ? highlight(line) : "\u00A0"}</code>
                {hintRow && <Info className="ml-auto mr-2 mt-1.5 h-3.5 w-3.5 shrink-0 text-electric-400/70" />}
              </div>
            );
          })}
        </pre>
      </div>
      {lines && lines.length > 0 && (
        <div className="border-t border-line bg-black/[0.03] px-3 py-2 text-xs text-muted">
          {active && hint ? (
            <span>
              <span className="mr-1.5 font-mono text-electric-300">{hint.line}</span> — {hint.text}
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-muted">
              <Info className="h-3.5 w-3.5" /> Click a highlighted line to see what it does.
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export default CodeBlock;
