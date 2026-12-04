export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  avatarInitials: string;
}

export interface LoginInput {
  username: string;
  password: string;
}

export interface AuthResponse {
  user: AuthUser;
}

export interface AuthSessionResponse {
  user: AuthUser | null;
}
