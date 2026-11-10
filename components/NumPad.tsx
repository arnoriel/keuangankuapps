'use client';

import { useCallback, useEffect, useRef } from 'react';
import { haptics } from '@/lib/haptics';
import { closeNumPad, pressKey, useNumPadTarget, type NumPadKey } from '@/lib/numpad';

const DIGIT_KEYS: NumPadKey[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0'];
const HOLD_DELAY_MS = 380;
const HOLD_REPEAT_MS = 65;

export default function NumPad() {
  const target = useNumPadTarget();
  const panelRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef(target);
  const hold = useRef<{ delay?: ReturnType<typeof setTimeout>; repeat?: ReturnType<typeof setInterval> }>({});

  targetRef.current = target;

  const press = useCallback((key: NumPadKey) => {
    if (!targetRef.current) return;
    haptics.light();
    pressKey(targetRef.current, key);
  }, []);

  const stopHold = useCallback(() => {
    clearTimeout(hold.current.delay);
    clearInterval(hold.current.repeat);
    hold.current = {};
  }, []);

  const startBackspace = () => {
    press('back');
    stopHold();
    hold.current.delay = setTimeout(() => {
      hold.current.repeat = setInterval(() => press('back'), HOLD_REPEAT_MS);
    }, HOLD_DELAY_MS);
  };

  useEffect(() => stopHold, [stopHold]);

  useEffect(() => {
    const root = document.documentElement;
    if (!target) {
      stopHold();
      root.classList.remove('numpad-open');
      root.style.setProperty('--numpad-h', '0px');
      return;
    }
    root.style.setProperty('--numpad-h', `${panelRef.current?.offsetHeight ?? 0}px`);
    root.classList.add('numpad-open');

    const onOutside = (e: PointerEvent) => {
      if ((e.target as Element | null)?.closest('[data-numpad], [data-numpad-input]')) return;
      closeNumPad();
    };
    document.addEventListener('pointerdown', onOutside, true);
    const scrollTimer = setTimeout(() => target.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 320);

    return () => {
      document.removeEventListener('pointerdown', onOutside, true);
      clearTimeout(scrollTimer);
    };
  }, [target, stopHold]);

  // Cegah fokus pindah dari input (highlight tetap aktif) saat tombol ditekan
  const keep = (e: React.SyntheticEvent) => e.preventDefault();

  const keyProps = (key: NumPadKey) => ({
    type: 'button' as const,
    tabIndex: -1,
    onMouseDown: keep,
    onPointerDown: (e: React.PointerEvent) => { keep(e); press(key); },
    onClick: (e: React.MouseEvent) => { if (e.detail === 0) press(key); },
  });

  return (
    <div
      ref={panelRef}
      className={`numpad${target ? ' is-open' : ''}`}
      data-numpad
      role="group"
      aria-label="Keypad angka"
      inert={!target}
    >
      <div className="numpad-grid">
        {DIGIT_KEYS.map((key) => (
          <button key={key} {...keyProps(key)} className={`numpad-key${key === '000' ? ' numpad-key-ths' : ''}`}>
            {key}
          </button>
        ))}
        <button
          type="button"
          tabIndex={-1}
          aria-label="Hapus"
          className="numpad-key numpad-key-back"
          onMouseDown={keep}
          onPointerDown={(e) => { keep(e); startBackspace(); }}
          onPointerUp={stopHold}
          onPointerLeave={stopHold}
          onPointerCancel={stopHold}
          onContextMenu={keep}
        >
          <i className="fa-solid fa-delete-left" />
        </button>
        <button
          type="button"
          tabIndex={-1}
          className="numpad-done"
          onMouseDown={keep}
          onClick={() => { haptics.light(); closeNumPad(); }}
        >
          <i className="fa-solid fa-check" />
          <span>Selesai</span>
        </button>
      </div>
    </div>
  );
}
