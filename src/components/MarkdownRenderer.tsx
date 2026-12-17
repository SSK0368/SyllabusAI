import React, { useEffect, useId, useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeHighlight from 'rehype-highlight';
import mermaid from 'mermaid';
import { ArrowRight, GitBranch } from 'lucide-react';

function sanitizeMermaidChart(raw: string): string {
  const cleanedLines = raw
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trimEnd())
    .filter((line) => !line.trim().startsWith('```'));

  const sanitized = cleanedLines.map((line) => {
    const trimmed = line.trim();
    if (
      !trimmed ||
      trimmed.startsWith('flowchart') ||
      trimmed.startsWith('graph') ||
      trimmed.startsWith('sequenceDiagram') ||
      trimmed.startsWith('classDiagram') ||
      trimmed.startsWith('stateDiagram') ||
      trimmed.startsWith('subgraph') ||
      trimmed === 'end' ||
      trimmed.startsWith('style ') ||
      trimmed.startsWith('classDef ') ||
      trimmed.startsWith('%%')
    ) {
      return line;
    }

    // Wrap unquoted bracket labels like A[Some (text) here] -> A["Some (text) here"]
    let next = line.replace(/(\b[A-Za-z0-9_]+)\[([^\]"]+)\]/g, (_m, id, label) => {
      const safe = String(label).replace(/"/g, "'").trim();
      return `${id}["${safe}"]`;
    });

    // Wrap unquoted diamond labels like B{Check x > 0?} -> B{"Check x > 0?"}
    next = next.replace(/(\b[A-Za-z0-9_]+)\{([^\}"]+)\}/g, (_m, id, label) => {
      const safe = String(label).replace(/"/g, "'").trim();
      return `${id}{"${safe}"}`;
    });

    // Clean edge labels |some text| -> |"some text"| if unquoted and has special chars
    next = next.replace(/\|([^|"]+)\|/g, (_m, label) => {
      const safe = String(label).replace(/"/g, "'").trim();
      return `|"${safe}"|`;
    });

    return next;
  });

  return sanitized.join('\n').trim();
}

interface ParsedFlowStep {
  from: string;
  edge?: string;
  to?: string;
}

function extractReadableFlowSteps(raw: string): ParsedFlowStep[] {
  const labelMap = new Map<string, string>();
  const lines = raw.split('\n').map((l) => l.trim()).filter(Boolean);

  // Collect node labels first: ID["Label"] or ID[Label] or ID{"Label"}
  for (const line of lines) {
    const matches = line.matchAll(/([A-Za-z0-9_]+)\s*[\[\{\(]+"?([^\]\}\)"\n]+)"?[\]\}\)]+/g);
    for (const m of matches) {
      const id = m[1];
      const lbl = m[2].replace(/^"+|"+$/g, '').trim();
      if (id && lbl && !labelMap.has(id)) {
        labelMap.set(id, lbl);
      }
    }
  }

  const resolveLabel = (token: string) => {
    const cleanId = token.replace(/[\[\{\(].*$/, '').trim();
    const inlineMatch = token.match(/[\[\{\(]+"?([^\]\}\)"\n]+)"?[\]\}\)]+/);
    if (inlineMatch?.[1]) {
      return inlineMatch[1].replace(/^"+|"+$/g, '').trim();
    }
    return labelMap.get(cleanId) ?? cleanId;
  };

  const steps: ParsedFlowStep[] = [];
  for (const line of lines) {
    if (/^(flowchart|graph|sequenceDiagram|classDiagram|subgraph|end|%%)/i.test(line)) {
      continue;
    }
    const arrowMatch = line.match(/^(.+?)\s*(?:--+>|==+>|-.->|->)\s*(?:\|"?([^"|]+)"?\|\s*)?(.+)$/);
    if (arrowMatch) {
      const from = resolveLabel(arrowMatch[1]);
      const edge = arrowMatch[2]?.trim();
      const to = resolveLabel(arrowMatch[3]);
      if (from && to) {
        steps.push({ from, edge, to });
      }
    }
  }

  return steps.slice(0, 10);
}

interface MermaidBlockProps {
  chart: string;
  theme: 'light' | 'dark';
}

function cleanupMermaidTempNodes(renderId?: string) {
  if (renderId) {
    document.getElementById(`d${renderId}`)?.remove();
    document.getElementById(renderId)?.remove();
  }
  document.querySelectorAll('body > [id^="d"]').forEach((el) => {
    const text = el.textContent ?? '';
    if (text.includes('Syntax error') || el.querySelector('svg[aria-roledescription="error"]')) {
      el.remove();
    }
  });
}

const MermaidBlock: React.FC<MermaidBlockProps> = ({ chart, theme }) => {
  const uid = useId().replace(/[^a-zA-Z0-9_]/g, '_');
  const [svg, setSvg] = useState<string | null>(null);
  const [renderFailed, setRenderFailed] = useState(false);

  const sanitizedChart = useMemo(() => sanitizeMermaidChart(chart), [chart]);
  const fallbackSteps = useMemo(() => extractReadableFlowSteps(chart), [chart]);

  useEffect(() => {
    let active = true;
    let currentRenderId: string | undefined;

    const render = async () => {
      const nonEmptyLines = sanitizedChart.split('\n').filter((l) => l.trim().length > 0);
      if (!sanitizedChart || nonEmptyLines.length < 2) {
        if (active) {
          setSvg(null);
          setRenderFailed(true);
        }
        return;
      }

      try {
        mermaid.initialize({
          startOnLoad: false,
          suppressErrorRendering: true,
          securityLevel: 'loose',
          theme: theme === 'dark' ? 'dark' : 'default',
        });

        const parsed = await mermaid.parse(sanitizedChart, { suppressErrors: true });
        if (!parsed) {
          if (active) {
            setSvg(null);
            setRenderFailed(true);
          }
          return;
        }

        currentRenderId = `m_${uid}_${Date.now()}`;
        const { svg: renderedSvg } = await mermaid.render(currentRenderId, sanitizedChart);

        if (active) {
          setSvg(renderedSvg);
          setRenderFailed(false);
        }
      } catch {
        if (active) {
          setSvg(null);
          setRenderFailed(true);
        }
      } finally {
        cleanupMermaidTempNodes(currentRenderId);
      }
    };

    const timer = setTimeout(render, 160);
    return () => {
      active = false;
      clearTimeout(timer);
      cleanupMermaidTempNodes(currentRenderId);
    };
  }, [sanitizedChart, theme, uid]);

  if (svg && !renderFailed) {
    return (
      <div
        className="my-4 flex justify-center overflow-x-auto rounded-xl border border-slate-300/75 bg-[#f5f6f9] p-4 dark:border-slate-800 dark:bg-slate-950"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
    );
  }

  // Graceful Visual Flow Summary fallback card (never raw Mermaid syntax errors)
  return (
    <div className="my-4 rounded-xl border border-slate-300/75 bg-[#e6e9f1]/85 p-4 dark:border-slate-800 dark:bg-slate-900/70">
      <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 mb-3">
        <GitBranch className="h-4 w-4" />
        <span>Visual Concept Flow</span>
      </div>

      {fallbackSteps.length > 0 ? (
        <div className="space-y-2">
          {fallbackSteps.map((step, idx) => (
            <div
              key={idx}
              className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-300/75 bg-[#f5f6f9] px-3 py-2 text-xs text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200"
            >
              <span className="font-semibold">{step.from}</span>
              <ArrowRight className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
              {step.edge && (
                <>
                  <span className="text-slate-500 italic dark:text-slate-400">
                    ({step.edge})
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                </>
              )}
              <span className="font-medium text-teal-700 dark:text-teal-300">{step.to}</span>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          {chart
            .replace(/flowchart\s+\w+|graph\s+\w+/gi, '')
            .replace(/[\[\]\{\}"]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim() || 'Visual diagram summary loading...'}
        </p>
      )}
    </div>
  );
};

interface MarkdownRendererProps {
  content: string;
  theme: 'light' | 'dark';
}

function isMermaidPreNode(node: unknown, children: React.ReactNode): boolean {
  const hastNode = node as {
    children?: Array<{ properties?: { className?: unknown } }>;
  } | undefined;
  const firstHastChild = hastNode?.children?.[0];
  const hastClasses = firstHastChild?.properties?.className;
  if (Array.isArray(hastClasses) && hastClasses.some((c) => String(c).includes('language-mermaid'))) {
    return true;
  }
  if (typeof hastClasses === 'string' && hastClasses.includes('language-mermaid')) {
    return true;
  }

  const firstReactChild = Array.isArray(children) ? children[0] : children;
  if (React.isValidElement(firstReactChild)) {
    const props = firstReactChild.props as { className?: unknown } | null;
    if (typeof props?.className === 'string' && props.className.includes('language-mermaid')) {
      return true;
    }
  }
  return false;
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content, theme }) => {
  return (
    <div className="syllabus-prose text-slate-800 dark:text-slate-200">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex, rehypeHighlight]}
        components={{
          pre({ node, children, ...props }) {
            if (isMermaidPreNode(node, children)) {
              return <>{children}</>;
            }
            return <pre {...props}>{children}</pre>;
          },
          code({ className, children, ...props }) {
            const match = /language-(\w+)/.exec(className || '');
            const lang = match?.[1];
            const rawCode = String(children).replace(/\n$/, '');

            if (lang === 'mermaid') {
              return <MermaidBlock chart={rawCode} theme={theme} />;
            }

            return (
              <code className={className} {...props}>
                {children}
              </code>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};
