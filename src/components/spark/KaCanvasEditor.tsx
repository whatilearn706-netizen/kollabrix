'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Play,
  Copy,
  Check,
  Download,
  Loader2,
  Terminal,
  Sparkles,
  Maximize2,
  Minimize2,
  Eye,
  Code2,
  Smartphone,
  Monitor,
  RefreshCw,
} from 'lucide-react';

interface KaCanvasEditorProps {
  open: boolean;
  onClose: () => void;
  initialCode?: string;
  initialLang?: string;
  onSendToChat?: (prompt: string) => void;
}

// Client-side Pyodide WebAssembly runner (Zero server cost)
declare global {
  interface Window {
    loadPyodide?: any;
    pyodideInstance?: any;
  }
}

async function runPythonInBrowser(code: string): Promise<{ ok: boolean; output: string }> {
  try {
    if (!window.pyodideInstance) {
      if (!window.loadPyodide) {
        // Dynamically load Pyodide CDN once
        await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://cdn.jsdelivr.net/pyodide/v0.26.2/full/pyodide.js';
          script.async = true;
          script.onload = resolve;
          script.onerror = () => reject(new Error('Failed to load Pyodide WebAssembly from CDN.'));
          document.body.appendChild(script);
        });
      }
      window.pyodideInstance = await window.loadPyodide({
        indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.26.2/full/',
      });
    }

    const py = window.pyodideInstance;
    // Redirect stdout & stderr
    await py.runPythonAsync(`
import sys
from io import StringIO
sys.stdout = StringIO()
sys.stderr = StringIO()
`);

    await py.runPythonAsync(code);

    const stdout = await py.runPythonAsync(`sys.stdout.getvalue()`);
    const stderr = await py.runPythonAsync(`sys.stderr.getvalue()`);
    const combined = (stdout || '') + (stderr ? `\nSTDERR:\n${stderr}` : '');

    return {
      ok: !stderr,
      output: combined.trim() || '(Executed successfully with no output)',
    };
  } catch (err: any) {
    return {
      ok: false,
      output: err?.message || String(err),
    };
  }
}

export function KaCanvasEditor({
  open,
  onClose,
  initialCode = '',
  initialLang = 'python',
  onSendToChat,
}: KaCanvasEditorProps) {
  const [code, setCode] = useState(initialCode);
  const [lang, setLang] = useState(initialLang);
  const [activeTab, setActiveTab] = useState<'code' | 'preview'>('code');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [copied, setCopied] = useState(false);
  const [running, setRunning] = useState(false);
  const [executionOutput, setExecutionOutput] = useState<{ ok: boolean; text: string } | null>(null);
  const [isFullWidth, setIsFullWidth] = useState(false);
  const [previewKey, setPreviewKey] = useState(0);

  useEffect(() => {
    if (initialCode) setCode(initialCode);
    if (initialLang) {
      setLang(initialLang);
      const isUi = ['html', 'tsx', 'jsx', 'javascript', 'typescript'].includes(initialLang.toLowerCase());
      if (isUi && initialCode.includes('<')) {
        setActiveTab('preview');
      }
    }
  }, [initialCode, initialLang]);

  const normLang = lang.toLowerCase().trim();
  const isPreviewable = ['html', 'htm', 'tsx', 'jsx', 'javascript', 'typescript', 'css', 'svg'].includes(normLang) || code.includes('<');

  const previewHtml = useMemo(() => {
    // If it's a standard HTML document
    if (code.includes('<!DOCTYPE') || code.includes('<html')) {
      return code;
    }

    // Wrap component / snippet in full modern dark Tailwind canvas
    return `<!DOCTYPE html>
<html lang="en" class="dark">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <script src="https://cdn.tailwindcss.com"></script>
  <script src="https://unpkg.com/lucide@latest"></script>
  <script>
    tailwind.config = {
      darkMode: 'class',
      theme: {
        extend: {
          colors: {
            obsidian: '#030712',
          }
        }
      }
    }
  </script>
  <style>
    body {
      margin: 0;
      padding: 16px;
      background-color: #030712;
      color: #f3f4f6;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      min-height: 100vh;
    }
  </style>
</head>
<body class="selection:bg-blue-500/30">
  <div id="root">
    ${code}
  </div>
  <script>
    try {
      lucide.createIcons();
    } catch(e) {}
  </script>
</body>
</html>`;
  }, [code, previewKey]);

  if (!open) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    const extMap: Record<string, string> = {
      python: 'py',
      py: 'py',
      javascript: 'js',
      typescript: 'ts',
      tsx: 'tsx',
      jsx: 'jsx',
      cpp: 'cpp',
      c: 'c',
      java: 'java',
      sql: 'sql',
      html: 'html',
      css: 'css',
      json: 'json',
    };
    const ext = extMap[normLang] || 'txt';
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kollabrix-canvas.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRunCode = async () => {
    setRunning(true);
    setExecutionOutput(null);

    if (normLang === 'python' || normLang === 'py') {
      const res = await runPythonInBrowser(code);
      setExecutionOutput({ ok: res.ok, text: res.output });
      setRunning(false);
      return;
    }

    try {
      const res = await fetch('/api/icpc/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceCode: code,
          language: normLang === 'c++' ? 'cpp' : normLang,
          stdin: '',
        }),
      });
      const data = await res.json();
      const out = data.stdout || data.compileOutput || data.stderr || data.error || '(no output)';
      setExecutionOutput({
        ok: data.status === 'Accepted' || (Boolean(data.stdout) && !data.stderr && !data.compileOutput),
        text: out.trim(),
      });
    } catch {
      setExecutionOutput({ ok: false, text: 'Execution service currently unavailable.' });
    } finally {
      setRunning(false);
    }
  };

  const handleRefactorWithAI = () => {
    if (!onSendToChat) return;
    const prompt = `Review and refactor this ${lang} code from my Canvas:\n\`\`\`${lang}\n${code}\n\`\`\`\nOptimize for modern Lovable-grade UI, clean architecture, performance, and fix edge cases.`;
    onSendToChat(prompt);
  };

  const lines = code.split('\n');

  return (
    <div
      className={`h-full flex flex-col bg-[#050811] border-l border-white/10 transition-all duration-200 z-20 ${
        isFullWidth ? 'fixed inset-0 z-50' : 'w-full lg:w-[500px] xl:w-[600px]'
      }`}
    >
      {/* Top Canvas Bar */}
      <div className="px-4 py-3 bg-[#090D1A] border-b border-white/10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
          </div>
          <span className="text-xs font-mono font-bold text-white uppercase tracking-wider ml-1">
            CANVAS · {lang || 'CODE'}
          </span>

          {/* Mode Switcher Tabs */}
          {isPreviewable && (
            <div className="ml-2 inline-flex p-0.5 rounded-lg bg-black/50 border border-white/10 text-[11px]">
              <button
                type="button"
                onClick={() => setActiveTab('code')}
                className={`px-2.5 py-1 rounded-md font-medium transition-all flex items-center gap-1 ${
                  activeTab === 'code' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Code2 className="w-3 h-3" />
                <span>Code</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('preview')}
                className={`px-2.5 py-1 rounded-md font-medium transition-all flex items-center gap-1 ${
                  activeTab === 'preview' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Eye className="w-3 h-3" />
                <span>Live Preview</span>
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsFullWidth(!isFullWidth)}
            title={isFullWidth ? 'Collapse split-screen' : 'Expand full-width'}
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all cursor-pointer"
          >
            {isFullWidth ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close Canvas"
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Action Toolbar */}
      <div className="px-4 py-2 bg-[#060A14] border-b border-white/10 flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          {activeTab === 'code' ? (
            <button
              type="button"
              onClick={handleRunCode}
              disabled={running}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 shadow-md shadow-emerald-900/30"
            >
              {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              <span>{running ? 'Executing...' : 'Run Code'}</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPreviewDevice('desktop')}
                title="Desktop View"
                className={`p-1.5 rounded-lg border transition-all ${
                  previewDevice === 'desktop'
                    ? 'bg-blue-600/30 border-blue-500 text-blue-200'
                    : 'border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice('mobile')}
                title="Mobile View"
                className={`p-1.5 rounded-lg border transition-all ${
                  previewDevice === 'mobile'
                    ? 'bg-blue-600/30 border-blue-500 text-blue-200'
                    : 'border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPreviewKey((k) => k + 1)}
                title="Refresh Live Preview"
                className="p-1.5 rounded-lg border border-white/10 text-slate-400 hover:text-white transition-all"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {onSendToChat && (
            <button
              type="button"
              onClick={handleRefactorWithAI}
              className="px-2.5 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 text-blue-300 font-medium flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-400" />
              <span className="hidden sm:inline">Refactor with KΛ</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopy}
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-all cursor-pointer"
            title="Copy code"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-all cursor-pointer"
            title="Download file"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Editor OR Live Preview Area */}
      {activeTab === 'code' ? (
        <div className="flex-1 flex overflow-hidden relative font-mono text-xs">
          {/* Line Numbers */}
          <div className="w-10 py-3 text-right pr-2 select-none text-slate-600 bg-[#070B16] border-r border-white/5">
            {lines.map((_, i) => (
              <div key={i} className="leading-6">
                {i + 1}
              </div>
            ))}
          </div>

          {/* Code Input Area */}
          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            spellCheck={false}
            className="flex-1 p-3 bg-transparent text-cyan-200 outline-none resize-none leading-6 font-mono overflow-auto selection:bg-blue-500/30 whitespace-pre"
          />
        </div>
      ) : (
        /* Live Sandbox Iframe Viewport */
        <div className="flex-1 bg-[#030712] overflow-hidden flex items-center justify-center p-3 relative">
          <div
            className={`h-full transition-all duration-300 rounded-xl overflow-hidden shadow-2xl border border-white/10 bg-[#030712] ${
              previewDevice === 'mobile' ? 'w-[375px]' : 'w-full'
            }`}
          >
            <iframe
              key={previewKey}
              srcDoc={previewHtml}
              title="Kollabrix Canvas Live Preview"
              sandbox="allow-scripts allow-modals allow-same-origin"
              className="w-full h-full border-0 bg-[#030712]"
            />
          </div>
        </div>
      )}

      {/* Output Console Drawer (when running code) */}
      {executionOutput && activeTab === 'code' && (
        <div className="border-t border-white/10 bg-[#060913] max-h-48 flex flex-col">
          <div className="px-3 py-1.5 bg-[#090D1A] border-b border-white/5 flex items-center justify-between text-[11px] font-mono">
            <div className="flex items-center gap-1.5">
              <Terminal className="w-3 h-3 text-slate-400" />
              <span className="text-slate-300 font-bold">Execution Output</span>
              <span
                className={`px-1.5 py-0.2 rounded text-[10px] ${
                  executionOutput.ok ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                }`}
              >
                {executionOutput.ok ? 'Passed' : 'Error'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setExecutionOutput(null)}
              className="text-slate-400 hover:text-white"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
          <pre className="p-3 text-xs font-mono overflow-auto flex-1 text-slate-200 selection:bg-white/20 whitespace-pre-wrap">
            {executionOutput.text}
          </pre>
        </div>
      )}
    </div>
  );
}
