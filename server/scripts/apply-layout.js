// Re-organises imported units into their real sites and links them to the projects that
// built them, from a JSON layout (see layouts/houses.json).
//   npm run layout -- layouts/houses.json
// Units keep their tenancies and payments; they are only moved between properties. Safe to
// re-run: properties are matched by name and links are replaced. Project names in the file
// are checked against the ids so a renumbered database fails loudly instead of mislinking.
import fs from 'node:fs'
import { pool, tx } from '../src/db.js'

const file = process.argv[2]
if (!file) {
  console.error('usage: npm run layout -- <layout.json>')
  process.exit(1)
}
const layout = JSON.parse(fs.readFileSync(file, 'utf8'))

await tx(async (c) => {
  const checkProject = async ({ id, name }) => {
    const row = (await c.query('select name from projects where id = $1', [id])).rows[0]
    if (!row) throw new Error(`project ${id} (${name}) does not exist`)
    if (name && row.name !== name) throw new Error(`project ${id} is "${row.name}", layout expects "${name}"`)
    return id
  }
  const findUnit = async (name) => {
    const rows = (await c.query(`select u.id from units u join properties p on p.id = u.property_id
      where u.name = $1 and (p.name = $2 or $2 is null)`, [name, layout.from_property || null])).rows
    if (rows.length === 1) return rows[0].id
    const any = (await c.query('select id from units where name = $1', [name])).rows
    if (any.length !== 1) throw new Error(`unit "${name}": found ${any.length} matches`)
    return any[0].id
  }

  for (const p of layout.properties) {
    const values = [p.layout || 'compound', p.floors || null, p.location || null, p.color || null, p.name]
    let prop = (await c.query('select id from properties where name = $1', [p.name])).rows[0]
    if (prop) {
      await c.query(`update properties set layout = $1, floors = $2, location = coalesce($3, location),
        color = coalesce($4, color), updated_at = now() where name = $5`, values)
    } else {
      prop = (await c.query(`insert into properties (layout, floors, location, color, name)
        values ($1, $2, $3, $4, $5) returning id`, values)).rows[0]
    }

    await c.query('delete from property_projects where property_id = $1', [prop.id])
    for (const proj of p.projects || []) await c.query('insert into property_projects values ($1, $2)', [prop.id, await checkProject(proj)])

    for (const u of p.units) {
      const unitId = await findUnit(u.sheet)
      await c.query(`update units set property_id = $1, name = coalesce($2, name), bedrooms = coalesce($3, bedrooms),
        floor = $4, notes = coalesce($5, notes), updated_at = now() where id = $6`,
      [prop.id, u.name || null, u.bedrooms ?? null, u.floor ?? null, u.notes || null, unitId])
      await c.query('delete from unit_projects where unit_id = $1', [unitId])
      for (const proj of u.projects || []) await c.query('insert into unit_projects values ($1, $2)', [unitId, await checkProject(proj)])
    }
    console.log(`${p.name}: ${p.units.length} unit(s), ${(p.projects || []).length} project link(s)`)
  }

  // Drop the import's placeholder property once it is empty.
  if (layout.from_property) {
    const left = await c.query(`delete from properties p where name = $1
      and not exists (select 1 from units u where u.property_id = p.id) returning id`, [layout.from_property])
    if (left.rowCount) console.log(`removed empty "${layout.from_property}"`)
  }
})
await pool.end()
