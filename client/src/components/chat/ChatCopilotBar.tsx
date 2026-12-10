import React, { useState } from 'react';
import { Sparkles, Loader2, X } from 'lucide-react';
import { aiAPI } from '@/services/api';

interface ChatCopilotBarProps {
  conversationId: string | null | undefined;
  onSelectReply: (text: string) => void;
}

export const ChatCopilotBar: React.FC<ChatCopilotBarProps> = ({
  conversationId,
  onSelectReply,
}) => {
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [summary, setSummary] = useState('');
  const [replies, setReplies] = useState<string[]>([]);

  if (!conversationId) return null;

  const handleFetchCopilot = async () => {
    if (open && replies.length > 0) {
      setOpen(false);
      return;
    }
    setOpen(true);
    setLoading(true);
    try {
      const res = await aiAPI.chatCopilot({ conversationId });
      setSummary(res.data?.summary || '');
      setReplies(res.data?.suggestedReplies || []);
    } catch (err) {
      console.error('Chat copilot failed:', err);
      setSummary('');
      setReplies([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mb-2">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleFetchCopilot}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-plasma/10 hover:bg-plasma/20 text-plasma border border-plasma/25 text-xs font-bold transition-all cursor-pointer"
        >
          {loading ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
          <span>{loading ? 'AI бодож байна...' : '✨ AI Туслах (Тойм & Хариулт)'}</span>
        </button>

        {open && (
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1"
            aria-label="Хаах"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {open && !loading && (summary || replies.length > 0) && (
        <div className="mt-2 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900/90 border border-plasma/25 space-y-2 text-xs">
          {summary && (
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
              <span className="font-bold text-plasma">Тойм:</span> {summary}
            </p>
          )}
          {replies.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {replies.map((reply, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    onSelectReply(reply);
                    setOpen(false);
                  }}
                  className="text-left px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-plasma/10 border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-100 text-[11px] font-medium transition-colors cursor-pointer"
                >
                  {reply}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
