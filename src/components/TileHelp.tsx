import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle, X } from 'lucide-react';

export interface ExplainedTileProps {
  title: string;
  purpose: string;
  formula: string;
  activeNote?: string;
  className?: string;
  children: React.ReactNode;
  badgePosition?: 'bottom-right' | 'top-right-offset' | 'none';
}

interface TooltipCoords {
  top: number;
  left: number;
  placement: 'top' | 'bottom';
  maxWidth: number;
}

/**
 * Wraps any dashboard tile/card and displays a clean floating explanation
 * on hover (desktop) or tap on the `?` hint (mobile/touch), with an explicit
 * close (`X`) button and outside-tap dismissal.
 */
export const ExplainedTile: React.FC<ExplainedTileProps> = ({
  title,
  purpose,
  formula,
  activeNote,
  className = '',
  children,
  badgePosition = 'bottom-right',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const hoverTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const [coords, setCoords] = useState<TooltipCoords | null>(null);

  const computePosition = useCallback(() => {
    const el = containerRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const tooltipWidth = Math.min(320, window.innerWidth - 24);
    const estimatedHeight = 200;
    const safeTopMargin = 64;
    const safeBottomMargin = 20;

    const spaceAbove = rect.top - safeTopMargin;
    const spaceBelow = window.innerHeight - rect.bottom - safeBottomMargin;

    let placement: 'top' | 'bottom' = 'bottom';
    let top = safeTopMargin;

    if (spaceAbove >= estimatedHeight) {
      placement = 'top';
      top = Math.min(window.innerHeight - safeBottomMargin, rect.top - 10);
    } else if (spaceBelow >= estimatedHeight) {
      placement = 'bottom';
      top = Math.max(safeTopMargin, rect.bottom + 10);
    } else {
      // Large card filling mobile viewport: anchor comfortably inside viewport below header
      placement = 'bottom';
      top = Math.max(
        safeTopMargin,
        Math.min(window.innerHeight - estimatedHeight - safeBottomMargin, rect.top + 12)
      );
    }

    const rawCenter = rect.left + rect.width / 2;
    const minLeft = 12;
    const maxLeft = Math.max(12, window.innerWidth - tooltipWidth - 12);
    const left = Math.min(maxLeft, Math.max(minLeft, rawCenter - tooltipWidth / 2));

    setCoords({ top, left, placement, maxWidth: tooltipWidth });
  }, []);

  const clearTimers = useCallback(() => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const closeTooltip = useCallback(() => {
    clearTimers();
    setIsOpen(false);
    setIsPinned(false);
  }, [clearTimers]);

  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, [clearTimers]);

  useEffect(() => {
    if (!isOpen) return;

    const handleScrollOrResize = () => computePosition();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeTooltip();
      }
    };
    const handleOutsidePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (tooltipRef.current?.contains(target)) return;
      if (containerRef.current?.contains(target)) return;
      closeTooltip();
    };

    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handleOutsidePointerDown, true);

    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handleOutsidePointerDown, true);
    };
  }, [isOpen, computePosition, closeTooltip]);

  const handleMouseEnter = () => {
    clearTimers();
    hoverTimerRef.current = window.setTimeout(() => {
      computePosition();
      setIsOpen(true);
    }, 150);
  };

  const handleMouseLeave = () => {
    clearTimers();
    if (isPinned) return;
    closeTimerRef.current = window.setTimeout(() => {
      setIsOpen(false);
    }, 140);
  };

  const handleTooltipMouseEnter = () => {
    clearTimers();
  };

  const handleTooltipMouseLeave = () => {
    clearTimers();
    if (isPinned) return;
    closeTimerRef.current = window.setTimeout(() => {
      setIsOpen(false);
    }, 120);
  };

  const handleBadgeClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    clearTimers();
    if (!isOpen || !isPinned) {
      computePosition();
      setIsOpen(true);
      setIsPinned(true);
    } else {
      closeTooltip();
    }
  };

  const handleCloseClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    closeTooltip();
  };

  const tooltipNode =
    isOpen && coords && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={tooltipRef}
            key={`tile-tooltip-${title}`}
            role="dialog"
            aria-label={`Wyjaśnienie: ${title}`}
            onMouseEnter={handleTooltipMouseEnter}
            onMouseLeave={handleTooltipMouseLeave}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: `${coords.maxWidth}px`,
              transform: coords.placement === 'top' ? 'translateY(-100%)' : 'translateY(0)',
            }}
            className="notranslate pointer-events-auto z-[9999] rounded-xl bg-slate-950/98 border border-slate-700/90 shadow-2xl shadow-black/70 p-3 text-left text-xs backdrop-blur-md"
          >
            <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-slate-800">
              <div className="flex items-center gap-1.5 min-w-0">
                <HelpCircle className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span className="font-bold text-white text-[11px] uppercase tracking-wide truncate">
                  {title}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCloseClick}
                aria-label="Zamknij informację"
                title="Zamknij"
                className="min-w-[34px] min-h-[34px] -mr-1 -my-1 flex items-center justify-center rounded-lg bg-slate-900 border border-slate-700/80 text-slate-300 hover:text-white hover:bg-slate-800 active:bg-slate-700 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5 leading-relaxed">
              <div>
                <span className="text-[10px] font-mono uppercase text-cyan-400 block">
                  Od czego jest ten kafelek:
                </span>
                <span className="text-slate-200 text-[11px] block">{purpose}</span>
              </div>

              <div>
                <span className="text-[10px] font-mono uppercase text-emerald-400 block">
                  Co i jak oblicza:
                </span>
                <span className="text-slate-300 text-[11px] font-mono block">{formula}</span>
              </div>

              {activeNote && (
                <div className="pt-1 border-t border-slate-800/80">
                  <span className="text-amber-300 text-[10px] font-mono block">{activeNote}</span>
                </div>
              )}
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div
      ref={containerRef}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`relative group/tile ${className}`}
    >
      {children}
      {badgePosition !== 'none' && (
        <button
          type="button"
          onClick={handleBadgeClick}
          aria-label={`Wyjaśnienie kafelka: ${title}`}
          className={`absolute ${
            badgePosition === 'top-right-offset' ? 'top-2 right-2' : 'bottom-1.5 right-1.5'
          } p-1 rounded-md text-slate-500 hover:text-cyan-300 opacity-35 group-hover/tile:opacity-100 focus:opacity-100 transition-opacity cursor-help z-10`}
        >
          <HelpCircle className="w-3.5 h-3.5" />
        </button>
      )}
      {tooltipNode}
    </div>
  );
};
