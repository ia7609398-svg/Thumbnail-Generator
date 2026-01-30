
import React, { useState, useEffect, useRef } from 'react';
import { StylePreset, AspectRatio, OverlayText, ImageSize, AppTab } from './types';
import { ASPECT_RATIOS, IMAGE_SIZES, FONT_FAMILIES, LOADING_MESSAGES } from './constants';
import { GeminiService } from './services/geminiService';
import { Canvas } from './components/Canvas';
import { ApiKeyGate } from './components/ApiKeyGate';
import { GoogleGenAI, Modality, LiveServerMessage } from '@google/genai';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AppTab>('studio');
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState<string>(StylePreset.GAMING);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [imgSize, setImgSize] = useState<ImageSize>('1K');
  const [isGenerating, setIsGenerating] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState(LOADING_MESSAGES[0]);
  const [showKeyGate, setShowKeyGate] = useState(false);
  const [isPro, setIsPro] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [overlays, setOverlays] = useState<OverlayText[]>([]);
  const [selectedOverlayId, setSelectedOverlayId] = useState<string | null>(null);

  // Vision State
  const [visionFile, setVisionFile] = useState<{data: string, type: string} | null>(null);
  const [analysisResult, setAnalysisResult] = useState('');

  // Chat State
  const [chatMessages, setChatMessages] = useState<{role: 'user'|'bot', text: string, sources?: any[]}[]>([]);
  const [chatInput, setChatInput] = useState('');

  // Motion State
  const [generatedVideo, setGeneratedVideo] = useState<string | null>(null);

  // Live State
  const [isLiveActive, setIsLiveActive] = useState(false);
  const [transcription, setTranscription] = useState<string[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const liveSessionRef = useRef<any>(null);

  useEffect(() => {
    let interval: any;
    if (isGenerating) {
      interval = setInterval(() => {
        setLoadingMsg(LOADING_MESSAGES[Math.floor(Math.random() * LOADING_MESSAGES.length)]);
      }, 3000);
    }
    return () => clearInterval(interval);
  }, [isGenerating]);

  useEffect(() => {
    const checkPro = async () => {
      // @ts-ignore
      if (window.aistudio?.hasSelectedApiKey) {
        // @ts-ignore
        setIsPro(await window.aistudio.hasSelectedApiKey());
      }
    };
    checkPro();
  }, []);

  const handleGenerate = async (editMode: boolean = false) => {
    if (!prompt && !editMode) return;
    setIsGenerating(true);
    try {
      const url = await GeminiService.generateThumbnailBackground({
        prompt: editMode ? "Modify background" : prompt,
        style,
        aspectRatio,
        highQuality: isPro,
        imageSize: imgSize,
        baseImage: editMode ? (imageUrl || undefined) : undefined,
        editPrompt: editMode ? prompt : undefined
      });
      setImageUrl(url);
    } catch (error: any) {
      if (error.message?.includes("404") || error.message?.includes("not found")) setShowKeyGate(true);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleVisionUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => setVisionFile({ data: ev.target?.result as string, type: file.type });
      reader.readAsDataURL(file);
    }
  };

  const runAnalysis = async () => {
    if (!visionFile) return;
    setIsGenerating(true);
    try {
      const res = await GeminiService.analyzeMedia(visionFile.data, visionFile.type, prompt || "Analyze this media in detail.");
      setAnalysisResult(res);
    } finally { setIsGenerating(false); }
  };

  const sendChatMessage = async () => {
    if (!chatInput) return;
    const userMsg = chatInput;
    setChatInput('');
    setChatMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    const { text, sources } = await GeminiService.chatWithGrounding(userMsg, userMsg.toLowerCase().includes('near') || userMsg.toLowerCase().includes('location'));
    setChatMessages(prev => [...prev, { role: 'bot', text, sources }]);
  };

  const generateMotion = async () => {
    if (!imageUrl) return;
    setIsGenerating(true);
    try {
      const video = await GeminiService.generateVideo(imageUrl, aspectRatio.includes('9:16') ? '9:16' : '16:9', prompt);
      setGeneratedVideo(video);
    } finally { setIsGenerating(false); }
  };

  // Live API Helper Functions
  function decode(base64: string) {
    const binaryString = atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);
    return bytes;
  }
  async function decodeAudioData(data: Uint8Array, ctx: AudioContext, sampleRate: number, numChannels: number) {
    const dataInt16 = new Int16Array(data.buffer);
    const frameCount = dataInt16.length / numChannels;
    const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
    for (let channel = 0; channel < numChannels; channel++) {
      const channelData = buffer.getChannelData(channel);
      for (let i = 0; i < frameCount; i++) channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
    return buffer;
  }
  function encode(bytes: Uint8Array) {
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }

  const startLiveMode = async () => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    let nextStartTime = 0;
    const outCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    const inCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
    audioContextRef.current = outCtx;

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    
    const sessionPromise = ai.live.connect({
      model: 'gemini-2.5-flash-native-audio-preview-12-2025',
      callbacks: {
        onopen: () => {
          setIsLiveActive(true);
          const source = inCtx.createMediaStreamSource(stream);
          const processor = inCtx.createScriptProcessor(4096, 1, 1);
          processor.onaudioprocess = (e) => {
            const input = e.inputBuffer.getChannelData(0);
            const int16 = new Int16Array(input.length);
            for (let i = 0; i < input.length; i++) int16[i] = input[i] * 32768;
            sessionPromise.then(s => s.sendRealtimeInput({ media: { data: encode(new Uint8Array(int16.buffer)), mimeType: 'audio/pcm;rate=16000' } }));
          };
          source.connect(processor);
          processor.connect(inCtx.destination);
        },
        onmessage: async (msg: LiveServerMessage) => {
          const audioBase64 = msg.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
          if (audioBase64) {
            nextStartTime = Math.max(nextStartTime, outCtx.currentTime);
            const buffer = await decodeAudioData(decode(audioBase64), outCtx, 24000, 1);
            const source = outCtx.createBufferSource();
            source.buffer = buffer;
            source.connect(outCtx.destination);
            source.start(nextStartTime);
            nextStartTime += buffer.duration;
          }
          if (msg.serverContent?.outputTranscription) setTranscription(p => [...p, "Bot: " + msg.serverContent!.outputTranscription!.text]);
          if (msg.serverContent?.inputTranscription) setTranscription(p => [...p, "You: " + msg.serverContent!.inputTranscription!.text]);
        },
        onclose: () => setIsLiveActive(false),
        onerror: (e) => console.error("Live Error", e)
      },
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } } },
        outputAudioTranscription: {},
        inputAudioTranscription: {}
      }
    });
    liveSessionRef.current = sessionPromise;
  };

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col">
      {showKeyGate && <ApiKeyGate onSuccess={() => { setShowKeyGate(false); setIsPro(true); }} />}

      <header className="border-b border-zinc-900 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-40 px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <span className="text-white font-bold">L</span>
            </div>
            <h1 className="text-xl font-bold font-heading">Lumina</h1>
          </div>
          <nav className="hidden md:flex items-center gap-1">
            {(['studio', 'vision', 'motion', 'live', 'chat'] as AppTab[]).map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all capitalize ${activeTab === tab ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' : 'text-zinc-500 hover:text-zinc-300'}`}
              >
                {tab}
              </button>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-3">
           <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${isPro ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20' : 'bg-zinc-800 text-zinc-400'}`}>
              {isPro ? 'Pro Active' : 'Basic Mode'}
            </span>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        {/* Module Sidebar */}
        <aside className="w-80 border-r border-zinc-900 p-6 space-y-6 overflow-y-auto bg-zinc-950">
          {activeTab === 'studio' && (
            <div className="space-y-6">
              <h2 className="text-xs font-bold uppercase text-zinc-500 tracking-widest">Studio Engine</h2>
              <textarea 
                value={prompt} onChange={e => setPrompt(e.target.value)}
                placeholder="Describe your scene or edit..."
                className="w-full h-32 bg-zinc-900 border border-zinc-800 rounded-xl p-4 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all resize-none"
              />
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                   <label className="text-[10px] font-bold uppercase text-zinc-600">Ratio</label>
                   <select value={aspectRatio} onChange={e => setAspectRatio(e.target.value as any)} className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-2 text-xs">
                     {ASPECT_RATIOS.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                   </select>
                </div>
                {isPro && (
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase text-zinc-600">Resolution</label>
                    <select value={imgSize} onChange={e => setImgSize(e.target.value as any)} className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-2 text-xs">
                      {IMAGE_SIZES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                )}
              </div>
              <div className="flex flex-col gap-2">
                <button onClick={() => handleGenerate(false)} disabled={isGenerating} className="w-full py-4 bg-white text-black font-bold rounded-xl hover:bg-zinc-200 transition-all flex items-center justify-center gap-2">
                  {isGenerating ? "..." : "Create Background"}
                </button>
                <button onClick={() => handleGenerate(true)} disabled={isGenerating || !imageUrl} className="w-full py-3 bg-zinc-900 text-zinc-300 font-bold rounded-xl border border-zinc-800 hover:bg-zinc-800 transition-all flex items-center justify-center gap-2">
                  AI Edit Background
                </button>
              </div>
            </div>
          )}

          {activeTab === 'vision' && (
            <div className="space-y-6">
              <h2 className="text-xs font-bold uppercase text-zinc-500 tracking-widest">Vision Lab</h2>
              <div className="border-2 border-dashed border-zinc-800 rounded-2xl p-6 text-center hover:border-indigo-500 transition-all cursor-pointer relative">
                <input type="file" onChange={handleVisionUpload} className="absolute inset-0 opacity-0 cursor-pointer" accept="image/*,video/*" />
                <p className="text-xs text-zinc-500">Upload Image or Video</p>
              </div>
              <textarea value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="Ask Gemini about the file..." className="w-full h-24 bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-xs" />
              <button onClick={runAnalysis} className="w-full py-3 bg-indigo-600 text-white font-bold rounded-xl shadow-lg shadow-indigo-500/20">Analyze Media</button>
            </div>
          )}

          {activeTab === 'motion' && (
             <div className="space-y-6">
               <h2 className="text-xs font-bold uppercase text-zinc-500 tracking-widest">Motion Studio</h2>
               <p className="text-xs text-zinc-500">Animate your current canvas background using Veo 3.1 Pro.</p>
               <button onClick={generateMotion} disabled={!imageUrl || isGenerating} className="w-full py-3 bg-indigo-600 text-white font-bold rounded-xl shadow-lg shadow-indigo-500/20 disabled:bg-zinc-800">Generate 7s Clip</button>
             </div>
          )}

          {activeTab === 'live' && (
            <div className="space-y-6">
               <h2 className="text-xs font-bold uppercase text-zinc-500 tracking-widest">Live Assistant</h2>
               <button onClick={startLiveMode} disabled={isLiveActive} className="w-full py-4 bg-rose-600 text-white font-bold rounded-xl shadow-lg shadow-rose-500/20">
                 {isLiveActive ? "Session Active" : "Start Live Session"}
               </button>
               <div className="text-[10px] text-zinc-600 leading-relaxed">
                 Experience low-latency, real-time voice interaction for hands-free creative brainstorming.
               </div>
            </div>
          )}

          {activeTab === 'chat' && (
            <div className="flex flex-col h-full">
              <h2 className="text-xs font-bold uppercase text-zinc-500 tracking-widest mb-4">Knowledge Chat</h2>
              <div className="flex-1 overflow-y-auto space-y-4 mb-4 pr-2">
                {chatMessages.map((m, i) => (
                  <div key={i} className={`p-3 rounded-xl text-xs ${m.role === 'user' ? 'bg-indigo-500/10 ml-4 border border-indigo-500/10' : 'bg-zinc-900 mr-4 border border-zinc-800'}`}>
                    <div className="font-bold mb-1 uppercase opacity-40 text-[8px]">{m.role}</div>
                    <p className="leading-relaxed">{m.text}</p>
                    {m.sources && m.sources.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-zinc-800 flex flex-wrap gap-2">
                        {m.sources.map((s, si) => (
                           <a key={si} href={s.web?.uri || s.maps?.uri} target="_blank" className="text-[8px] px-2 py-0.5 bg-zinc-800 rounded hover:bg-zinc-700 transition-colors">Source {si+1}</a>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input value={chatInput} onChange={e => setChatInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && sendChatMessage()} placeholder="Ask anything..." className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs" />
                <button onClick={sendChatMessage} className="p-2 bg-indigo-600 rounded-lg">
                   <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3"/></svg>
                </button>
              </div>
            </div>
          )}
        </aside>

        {/* Workspace Display */}
        <section className="flex-1 p-8 bg-zinc-950/50 flex flex-col items-center justify-center relative">
          {isGenerating && (
            <div className="absolute inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center">
               <div className="glass p-8 rounded-3xl text-center space-y-4 max-w-sm">
                 <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto"/>
                 <p className="text-sm font-medium animate-pulse">{loadingMsg}</p>
               </div>
            </div>
          )}

          {activeTab === 'studio' && (
            <>
              <Canvas 
                imageUrl={imageUrl} aspectRatio={aspectRatio} overlays={overlays}
                onUpdateOverlay={(id, u) => setOverlays(p => p.map(o => o.id === id ? {...o, ...u} : o))}
                selectedId={selectedOverlayId} onSelect={setSelectedOverlayId}
              />
              <button onClick={() => setOverlays(p => [...p, { id: crypto.randomUUID(), text: 'NEW TEXT', fontSize: 60, color: '#ffffff', fontFamily: 'Impact', x: 50, y: 50, fontWeight: '800', shadow: true }])} className="px-6 py-3 bg-zinc-900 rounded-xl border border-zinc-800 hover:border-indigo-500 transition-all text-sm font-bold flex items-center gap-2">
                 <svg className="w-4 h-4 text-indigo-500" fill="currentColor" viewBox="0 0 20 20"><path d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z"/></svg>
                 Add Text Layer
              </button>
            </>
          )}

          {activeTab === 'vision' && (
             <div className="w-full max-w-2xl bg-zinc-900/50 border border-zinc-800 rounded-3xl p-8 space-y-6">
                {visionFile && (
                  <div className="aspect-video bg-black rounded-2xl overflow-hidden mb-6">
                    {visionFile.type.startsWith('video') ? <video src={visionFile.data} controls className="w-full h-full" /> : <img src={visionFile.data} className="w-full h-full object-contain" />}
                  </div>
                )}
                <div className="prose prose-invert max-w-none text-zinc-300 text-sm whitespace-pre-wrap leading-relaxed">
                   {analysisResult || "Result will appear here after analysis..."}
                </div>
             </div>
          )}

          {activeTab === 'motion' && (
            <div className="w-full max-w-2xl text-center">
              {generatedVideo ? (
                <video src={generatedVideo} autoPlay loop muted controls className="w-full rounded-3xl shadow-2xl border border-zinc-800" />
              ) : (
                <div className="aspect-video bg-zinc-900 border border-zinc-800 rounded-3xl flex flex-col items-center justify-center text-zinc-600 gap-4">
                  <svg className="w-12 h-12 opacity-20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"/></svg>
                  <p>Generate a studio background first, then animate it here.</p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'live' && (
             <div className="flex flex-col items-center space-y-12">
                <div className={`w-48 h-48 rounded-full bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center relative ${isLiveActive ? 'animate-pulse' : ''}`}>
                   <div className={`absolute inset-0 rounded-full border-4 border-indigo-500/20 ${isLiveActive ? 'animate-ping' : ''}`} />
                   <svg className="w-16 h-16 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"/></svg>
                </div>
                <div className="w-full max-w-md h-64 bg-zinc-900 rounded-2xl p-4 overflow-y-auto font-mono text-[10px] text-zinc-500 space-y-1">
                   {transcription.map((t, i) => <div key={i}>{t}</div>)}
                </div>
             </div>
          )}
        </section>
      </main>
    </div>
  );
};

export default App;
