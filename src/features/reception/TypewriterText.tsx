import React, { useEffect, useState } from 'react';

interface TypewriterTextProps {
  text: string;
  className?: string;
  cursorClassName?: string;
}

/**
 * Isolated typewriter renderer holding the 18ms interval locally so parent
 * stage components do not re-render on every character tick.
 */
export const TypewriterText: React.FC<TypewriterTextProps> = ({
  text,
  className = '',
  cursorClassName = 'inline-block w-2 h-5 ml-1.5 bg-amber-400 animate-pulse align-middle',
}) => {
  const [typedLength, setTypedLength] = useState<number>(0);

  useEffect(() => {
    setTypedLength(0);
    if (!text) return;
    const total = text.length;
    const step = total > 80 ? 2 : 1;
    const timer = window.setInterval(() => {
      setTypedLength((prev) => {
        if (prev + step >= total) {
          window.clearInterval(timer);
          return total;
        }
        return prev + step;
      });
    }, 18);
    return () => window.clearInterval(timer);
  }, [text]);

  const isTyping = typedLength < text.length;
  const displayed = text.slice(0, typedLength);

  return (
    <div
      onClick={() => {
        if (isTyping) setTypedLength(text.length);
      }}
      className={`grid text-amber-50 font-medium cursor-pointer ${className}`}
    >
      <span
        aria-hidden="true"
        className="col-start-1 row-start-1 invisible select-none pointer-events-none"
      >
        {text}
      </span>
      <span className="col-start-1 row-start-1">
        <span>{displayed}</span>
        {isTyping && <span className={cursorClassName} />}
      </span>
    </div>
  );
};
