/**
 * Pure bounded-state generator.
 *
 * It knows nothing about Coffee. A domain adapter supplies dimensions,
 * materialization, and contract evaluation.
 */
export type Dimension = {
  id: string
  read: string
  values: readonly string[]
  default: string
}

export type Assignment = Record<string, string>

export function enumerateStateSpace(dimensions: readonly Dimension[]): Assignment[] {
  return dimensions.reduce<Assignment[]>(
    (assignments, dimension) => assignments.flatMap((assignment) =>
      dimension.values.map((value) => ({ ...assignment, [dimension.id]: value }))),
    [{}],
  )
}

export function distanceFromDefault(
  dimensions: readonly Dimension[],
  assignment: Assignment,
) {
  return dimensions.filter((dimension) => assignment[dimension.id] !== dimension.default).length
}

export function smallestAssignment<T extends { assignment: Assignment }>(
  dimensions: readonly Dimension[],
  candidates: readonly T[],
) {
  return candidates.slice().sort((left, right) => {
    const distance = distanceFromDefault(dimensions, left.assignment)
      - distanceFromDefault(dimensions, right.assignment)
    if (distance !== 0) return distance
    return JSON.stringify(left.assignment).localeCompare(JSON.stringify(right.assignment))
  })[0]
}

