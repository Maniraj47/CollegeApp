/** Lower-cases, joins contractions ("can't" -> "cant") and splits into words. */
export const tokenize = (text: string): string[] =>
  text.toLowerCase().replace(/['’`]/g, '').split(/[^a-z0-9]+/).filter(Boolean);

// Little glue words. They still count, but much less than words like "pointers".
export const STOP_WORDS = new Set(('a an the and or but if so of in on at to for from by with about into over after before between during under '
  + 'is am are was were be been being do does did done have has had having will would can could should may might must shall '
  + 'i me my mine we us our you your he she it its they them their this that these those there here who whom what which when where why how '
  + 'not no nor dont doesnt didnt cant cannot couldnt wont isnt arent wasnt im ive id ill youre theyre lets '
  + 'very too much many more most some any all every each just only even also still again ever never always really quite '
  + 'up down out off then than as because while until since ago now today yesterday tomorrow tonight morning evening afternoon night weekend '
  + 'monday tuesday wednesday thursday friday saturday sunday daily last next first late early soon single '
  + 'one two three got get gets getting go goes going come comes make makes made making take takes keep keeps say says said see like '
  + 'someone somebody anyone anybody everyone everybody nobody noone something anything nothing everything other another own same such '
  + 'through via till love loves way lot lots bit kind sort yes ok okay oh hey hi hello pls plz percent below').split(' '));

export const PLACES = [
  'hostel', 'library', 'campus', 'college', 'canteen', 'cafeteria', 'mess', 'lab', 'auditorium', 'classroom', 'ground',
  'gym', 'airport', 'railway station', 'station', 'bus stop', 'parking', 'main gate', 'gate', 'office', 'seminar hall',
  'a block', 'b block', 'c block', 'd block', 'dorm',
];
