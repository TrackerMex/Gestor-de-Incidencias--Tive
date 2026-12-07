/** Errores de dominio del módulo `auth`: nunca incluyen secretos ni hashes. */
export class AuthError extends Error {
  override name = 'AuthError';
}

/** Credenciales inválidas o ausentes: el mensaje es genérico y no distingue el motivo. */
export class InvalidCredentialsError extends AuthError {
  override name = 'InvalidCredentialsError';
}

/** Sin sesión válida o con sesión expirada. */
export class UnauthorizedError extends AuthError {
  override name = 'UnauthorizedError';
}

/** Rol vigente sin el permiso requerido. */
export class ForbiddenError extends AuthError {
  override name = 'ForbiddenError';
}

/** Email ya registrado (`lower(email)` duplicado). */
export class DuplicateEmailError extends AuthError {
  override name = 'DuplicateEmailError';
}

/** El usuario referenciado no existe. */
export class UserNotFoundError extends AuthError {
  override name = 'UserNotFoundError';
}

/** Entrada inválida (JSON malformado, campos ausentes o rol/contraseña no válidos). */
export class InvalidInputError extends AuthError {
  override name = 'InvalidInputError';
}
