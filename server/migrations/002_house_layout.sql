-- Sites and houses.
--
-- A property is a site: a standalone house on its own compound, a compound shared by several
-- houses/apartments, or a gorofa (storey building) whose apartments sit on numbered floors.
-- Units carry the room layout. Units can also be linked to the projects that built them
-- specifically, so a shared compound's cost can be split per house.

alter table properties
  add column layout text not null default 'compound'
      check (layout in ('standalone', 'compound', 'gorofa')),
  add column floors int check (floors is null or floors >= 1);
alter table properties drop column kind;

alter table units
  add column floor int,                       -- gorofa only: 0 = ground floor
  add column master_bedrooms int not null default 0,   -- bedrooms with their own toilet
  add column has_living_room boolean not null default true,
  add column has_dining boolean not null default false,
  add column living_dining_combined boolean not null default false,
  add column has_kitchen boolean not null default true,
  add constraint units_master_le_bedrooms check (bedrooms is null or master_bedrooms <= bedrooms),
  add constraint units_master_nonneg check (master_bedrooms >= 0),
  add constraint units_combined_needs_both check (not living_dining_combined or (has_living_room and has_dining));

create table unit_projects (
  unit_id    int not null references units on delete cascade,
  project_id int not null references projects on delete cascade,
  primary key (unit_id, project_id)
);
