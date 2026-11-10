import { useSyncExternalStore } from 'react';

// ===================================================
// Numpad store — satu pad global, target = input aktif.
// Nilai diubah lewat native setter + event 'input' supaya
// onChange React di tiap form tetap jalan tanpa modifikasi.
// ===================================================

export type NumPadKey = 'back' | '000' | `${number}`;

type Listener = () => void;

let active: HTMLInputElement | null = null;
const listeners = new Set<Listener>();

const emit = () => listeners.forEach((l) => l());
const subscribe = (l: Listener) => {
  listeners.add(l);
  return () => { listeners.delete(l); };
};

export function openNumPad(el: HTMLInputElement) {
  if (active === el) return;
  active = el;
  emit();
}

export function closeNumPad(el?: HTMLInputElement | null) {
  if (!active || (el && el !== active)) return;
  const prev = active;
  active = null;
  prev.blur();
  emit();
}

export const useNumPadTarget = () =>
  useSyncExternalStore(subscribe, () => active, () => null);

const nativeValueSetter = () =>
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;

function setValue(el: HTMLInputElement, value: string) {
  nativeValueSetter()?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

export function pressKey(el: HTMLInputElement, key: NumPadKey) {
  const { value } = el;
  if (key === 'back') return setValue(el, value.slice(0, -1));
  if (key === '000' && !/\d/.test(value)) return;
  setValue(el, value + key);
}
