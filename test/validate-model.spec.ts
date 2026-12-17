import { test } from 'vitest'
import { likec4model } from './likec4-model'

// test('Every service has a link to the repository', ({expect }) => {
//   expect.hasAssertions()
//   for (const e of likec4model.elementsOfKind('service')) {
//     // expect.soft allows to accumulate all failures
//     expect.soft(
//       e.links.find(l => l.title === 'Repository'),
//       `Service "${e.id}" has no link to the repository`
//     ).toBeDefined()
//   }
// })

test('Many-to-many relationship allowed only between DB Tables', ({expect }) => {
  for (const r of likec4model.relationshipsWhere({ kind: 'many-to-many' })) {
    expect.soft(
      r.source.kind === 'db-table',
      `Many-to-many relationship "${r.source.id}"->"${r.target.id}" has invalid source`
    ).toBe(true)
    expect.soft(
      r.target.kind === 'db-table',
      `Many-to-many relationship "${r.source.id}"->"${r.target.id}" has invalid target`
    ).toBe(true)
  }
})

// With `test.for` we generate tests for each element of kind `component`
// This improves the output, showing each test failure separately
test.for(
  likec4model
    // Select elements of kind `app`
    .elementsWhere({ kind: 'component' })
    // Map to array of [id, element] tuples, we need it for test names
    .map(e => [e.id, e] as const)
    .toArray(),
)('Component "%s" has technology', ([, e], { expect }) => {
  expect(e.technology).toBeTruthy()
})

// Every PostgreSQL database must describe the data it holds.
// Use 'Unknown' for values not yet collected, and 'n/a' where a question does not apply.
const YES_NO_VALUES = ['Yes', 'No', 'Unknown', 'n/a']
const YES_NO_KEYS = ['stores-pii', 'stores-protected-characteristics', 'shared-externally'] as const
const TEXT_KEYS = ['data-owner', 'data-retention-rules'] as const

test.for(
  likec4model
    .elementsWhere({ kind: 'datastore' })
    .filter(e => e.technology === 'PostgreSQL')
    .map(e => [e.id, e] as const)
    .toArray(),
)('PostgreSQL database "%s" has data attributes', ([, e], { expect }) => {
  const meta = (key: string) => e.getMetadata(key as any)

  // LikeC4 collapses a one-item list (['Case']) to a plain string, so accept either form
  const entities = meta('primary-entities')
  const entityList = entities === undefined ? [] : ([] as string[]).concat(entities)
  expect.soft(
    entityList.length > 0 && entityList.every(v => v.trim() !== ''),
    `primary-entities must be a non-empty list, e.g. ['Case', 'Defendant']`,
  ).toBe(true)

  for (const key of TEXT_KEYS) {
    const value = meta(key)
    expect.soft(
      typeof value === 'string' && value.trim() !== '',
      `${key} must be a non-empty text value`,
    ).toBe(true)
  }

  for (const key of YES_NO_KEYS) {
    expect.soft(YES_NO_VALUES, `${key} must be one of ${YES_NO_VALUES.join(', ')}`).toContain(meta(key))
  }

  if (meta('shared-externally') === 'Yes') {
    const where = meta('shared-externally-where')
    expect.soft(
      typeof where === 'string' && where.trim() !== '',
      `shared-externally-where is required when shared-externally is 'Yes'`,
    ).toBe(true)
  }
})
