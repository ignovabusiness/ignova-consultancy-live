import Link from "next/link";
import { Plate, reveal, WipeHeading } from "./plates";
import { Keep, keepTogether } from "./keep";

/**
 * The dark closing plate (DEC-402, as Home's close): a question, a line, the one filled button and, if asked for,
 * "Contact us". Styles: .page-close in app/pages.css.
 */
export function Close({ title, text, contactUs = true }: { title: string; text: string; contactUs?: boolean }) {
  return (
    <Plate theme="dark" className="end page-close">
      <div className="wrap close">
        <WipeHeading>{title}</WipeHeading>
        <p className="lede" {...reveal()}>
          {keepTogether(text)}
        </p>
        <div className="actions">
          <Link className="btn primary big" href="/book/" data-forward>
            <span>
              <Keep>Book a free 30-minute consultation</Keep>
            </span>
          </Link>
          {contactUs && (
            <Link className="btn secondary big on-dark" href="/contact/">
              Contact us
            </Link>
          )}
        </div>
      </div>
    </Plate>
  );
}
