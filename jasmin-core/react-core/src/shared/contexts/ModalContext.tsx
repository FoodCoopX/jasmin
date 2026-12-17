import {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
} from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "./AuthContext";
import { useCapability } from "@hooks/configuration/useCapability";
import { notify } from "@shared/utils";

const EDIT_MODES = {
  INLINE: "inline",
  MODAL: "modal",
} as const;

type EditMode = (typeof EDIT_MODES)[keyof typeof EDIT_MODES];

interface ModalContextValue {
  toggleEditMode: () => void;
  isModalMode: boolean;
}

const ModalContext = createContext<ModalContextValue | undefined>(undefined);

function asEditMode(value: unknown): EditMode | null {
  return value === EDIT_MODES.INLINE || value === EDIT_MODES.MODAL
    ? value
    : null;
}

function readBrowserEditMode(): EditMode | null {
  try {
    return asEditMode(localStorage.getItem("editMode"));
  } catch {
    return null;
  }
}

/**
 * The edit mode is a device-local preference: it is kept on the signed-in
 * user in the stored ``auth`` entry and never sent to the server. Without
 * jasmin's own logins the host application writes that entry afresh on every
 * visit, which would drop the mode with it, so it then has a key of its own in
 * this browser.
 */
export function ModalProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { user, updateUser } = useAuth();
  const keptOnUser = useCapability("user_accounts");
  const [editMode, setEditMode] = useState<EditMode>(
    asEditMode(user?.edit_mode) ?? EDIT_MODES.INLINE,
  );

  // The stored mode is applied on mount and again whenever the user or the
  // place it is kept changes.
  const [modeSource, setModeSource] = useState<{
    user: typeof user;
    keptOnUser: boolean;
  } | null>(null);
  if (
    modeSource === null ||
    modeSource.user !== user ||
    modeSource.keptOnUser !== keptOnUser
  ) {
    setModeSource({ user, keptOnUser });
    const storedMode = keptOnUser
      ? asEditMode(user?.edit_mode)
      : readBrowserEditMode();
    if (storedMode) {
      setEditMode(storedMode);
    }
  }

  const toggleEditMode = useCallback(() => {
    const newMode =
      editMode === EDIT_MODES.INLINE ? EDIT_MODES.MODAL : EDIT_MODES.INLINE;
    setEditMode(newMode);
    try {
      if (keptOnUser) {
        updateUser({ edit_mode: newMode });
      } else {
        localStorage.setItem("editMode", newMode);
      }
    } catch {
      // The browser refused the stored entry (quota, blocked storage):
      // the mode still applies for this session.
      notify.error(t("profile.preferences_save_error"));
    }
  }, [editMode, keptOnUser, updateUser, t]);

  // Memoized so consumers of useModal() (e.g. every mounted EditableTable)
  // don't re-render on every ModalProvider render — only when a value here
  // actually changes.
  const value: ModalContextValue = useMemo(
    () => ({
      toggleEditMode,
      isModalMode: editMode === EDIT_MODES.MODAL,
    }),
    [editMode, toggleEditMode],
  );

  return (
    <ModalContext.Provider value={value}>{children}</ModalContext.Provider>
  );
}

/* eslint-disable-next-line react-refresh/only-export-components --
   the hook is the only way into the private context above */
export function useModal() {
  const context = useContext(ModalContext);
  if (!context) {
    throw new Error("useModal must be used within a ModalProvider");
  }
  return context;
}
