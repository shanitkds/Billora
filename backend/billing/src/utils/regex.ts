/** Case-insensitive "contains" regex with user input safely escaped. */
export function containsRegex(text: string): RegExp {
  const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(escaped, 'i');
}
