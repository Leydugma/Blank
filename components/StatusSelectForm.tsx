"use client";

function slug(status: string): string {
  return status.toLowerCase().replace(/\s+/g, "-");
}

export default function StatusSelectForm({
  action,
  hidden,
  options,
  current,
}: {
  action: (formData: FormData) => void;
  hidden: Record<string, string | number>;
  options: readonly string[];
  current: string;
}) {
  return (
    <form action={action} className="inline-form">
      {Object.entries(hidden).map(([key, value]) => (
        <input key={key} type="hidden" name={key} value={value} />
      ))}
      <select
        name="status"
        defaultValue={current}
        className={`status-select chip-${slug(current)}`}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </form>
  );
}
