import type {
  AccountDto,
  AuthProvidersDto,
  AuthStartDto,
  EmailInput,
  OnboardingInput,
  PasswordLoginInput,
  SessionDto,
  SetPasswordInput,
  UpdateProfileInput,
  UserDto,
  VerifyCodeInput,
  WorkspaceDto,
} from '@nova/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, bindToUser } from '@/lib/api-client';
import { reloadAt } from '@/lib/reload-at';

const ME = ['me'];
const SESSIONS = ['sessions'];
export const LOGOUT = ['logout'];
/** Xato toast'da emas, formaning o'zida ko'rsatiladi. */
const inline = { inlineError: true };

export function useMe(enabled = true) {
  return useQuery({
    enabled,
    queryKey: ME,
    queryFn: async () => {
      const me = await api<UserDto>('GET', '/auth/me');
      bindToUser(me.id);
      return me;
    },
  });
}

export function useProviders() {
  return useQuery({
    queryKey: ['auth-providers'],
    queryFn: () => api<AuthProvidersDto>('GET', '/auth/providers'),
    staleTime: Infinity,
  });
}

export function useAuthStart() {
  return useMutation({
    meta: inline,
    mutationFn: (input: EmailInput) => api<AuthStartDto>('POST', '/auth/start', input),
  });
}

export function useSendCode() {
  return useMutation({
    meta: inline,
    mutationFn: (input: EmailInput) => api<null>('POST', '/auth/code', input),
  });
}

function useSignIn<T>(path: string) {
  const client = useQueryClient();
  return useMutation({
    meta: inline,
    mutationFn: (input: T) => api<UserDto>('POST', path, input),
    onSuccess: (user) => {
      client.clear(); // oldingi foydalanuvchining keshi qolmasin
      bindToUser(user.id);
      client.setQueryData(ME, user);
    },
  });
}

export const useVerifyCode = () => useSignIn<VerifyCodeInput>('/auth/code/verify');
export const usePasswordLogin = () => useSignIn<PasswordLoginInput>('/auth/login');

export function useOnboard() {
  return useMutation({
    meta: inline,
    mutationFn: (input: OnboardingInput) => api<WorkspaceDto>('POST', '/auth/onboarding', input),
  });
}

export function useUpdateProfile() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateProfileInput) => api<UserDto>('PATCH', '/auth/me', input),
    onSuccess: (user) => client.setQueryData(ME, user),
  });
}

export function useSetPassword() {
  const client = useQueryClient();
  return useMutation({
    meta: inline,
    mutationFn: (input: SetPasswordInput) => api<UserDto>('PUT', '/auth/password', input),
    onSuccess: (user) => {
      client.setQueryData(ME, user);
      return client.invalidateQueries({ queryKey: SESSIONS });
    },
  });
}

export function useSessions() {
  return useQuery({
    queryKey: SESSIONS,
    queryFn: () => api<SessionDto[]>('GET', '/auth/sessions'),
    staleTime: 0,
  });
}

/** `id` berilmasa joriydan boshqa barcha qurilmalar chiqariladi. */
export function useRevokeSessions() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id?: string) =>
      api<null>('DELETE', id ? `/auth/sessions/${id}` : '/auth/sessions'),
    onSuccess: () => client.invalidateQueries({ queryKey: SESSIONS }),
  });
}

/** Shu brauzerda ochiq hisoblar. */
export function useAccounts(enabled: boolean) {
  return useQuery({
    queryKey: ['accounts'],
    queryFn: () => api<AccountDto[]>('GET', '/auth/accounts'),
    staleTime: 0,
    enabled,
  });
}

export function useSwitchAccount() {
  return useMutation({
    mutationFn: ({ accountId }: { accountId: string; path: string }) =>
      api<null>('POST', `/auth/accounts/${accountId}/switch`),
    onSuccess: (_result, { path }) => reloadAt(path),
  });
}

/** Boshqa hisoblar ochiq bo'lsa ulardan biriga, bo'lmasa login sahifasiga o'tadi. */
export function useLogout() {
  return useMutation({
    mutationKey: LOGOUT,
    mutationFn: (scope: 'current' | 'all') =>
      api<null>('POST', scope === 'all' ? '/auth/logout/all' : '/auth/logout'),
    onSuccess: () => reloadAt('/'),
  });
}
