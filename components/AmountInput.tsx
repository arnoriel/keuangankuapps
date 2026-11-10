'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef, type InputHTMLAttributes } from 'react';
import { closeNumPad, openNumPad, pressKey } from '@/lib/numpad';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'inputMode' | 'readOnly'>;

/**
 * Input angka tanpa keyboard OS: fokus/tap membuka NumPad aplikasi.
 * Keyboard fisik (laptop) tetap bisa dipakai lewat onKeyDown.
 */
const AmountInput = forwardRef<HTMLInputElement, Props>(function AmountInput(
  { onFocus, onClick, onKeyDown, ...rest },
  ref,
) {
  const inner = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => inner.current as HTMLInputElement);

  useEffect(() => {
    const el = inner.current;
    return () => closeNumPad(el);
  }, []);

  const open = () => inner.current && openNumPad(inner.current);

  return (
    <input
      {...rest}
      ref={inner}
      type="text"
      inputMode="none"
      enterKeyHint="done"
      autoComplete="off"
      readOnly
      data-numpad-input
      onFocus={(e) => { open(); onFocus?.(e); }}
      onClick={(e) => { open(); onClick?.(e); }}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        const el = inner.current;
        if (!el || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
        if (/^\d$/.test(e.key)) { e.preventDefault(); pressKey(el, e.key as `${number}`); }
        else if (e.key === 'Backspace') { e.preventDefault(); pressKey(el, 'back'); }
        else if (e.key === 'Escape') closeNumPad(el);
      }}
    />
  );
});

export default AmountInput;
