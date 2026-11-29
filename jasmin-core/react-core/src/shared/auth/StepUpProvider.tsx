/**
 * Registers the step-up password prompt with the axios interceptor.
 *
 * Mount once near the top of the app tree (JasminApp / SuperAdminApp).
 * When the interceptor receives a ``403 auth.step_up_required`` on
 * a destructive request, it calls into this provider's prompt; the
 * dialog asks for the password and verifies it through the step-up
 * endpoint, which swaps the rotated access token in, and the
 * interceptor retries the original request. With
 * ``STEP_UP_REQUIRES_TOTP`` on, the backend answers a user who has an
 * authenticator device with ``auth.two_factor.code_required``; the
 * dialog then asks for the code as well and sends both.
 *
 * Why a provider (not a hook): the prompt has to live OUTSIDE any
 * specific React tree path so it can fire from background queries,
 * mutations, and code triggered by route changes. A component
 * mounted once high in the tree is the simplest answer.
 *
 * The dialog itself (``StepUpDialog``) loads with the first prompt: every
 * visit mounts this provider, few ever need the password form.
 */

import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import { useTranslation } from "react-i18next";

import {
  registerStepUpPrompt,
  type StepUpCredentials,
  type StepUpPromptArgs,
} from "@shared/services/stepUp";
import { getErrorCode, getErrorMessage } from "@shared/utils/apiError";
import type {
  StepUpDialogProps,
  StepUpFieldsToReset,
  StepUpFormValues,
} from "./StepUpDialog";

interface PromptResolver {
  /** Resolve the prompt promise — only after ``verify`` succeeded. */
  resolve: () => void;
  reject: (reason: unknown) => void;
}

export function StepUpProvider({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  // ``open`` and ``ttlSeconds`` live in ONE state object so the dialog
  // can never render open with a TTL from a previous prompt — the two
  // values update in the same commit by construction, instead of
  // relying on React's batching of two separate setState calls.
  // ``round`` counts the prompts; each one mounts a fresh dialog, so no
  // typed value carries over from the last.
  const [promptState, setPromptState] = useState({
    open: false,
    ttlSeconds: 300,
    round: 0,
  });
  const [Dialog, setDialog] =
    useState<ComponentType<StepUpDialogProps> | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // Set once the backend asked this prompt for an authenticator code.
  const [needsCode, setNeedsCode] = useState(false);
  const resolverRef = useRef<PromptResolver | null>(null);
  const verifyRef = useRef<
    ((creds: StepUpCredentials) => Promise<void>) | null
  >(null);

  // Register the prompt at mount and tear it down on unmount. The
  // registry is module-level so there must be exactly one provider
  // alive at a time.
  useEffect(() => {
    let mounted = true;
    registerStepUpPrompt(async (args: StepUpPromptArgs) => {
      // A failed fetch rejects the prompt, which fails the original
      // request with that error instead of leaving it waiting.
      const { default: dialog } = await import("./StepUpDialog");
      if (!mounted) throw new Error("StepUpProvider unmounted");
      setDialog(() => dialog);
      setErrorMessage(null);
      setNeedsCode(false);
      verifyRef.current = args.verify;
      setPromptState((prev) => ({
        open: true,
        ttlSeconds: args.ttlSeconds,
        round: prev.round + 1,
      }));
      return new Promise<void>((resolve, reject) => {
        resolverRef.current = { resolve, reject };
      });
    });
    return () => {
      mounted = false;
      // Settle a pending prompt before unregistering: if the provider
      // unmounts mid-prompt (e.g. an ErrorBoundary swapping to its
      // fallback), an unsettled promise would keep ``runStepUpFlow``'s
      // ``finally`` from running, wedging its ``inFlight`` dedup for
      // every future destructive request until a full page reload.
      resolverRef.current?.reject(new Error("StepUpProvider unmounted"));
      resolverRef.current = null;
      verifyRef.current = null;
      registerStepUpPrompt(null);
    };
  }, []);

  const handleSubmit = useCallback(
    async (values: StepUpFormValues): Promise<StepUpFieldsToReset> => {
      const resolver = resolverRef.current;
      const verify = verifyRef.current;
      if (!resolver || !verify) return null;
      setSubmitting(true);
      setErrorMessage(null);
      try {
        // Verify BEFORE resolving: a wrong password keeps the dialog
        // open with the error instead of failing the original action.
        await verify({
          password: values.password,
          totpCode: needsCode ? values.totpCode : undefined,
        });
        resolver.resolve();
        resolverRef.current = null;
        verifyRef.current = null;
        setPromptState((prev) => ({ ...prev, open: false }));
        return null;
      } catch (err) {
        const code = getErrorCode(err);
        if (code === "auth.two_factor.code_required") {
          // The password was right; keep it and ask for the code too.
          setNeedsCode(true);
          return null;
        }
        setErrorMessage(getErrorMessage(err, t("auth.step_up.failed")));
        // A wrong code costs only the code, not the password typed above.
        return code === "auth.two_factor.invalid_code" ? "code" : "all";
      } finally {
        setSubmitting(false);
      }
    },
    [needsCode, t],
  );

  const handleCancel = useCallback(() => {
    const resolver = resolverRef.current;
    if (resolver) {
      resolver.reject(new Error("step-up cancelled by user"));
      resolverRef.current = null;
      verifyRef.current = null;
    }
    setPromptState((prev) => ({ ...prev, open: false }));
  }, []);

  return (
    <>
      {children}
      {Dialog && (
        <Dialog
          key={promptState.round}
          open={promptState.open}
          ttlSeconds={promptState.ttlSeconds}
          needsCode={needsCode}
          submitting={submitting}
          errorMessage={errorMessage}
          onSubmit={handleSubmit}
          onCancel={handleCancel}
        />
      )}
    </>
  );
}

export default StepUpProvider;
