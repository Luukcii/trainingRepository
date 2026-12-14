// The boxes on a project's page (e.g. World, Kingdoms, Fallen, Alive). Names only until each gets its content.
export function ProjectSections({ sections }: { sections: string[] }) {
  return (
    <ul className="mb-12 grid gap-4 sm:grid-cols-2">
      {sections.map((name) => (
        <li key={name} className="flex min-h-28 items-end rounded-lg border border-line p-5">
          <h2 className="font-medium">{name}</h2>
        </li>
      ))}
    </ul>
  );
}
