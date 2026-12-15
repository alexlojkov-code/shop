"use client";
/** «Выбрать все» для галочек name=ids в той же форме. */
export function SelectAll({ label }: { label: string }) {
  return (
    <input type="checkbox" aria-label={label} className="size-4 accent-ink"
      onChange={(e) => {
        const form = e.currentTarget.form;
        form?.querySelectorAll<HTMLInputElement>('input[name="ids"]').forEach((c) => { c.checked = e.currentTarget.checked; });
      }} />
  );
}
