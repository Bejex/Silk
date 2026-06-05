"use client";

import { useRef } from "react";
import { Icon } from "@/components/Icon";

/* =========================================================================
 * DateField — styled date trigger that matches the .input shell while a
 * visually-hidden native <input type="date"> overlay still opens the OS
 * picker on click. Display reads "Mon, Jun 30 2026"; the native control
 * keeps the canonical yyyy-mm-dd value. Scoped CSS lives in screens/create.css.
 * ========================================================================= */

const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// format an ISO yyyy-mm-dd -> "Mon, Jun 30 2026". Build the date from parts so
// it's interpreted in local time (avoids the UTC-parse TZ drift of new Date(iso)).
function fmt(iso: string): string {
  const [y, m, d] = iso.split("-");
  const date = new Date(+y, +m - 1, +d);
  return DOW[date.getDay()] + ", " + MON[date.getMonth()] + " " + date.getDate() + " " + date.getFullYear();
}

interface DateFieldProps {
  id: string;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}

export function DateField({ id, value, onChange, disabled }: DateFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const filled = !!value;

  function handleClick(e: React.MouseEvent) {
    if (disabled) return;
    // the native input already handles its own click — don't double-open
    if (e.target === inputRef.current) return;
    const input = inputRef.current;
    if (!input) return;
    input.focus();
    try {
      input.showPicker?.();
    } catch {
      /* showPicker can throw if not user-activated — focus is enough */
    }
  }

  return (
    <div
      className={"datefield" + (filled ? " is-filled" : "") + (disabled ? " is-disabled" : "")}
      onClick={handleClick}
    >
      <Icon name="calendar" className="df-ic" />
      <span className={"df-val" + (filled ? "" : " is-placeholder")}>
        {filled ? fmt(value) : "Select a date"}
      </span>
      <input
        ref={inputRef}
        type="date"
        className="df-native"
        id={id}
        value={value}
        disabled={disabled}
        aria-label="Target date"
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
