// Misma regla que el backend (config/settings.py): mínimo 8 caracteres, con un número,
// una mayúscula y un símbolo. El servidor también rechaza claves comunes o parecidas al correo.
export const PASSWORD_MIN_LENGTH = 8;

export const PASSWORD_RULE =
  "Mínimo 8 caracteres, con un número, una mayúscula y un símbolo. Evita claves comunes o parecidas a tu correo.";

/** Devuelve el primer problema de la contraseña, o "" si cumple la regla. */
export const passwordProblem = (password: string): string => {
  if (password.length < PASSWORD_MIN_LENGTH) return `La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`;
  if (!/\d/.test(password)) return "La contraseña debe incluir al menos un número.";
  if (!/[A-ZÁÉÍÓÚÑÜ]/.test(password)) return "La contraseña debe incluir al menos una letra mayúscula.";
  if (!/[^\w\s]|_/.test(password)) return "La contraseña debe incluir al menos un símbolo (por ejemplo ! # + - _).";
  return "";
};
