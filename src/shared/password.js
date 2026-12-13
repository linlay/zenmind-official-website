const classes = [/\p{Lu}/u, /\p{Ll}/u, /\p{Nd}/u, /[\p{P}\x21-\x2f\x3a-\x40\x5b-\x60\x7b-\x7e]/u];

export function validPassword(value) {
  const length = Array.from(value).length;
  return length >= 9 && length <= 128 && classes.filter((pattern) => pattern.test(value)).length >= 2;
}
