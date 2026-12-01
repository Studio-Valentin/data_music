// =============================================================
// genres.js — Classification des genres et des styles.
//
// Discogs décrit chaque disque avec deux niveaux :
//   - le GENRE, large (15 au total : Electronic, Jazz, Rock…) ;
//   - le STYLE, fin (des centaines : Acid House, Deep House, Dub Techno…).
// Chaque style appartient à un genre. Cette liste reprend les noms
// utilisés par Discogs, pour que les données importées s'y rangent
// directement.
//
// Elle sert à :
//   - ranger les styles par genre dans le filtre « Style » ;
//   - ordonner les genres de façon stable.
// Un style absent de la liste reste utilisable : il est rangé dans « Autres ».
// (Un même style peut exister dans deux genres chez Discogs, ex. Afrobeat
// en Jazz et en Funk / Soul : on le range dans le premier genre où il apparaît.)
// =============================================================

export const GENRES = {
  Electronic: [
    'Abstract', 'Acid', 'Acid House', 'Acid Jazz', 'Ambient', 'Bassline', 'Beatdown', 'Berlin-School', 'Big Beat',
    'Bleep', 'Breakbeat', 'Breakcore', 'Breaks', 'Broken Beat', 'Chicago House', 'Chillwave', 'Chiptune', 'Dance-pop',
    'Dark Ambient', 'Darkwave', 'Deep House', 'Deep Techno', 'Detroit Techno', 'Disco', 'Downtempo', 'Drone',
    'Drum n Bass', 'Dub Techno', 'Dubstep', 'EBM', 'Electro', 'Electro House', 'Electroclash', 'Euro House',
    'Euro-Disco', 'Eurodance', 'Experimental', 'Footwork', 'French House', 'Future Jazz', 'Gabber', 'Garage House',
    'Ghetto House', 'Glitch', 'Goa Trance', 'Grime', 'Happy Hardcore', 'Hard House', 'Hard Techno', 'Hard Trance',
    'Hardcore', 'Hardstyle', 'Hi NRG', 'Hip-House', 'House', 'IDM', 'Illbient', 'Industrial', 'Italo House',
    'Italo-Disco', 'Juke', 'Jungle', 'Leftfield', 'Lo-Fi', 'Minimal', 'Minimal Techno', 'Modern Classical',
    'Musique Concrète', 'New Age', 'New Beat', 'New Wave', 'Noise', 'Nu-Disco', 'Progressive House',
    'Progressive Trance', 'Psy-Trance', 'Schranz', 'Space-Age', 'Speed Garage', 'Synth-pop', 'Synthwave',
    'Tech House', 'Techno', 'Trance', 'Tribal', 'Tribal House', 'Trip Hop', 'UK Funky', 'UK Garage', 'Vaporwave',
  ],
  'Hip Hop': [
    'Bass Music', 'Boom Bap', 'Bounce', 'Cloud Rap', 'Conscious', 'Crunk', 'Cut-up/DJ', 'Drill', 'G-Funk', 'Gangsta',
    'Hardcore Hip-Hop', 'Horrorcore', 'Instrumental', 'Jazzy Hip-Hop', 'Miami Bass', 'Pop Rap', 'Ragga HipHop',
    'RnB/Swing', 'Screw', 'Thug Rap', 'Trap', 'Turntablism',
  ],
  Jazz: [
    'Afro-Cuban Jazz', 'Afrobeat', 'Avant-garde Jazz', 'Big Band', 'Bop', 'Bossa Nova', 'Contemporary Jazz', 'Cool Jazz',
    'Dixieland', 'Easy Listening', 'Free Improvisation', 'Free Jazz', 'Fusion', 'Gypsy Jazz', 'Hard Bop', 'Jazz-Funk',
    'Jazz-Rock', 'Latin Jazz', 'Modal', 'Post Bop', 'Ragtime', 'Smooth Jazz', 'Soul-Jazz', 'Spiritual Jazz', 'Swing',
    'Third Stream', 'Vocal',
  ],
  'Funk / Soul': [
    'Boogie', 'Contemporary R&B', 'Free Funk', 'Funk', 'Gospel', 'Minneapolis Sound', 'Neo Soul', 'New Jack Swing',
    'P.Funk', 'Psychedelic', 'Rhythm & Blues', 'Soul', 'Swingbeat', 'UK Street Soul',
  ],
  Rock: [
    'Acid Rock', 'Alternative Rock', 'AOR', 'Art Rock', 'Black Metal', 'Blues Rock', 'Brit Pop', 'Classic Rock',
    'Death Metal', 'Doom Metal', 'Emo', 'Folk Rock', 'Garage Rock', 'Glam', 'Goth Rock', 'Grunge', 'Hard Rock',
    'Heavy Metal', 'Indie Rock', 'Krautrock', 'Math Rock', 'Mod', 'Nu Metal', 'Pop Rock', 'Post Rock', 'Post-Punk',
    'Prog Rock', 'Psychedelic Rock', 'Punk', 'Rock & Roll', 'Rockabilly', 'Shoegaze', 'Soft Rock', 'Space Rock',
    'Stoner Rock', 'Surf', 'Thrash',
  ],
  Reggae: ['Calypso', 'Dancehall', 'Dub', 'Lovers Rock', 'Ragga', 'Reggae', 'Reggae-Pop', 'Rocksteady', 'Roots Reggae', 'Ska', 'Soca'],
  Latin: [
    'Bachata', 'Baião', 'Batucada', 'Bolero', 'Bossanova', 'Cha-Cha', 'Cubano', 'Cumbia', 'Danzon', 'Descarga',
    'Forró', 'Guaguancó', 'Guajira', 'Guaracha', 'Mambo', 'Merengue', 'MPB', 'Nueva Cancion', 'Pachanga', 'Reggaeton',
    'Rumba', 'Salsa', 'Samba', 'Son', 'Son Montuno', 'Tango', 'Tropicália',
  ],
  Pop: ['Ballad', 'Bubblegum', 'Chanson', 'City Pop', 'Europop', 'Indie Pop', 'J-pop', 'K-pop', 'Light Music', 'Schlager', 'Ye-Ye'],
  Blues: [
    'Boogie Woogie', 'Chicago Blues', 'Country Blues', 'Delta Blues', 'Electric Blues', 'Harmonica Blues', 'Jump Blues',
    'Louisiana Blues', 'Modern Electric Blues', 'Piano Blues',
  ],
  'Folk, World, & Country': [
    'African', 'Bluegrass', 'Cajun', 'Celtic', 'Country', 'Flamenco', 'Folk', 'Highlife', 'Hindustani', 'Honky Tonk',
    'Juju', 'Mbalax', 'Soukous', 'Zouk',
  ],
  Classical: ['Baroque', 'Choral', 'Contemporary', 'Impressionist', 'Medieval', 'Modern', 'Neo-Classical', 'Opera', 'Post-Modern', 'Renaissance', 'Romantic'],
  'Stage & Screen': ['Musical', 'Score', 'Soundtrack', 'Theme'],
  'Non-Music': ['Field Recording', 'Interview', 'Spoken Word'],
  "Children's": ['Educational', 'Nursery Rhymes', 'Story'],
  'Brass & Military': ['Brass Band', 'Marches', 'Military'],
}

// Index inverse : style → genre (le premier genre où il apparaît)
export const GENRE_DU_STYLE = {}
for (const [genre, styles] of Object.entries(GENRES)) {
  for (const style of styles) GENRE_DU_STYLE[style] ??= genre
}

// Regroupe une liste d'options de style par genre, dans l'ordre de GENRES :
//   [{ genre: 'Electronic', options: [...] }, …, { genre: null, options: [...] }]
// (genre null = « Autres » : styles inconnus de la classification)
export function grouperParGenre(options) {
  const ordre = [...Object.keys(GENRES), null]
  const groupes = new Map(ordre.map((g) => [g, []]))
  for (const option of options) groupes.get(GENRE_DU_STYLE[option.valeur] ?? null).push(option)
  return ordre.filter((g) => groupes.get(g).length > 0).map((genre) => ({ genre, options: groupes.get(genre) }))
}
