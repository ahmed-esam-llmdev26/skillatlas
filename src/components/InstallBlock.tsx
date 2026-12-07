'use client';
import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

export function InstallBlock({ command }: { command: string }) {
    const [copied, setCopied] = useState(false);

    async function copy() {
        try {
            await navigator.clipboard.writeText(command);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        } catch {
            setCopied(false);
        }
    }

    return (
        <div className="flex items-stretch gap-2">
            <code className="mono flex-1 overflow-x-auto rounded-lg border border-line bg-surface-2 px-3 py-3 text-[13px] leading-6">
                {command}
            </code>
            <button
                type="button"
                onClick={copy}
                className="flex min-h-[44px] shrink-0 items-center gap-2 rounded-lg border border-line px-3 text-[13px] text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink"
                aria-label={copied ? 'Copied' : 'Copy install command'}
            >
                {copied ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
                {copied ? 'Copied' : 'Copy'}
            </button>
        </div>
    );
}
