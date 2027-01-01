export interface CategorySpec {
  name: string;
  parent?: string;
}

export function parseCategorySpecs(entries: string): CategorySpec[] {
  return entries.split(", ").map((entry) => {
    const [name, parent] = entry.split("/");
    return { name, parent };
  });
}
