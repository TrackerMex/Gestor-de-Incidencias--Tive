import { getMe, postLogin, postLogout, setSessionHandlers, type SessionUser } from './api.ts';

// Sesión del tablero (deuda R11 de #9): indicador, login, logout y guardias.
export const session: { user: SessionUser | null; loginOpen: boolean; forbiddenNotice: boolean; loginError: string | null } = $state({
  user: null,
  loginOpen: false,
  forbiddenNotice: false,
  loginError: null,
});

setSessionHandlers({
  onUnauthorized: () => {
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
  try {
    session.user = await postLogin(email, password);
    session.loginOpen = false;
    return true;
  } catch {
    session.loginError = 'Credenciales inválidas';
    return false;
  }
}

export async function logout(): Promise<void> {
  await postLogout();
  session.user = null;
}
