// Seed catalogue: the pieces from the original Ambara 2.0 site.
// Upserted on every API start, so editing this file and restarting updates the shop.

const ADULT = ['XS', 'S', 'M', 'L', 'XL'];
const KIDS = ['2-3Y', '4-5Y', '6-7Y', '8-9Y'];
const FREE = ['Free size'];

const ai = (f) => `img/ai/${f}.jpg`;

const SINGLES = [
  { id: 'gulnaar', name: 'Gulnaar Kundan Bridal Lehenga', category: 'Lehengas', town: 'Lucknow, Uttar Pradesh', fabric: 'Silk velvet with zardozi and kundan', price: 380000, weeks: 16, tag: 'Bridal couture', bridal: true, image: ai('gulnaar'), description: 'Our signature bridal piece. Crimson silk velvet worked in zardozi, with a veil-weight organza dupatta that flies when you move.' },
  { id: 'n1', name: 'Basant Mirror-work Lehenga', category: 'Lehengas', town: 'Jaipur, Rajasthan', fabric: 'Raw silk with gota and mirror work', price: 245000, weeks: 12, tag: 'New', image: 'img/n/n1.jpg', description: 'Marigold raw silk alive with hand-set mirrors and gota patti, made for haldi mornings in the haveli.' },
  { id: 'l2', name: 'Rani Zardozi Lehenga', category: 'Lehengas', town: 'Lucknow, Uttar Pradesh', fabric: 'Silk with zardozi', price: 295000, weeks: 14, tag: 'Bridal couture', bridal: true, image: 'img/e/l2.jpg', description: 'Red and gold zardozi lehenga with a cathedral-length dupatta that trails down palace steps.' },
  { id: 'n2', name: 'Sitara Ombre Sequin Lehenga', category: 'Lehengas', town: 'Lucknow, Uttar Pradesh', fabric: 'Georgette with hand-set sequins', price: 165000, weeks: 9, image: ai('n2'), description: 'Pastel ombre georgette covered in hand-set sequins that move like starlight at the sangeet.' },
  { id: 'l1', name: 'Chandni Net Lehenga', category: 'Lehengas', town: 'Lucknow, Uttar Pradesh', fabric: 'Net with silver mukaish', price: 118000, weeks: 8, image: ai('l1'), description: 'Sage net lehenga with silver mukaish and a sheer dupatta, for moonlit evenings.' },
  { id: 'n12', name: 'Meenakshi Kanjeevaram Saree', category: 'Sarees', town: 'Kanchipuram, Tamil Nadu', fabric: 'Pure mulberry silk with real zari', price: 184000, weeks: 12, tag: 'Heirloom', bridal: true, image: ai('n12'), description: 'Rust and gold mulberry silk with temple borders joined by hand in the korvai technique.' },
  { id: 's5', name: 'Rajkumari Banarasi Katan Saree', category: 'Sarees', town: 'Banaras, Uttar Pradesh', fabric: 'Pure katan silk with real zari', price: 128000, weeks: 10, tag: 'Bestseller', bridal: true, image: ai('s5'), description: 'Deep maroon katan silk with gold temple borders, the kind of saree that is handed down.' },
  { id: 's3', name: 'Panna Paithani Saree', category: 'Sarees', town: 'Paithan, Maharashtra', fabric: 'Pure silk, tapestry-woven pallu', price: 96000, weeks: 10, image: ai('s3'), description: 'Emerald silk with a tapestry-woven gold pallu that glows in evening light.' },
  { id: 's2', name: 'Haveli Handloom Silk Saree', category: 'Sarees', town: 'Banaras, Uttar Pradesh', fabric: 'Handloom silk', price: 42000, weeks: 5, image: ai('s2'), description: 'Maroon handloom silk with a quiet woven texture, as at home in a heritage walk as at a dinner.' },
  { id: 's1', name: 'Gulabi Chanderi Silk Saree', category: 'Sarees', town: 'Chanderi, Madhya Pradesh', fabric: 'Chanderi silk with zari border', price: 38500, weeks: 4, tag: 'New', image: ai('s1'), description: 'Rani pink Chanderi silk with a woven gold border, light enough for a long day of celebrations.' },
  { id: 'k2', name: 'Zoya Chikankari Anarkali', category: 'Kurta sets', town: 'Lucknow, Uttar Pradesh', fabric: 'Georgette and net with chikankari', price: 68000, weeks: 10, image: ai('k2'), description: 'Ivory Anarkali with fine hand chikankari and a flared net skirt that moves beautifully.' },
  { id: 'm3', name: 'Shahzada Silk Sherwani', category: 'Men', town: 'Banaras, Uttar Pradesh', fabric: 'Silk jacquard', price: 185000, weeks: 10, tag: 'Groom couture', bridal: true, image: ai('m3'), description: 'Ivory silk sherwani for the groom, styled with a red and gold dupatta and safa.' },
  { id: 'm5', name: 'Rajputana Bandhgala Sherwani', category: 'Men', town: 'Jodhpur, Rajasthan', fabric: 'Raw silk', price: 145000, weeks: 8, tag: 'Groom couture', bridal: true, image: ai('m5'), description: 'A regal ivory bandhgala sherwani, cut close and fully lined, made for the baraat.' },
  { id: 'n6', name: 'Jahanara Velvet Bandhgala', category: 'Men', town: 'Lucknow, Uttar Pradesh', fabric: 'Silk velvet with zardozi', price: 96000, weeks: 7, tag: 'New', image: ai('n6'), description: 'Plum silk velvet bandhgala with tonal zardozi, worn over an ivory kurta and churidar.' },
  { id: 'n15', name: 'Ivory Raw-silk Bandhgala', category: 'Men', town: 'Jaipur, Rajasthan', fabric: 'Raw silk', price: 58000, weeks: 5, image: ai('n15'), description: 'Clean ivory raw-silk bandhgala with a red pocket square. The reception look, perfected.' },
  { id: 'kd1', name: 'Little Rani Banarasi Pavadai', category: 'Kids', town: 'Banaras, Uttar Pradesh', fabric: 'Banarasi silk with zari', price: 16500, weeks: 4, tag: 'New', image: ai('kd1'), description: 'Red and gold silk blouse with puff sleeves over a green Banarasi pavadai. Made for temple visits and twirling.' },
  { id: 'kd5', name: 'Gulabi Gota Lehenga Choli', category: 'Kids', town: 'Jaipur, Rajasthan', fabric: 'Silk with gota and zari', price: 14900, weeks: 3, tag: 'Festive', image: ai('kd5'), description: 'Hot pink lehenga with a gold embroidered choli and orange border, light enough to dance in all evening.' },
  { id: 'kd2', name: 'Mayil Pattu Pavadai', category: 'Kids', town: 'Kanchipuram, Tamil Nadu', fabric: 'Pure silk with peacock border', price: 12800, weeks: 3, image: ai('kd2'), description: 'Ivory silk skirt with a woven peacock border and a checked silk blouse, a classic for Onam and Pongal.' },
  { id: 'kd9', name: 'Little Kanha Festive Set', category: 'Kids', town: 'Mathura, Uttar Pradesh', fabric: 'Silk dhoti with zari sash', price: 6900, weeks: 2, tag: 'Janmashtami', image: ai('kd9'), description: 'Yellow silk kurta, red silk dhoti, gold sash, pearl malas and a peacock-feather crown for your little Krishna.' }
].map((p) => ({
  kind: 'single',
  tag: '',
  bridal: false,
  sizes: p.category === 'Kids' ? KIDS : p.category === 'Sarees' ? FREE : ADULT,
  image_alt: `${p.name} worn by a model`,
  details: {},
  ...p
}));

const PAIRS = [
  { id: 'j1', f: 'pheras', name: 'The Phera Pair', dv: 'फेरे · North India', town: 'Lucknow and Banaras', her: 'Crimson velvet bridal lehenga in heavy gold zardozi, net dupatta', him: 'Ivory and gold brocade sherwani, red safa, pearl mala', price: 545000, alt: 'A bride in a crimson zardozi lehenga and a groom in an ivory sherwani in a palace courtyard', description: 'The wedding itself. Crimson and ivory, hand-embroidered over sixteen weeks.' },
  { id: 'j2', f: 'haldi', name: 'The Haldi Pair', dv: 'हल्दी · Rajasthan', town: 'Jaipur, Rajasthan', her: 'Marigold silk lehenga with gota patti and mirror work', him: 'Ivory chikankari kurta with a yellow silk dupatta', price: 185000, alt: 'A couple in marigold yellow outfits in a haveli courtyard with marigold garlands', description: 'Sunshine yellow for the haldi morning, light enough to laugh and dance in.' },
  { id: 'j3', f: 'mehendi', name: 'The Mehendi Pair', dv: 'मेहंदी · Gujarat', town: 'Kutch, Gujarat', her: 'Emerald and fuchsia silk lehenga with mirror work', him: 'Sage embroidered kurta with a bandhani silk stole', price: 220000, alt: 'A couple in emerald and fuchsia mehendi outfits in a floral garden', description: 'Jewel tones and mirror work that sparkle with every hand you hold up.' },
  { id: 'j4', f: 'sangeet', name: 'The Sangeet Pair', dv: 'ਸੰਗੀਤ · Punjab', town: 'Amritsar and Lucknow', her: 'Wine sequinned lehenga with a phulkari dupatta', him: 'Black velvet bandhgala in gold zardozi, rust silk turban', price: 340000, alt: 'A Punjabi couple dancing in a sequinned lehenga and velvet bandhgala at night', description: 'Made for the dance floor: sequins that catch every light and phulkari that flies.' },
  { id: 'j5', f: 'south', name: 'The Kalyanam Pair', dv: 'திருமணம் · Tamil Nadu', town: 'Kanchipuram, Tamil Nadu', her: 'Magenta and gold Kanjeevaram silk saree with temple border', him: 'Ivory silk veshti and angavastram with gold zari', price: 295000, alt: 'A South Indian couple in a Kanjeevaram saree and silk veshti at a temple', description: 'Pure mulberry silk and real zari for the muhurtham.' },
  { id: 'j6', f: 'bengali', name: 'The Biye Pair', dv: 'বিয়ে · Bengal', town: 'Banaras and Murshidabad', her: 'Red Banarasi silk saree with gold zari', him: 'Ivory silk dhoti and gold-embroidered panjabi', price: 260000, alt: 'A Bengali couple in a red Banarasi saree, shola crown and topor in a heritage mansion', description: 'Red and gold Banarasi, finished for the shubho drishti.' },
  { id: 'j7', f: 'marathi', name: 'The Lagna Pair', dv: 'लग्न · Maharashtra', town: 'Paithan and Yeola', her: 'Peacock green Paithani nauvari silk saree', him: 'Ivory silk kurta and dhoti, saffron pheta, Paithani stole', price: 240000, alt: 'A Marathi couple in a Paithani nauvari saree and saffron pheta on fort steps', description: 'Peacock Paithani woven on the loom for months, matched down to his stole.' },
  { id: 'j8', f: 'reception', name: 'The Reception Pair', dv: 'रिसेप्शन · Night', town: 'Lucknow, Uttar Pradesh', her: 'Champagne saree gown in crystal and pearl hand embellishment', him: 'Midnight velvet sherwani with tonal embroidery', price: 380000, alt: 'A couple in a champagne embellished saree gown and black velvet sherwani on a palace terrace at night', description: 'Champagne and midnight for the last, most glamorous night.' }
].map(({ f, dv, her, him, alt, ...p }) => ({
  kind: 'pair',
  category: 'Couples',
  fabric: null,
  weeks: null,
  tag: '',
  bridal: true,
  image: ai(f),
  image_alt: alt,
  sizes: ['Pair'],
  details: { dv, her, him },
  ...p
}));

export const PRODUCTS = [...SINGLES, ...PAIRS].map((p, i) => ({ ...p, sort: i }));

export async function seed(db) {
  for (const p of PRODUCTS) {
    await db.query(
      `INSERT INTO products (id, kind, name, category, town, fabric, price, weeks, tag, bridal, description, image, image_alt, sizes, details, sort)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
       ON CONFLICT (id) DO UPDATE SET
         kind=EXCLUDED.kind, name=EXCLUDED.name, category=EXCLUDED.category, town=EXCLUDED.town,
         fabric=EXCLUDED.fabric, price=EXCLUDED.price, weeks=EXCLUDED.weeks, tag=EXCLUDED.tag,
         bridal=EXCLUDED.bridal, description=EXCLUDED.description, image=EXCLUDED.image,
         image_alt=EXCLUDED.image_alt, sizes=EXCLUDED.sizes, details=EXCLUDED.details, sort=EXCLUDED.sort`,
      [p.id, p.kind, p.name, p.category, p.town, p.fabric, p.price, p.weeks, p.tag, p.bridal, p.description, p.image, p.image_alt, p.sizes, JSON.stringify(p.details), p.sort]
    );
  }
  return PRODUCTS.length;
}
