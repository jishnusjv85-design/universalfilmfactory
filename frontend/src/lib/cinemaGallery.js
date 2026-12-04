// UCF cinema museum: curated editorial milestones; linked imagery is credited per exhibit.
// Each exhibit has a specific archival visual; modern titles may use labelled related photographs.
// Commons file records remain the authority for rights and attribution.
// Images are served from our own site (public/images/gallery/), downloaded once by
// scripts/fetch-gallery-images.mjs — Wikimedia rate-limits hotlinked originals.
// `page` still links each image to its Commons record for credit and rights.
export const galleryPath = (file) => '/images/gallery/' + file
  .normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/\.jpeg$/, '.jpg')
  .replace(/[^a-z0-9.]+/g, '-').replace(/-+(?=\.)/g, '').replace(/^-+/, '');
const commons = (file, _hash, credit, license = 'Public domain', description = 'Archival image') => ({
  src: galleryPath(file),
  file,
  page: 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(file.replaceAll(' ', '_')),
  credit, license, description
});
export const media = {
  horse: commons('The Horse in Motion.jpg','7/73','Eadweard Muybridge'),
  lumiere: commons('Sortie-usine-Lumiere-versions.jpg','1/18','Lumière brothers; compilation by Manuel Schmalstieg','Public domain','Three versions of the film'),
  moon: commons('Trip-to-moon-1902.jpg','f/fa','Georges Méliès'),
  raja: commons('A scene from film, Raja Harishchandra, 1913.jpg','5/5f','Dadasaheb Phalke'),
  kid: commons('Chaplin The Kid.jpg','6/6e','Charles Chaplin Productions'),
  metropolis: commons('Boris Bilinski - Filmplakat für Metropolis restored.jpg','d/d3','Boris Bilinski','Public domain','Restored original poster'),
  alam: commons('Still from \'Alam Ara\' ("Jewel of the World") 1931 (14214262634).png','0/08','National Film Archive of India / Mahal Movies','CC BY 4.0','Archival still'),
  baahubali: commons('Bahubali Set in RFC.jpg','c/c5','Srilakshmi1991','CC BY 4.0','Film set at Ramoji Film City, photographed in 2019'),
  parasite: commons('Parasite (film) director and cast in 2019.jpg','e/e1','Kinocine PARKJEAHWAN4wiki','CC BY-SA 4.0','Director and cast, 2019'),
  light: commons('Cast and Crew at All We Imagine As Light Press Conference at 2024 Cannes Film Festival 5.jpg','2/27','John Sears / WikiPortraits','CC BY-SA 4.0','Cannes press conference, 2024'),
  virtual: commons('PLAZAMEDIA Production Still FCB 125 Jahre.jpg','5/50','Mikel Saundra','CC BY-SA 4.0','LED volume virtual production, 2025')
};
const archiveFiles = {
  "Roundhay Garden Scene": {
    "file": "LouisLePrinceFirstFilmEver RoundhayGardenScene.jpg",
    "hash": "6/65",
    "credit": "Louis Le Prince",
    "license": "Public domain",
    "description": "Surviving 1888 film frame"
  },
  "Cinema arrives in Bombay": {
    "file": "Watson's Hotel, Bombay.jpg",
    "hash": "3/32",
    "credit": "Historical photograph; see archive record",
    "license": "Public domain",
    "description": "Historic Watson’s Hotel, Bombay"
  },
  "Alice Guy-Blaché": {
    "file": "Alice Guy.jpg",
    "hash": "d/d4",
    "credit": "Gaumont collection",
    "license": "Public domain",
    "description": "Portrait of Alice Guy, 1896"
  },
  "The Story of the Kelly Gang": {
    "file": "The Story of the Kelly Gang 1906.jpg",
    "hash": "4/4f",
    "credit": "Original production; see archive record",
    "license": "Public domain",
    "description": "1906 film image"
  },
  "Keechaka Vadham": {
    "file": "R. Nataraja Mudaliar.jpg",
    "hash": "8/8a",
    "credit": "Unknown photographer / Madras Mail",
    "license": "Public domain (India)",
    "description": "Director R. Nataraja Mudaliar, archival portrait published in 1936; the film is lost"
  },
  "Battleship Potemkin": {
    "file": "Soldati potemkin.jpg",
    "hash": "f/fa",
    "credit": "Original film production",
    "license": "Public domain",
    "description": "Frame from the 1925 film"
  },
  "The Jazz Singer": {
    "file": "The Jazz Singer 1927 Poster.jpg",
    "hash": "d/d2",
    "credit": "Warner Bros.",
    "license": "Public domain (US)",
    "description": "Original 1927 film poster"
  },
  "Regional voices": {
    "file": "Kalidas 1931 still.jpg",
    "hash": "0/03",
    "credit": "Original film production",
    "license": "Public domain (India)",
    "description": "Still from Kalidas (1931)"
  },
  "Kisan Kanya": {
    "file": "Kisan Kanya poster.jpg",
    "hash": "3/39",
    "credit": "Original film production",
    "license": "Public domain (India)",
    "description": "1937 film poster"
  },
  "Snow White and the Seven Dwarfs": {
    "file": "Snow white 1937 trailer screenshot.jpg",
    "hash": "b/b0",
    "credit": "Walt Disney Productions",
    "license": "See archive license",
    "description": "Promotional trailer frame"
  },
  "The Wizard of Oz": {
    "file": "Judy Garland in The Wizard of Oz trailer.jpg",
    "hash": "6/61",
    "credit": "MGM",
    "license": "Public domain (US)",
    "description": "Judy Garland in the promotional trailer"
  },
  "Citizen Kane": {
    "file": "CitizenKaneTrailer.jpg",
    "hash": "5/5a",
    "credit": "RKO Radio Pictures",
    "license": "Public domain (US)",
    "description": "Original trailer title frame"
  },
  "Chandralekha": {
    "file": "Chandralekha 1948 ad.jpg",
    "hash": "5/50",
    "credit": "Gemini Studios",
    "license": "Public domain (India)",
    "description": "Original 1948 film advertisement"
  },
  "Bicycle Thieves": {
    "file": "Bicycle-thieves-rain.jpg",
    "hash": "b/b3",
    "credit": "Original film production",
    "license": "See archive license",
    "description": "Scene from Bicycle Thieves"
  },
  "Seven Samurai": {
    "file": "Akirakurosawa-onthesetof7samurai-1953-page88.jpg",
    "hash": "4/48",
    "credit": "Eiga no tomo magazine",
    "license": "Public domain",
    "description": "Akira Kurosawa on the set of Seven Samurai, 1953"
  },
  "Pather Panchali": {
    "file": "Publicity still from Pather Panchali.jpg",
    "hash": "1/15",
    "credit": "Original film production",
    "license": "Public domain",
    "description": "Original publicity still"
  },
  "Mayabazar": {
    "file": "Mayabazar film poster.jpeg",
    "hash": "0/03",
    "credit": "Vijaya Vauhini Studios",
    "license": "Public domain (India)",
    "description": "1957 film poster"
  },
  "Mother India": {
    "file": "Nargis 1945.jpg",
    "hash": "d/d0",
    "credit": "Unknown photographer",
    "license": "Public domain (India)",
    "description": "Archival portrait of lead actress Nargis, 1945"
  },
  "Pyaasa": {
    "file": "Gurudutt - legendary film personality of India, pencil sketch.jpg",
    "hash": "f/f8",
    "credit": "PVRMurty1944",
    "license": "CC0 1.0",
    "description": "Pencil portrait of director and lead actor Guru Dutt"
  },
  "The French New Wave": {
    "file": "François truffaut.jpg",
    "hash": "f/fb",
    "credit": "Dutch National Archives; see file",
    "license": "CC0 1.0",
    "description": "François Truffaut, 1967"
  },
  "Mughal-e-Azam": {
    "file": "MEA wikipedia.jpg",
    "hash": "f/f8",
    "credit": "Deepesh Salgia",
    "license": "CC BY-SA 4.0",
    "description": "2018 Mughal-e-Azam poster image"
  },
  "New Latin American Cinema": {
    "file": "Glauber Rocha, 1967.png",
    "hash": "c/c6",
    "credit": "See archival creator record",
    "license": "See archive license",
    "description": "Brazilian filmmaker Glauber Rocha, 1967"
  },
  "Black Girl": {
    "file": "Ousmane Sembene.jpg",
    "hash": "5/5b",
    "credit": "Laurent Mongis",
    "license": "CC BY-SA 4.0",
    "description": "Portrait of director Ousmane Sembène"
  },
  "Indian parallel cinema": {
    "file": "Adoor Gopalakrishnan 1.jpg",
    "hash": "a/ae",
    "credit": "Vicharam",
    "license": "CC BY-SA 3.0",
    "description": "Portrait of Malayalam filmmaker Adoor Gopalakrishnan"
  },
  "Sholay": {
    "file": "Ramesh Sippy.jpg",
    "hash": "5/5c",
    "credit": "Bollywood Hungama",
    "license": "CC BY 3.0",
    "description": "Director Ramesh Sippy"
  },
  "Jaws": {
    "file": "Steven Spielberg in 1990.jpg",
    "hash": "6/6c",
    "credit": "See archive creator record",
    "license": "See archive license",
    "description": "Director Steven Spielberg in 1990"
  },
  "Star Wars": {
    "file": "George Lucas.jpg",
    "hash": "7/7f",
    "credit": "Joi Ito",
    "license": "CC BY 2.0",
    "description": "Creator and director George Lucas, 2007"
  },
  "16 Vayathinile": {
    "file": "Art Director M.Prabakaran with Director Bharathiraja.jpg",
    "hash": "1/13",
    "credit": "Artdirectorprabakaran",
    "license": "CC BY-SA 4.0",
    "description": "Director Bharathiraja with art director M. Prabakaran"
  },
  "Sankarabharanam": {
    "file": "K. Vishwanath at National Film Awards Function 2017.jpg",
    "hash": "6/63",
    "credit": "See archival creator record",
    "license": "See archive license",
    "description": "Director K. Viswanath at the National Film Awards, 2017"
  },
  "Nayakan": {
    "file": "Mani Ratnam at the Oh Kadhal Kanmani aka OK Kanmani Audio Success Meet.jpg",
    "hash": "a/a8",
    "credit": "Sriram Narasimhan",
    "license": "CC BY-SA 3.0",
    "description": "Director Mani Ratnam in 2015"
  },
  "Akira and Spirited Away": {
    "file": "Hayao Miyazaki (24685943181).jpg",
    "hash": "8/84",
    "credit": "See archive creator record",
    "license": "CC BY 2.0",
    "description": "Spirited Away director Hayao Miyazaki"
  },
  "Jurassic Park": {
    "file": "Steven Spielberg - GianAngelo Pistoia 1 (cropped).jpg",
    "hash": "5/50",
    "credit": "GianAngelo Pistoia",
    "license": "CC BY-SA 3.0",
    "description": "Director Steven Spielberg, September 1993"
  },
  "Toy Story": {
    "file": "JohnLasseterOct2011.jpg",
    "hash": "b/b0",
    "credit": "See archive creator record",
    "license": "CC BY 2.0",
    "description": "Toy Story director John Lasseter at Austin Film Festival, 2011"
  },
  "Digital cinema": {
    "file": "Redonecamera.JPG",
    "hash": "0/07",
    "credit": "Non-dropframe",
    "license": "CC BY 3.0",
    "description": "RED ONE digital cinema camera, 2008"
  },
  "Avatar": {
    "file": "JamesCameronCCJuly09.jpg",
    "hash": "8/86",
    "credit": "See archive creator record",
    "license": "See archive license",
    "description": "James Cameron presenting Avatar at Comic-Con, 2009"
  },
  "Enthiran": {
    "file": "Enthiran sequel 2.0 set photo.jpg",
    "hash": "8/86",
    "credit": "Bollywood Hungama",
    "license": "CC BY 3.0",
    "description": "Cast and crew on the set of Enthiran’s sequel 2.0, 2015"
  },
  "RRR": {
    "file": "S. S. Rajamouli at RRR promotions.jpg",
    "hash": "d/d5",
    "credit": "Bollywood Hungama",
    "license": "CC BY 3.0",
    "description": "Director S. S. Rajamouli at RRR promotions"
  },
  "Preserving the future": {
    "file": "Film vault.jpg",
    "hash": "0/09",
    "credit": "JoyArchives",
    "license": "CC BY 4.0",
    "description": "Film reels stored in an archival vault; illustrative archive photograph"
  }
};
const archiveImage = title => {
  const a = archiveFiles[title];
  return a ? { ...commons(a.file,a.hash,a.credit,a.license,a.description), file: a.file } : null;
};
const wiki = title => 'https://en.wikipedia.org/wiki/' + encodeURIComponent(title.replaceAll(' ', '_'));
const exhibit = (year,title,region,country,description,topic,image=null,source=null) => ({
  year,title,region,country,description,image: image || archiveImage(title),source:source || wiki(topic)
});
export const rooms = [
  {id:'motion', title:'The birth of motion', period:'1878–1906', intro:'Before the feature film, a series of photographs became an illusion of life.', items:[
    exhibit('1878','The Horse in Motion','World','USA','Eadweard Muybridge’s sequential photographs reveal a galloping horse frame by frame.','The Horse in Motion',media.horse),
    exhibit('1888','Roundhay Garden Scene','World','United Kingdom','Louis Le Prince records a brief garden scene, widely regarded as the earliest surviving motion-picture film.','Roundhay Garden Scene',null,'https://commons.wikimedia.org/wiki/File:Roundhay_Garden_Scene_(1888).webm'),
    exhibit('1895','Workers Leaving the Lumière Factory','World','France','The Lumière brothers help establish projected cinema as a shared public experience.','Workers Leaving the Lumière Factory',media.lumiere),
    exhibit('1896','Cinema arrives in Bombay','India','Maharashtra','Moving pictures are screened at Watson’s Hotel on 7 July, bringing the new medium to Indian audiences.','Cinema of India'),
    exhibit('1896–1900s','Alice Guy-Blaché','World','France / USA','A pioneering woman filmmaker explores fiction, performance and early narrative cinema.','Alice Guy-Blaché'),
    exhibit('1902','A Trip to the Moon','World','France','Georges Méliès combines theatrical staging, trick photography and fantasy to imagine new worlds.','A Trip to the Moon',media.moon),
    exhibit('1906','The Story of the Kelly Gang','World','Australia','An early feature-length narrative shows cinema’s potential for longer stories.','The Story of the Kelly Gang')
  ]},
  {id:'silent', title:'The silent imagination',period:'1913–1927',intro:'Without spoken dialogue, filmmakers develop a universal language of movement, light and montage.',items:[
    exhibit('1913','Raja Harishchandra','India','Maharashtra','Dadasaheb Phalke’s landmark silent film establishes Indian feature filmmaking.','Raja Harishchandra',media.raja),
    exhibit('1910s','Keechaka Vadham','India','Tamil cinema','R. Nataraja Mudaliar pioneers silent filmmaking in South India.','Keechaka Vadham'),
    exhibit('1921','The Kid','World','USA','Charlie Chaplin combines comedy and tenderness through the expressive power of silent images.','The Kid (1921 film)',media.kid),
    exhibit('1925','Battleship Potemkin','World','Soviet Union','Sergei Eisenstein demonstrates how montage creates rhythm and emotional meaning.','Battleship Potemkin'),
    exhibit('1927','Metropolis','World','Germany','Fritz Lang imagines a futuristic city with monumental sets, miniatures and effects.','Metropolis (1927 film)',media.metropolis),
    exhibit('1927','The Jazz Singer','World','USA','A landmark synchronized-dialogue feature accelerates the transition to sound.','The Jazz Singer')
  ]},
  {id:'voice',title:'When cinema found its voice',period:'1931–1948',intro:'Dialogue, music, colour and animation transform the theatre into a richer sensory experience.',items:[
    exhibit('1931','Alam Ara','India','Hindi / Urdu','India’s first talkie introduces a new era of dialogue and song.','Alam Ara',media.alam),
    exhibit('1931–1938','Regional voices','India','Tamil / Telugu / Marathi / Kannada / Malayalam','Kalidas, Bhakta Prahlada, Ayodhyecha Raja, Sati Sulochana and Balan mark the rise of regional sound cinema.','Cinema of India'),
    exhibit('1937','Kisan Kanya','India','Hindi cinema','An early landmark of indigenous Indian colour filmmaking.','Kisan Kanya'),
    exhibit('1937','Snow White and the Seven Dwarfs','World','USA','The Disney feature demonstrates the artistic and commercial possibilities of full-length animation.','Snow White and the Seven Dwarfs (1937 film)'),
    exhibit('1939','The Wizard of Oz','World','USA','Technicolor fantasy brings new expressive possibilities to production design and the screen.','The Wizard of Oz'),
    exhibit('1941','Citizen Kane','World','USA','Deep-focus cinematography and nonlinear storytelling reshape the language of film.','Citizen Kane'),
    exhibit('1948','Chandralekha','India','Tamil / Hindi','Gemini Studios creates a grand spectacle that connects South Indian filmmaking with national audiences.','Chandralekha (1948 film)',null,'https://commons.wikimedia.org/wiki/Category:Chandralekha_(1948_film)'),
    exhibit('1948','Bicycle Thieves','World','Italy','Italian neorealism turns everyday struggles and city streets into powerful cinema.','Bicycle Thieves')
  ]},
  {id:'golden',title:'The golden age and new waves',period:'1950–1970',intro:'A thousand cinematic languages emerge, from intimate realism to epic storytelling.',items:[
    exhibit('1954','Seven Samurai','World','Japan','Akira Kurosawa’s ensemble action drama influences generations of international filmmakers.','Seven Samurai'),
    exhibit('1955','Pather Panchali','India','Bengali cinema','Satyajit Ray brings the intimate human stories of rural Bengal to international audiences.','Pather Panchali',null,'https://www.moma.org/collection/works/301157'),
    exhibit('1957','Mayabazar','India','Telugu / Tamil','Myth, comedy, music and ingenious effects create a landmark of South Indian studio filmmaking.','Mayabazar'),
    exhibit('1957','Mother India','India','Hindi cinema','Mehboob Khan’s epic explores motherhood, rural hardship and moral resolve.','Mother India'),
    exhibit('1957','Pyaasa','India','Hindi cinema','Guru Dutt’s poetic storytelling and music explore the struggles of an artist.','Pyaasa'),
    exhibit('1959–1960s','The French New Wave','World','France','A generation of filmmakers challenges studio conventions through location shooting, editing and personal expression.','French New Wave'),
    exhibit('1960','Mughal-e-Azam','India','Hindi / Urdu','K. Asif brings immense historical spectacle, music and craftsmanship to Indian screens.','Mughal-e-Azam'),
    exhibit('1965–1970s','New Latin American Cinema','World','Latin America','Innovative independent filmmaking challenges conventions and explores local cultures and histories.','New Latin American Cinema'),
    exhibit('1966','Black Girl','World','Senegal / France','Ousmane Sembène’s work becomes a landmark of African feature cinema.','Black Girl (1966 film)'),
    exhibit('1969–1980s','Indian parallel cinema','India','Hindi / Kannada / Malayalam','Bhuvan Shome, Samskara, Elippathayam and Amma Ariyan embody diverse independent filmmaking traditions.','Parallel cinema')
  ]},
  {id:'spectacle',title:'The global spectacle',period:'1970–2009',intro:'Blockbusters, regional masterpieces and digital tools widen the possibilities of cinema.',items:[
    exhibit('1975','Sholay','India','Hindi cinema','The enduring action adventure blends western influences with Indian popular storytelling.','Sholay'),
    exhibit('1975','Jaws','World','USA','A new era of wide theatrical releases and summer blockbusters takes shape.','Jaws (film)'),
    exhibit('1977','Star Wars','World','USA','Miniatures, optical effects and sound design create an expansive screen universe.','Star Wars (film)'),
    exhibit('1977','16 Vayathinile','India','Tamil cinema','Bharathiraja brings rural landscapes and emotionally direct performances to mainstream Tamil film.','16 Vayathinile'),
    exhibit('1980','Sankarabharanam','India','Telugu cinema','Classical music becomes the central language of a deeply influential musical drama.','Sankarabharanam (1980 film)'),
    exhibit('1987','Nayakan','India','Tamil cinema','Mani Ratnam combines personal tragedy, crime and richly textured visual storytelling.','Nayakan'),
    exhibit('1988–2001','Akira and Spirited Away','World','Japan','Japanese animation demonstrates its global artistic reach through striking worlds and distinctive storytelling.','Anime'),
    exhibit('1993','Jurassic Park','World','USA','Digital creatures and practical effects combine to transform the vocabulary of visual effects.','Jurassic Park (film)'),
    exhibit('1995','Toy Story','World','USA','The first fully computer-animated feature opens a new chapter for animation.','Toy Story'),
    exhibit('2000s','Digital cinema','Technology','Global','Digital cameras, nonlinear editing and digital projection expand production and exhibition.','Digital cinema'),
    exhibit('2009','Avatar','World','USA','Performance capture, digital worlds and stereoscopic exhibition reach an unprecedented scale.','Avatar (2009 film)')
  ]},
  {id:'future',title:'One world, many screens',period:'2010–2026',intro:'Regional voices reach global audiences, while filmmaking technology and preservation evolve together.',items:[
    exhibit('2010','Enthiran','India','Tamil cinema','Ambitious visual effects and science fiction expand the scale of Indian commercial filmmaking.','Enthiran'),
    exhibit('2015–2017','Baahubali','India','Telugu / Tamil','Large-scale sets, visual effects and worldbuilding reach audiences across languages.','Baahubali (franchise)',media.baahubali),
    exhibit('2019','Parasite','World','South Korea','Bong Joon-ho’s genre-crossing social drama reaches new global audiences and wins Best Picture in 2020.','Parasite (2019 film)',media.parasite),
    exhibit('2022–2023','RRR','India','Telugu cinema','Telugu spectacle reaches a worldwide audience; Naatu Naatu wins the 2023 original song Oscar.','RRR',null,'https://www.oscars.org/oscars/ceremonies/2023'),
    exhibit('2024','All We Imagine as Light','India','Malayalam / Hindi','Payal Kapadia’s film wins the Grand Prix at Cannes, celebrating contemporary independent Indian cinema.','All We Imagine as Light',media.light,'https://www.festival-cannes.com/en/f/all-we-imagine-as-light/'),
    exhibit('2020s–2026','The next image','Technology','Global','LED volumes, real-time rendering, immersive sound and AI-assisted workflows expand the filmmaker’s toolkit.','Virtual production',media.virtual),
    exhibit('Today','Preserving the future','India','Film archives','Restoration of original negatives and prints ensures that future generations can experience cinematic heritage.','Film Heritage Foundation',null,'https://filmheritagefoundation.co.in/')
  ]}
];
export const craft = [
  ['Evolution of the camera','From hand-cranked cameras to 35mm, 70mm and digital cinematography.','https://en.wikipedia.org/wiki/Movie_camera'],
  ['Art of the film poster','Hand-painted posters, lobby cards, advertisements and contemporary graphic design.','https://commons.wikimedia.org/wiki/Category:Film_posters_of_India'],
  ['People behind cinema','Writers, directors, cinematographers, editors, composers, performers and technicians.','https://www.bfi.org.uk/'],
  ['Preserving cinema','Restoring film reels and safeguarding the original images and sounds of cinema.','https://filmheritagefoundation.co.in/']
];
