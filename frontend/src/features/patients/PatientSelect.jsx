// Chooses which patient a caregiver page is showing.
export default function PatientSelect({ patients, viewing, onChange }) {
  return (
    <label className="flex items-center gap-3 rounded-full bg-white py-2 pl-2 pr-5 ring-1 ring-sand">
      <span className="grid h-10 w-10 place-items-center rounded-full bg-sun-100 text-xl" aria-hidden>{viewing.avatar}</span>
      <span className="leading-tight">
        <span className="block text-sm text-ink-soft">Showing</span>
        <select
          aria-label="Patient"
          value={viewing.id}
          onChange={(e) => onChange(e.target.value)}
          className="bg-transparent font-bold"
        >
          {patients.map((p) => <option key={p.id} value={p.id}>{p.displayName}</option>)}
        </select>
      </span>
    </label>
  )
}
