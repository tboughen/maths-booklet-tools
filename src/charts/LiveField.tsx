import { useEffect, useRef, useState } from "react";

/**
 * A field that applies as it is typed (campaign change 2): every change goes to `onType`, which returns an error in
 * teacher words when the text cannot be used. The text stays in the field with its error underneath, and the
 * diagram keeps its last good drawing. Leaving the field ends the undo step (`onDone`) and keeps a refused draft. Escape puts back the text the
 * field had when typing started, then lets the Escape pass on (an options box closes).
 */
export function LiveField({
  label,
  value,
  multiline,
  maxLength,
  placeholder,
  id,
  className,
  disabled,
  inputMode,
  onType,
  onDone,
}: {
  label: string;
  value: string;
  multiline?: boolean;
  maxLength?: number;
  placeholder?: string;
  id?: string;
  className?: string;
  disabled?: boolean;
  inputMode?: "decimal" | "text";
  onType: (text: string) => string | null;
  onDone?: () => void;
}) {
  const [text, setText] = useState(value);
  const [error, setError] = useState<string | null>(null);
  const typing = useRef<string | null>(null);
  // A change from elsewhere (undo, the diagram) shows here unless this field holds a refused draft.
  useEffect(() => {
    if (typing.current === null || !error) setText(value);
  }, [value, error]);
  const type = (t: string) => {
    if (typing.current === null) typing.current = value;
    setText(t);
    setError(onType(t));
  };
  const done = () => {
    typing.current = null;
    onDone?.();
  };
  const shared = {
    id,
    className,
    "aria-label": label,
    "aria-invalid": error ? true : undefined,
    value: text,
    disabled,
    maxLength,
    placeholder,
    // Leaving a refused draft keeps it visible with its error (never silently thrown away); the diagram keeps its
    // last good drawing until the text is fixed, or Escape puts the old text back.
    onBlur: done,
  };
  const key = (ev: React.KeyboardEvent) => {
    if (ev.key === "Escape" && ((typing.current !== null && typing.current !== text) || error)) {
      // A refused draft left earlier goes back to the saved value.
      const back = typing.current ?? value;
      setText(back);
      setError(null);
      onType(back);
      done();
    }
    if (ev.key === "Enter" && (!multiline || !ev.shiftKey)) {
      if (multiline) ev.preventDefault();
      done();
    }
  };
  return (
    <>
      {multiline ? (
        <textarea {...shared} rows={3} onChange={(ev) => type(ev.target.value)} onKeyDown={key} />
      ) : (
        <input {...shared} inputMode={inputMode} onChange={(ev) => type(ev.target.value)} onKeyDown={key} />
      )}
      {error && (
        <span className="qs-field-error" role="alert">
          {error}
        </span>
      )}
    </>
  );
}
