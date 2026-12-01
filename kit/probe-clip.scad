// Drumline probe clip: holds a piezo disc against a wooden strip (or frame)
// with repeatable pressure from a captive M3 screw.
// Print in PETG, 0.2 mm layers, 4 perimeters. Export to STL from OpenSCAD.

/* [Strip] */
strip_width     = 25;    // mm, width of the veneer strip or frame bar
strip_thickness = 0.5;   // mm, veneer thickness (use frame thickness for the reference clip)

/* [Piezo] */
piezo_diameter  = 27;    // mm, brass disc diameter
piezo_pad       = 3;     // mm, foam or felt pad thickness between screw plate and disc

/* [Clip] */
wall            = 3;     // mm
gap_clearance   = 0.6;   // mm, extra room for the strip
screw_d         = 3.3;   // mm, M3 clearance
nut_w           = 5.7;   // mm, M3 nut across flats
nut_h           = 2.6;   // mm

inner_w = max(strip_width, piezo_diameter) + 2 * gap_clearance;
inner_h = strip_thickness + piezo_pad + 1.2 + gap_clearance;
outer_w = inner_w + 2 * wall;
outer_h = inner_h + 2 * wall;
depth   = piezo_diameter + 2 * wall;

$fn = 64;

module clip_body() {
  difference() {
    cube([outer_w, depth, outer_h]);
    // slot for strip + piezo, open on both ends along the strip
    translate([wall, -1, wall]) cube([inner_w, depth + 2, inner_h]);
    // screw hole through the bottom, centred under the piezo
    translate([outer_w / 2, depth / 2, -1]) cylinder(d = screw_d, h = wall + 2);
    // captive nut pocket in the bottom wall
    translate([outer_w / 2, depth / 2, -0.01]) cylinder(d = nut_w / cos(30), h = nut_h, $fn = 6);
    // cable exit for the piezo leads
    translate([outer_w - wall - 1, depth / 2 - 2, wall]) cube([wall + 2, 4, 3]);
  }
}

// Pressure plate: sits under the piezo; the screw pushes it up evenly.
module pressure_plate() {
  translate([outer_w + 6, 0, 0]) cylinder(d = piezo_diameter - 1, h = 1.2);
}

clip_body();
pressure_plate();
