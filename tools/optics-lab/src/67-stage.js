// =====================================================================
// Stage -- the bench opened with only what has been taught so far (docs/STAGED-CONTROLS.md).
//   ?stage=1 reflection and refraction, 2 lenses and ray tracing, 3 mirrors and the lens equation, 4 magnification and
//   instruments, 5 waves: slits, 6 polarization
//   no stage=, or 7    everything, exactly as without the option
// FROM says at which stage each control first appears; a name not listed belongs to the whole bench. What a task hides or
// a link covers stays so at every stage, and in "All controls" too; what a task or a set-up asks for by name (allow=lens,
// show=orders, a layer that is on in setup=, the aperture it opens with) is there at any stage.
// Cover -- what a link can put under a "Show the …" button (?cover=wavelength,meters,images), to be worked out first.
// =====================================================================
const Stage = {
  LAST: 7,
  FROM: { 'tab.rays': 1, 'tab.waves': 5, 'tab.pol': 6,
    // Rays: + Add Element, the View menu, the settings and the choices on the card, the images
    'add.laser': 1, 'add.flat': 1, 'add.block': 1, 'add.half': 1, 'add.screen': 1, 'add.object': 2, 'add.lamp': 2, 'add.beam': 2, 'add.lens+': 2, 'add.lens-': 3, 'add.concave': 3, 'add.convex': 3,
    'view.angles': 1, 'view.grid': 1, 'view.images': 2, 'view.extend': 2, images: 2, equation: 3, m: 4, 'chip.lens': 3, 'chip.mirror': 3,
    'field.x': 1, 'field.y': 1, 'field.angle': 1, 'field.n': 1, 'field.width': 1, 'field.height': 1, 'field.radius': 1, 'field.f': 2,
    // Waves: sources, apertures, layers, read-outs
    'src.laser': 5, named: 5, 'ap.single': 5, 'ap.double': 5, 'ap.grating': 5, 'ap.wire': 5, 'layer.orders': 5, 'layer.minima': 5, 'layer.angles': 5, 'row.angle': 5, 'row.position': 5, 'row.width': 5, 'row.spacing': 5, 'row.orders': 5,
    // Polarization
    'psrc.unpol': 6, 'psrc.linear': 6, 'pel.polarizer': 6, 'layer.components': 6, 'row.out': 6,
    // the whole bench: thin films, presets, Real and Chromatic, prism, white light, dispersion, partial reflections, two lines,
    // white and paired sources, N slits, round hole, envelope, top view, wave plates, circular light, Reflection, 3D, Run
  },
  // the first stage of each formula of the Info card, in the order Panel.info and ModePanel.info list them
  INFO: { rays: [1, 1, 1, 3, 4, 3], waves: [5, 5, 5, 5, 7, 7], pol: [6, 6, 6, 7, 7, 7], film: [] },
  NOTE: { rays: ['', 'Rays: reflection and refraction', 'Rays through lenses, and images', 'Mirrors, lenses and the lens equation', 'Lenses together: images and instruments', 'An open bench for ray tracing', 'An open bench for ray tracing'], pol: 'Light through polarizers' },
  // the stage the address asks for: 1 to 6, or 0 for the whole bench (none asked for, the last stage, or nonsense)
  read(search) { let v; try { v = new URLSearchParams(search == null ? location.search : search).get('stage'); } catch (e) { return 0; }
    return /^[1-9]$/.test(v || '') && +v < Stage.LAST ? +v : 0; },
};
const Cover = {
  WORDS: { wavelength: ['waves', 'Show the wavelength', 'The wavelength, and every number worked out from it, are covered: measure them first'],
    meters: ['pol', 'Show the percentages', 'The percentages are covered: work them out first'],
    images: ['rays', 'Show the image numbers', 'What the bench knows about each image is covered: work it out first'] },
  read(list) { return new Set((list || []).filter((w) => Object.prototype.hasOwnProperty.call(Cover.WORDS, w))); },
};
