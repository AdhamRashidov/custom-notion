import type {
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
import { api } from '@/lib/api-client';

const ME = ['me'];
const SESSIONS = ['sessions'];
/** Xato toast'da emas, formaning o'zida ko'rsatiladi. */
const inline = { inlineError: true };

export function useMe() {
  return useQuery({ queryKey: ME, queryFn: () => api<UserDto>('GET', '/auth/me') });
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
      client.setQueryData(ME, user);
    },
  });
}

export const useVerifyCode = () => useSignIn<VerifyCodeInput>('/auth/code/verify');
export const usePasswordLogin = () => useSignIn<PasswordLoginInput>('/auth/login');

export function useOnboard() {
  const client = useQueryClient();
  return useMutation({
    meta: inline,
    mutationFn: (input: OnboardingInput) => api<WorkspaceDto>('POST', '/auth/onboarding', input),
    onSuccess: () => client.invalidateQueries({ queryKey: ['workspaces'] }),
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

export function useLogout() {
  return useMutation({
    mutationFn: () => api<null>('POST', '/auth/logout'),
    // To'liq qayta yuklash ataylab: xotiradagi barcha foydalanuvchi ma'lumoti tozalanadi
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    onSuccess: () => window.location.assign('/login'),
  });
}
