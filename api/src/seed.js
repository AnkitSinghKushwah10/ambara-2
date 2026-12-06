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

export const CATEGORIES = [
  { name: 'Sarees', slug: 'sarees', sort: 1 },
  { name: 'Lehengas', slug: 'lehengas', sort: 2 },
  { name: 'Kurta sets', slug: 'kurta-sets', sort: 3 },
  { name: 'Men', slug: 'men', sort: 4 },
  { name: 'Kids', slug: 'kids', sort: 5 },
  { name: 'Couples', slug: 'couples', sort: 6, in_nav: false }
];

// Everything the CMS can edit on the home page. Read by the home page (web/app/page.tsx).
export const CONTENT = {
  announce: 'Complimentary insured shipping across India · Exchange within 7 days',
  heroTag: 'Woven slowly. <em>Worn forever.</em>',
  heroText: 'Couture lehengas, heirloom sarees and sherwanis from master weavers across India, each signed with the name of the town that made it.',
  manifesto: 'Every Ambara piece begins as a single thread of silk and real zari, and ends as an heirloom. Woven by hand over weeks, worn for generations, and photographed under the open sky where it belongs.',
  shopTitle: 'The couture edit',
  shopText: "Bridal lehengas, heirloom silk sarees and groom couture, each made by hand over weeks in India's great weaving towns. Tap a piece to see its weave and town, or press + to add it to your bag.",
  jodiTitle: 'The Jodi edit',
  jodiText: 'A matched pair for every function, from the haldi to the reception, and for every tradition, from Punjab to Tamil Nadu. Each pair ships together in one signature trunk.',
  storyTitle: 'The Chanderi promise',
  storyText1: 'In the small town of Chanderi, weavers have worked silk and fine cotton together for centuries. The result is a fabric so sheer it seems to float, lit with tiny gold buti woven by hand.',
  storyText2: 'Ambara 2.0 keeps that slowness and adds a new way to see it: every piece photographed in the open, the way it will actually be worn.',
  promise1Title: 'Handwoven, always', promise1Text: 'Every piece is made on a handloom and comes with an authenticity card.',
  promise2Title: 'Insured shipping', promise2Text: 'Complimentary, fully insured delivery across India in a signature box.',
  promise3Title: 'Easy exchange', promise3Text: 'Exchange within 7 days of delivery. Custom-fit pieces are final sale.',
  promise4Title: 'Personal styling', promise4Text: 'Talk to a stylist on WhatsApp before you buy.',
  joinTitle: 'Join the Ambara circle',
  joinText: 'First look at every festive drop, early access to bridal appointments and notes from the looms.',
  footerAbout: "Handwoven heirlooms from India's great weaving towns, made slowly by master artisans.",
  contactEmail: 'care@ambara.example',
  contactPhone: '+91 555 010 2026'
};

export const PAYMENTS = {
  cod: { enabled: true, label: 'Cash on delivery', maxOrder: 0 },
  razorpay: { enabled: false, mode: 'test', keyId: '', keySecret: '' }
};

// Prices are stored in INR. Other currencies are shown using these rates (1 INR = rate).
export const CURRENCIES = {
  default: 'INR',
  list: [
    { code: 'INR', symbol: '₹', rate: 1, locale: 'en-IN', enabled: true },
    { code: 'USD', symbol: '$', rate: 0.012, locale: 'en-US', enabled: true },
    { code: 'GBP', symbol: '£', rate: 0.0094, locale: 'en-GB', enabled: true },
    { code: 'EUR', symbol: '€', rate: 0.011, locale: 'de-DE', enabled: true },
    { code: 'AED', symbol: 'AED ', rate: 0.044, locale: 'en-AE', enabled: true }
  ]
};

export // Full policy for the website and the Google Play listing (https://www.ambarafashion.com/help/privacy).
const PRIVACY_OLD = 'We use your details only to deliver your order and, if you join the circle, to send you news. We never sell your data.';
const PRIVACY_PARTS = [
  'Ambara ("we") runs the shop at ambarafashion.com and the Ambara app for Android and iOS. This policy explains what we collect, why, and the choices you have.',
  'What we collect: when you create an account or order, your name, email address, phone number, and shipping and billing addresses; your orders, bag and wishlist; and, if you join the circle, your email for news. Payments are handled by our payment partner; we never see or store your full card details. The app and site also keep basic technical logs (such as IP address and device type) to keep the service secure.',
  'Why we use it: to take and deliver your orders, to reply to your messages, to keep your account secure, and, only if you agree, to send you news. We never sell your data and we do not use it for third-party advertising.',
  'Who we share it with: only the partners who help us run the shop, such as our courier, our payment partner and our hosting provider (Amazon Web Services), and only as much as they need to do that work. We may also share data when the law requires it.',
  'How long we keep it: for as long as your account is open. Order records are kept as long as tax law requires, without your name, phone or address once you delete your account.',
  'Your choices: you can see and change your details in your account, unsubscribe from news at any time, and delete your account from the app (Account, Delete account) or by writing to us. Deleting your account removes your personal details from our systems.',
  'Security: all data travels over HTTPS and is stored in secured systems with restricted access.',
  'Children: the shop is meant for adults; we do not knowingly collect data from children under 13.',
  'Contact: for any privacy question or request, write to us through the contact details on this site. We will update this page if anything changes.'
];
// v1 of the full policy, before AI try-on.
const PRIVACY_V1 = PRIVACY_PARTS.join('\n\n');
const PRIVACY = [
  ...PRIVACY_PARTS.slice(0, -1),
  'Photo try-on: if you use AI try-on in the app, the photo you choose is sent securely to our AI partner (such as Google or FASHN) only to make your try-on picture. We do not store your photo or the picture on our servers, and we do not use them for anything else.',
  PRIVACY_PARTS.at(-1)
].join('\n\n');

const PAGES = [
  { slug: 'shipping', title: 'Shipping', sort: 1, body: 'Every Ambara order ships fully insured, in our signature box.\n\nIndia: complimentary delivery in 5 to 9 working days. Made-to-order pieces ship when they come off the loom; we will tell you the date when you order.\n\nInternational: delivery in 10 to 15 working days. Duties are paid by the receiver.' },
  { slug: 'returns', title: 'Returns and exchange', sort: 2, body: 'You can exchange a piece within 7 days of delivery, unworn and with its tags and authenticity card.\n\nCustom-fit and made-to-measure pieces are final sale.\n\nTo start an exchange, write to us with your order number.' },
  { slug: 'size-guide', title: 'Size guide', sort: 3, body: 'XS: bust 32, waist 26\nS: bust 34, waist 28\nM: bust 36, waist 30\nL: bust 38, waist 32\nXL: bust 40, waist 34\n\nAll measurements in inches. Sarees are free size. Our stylists can help on WhatsApp.' },
  { slug: 'privacy', title: 'Privacy policy', sort: 4, body: PRIVACY },
  { slug: 'terms', title: 'Terms of sale', sort: 5, body: 'Prices are shown in Indian rupees; other currencies are an estimate at checkout.\n\nYour order is confirmed once payment is received, or when you choose cash on delivery.\n\nEach piece is handwoven, so small differences in colour and weave are part of its character, not a flaw.\n\nYou can delete your account at any time from the app or by writing to us. Your past orders stay with us for tax records, without your name, phone or address.' }
];

export async function seed(db, { adminEmail, adminPassword, demo, hashPassword } = {}) {
  // Products and the rest are inserted once; after that the admin owns them.
  for (const p of PRODUCTS) {
    await db.query(
      `INSERT INTO products (id, kind, name, category, town, fabric, price, weeks, tag, bridal, description, image, image_alt, sizes, details, sort)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
       ON CONFLICT (id) DO NOTHING`,
      [p.id, p.kind, p.name, p.category, p.town, p.fabric, p.price, p.weeks, p.tag, p.bridal, p.description, p.image, p.image_alt, p.sizes, JSON.stringify(p.details), p.sort]
    );
  }
  for (const c of CATEGORIES) {
    await db.query('INSERT INTO categories (name, slug, sort, in_nav) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING', [c.name, c.slug, c.sort, c.in_nav !== false]);
  }
  for (const [key, value] of Object.entries({ content: CONTENT, payments: PAYMENTS, currencies: CURRENCIES })) {
    await db.query('INSERT INTO settings (key, value) VALUES ($1,$2) ON CONFLICT DO NOTHING', [key, JSON.stringify(value)]);
  }
  // New content keys added in later versions get merged in without touching edited ones.
  await db.query(`UPDATE settings SET value = $1::jsonb || value WHERE key = 'content'`, [JSON.stringify(CONTENT)]);
  for (const pg of PAGES) {
    await db.query('INSERT INTO pages (slug, title, body, sort) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING', [pg.slug, pg.title, pg.body, pg.sort]);
  }
  // Replace the old one-line privacy note with the full policy, unless it was edited in admin.
  await db.query(`UPDATE pages SET title = 'Privacy policy', body = $1 WHERE slug = 'privacy' AND body IN ($2, $3)`, [PRIVACY, PRIVACY_OLD, PRIVACY_V1]);
  // Older orders: copy the flat address columns into the JSON shape and give them a first timeline event.
  await db.query(`UPDATE orders SET shipping = jsonb_build_object('name', ship_name, 'phone', ship_phone, 'line1', ship_address, 'city', ship_city, 'pin', ship_pin, 'country', 'India')
                   WHERE shipping IS NULL AND ship_name IS NOT NULL`);
  await db.query(`UPDATE orders SET billing = shipping WHERE billing IS NULL`);
  await db.query(`INSERT INTO order_events (order_id, status, created_at)
                  SELECT id, 'placed', created_at FROM orders o WHERE NOT EXISTS (SELECT 1 FROM order_events e WHERE e.order_id = o.id)`);

  // First admin account, from ADMIN_EMAIL / ADMIN_PASSWORD.
  if (adminEmail && adminPassword) {
    const { rows } = await db.query("SELECT 1 FROM users WHERE role = 'admin' LIMIT 1");
    if (!rows.length) {
      await db.query(
        `INSERT INTO users (name, email, password_hash, role) VALUES ('Ambara Admin', $1, $2, 'admin')
         ON CONFLICT (email) DO UPDATE SET role = 'admin'`,
        [adminEmail.toLowerCase(), await hashPassword(adminPassword)]
      );
      console.log(`Admin account ready: ${adminEmail}`);
    }
  }
  // Optional demo customer for local testing (SEED_DEMO=true).
  if (demo) {
    await db.query(
      `INSERT INTO users (name, email, password_hash, phone) VALUES ('Priya Sharma', 'customer@ambara.local', $1, '+91 98765 43210') ON CONFLICT (email) DO NOTHING`,
      [await hashPassword('Customer@2026')]
    );
  }
  return PRODUCTS.length;
}
