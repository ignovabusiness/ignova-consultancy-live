/**
 * A wide picture placeholder (DEC-402), where a page earns a picture the Founder has not chosen yet: 16:7, 3:1 from
 * 1024px (Home's hero placeholder is square). Decoration, hidden from screen readers; the picture's alt text is decided
 * when it replaces this. Styles: .ph-wide in app/pages.css.
 */
export function WidePlaceholder() {
  return (
    <div className="ph-wide" aria-hidden="true">
      <svg viewBox="0 0 48 48">
        <rect x="6" y="10" width="36" height="28" rx="3" />
        <path d="M6 33l10-10 8 8 6-6 12 12" />
        <circle cx="32" cy="18" r="3" />
      </svg>
      <span>Image</span>
    </div>
  );
}
