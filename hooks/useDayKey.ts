'use client';

import { useEffect, useState } from 'react';
import { getTodayDateStr } from '@/lib/utils';

/** Tanggal lokal (YYYY-MM-DD) yang otomatis ganti tepat pukul 00:00 dan saat app kembali aktif. */
export function useDayKey(): string {
  const [day, setDay] = useState(getTodayDateStr);

  useEffect(() => {
    let timer: number;

    const sync = () => setDay(getTodayDateStr());

    const schedule = () => {
      const now = new Date();
      const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
      timer = window.setTimeout(() => {
        sync();
        schedule();
      }, next - now.getTime() + 50);
    };

    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      sync();
      window.clearTimeout(timer);
      schedule();
    };

    schedule();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return day;
}