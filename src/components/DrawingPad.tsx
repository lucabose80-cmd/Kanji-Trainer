import { PointerEvent, useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, RotateCcw, Trash2 } from 'lucide-react';

interface Point {
  x: number;
  y: number;
}

interface DrawingPadProps {
  guideChar: string;
  defaultShowGuide?: boolean;
  size?: number;
  targetStrokes?: number;
}

export function DrawingPad({
  guideChar,
  defaultShowGuide = true,
  size = 240,
  targetStrokes,
}: DrawingPadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [strokes, setStrokes] = useState<Point[][]>([]);
  const currentStrokeRef = useRef<Point[] | null>(null);
  const [showGuide, setShowGuide] = useState(defaultShowGuide);

  useEffect(() => {
    setStrokes([]);
  }, [guideChar]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Clear
    ctx.clearRect(0, 0, size, size);

    // Genkouyoushi subtle crosshair guide
    ctx.save();
    ctx.strokeStyle = 'rgba(128, 120, 110, 0.25)';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(size / 2, 0);
    ctx.lineTo(size / 2, size);
    ctx.moveTo(0, size / 2);
    ctx.lineTo(size, size / 2);
    ctx.stroke();
    ctx.restore();

    // Optional faded guide character
    if (showGuide) {
      ctx.save();
      ctx.fillStyle = 'rgba(128, 120, 110, 0.16)';
      ctx.font = `500 ${Math.round(size * 0.72)}px "Noto Serif JP", "Noto Sans JP", serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(guideChar, size / 2, size / 2 + size * 0.03);
      ctx.restore();
    }

    // Ink strokes
    const inkColor =
      window.getComputedStyle(canvas).color || '#1D1B18';
    ctx.save();
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const drawPath = (pts: Point[]) => {
      if (pts.length === 0) return;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      if (pts.length === 1) {
        ctx.lineTo(pts[0].x + 0.1, pts[0].y + 0.1);
      } else {
        for (let i = 1; i < pts.length; i += 1) {
          ctx.lineTo(pts[i].x, pts[i].y);
        }
      }
      ctx.stroke();
    };

    for (const s of strokes) drawPath(s);
    if (currentStrokeRef.current) drawPath(currentStrokeRef.current);
    ctx.restore();
  }, [strokes, showGuide, guideChar, size]);

  const getPoint = (e: PointerEvent<HTMLCanvasElement>): Point => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * size,
      y: ((e.clientY - rect.top) / rect.height) * size,
    };
  };

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getPoint(e);
    currentStrokeRef.current = [pt];
    setStrokes((prev) => [...prev]);
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!currentStrokeRef.current) return;
    currentStrokeRef.current.push(getPoint(e));
    setStrokes((prev) => [...prev]);
  };

  const handlePointerUp = () => {
    if (!currentStrokeRef.current) return;
    const finished = [...currentStrokeRef.current];
    currentStrokeRef.current = null;
    setStrokes((prev) => [...prev, finished]);
  };

  return (
    <div className="drawing-pad-wrap">
      <canvas
        ref={canvasRef}
        className="drawing-canvas"
        style={{ width: size, height: size }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        aria-label={`Zeichenfläche für ${guideChar}`}
      />
      <div className="pad-controls">
        <button type="button" className="btn-secondary pad-btn" onClick={() => setShowGuide((g) => !g)}>
          {showGuide ? <EyeOff size={15} /> : <Eye size={15} />}
          {showGuide ? 'Vorlage aus' : 'Vorlage an'}
        </button>
        <button
          type="button"
          className="btn-secondary pad-btn"
          disabled={strokes.length === 0}
          onClick={() => setStrokes((prev) => prev.slice(0, -1))}
        >
          <RotateCcw size={15} /> Zurück
        </button>
        <button
          type="button"
          className="btn-secondary pad-btn"
          disabled={strokes.length === 0}
          onClick={() => setStrokes([])}
        >
          <Trash2 size={15} /> Löschen
        </button>
      </div>
      <span className="muted" style={{ fontSize: '0.78rem' }}>
        {targetStrokes
          ? `${strokes.length} / ${targetStrokes} Striche gezeichnet`
          : `${strokes.length} ${strokes.length === 1 ? 'Strich' : 'Striche'} gezeichnet`}
      </span>
    </div>
  );
}
