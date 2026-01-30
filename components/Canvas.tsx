
import React, { useRef, useEffect } from 'react';
import { AspectRatio, OverlayText } from '../types';

interface CanvasProps {
  imageUrl: string | null;
  aspectRatio: AspectRatio;
  overlays: OverlayText[];
  onUpdateOverlay: (id: string, updates: Partial<OverlayText>) => void;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}

export const Canvas: React.FC<CanvasProps> = ({ 
  imageUrl, 
  aspectRatio, 
  overlays, 
  onUpdateOverlay,
  selectedId,
  onSelect
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  const getAspectRatioClass = () => {
    switch(aspectRatio) {
      case '16:9': return 'aspect-video';
      case '9:16': return 'aspect-[9/16]';
      case '1:1': return 'aspect-square';
      case '4:3': return 'aspect-[4/3]';
      case '3:4': return 'aspect-[3/4]';
      default: return 'aspect-video';
    }
  };

  const handleDrag = (e: React.MouseEvent, id: string) => {
    const container = containerRef.current;
    if (!container) return;

    const startX = e.clientX;
    const startY = e.clientY;
    const overlay = overlays.find(o => o.id === id);
    if (!overlay) return;

    const initialX = overlay.x;
    const initialY = overlay.y;

    const onMouseMove = (moveEvent: MouseEvent) => {
      const deltaX = ((moveEvent.clientX - startX) / container.offsetWidth) * 100;
      const deltaY = ((moveEvent.clientY - startY) / container.offsetHeight) * 100;
      
      onUpdateOverlay(id, {
        x: Math.max(0, Math.min(100, initialX + deltaX)),
        y: Math.max(0, Math.min(100, initialY + deltaY))
      });
    };

    const onMouseUp = () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  };

  return (
    <div className="relative w-full max-w-4xl mx-auto mb-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div 
        ref={containerRef}
        className={`relative w-full overflow-hidden rounded-2xl shadow-2xl shadow-black/50 border border-zinc-800 bg-zinc-900 group ${getAspectRatioClass()}`}
        onClick={() => onSelect(null)}
      >
        {imageUrl ? (
          <img 
            src={imageUrl} 
            alt="Thumbnail Background" 
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-zinc-500 space-y-4">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 opacity-20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <p className="text-lg font-medium">Your masterpiece starts here</p>
          </div>
        )}

        {/* Overlays */}
        {overlays.map((overlay) => (
          <div
            key={overlay.id}
            style={{
              position: 'absolute',
              left: `${overlay.x}%`,
              top: `${overlay.y}%`,
              transform: 'translate(-50%, -50%)',
              color: overlay.color,
              fontSize: `${overlay.fontSize}px`,
              fontFamily: overlay.fontFamily,
              fontWeight: overlay.fontWeight,
              textShadow: overlay.shadow ? '2px 2px 8px rgba(0,0,0,0.8)' : 'none',
              cursor: 'move',
              whiteSpace: 'nowrap',
              userSelect: 'none'
            }}
            className={`px-3 py-1 border-2 transition-colors ${
              selectedId === overlay.id ? 'border-indigo-500 bg-indigo-500/10 rounded' : 'border-transparent'
            }`}
            onMouseDown={(e) => {
              e.stopPropagation();
              onSelect(overlay.id);
              handleDrag(e, overlay.id);
            }}
          >
            {overlay.text}
          </div>
        ))}

        {/* Watermark-ish badge */}
        <div className="absolute bottom-4 right-4 px-2 py-1 bg-black/40 backdrop-blur-sm rounded-md text-[10px] text-white/40 uppercase tracking-widest border border-white/10 pointer-events-none">
          Lumina AI Generated
        </div>
      </div>
    </div>
  );
};
