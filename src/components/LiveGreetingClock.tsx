import React, { useEffect, useState } from 'react';

function getGreeting(hour: number): { text: string; emoji: string } {
  if (hour >= 5 && hour < 12) {
    return { text: 'Good Morning', emoji: '☀️' };
  }
  if (hour >= 12 && hour < 17) {
    return { text: 'Good Afternoon', emoji: '🌤️' };
  }
  if (hour >= 17 && hour < 21) {
    return { text: 'Good Evening', emoji: '🌆' };
  }
  return { text: 'Good Night', emoji: '🌙' };
}

export const LiveGreetingClock: React.FC = () => {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const { text, emoji } = getGreeting(now.getHours());

  const formattedTime = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const formattedDate = now.toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  return (
    <div
      aria-live="off"
      className="inline-flex items-center gap-3 px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-xs whitespace-nowrap shrink-0"
    >
      <span className="font-medium text-slate-800 dark:text-slate-100">
        <span className="mr-1.5" aria-hidden="true">
          {emoji}
        </span>
        {text}
      </span>
      <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
        ·
      </span>
      <span className="text-slate-500 dark:text-slate-400 hidden sm:inline">{formattedDate}</span>
      <span className="font-mono tabular-nums font-semibold text-sky-700 dark:text-sky-400">
        {formattedTime}
      </span>
    </div>
  );
};
