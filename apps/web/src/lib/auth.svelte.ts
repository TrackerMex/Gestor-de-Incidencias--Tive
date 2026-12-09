import { getMe, postLogin, postLogout, setSessionHandlers, type SessionUser } from './api.ts';

// Sesión del tablero (deuda R11 de #9): indicador, login, logout y guardias.
export const session: {
  user: SessionUser | null;
  loginOpen: boolean;
  expired: boolean;
  forbiddenNotice: boolean;
  loginError: string | null;
  submitting: boolean;
} = $state({
  user: null,
  loginOpen: false,
  expired: false,
  forbiddenNotice: false,
  loginError: null,
  submitting: false,
});

setSessionHandlers({
  onUnauthorized: () => {
    session.expired = session.user !== null;
    session.user = null;
    session.loginOpen = true;
  },
  onForbidden: () => {
    session.forbiddenNotice = true;
  },
});

export async function refreshSession(): Promise<void> {
  session.user = await getMe();
}

export async function login(email: string, password: string): Promise<boolean> {
  session.loginError = null;
  session.submitting = true;
  try {
    session.user = await postLogin(email, password);
    session.loginOpen = false;
    session.expired = false;
    return true;
  } catch {
    session.loginError = 'Correo o contraseña incorrectos.';
    return false;
  } finally {
    session.submitting = false;
  }
}

export async function logout(): Promise<void> {
  await postLogout();
  session.user = null;
  session.expired = false;
  session.loginOpen = false;
}
