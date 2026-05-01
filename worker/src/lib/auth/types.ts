/** Normalized user info returned by any auth provider */
export interface UserInfo {
  /** Globally unique ID: "<provider>:<sub>" e.g. "google:1234567890" */
  id: string;
  email: string;
  name: string;
  picture?: string;
  provider: string;
}

/**
 * Auth provider interface.
 * Each implementation receives a raw credential (e.g. Google ID token)
 * and returns normalized UserInfo, or throws if the credential is invalid.
 */
export interface AuthProvider {
  readonly name: string;
  verifyCredential(credential: string, env: AuthEnv): Promise<UserInfo>;
}

/** Env vars required by auth providers */
export interface AuthEnv {
  GOOGLE_CLIENT_ID?: string;
}
