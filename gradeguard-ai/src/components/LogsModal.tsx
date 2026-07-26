import React from 'react';

interface LogsModalProps {
  isOpen: boolean;
  onClose: () => void;
  logs: Array<{ timestamp: string; level: 'INFO' | 'WARN' | 'ERROR'; message: string }>;
}

export const LogsModal: React.FC<LogsModalProps> = ({ isOpen, onClose, logs }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div className="glass-panel w-full max-w-3xl rounded-2xl border border-white/10 p-6 flex flex-col space-y-4 bg-[#051424]/95 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-[#adc6ff] text-2xl">terminal</span>
            <div>
              <h2 className="font-mono-data text-base font-bold text-[#d4e4fa]">
                SYSTEM AUDIT & EVENT LOGS
              </h2>
              <p className="font-mono-data text-xs text-[#8f9096]">
                Real-time HMI Event Recorder and Diagnostic Telemetry Stream
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-[#8f9096] hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <div className="bg-[#010f1f] border border-white/10 rounded-xl p-4 font-mono-data text-xs max-h-80 overflow-y-auto space-y-2">
          {logs.map((log, index) => (
            <div key={index} className="flex items-start gap-3 border-b border-white/5 pb-1.5">
              <span className="text-[#8f9096] text-[10px] whitespace-nowrap">{log.timestamp}</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                  log.level === 'ERROR'
                    ? 'bg-[#ffb4ab]/20 text-[#ffb4ab] border border-[#ffb4ab]/40'
                    : log.level === 'WARN'
                    ? 'bg-[#f59e0b]/20 text-[#f59e0b] border border-[#f59e0b]/40'
                    : 'bg-[#0566d9]/20 text-[#adc6ff] border border-[#0566d9]/40'
                }`}
              >
                {log.level}
              </span>
              <span className="text-[#d4e4fa] leading-tight">{log.message}</span>
            </div>
          ))}
        </div>

        <div className="flex justify-between items-center pt-2 border-t border-white/10 font-mono-data text-xs">
          <span className="text-[#8f9096]">Recording at 200 Hz continuous buffer</span>
          <button
            onClick={onClose}
            className="bg-[#0566d9] text-white px-5 py-2 rounded-lg font-bold hover:bg-[#0566d9]/80 transition-all"
          >
            CLOSE
          </button>
        </div>
      </div>
    </div>
  );
};
