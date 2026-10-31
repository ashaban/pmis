// Project hierarchy helpers. `ids` is the path of ids from the root, so a project's
// sub-tree is every row whose path contains it.
export const PROJECT_TREE_CTE = `
  project_tree as (
    select id, parent_id, name, name::text as path, array[id] as ids
      from projects where parent_id is null
    union all
    select p.id, p.parent_id, p.name, t.path || ' › ' || p.name, t.ids || p.id
      from projects p join project_tree t on p.parent_id = t.id
  )`

// Projects linked to a property directly or through one of its units.
export const PROPERTY_LINKS_SQL = `
  select property_id, project_id from property_projects
  union
  select u.property_id, up.project_id from unit_projects up join units u on u.id = up.unit_id`

// Distinct project ids that count toward each property (linked projects plus descendants).
export const PROPERTY_COST_PROJECTS_CTE = `
  property_cost_projects as (
    select distinct l.property_id, t.id as project_id
      from (${PROPERTY_LINKS_SQL}) l join project_tree t on l.project_id = any(t.ids)
  )`

// Rolls each project's own expense total up through its ancestors.
export function rollup(projects) {
  const byId = new Map(projects.map((p) => [p.id, { ...p, total: Number(p.direct_total) || 0, count: Number(p.direct_count) || 0, children: 0 }]))
  for (const p of projects) {
    let parent = byId.get(p.parent_id)
    if (parent) parent.children += 1
    const seen = new Set([p.id])
    while (parent && !seen.has(parent.id)) {
      parent.total += Number(p.direct_total) || 0
      parent.count += Number(p.direct_count) || 0
      seen.add(parent.id)
      parent = byId.get(parent.parent_id)
    }
  }
  return [...byId.values()]
}
