import React, { useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { googleOAuthClientId } from '../lib/firebase';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string; select_by?: string }) => void;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
            context?: 'signin' | 'signup' | 'use';
            itp_support?: boolean;
            use_fedcm_for_prompt?: boolean;
          }) => void;
          prompt: (momentListener?: (notification: any) => void) => void;
          cancel: () => void;
        };
      };
    };
  }
}

const GSI_SCRIPT_ID = 'google-gsi-one-tap-script';
const GSI_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.google?.accounts?.id) return Promise.resolve();

  return new Promise<void>((resolve, reject) => {
    const existing = document.getElementById(GSI_SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      if (window.google?.accounts?.id) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('GSI script load failed')), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.id = GSI_SCRIPT_ID;
    script.src = GSI_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('GSI script load failed'));
    document.head.appendChild(script);
  });
}

function isEmbeddedIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function isIdentityCredentialsPolicyAllowed(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as Document & {
    permissionsPolicy?: { allowsFeature?: (feature: string) => boolean };
    featurePolicy?: { allowsFeature?: (feature: string) => boolean };
  };
  const policy = doc.permissionsPolicy || doc.featurePolicy;
  if (policy && typeof policy.allowsFeature === 'function') {
    try {
      return policy.allowsFeature('identity-credentials-get');
    } catch {
      return false;
    }
  }
  return !isEmbeddedIframe();
}

function canLaunchOneTap(): boolean {
  if (typeof window === 'undefined') return false;
  if (!isIdentityCredentialsPolicyAllowed()) return false;
  if (isEmbeddedIframe()) return false;
  return true;
}

/**
 * Displays Google's official One Tap account chooser in the top-right corner
 * automatically for signed-out visitors using the project's Firebase OAuth Web Client ID.
 */
export const GoogleOneTapPrompt: React.FC = () => {
  const { isAuthenticated, authLoading, isImpersonating, loginWithGoogleIdToken } = useAuth();
  const promptedRef = useRef(false);
  const loginRef = useRef(loginWithGoogleIdToken);
  loginRef.current = loginWithGoogleIdToken;

  useEffect(() => {
    if (isAuthenticated || isImpersonating) {
      try {
        window.google?.accounts?.id?.cancel();
      } catch {
        // ignore cancellation errors
      }
      return;
    }
    if (authLoading || promptedRef.current || !googleOAuthClientId || !canLaunchOneTap()) {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled || promptedRef.current || !canLaunchOneTap()) return;
      promptedRef.current = true;

      loadGoogleIdentityScript()
        .then(() => {
          if (cancelled || !window.google?.accounts?.id || !canLaunchOneTap()) return;
          window.google.accounts.id.initialize({
            client_id: googleOAuthClientId,
            auto_select: false,
            cancel_on_tap_outside: false,
            context: 'signin',
            itp_support: true,
            use_fedcm_for_prompt: isIdentityCredentialsPolicyAllowed(),
            callback: (response) => {
              if (response?.credential) {
                void loginRef.current(response.credential).catch((err) => {
                  console.warn('Google One Tap sign-in failed:', err?.message || err);
                });
              }
            }
          });
          window.google.accounts.id.prompt();
        })
        .catch(() => {
          // Silently skip if blocked by ad-blocker or restricted browser policy
        });
    }, 600);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      try {
        window.google?.accounts?.id?.cancel();
      } catch {
        // ignore
      }
    };
  }, [authLoading, isAuthenticated, isImpersonating]);

  return null;
};
