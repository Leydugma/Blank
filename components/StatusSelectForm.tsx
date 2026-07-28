"use client";

export default function StatusSelectForm({
  action,
  hidden,
  options,
  current,
}: {
  action: (formData: FormData) => void;
  hidden: Record<string, string | number>;
  options: { value: string; label: string }[];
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
        className={`status-select chip-${current}`}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </form>
  );
}
