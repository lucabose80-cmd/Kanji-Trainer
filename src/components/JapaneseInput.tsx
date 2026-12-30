import { KeyboardEvent, useRef, useState } from 'react';
import { convertRomajiToHiragana } from '../utils/romajiToKana';

interface JapaneseInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
  onSubmit: () => void;
  romajiEnabled: boolean;
  placeholder?: string;
  disabled?: boolean;
}

export function JapaneseInput({
  id,
  label,
  value,
  onChange,
  onSubmit,
  romajiEnabled,
  placeholder = 'Lesung in Romaji oder Kana …',
  disabled = false,
}: JapaneseInputProps) {
  const [isComposing, setIsComposing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (event.nativeEvent.isComposing || event.keyCode === 229 || isComposing) return;
      if (!disabled) onSubmit();
    }
  };

  return (
    <form
      className="jp-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (disabled) return;
        // Nach einem Tipp auf „Prüfen“ bleibt die Tastatur offen, falls noch eine Eingabe folgt
        inputRef.current?.focus();
        onSubmit();
      }}
    >
      <label htmlFor={id} className="visually-hidden">
        {label}
      </label>
      <div className="jp-input-row">
        <input
          ref={inputRef}
          id={id}
          type="text"
          className="jp-input"
          value={value}
          onChange={(e) =>
            onChange(romajiEnabled && !isComposing ? convertRomajiToHiragana(e.target.value) : e.target.value)
          }
          onKeyDown={handleKeyDown}
          onCompositionStart={() => setIsComposing(true)}
          onCompositionEnd={(e) => {
            setIsComposing(false);
            const val = e.currentTarget.value;
            onChange(romajiEnabled ? convertRomajiToHiragana(val) : val);
          }}
          placeholder={placeholder}
          disabled={disabled}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
        />
        <button type="submit" className="btn-primary" disabled={disabled || value.trim().length === 0}>
          Prüfen
        </button>
      </div>
    </form>
  );
}
