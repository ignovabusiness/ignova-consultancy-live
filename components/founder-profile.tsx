import type { Author } from "~/lib/authors";
import { reveal } from "./plates";
import { StatementList } from "./statement-list";
import "./founder-profile.css";

/**
 * The Founder's profile on About (DEC-402 batch 2, design 3292f31c): the name and role, the experience, the bio and the
 * qualifications, and the photograph beside them (4:5, object-fit cover) once the Founder has added one. Until then
 * there is no empty box (the UX Consultant's review, the Product Manager's decision): the profile has the width alone.
 * The profile comes from content/authors/founder.md, which the Founder fills in the blog editor (DEC-390 item 3); its
 * placeholders show as they are, and nothing is invented. The page may add the areas of expertise (an h3 statement list)
 * and the professional foundations, which sit above the qualifications (DEC-403). Styles: components/founder-profile.css.
 */
export function FounderProfile({ author: f, expertise = [], foundations }: { author: Author; expertise?: readonly string[]; foundations?: string }) {
  const profile = (
    <div className="profile" {...reveal(f.photo ? 120 : 0)}>
      <p className="name">
        {f.name} {f.role && <span>· {f.role}</span>}
      </p>
      {f.experience && <p className="muted">{f.experience}</p>}
      {f.bio && <p className="muted">{f.bio}</p>}
      {expertise.length > 0 && <StatementList label="Areas of expertise" points={expertise} />}
      {foundations && <p className="muted">{foundations}</p>}
      {f.qualifications.length > 0 && <StatementList label="Qualifications" points={f.qualifications} />}
    </div>
  );
  if (!f.photo) return profile;
  return (
    <div className="profile-grid">
      <div {...reveal()}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a static export serves the photograph as it is */}
        <img className="profile-photo" src={f.photo} alt={f.photoAlt} width={480} height={600} />
      </div>
      {profile}
    </div>
  );
}
