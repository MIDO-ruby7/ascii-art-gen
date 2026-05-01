import type { FrontendAuthProvider } from "../types";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize(config: {
            client_id: string;
            callback: (response: { credential: string }) => void;
            auto_select?: boolean;
          }): void;
          prompt(momentListener?: (notification: { isNotDisplayed(): boolean; isSkippedMoment(): boolean }) => void): void;
          cancel(): void;
          renderButton(element: HTMLElement, config: object): void;
          revoke(hint: string, done: () => void): void;
        };
      };
    };
  }
}

export class GoogleFrontendProvider implements FrontendAuthProvider {
  readonly name = "google";
  private clientId: string;

  constructor(clientId: string) {
    this.clientId = clientId;
  }

  renderButton(container: HTMLElement, onCredential: (credential: string) => void): void {
    if (!window.google) {
      container.textContent = "Google Identity Services not loaded";
      return;
    }

    window.google.accounts.id.initialize({
      client_id: this.clientId,
      callback: (response) => onCredential(response.credential),
    });

    window.google.accounts.id.renderButton(container, {
      theme: "outline",
      size: "medium",
      text: "signin_with",
      shape: "rectangular",
    });
  }

  async signOut(): Promise<void> {
    window.google?.accounts.id.cancel();
  }
}
