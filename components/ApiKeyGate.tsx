
import React from 'react';

interface ApiKeyGateProps {
  onSuccess: () => void;
}

export const ApiKeyGate: React.FC<ApiKeyGateProps> = ({ onSuccess }) => {
  const handleSelectKey = async () => {
    try {
      // @ts-ignore
      await window.aistudio.openSelectKey();
      onSuccess();
    } catch (error) {
      console.error("Failed to select key:", error);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="max-w-md w-full glass rounded-2xl p-8 text-center space-y-6">
        <div className="w-16 h-16 bg-indigo-500/20 text-indigo-400 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold font-heading">Pro Access Required</h2>
        <p className="text-zinc-400">
          To generate high-quality 2K/4K thumbnails using Gemini 3 Pro, you need to select a billing-enabled API key.
        </p>
        <div className="p-4 bg-zinc-900/50 rounded-lg text-sm text-left text-zinc-300 border border-zinc-800">
          <p className="font-semibold mb-2">Instructions:</p>
          <ul className="list-disc list-inside space-y-1">
            <li>Ensure you have a paid project in GCP</li>
            <li>Enable Billing at <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noreferrer" className="text-indigo-400 hover:underline">ai.google.dev/billing</a></li>
            <li>Click the button below to select your key</li>
          </ul>
        </div>
        <button
          onClick={handleSelectKey}
          className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl transition-all shadow-lg shadow-indigo-500/20"
        >
          Select Pro API Key
        </button>
      </div>
    </div>
  );
};
