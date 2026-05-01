export interface AuthUser {
  id: string;
  email: string;
  name: string;
  picture?: string;
  provider: string;
}

/**
 * Frontend auth provider interface.
 * Each implementation handles the OAuth popup/redirect flow for a specific provider
 * and returns a raw credential string to send to the Worker.
 */
export interface FrontendAuthProvider {
  readonly name: string;
  /**
   * Render the provider's sign-in button into `container`.
   * Calls `onCredential` with the raw credential string when the user completes sign-in.
   */
  renderButton(container: HTMLElement, onCredential: (credential: string) => void): void;
  /** Clean up any provider-side state on logout */
  signOut?(): Promise<void>;
}
