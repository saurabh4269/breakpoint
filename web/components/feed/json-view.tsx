/** Pretty JSON with light syntax colour. Keys listed in `highlight` get the accent. */
export function JsonView({ value, highlight = [] }: { value: unknown; highlight?: string[] }) {
  const text = JSON.stringify(value, null, 2);
  const parts = text.split(/("(?:\\.|[^"\\])*"(?:\s*:)?|\b-?\d+(?:\.\d+)?\b|\btrue\b|\bfalse\b|\bnull\b)/g);
  return (
    <pre className="max-h-[360px] overflow-auto rounded-xl bg-ink p-4 font-mono text-[11.5px] leading-relaxed text-[#9a9aa0]">
      {parts.map((p, i) => {
        if (/^".*":$/.test(p)) {
          const key = p.slice(1, -2);
          return (
            <span key={i} className={highlight.includes(key) ? "text-[#ff8a6b]" : "text-[#e7e7e4]"}>
              {p}
            </span>
          );
        }
        if (p.startsWith('"')) return <span key={i} className="text-[#a8d8b9]">{p}</span>;
        if (/^-?\d/.test(p)) return <span key={i} className="text-[#f2c879]">{p}</span>;
        if (/^(true|false|null)$/.test(p)) return <span key={i} className="text-[#b9a6f2]">{p}</span>;
        return <span key={i}>{p}</span>;
      })}
    </pre>
  );
}
