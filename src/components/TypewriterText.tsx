import React, { useState, useEffect } from 'react';

interface TypewriterTextProps {
  text: string;
  delay?: number;
  speed?: number;
  className?: string;
}

export default function TypewriterText({
  text,
  delay = 400,
  speed = 12,
  className = ""
}: TypewriterTextProps) {
  const [displayedText, setDisplayedText] = useState("");
  const [started, setStarted] = useState(false);
  const [isFinished, setIsFinished] = useState(false);

  useEffect(() => {
    setDisplayedText("");
    setIsFinished(false);
    setStarted(false);

    const startTimeout = setTimeout(() => {
      setStarted(true);
    }, delay);

    return () => clearTimeout(startTimeout);
  }, [text, delay]);

  useEffect(() => {
    if (!started) return;

    let currentIndex = 0;
    const interval = setInterval(() => {
      if (currentIndex < text.length) {
        setDisplayedText(text.substring(0, currentIndex + 1));
        currentIndex++;
      } else {
        setIsFinished(true);
        clearInterval(interval);
      }
    }, speed);

    return () => clearInterval(interval);
  }, [started, text, speed]);

  return (
    <span className={`${className} relative inline`}>
      {/* Invisible ghost text to reserve exact layout space */}
      <span className="text-transparent select-none pointer-events-none inline">
        {text}
      </span>
      {/* Actual animated text overlay */}
      <span className="absolute inset-0 inline text-slate-600 font-medium leading-relaxed">
        <span>{displayedText}</span>
        <span 
          className={`inline-block w-[2.5px] h-[1.1em] align-middle bg-emerald-500 ml-1 rounded-sm ${
            isFinished ? 'animate-pulse opacity-50' : 'bg-amber-500'
          }`}
          style={{
            animation: isFinished ? 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite' : 'pulse 0.6s cubic-bezier(0.4, 0, 0.6, 1) infinite'
          }}
        />
      </span>
    </span>
  );
}
