/**
 * A chip set (DEC-402): a label and a list of items shown as chips. They are not buttons and nothing happens on press,
 * so they are a plain list, not links or controls. Styles: .chipset in app/pages.css.
 */
export function ChipSet({ label, items }: { label: string; items: readonly string[] }) {
  return (
    <div className="chipset">
      <p>{label}</p>
      <ul className="chips">
        {items.map((item) => (
          <li className="chip" key={item}>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
