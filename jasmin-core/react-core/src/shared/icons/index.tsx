/**
 * The app's icons, named by what they mean rather than by what they show.
 * Every icon outside the navigation's section icons comes from here, so one
 * meaning keeps one glyph across the app and a glyph changes in one place.
 *
 * They are Lucide's own components under these names, so the bundler keeps
 * each in the chunk of the page that uses it. `IconDefaults` at the app's root
 * gives them the house stroke of 1.5 and the class `app-icon`, which sizes
 * them to the surrounding text (1em); they take the text's colour. Lucide hides
 * an icon from screen readers unless it carries an `aria-*`, `role` or `title`
 * prop, and it never sets a role: an icon that carries meaning itself takes
 * `role="img"` together with its `aria-label`, and a button showing only an
 * icon names itself with its own `aria-label`.
 */
import type { ReactNode } from "react";
import { LucideProvider } from "lucide-react";

export function IconDefaults({ children }: { children: ReactNode }) {
  return (
    <LucideProvider strokeWidth={1.5} className="app-icon">
      {children}
    </LucideProvider>
  );
}

// ---- Actions ----------------------------------------------------------------
export {
  Plus as AddIcon,
  Pencil as EditIcon,
  Trash as DeleteIcon,
  Save as SaveIcon,
  // Close, dismiss, stop editing a row, take an entry out of a cell.
  X as CloseIcon,
  // Take back an action already done, such as a transfer.
  Undo2 as UndoIcon,
  // Back to the default.
  RotateCcw as ResetIcon,
  // Download or export.
  Download as DownloadIcon,
  // Upload or import.
  Upload as UploadIcon,
  // The drop zone of a file upload.
  FileUp as UploadFileIcon,
  // Send an email.
  Send as SendIcon,
  Copy as CopyIcon,
  Printer as PrintIcon,
  // View, preview, open the details.
  Eye as ViewIcon,
  Search as SearchIcon,
  ArrowLeft as BackIcon,
  ChevronLeft as PreviousIcon,
  ChevronRight as NextIcon,
  // Points at a collapsed section; the class `app-icon--open` turns it down.
  ChevronRight as DisclosureIcon,
  // The caret of a dropdown.
  ChevronDown as DropdownIcon,
  // Show more entries above / below.
  ChevronUp as ShowEarlierIcon,
  ChevronDown as ShowLaterIcon,
  // Start a run: the planner's solver, a rotation.
  Play as RunIcon,
  // Fetch the current state from elsewhere.
  RefreshCw as SyncIcon,
  ArrowLeftRight as TransferIcon,
  // Create proposals or entries from what is already known.
  WandSparkles as GenerateIcon,
  Check as ApproveIcon,
  X as RejectIcon,
  // Cancel a membership or subscription, revoke a consent, reverse an invoice.
  Ban as CancelIcon,
  Minus as DecreaseIcon,
  Plus as IncreaseIcon,
  LogOut as LogoutIcon,
  CircleQuestionMark as HelpIcon,
  Settings as SettingsIcon,
  Globe as LanguageIcon,
  Palette as ThemeIcon,
  Monitor as ThemeSystemIcon,
  Sun as ThemeLightIcon,
  Moon as ThemeDarkIcon,
  // Open the phone menu.
  Menu as MenuIcon,
  PanelLeftClose as SidebarCollapseIcon,
  PanelLeftOpen as SidebarExpandIcon,
  // Tables edit in their rows / in a dialog.
  Pencil as InlineEditModeIcon,
  AppWindow as DialogEditModeIcon,
  // The sizes a virtual size is made of.
  Layers as ComponentsIcon,
} from "lucide-react";

// ---- View toggles -----------------------------------------------------------
export {
  List as ListViewIcon,
  LayoutGrid as GridViewIcon,
  Table as TableViewIcon,
  CalendarDays as GroupByWeekIcon,
  Calendar as GroupByMonthIcon,
} from "lucide-react";

// ---- States -----------------------------------------------------------------
export {
  // Confirmed, saved, sent, active, done.
  CircleCheck as SuccessIcon,
  // A document, payment or count that can no longer change.
  Check as FinalizedIcon,
  // The current choice of a menu, a true value in a cell.
  Check as SelectedIcon,
  Clock as PendingIcon,
  // Rejected, failed, missing, not sent.
  CircleX as FailedIcon,
  // Cancelled or revoked.
  Ban as CancelledIcon,
  TriangleExclamationPoint as WarningIcon,
  CircleExclamationPoint as ErrorIcon,
  // A hint beside a label, in a tooltip.
  Info as InfoIcon,
  // The mark of a page's or dialog's explanation box.
  Lightbulb as ExplanationIcon,
  // In progress; spins with the class `app-icon--spin`.
  LoaderCircle as LoadingIcon,
  Lock as LockedIcon,
  Eye as VisibleIcon,
  EyeOff as HiddenIcon,
  Hourglass as ExpiresIcon,
  // A validity period: whether a record is active, still to come or past.
  CalendarRange as ValidityIcon,
} from "lucide-react";

// ---- Things -----------------------------------------------------------------
export {
  User as UserIcon,
  // The member's own page.
  IdCard as MemberPageIcon,
  Phone as PhoneIcon,
  MessageCircle as MessengerIcon,
  // A place, such as a delivery station.
  MapPin as LocationIcon,
  Mail as EmailIcon,
  MailX as NoEmailIcon,
  KeyRound as PasswordIcon,
  // The second factor: a code from the authenticator app on a phone.
  Smartphone as TwoFactorIcon,
  Shield as DataProtectionIcon,
  // A document or PDF.
  FileText as DocumentIcon,
  // A change history, an earlier value.
  RotateCcwClock as HistoryIcon,
  BadgeCheck as CertificateIcon,
  Banknote as PaidIcon,
  Wallet as PaymentBatchIcon,
  CreditCard as BankDetailsIcon,
  // A member's cooperative shares: their part of the whole.
  ChartPie as CoopSharesIcon,
  // A fee, such as a delivery station's.
  Coins as FeeIcon,
  // A date something falls due, such as the next payment.
  CalendarClock as DueDateIcon,
  // The mark of a page that has no content yet.
  Sprout as PlaceholderIcon,
} from "lucide-react";
