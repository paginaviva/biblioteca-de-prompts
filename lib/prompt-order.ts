export interface MostUsedCandidate {
  usageCount: number
  title: string
}

// Descending usage count; ties resolved alphabetically (case-insensitive).
export function compareMostUsedPrompts(
  first: MostUsedCandidate,
  second: MostUsedCandidate,
): number {
  if (first.usageCount !== second.usageCount) {
    return second.usageCount - first.usageCount
  }
  return first.title.localeCompare(second.title, undefined, { sensitivity: "base" })
}
