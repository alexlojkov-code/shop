/** Узбекский номер: 9 цифр после +998. Возвращает «+998XXXXXXXXX» или null. */
export function normalizeUzPhone(input: string): string | null {
  const d = input.replace(/\D/g, "");
  const local = d.length === 12 && d.startsWith("998") ? d.slice(3) : d.length === 9 ? d : null;
  if (!local || !/^(33|50|55|61|62|65|66|67|69|70|71|72|73|74|75|76|77|78|79|88|90|91|93|94|95|97|98|99)\d{7}$/.test(local)) return null;
  return `+998${local}`;
}

export function formatUzPhone(p: string): string {
  const m = /^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/.exec(p);
  return m ? `+998 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : p;
}
