"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { Highlight, Prism, themes } from "prism-react-renderer";
import remarkGfm from "remark-gfm";

import { copyText } from "@/lib/client-api";

function CodeBlock({ code, language }: { code: string; language: string }) {
  const [copied, setCopied] = useState(false);
  const cleanCode = code.replace(/\n$/, "");

  async function copyCode() {
    await copyText(cleanCode);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <div className="code-block">
      <div className="code-block-header">
        <span>{language || "code"}</span>
        <button type="button" className="btn-ghost h-7 px-2 text-[#b8c4cf] hover:bg-[#243041] hover:text-white" onClick={copyCode}>
          {copied ? <Check size={13} /> : <Copy size={13} />}
          {copied ? "Tersalin" : "Copy"}
        </button>
      </div>
      <Highlight theme={themes.oneDark} code={cleanCode} language={Prism.languages[language] ? language : "text"}>
        {({ className, style, tokens, getLineProps, getTokenProps }) => (
          <pre className={className} style={{ ...style, background: "transparent" }}>
            {tokens.map((line, index) => (
              <div key={index} {...getLineProps({ line })}>
                {line.map((token, tokenIndex) => (
                  <span key={tokenIndex} {...getTokenProps({ token })} />
                ))}
              </div>
            ))}
          </pre>
        )}
      </Highlight>
    </div>
  );
}

export function Markdown({ content }: { content: string }) {
  return (
    <div className="markdown-body">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        components={{
          a: ({ node: _node, children, ...props }) => (
            <a {...props} target="_blank" rel="noreferrer noopener">
              {children}
            </a>
          ),
          pre: ({ children }) => <>{children}</>,
          code: ({ node: _node, className, children, ...props }) => {
            const raw = String(children);
            const value = raw.replace(/\n$/, "");
            const match = /language-([\w-]+)/.exec(className ?? "");
            const isBlock = Boolean(match) || raw.includes("\n");
            if (isBlock) return <CodeBlock code={value} language={match?.[1] ?? "text"} />;
            return <code className={className} {...props}>{value}</code>;
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
