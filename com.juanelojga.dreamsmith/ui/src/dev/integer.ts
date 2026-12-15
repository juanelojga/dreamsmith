// Python's int() accepts decimal digits from any script, including mixed scripts.
export function queryInteger(input: unknown) {
  const raw = String(input).replace(/^\p{White_Space}+|\p{White_Space}+$/gu, '');
  if (!/^[+-]?\p{Nd}(?:_?\p{Nd})*$/u.test(raw)) return null;
  const decimal = raw.replaceAll('_', '').replace(/\p{Nd}/gu, (digit) => {
    if (digit >= '0' && digit <= '9') return digit;
    // Every decimal block starts at zero. Some blocks are adjacent.
    const code = digit.codePointAt(0)!;
    let start = code;
    while (/\p{Nd}/u.test(String.fromCodePoint(start - 1))) start--;
    return String((code - start) % 10);
  });
  return Number(decimal);
}
