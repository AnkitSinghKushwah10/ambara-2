import 'api.dart';

/// A short story about the craft of one weaving town. Text is English and
/// goes through tr() when shown.
class WeaverStory {
  final String town, craft, deva;
  final List<String> paras;
  const WeaverStory(this.town, this.craft, this.deva, this.paras);

  /// Pieces woven in this town.
  List<Product> pieces(List<Product> all) => all.where((p) => p.town.contains(town)).toList();
}

const stories = [
  WeaverStory('Lucknow', 'Chikankari and zardozi', 'लखनऊ', [
    "Lucknow's needlework goes back to the Nawabi courts. Chikankari is white-on-white shadow work on fine muslin; zardozi is raised metal-thread embroidery that gives bridal pieces their weight and glow.",
    'A single bridal lehenga passes through many hands: one artisan prints the pattern with wooden blocks, others stitch the outline, and master karigars fill in the gold.',
  ]),
  WeaverStory('Banaras', 'Brocade silk', 'बनारस', [
    'In Banaras, silk is woven with real zari on handlooms. In kadhua weaving each motif is worked in by hand, so the back of the cloth is as neat as the front.',
    'A heavy brocade saree can take weeks on the loom, with two weavers sitting side by side.',
  ]),
  WeaverStory('Kanchipuram', 'Korvai silk', 'कांचीपुरम', [
    'Kanchipuram silk is known for its weight and its contrast borders. In the korvai technique the border and the body are woven separately and interlocked by hand, so they never come apart.',
    'Weavers use thick mulberry silk and zari dipped in gold and silver, which is why these sarees are handed down through generations.',
  ]),
  WeaverStory('Jaipur', 'Gota patti and block print', 'जयपुर', [
    'Jaipur is the home of gota patti, ribbons of metallic lace folded and stitched into flowers, and of hand block printing in nearby Sanganer and Bagru.',
    'Light, bright and festive, Jaipur pieces are made for mehendi mornings and long celebrations.',
  ]),
  WeaverStory('Paithan', 'Paithani', 'पैठण', [
    'Paithani is woven in Paithan and Yeola in Maharashtra. Its peacock and lotus motifs are made in a tapestry weave, so the colours of the pallu are built thread by thread.',
    'The pallu alone can take weeks, and a true Paithani looks the same on both sides.',
  ]),
  WeaverStory('Chanderi', 'Sheer silk-cotton', 'चंदेरी', [
    'Chanderi weaves a sheer, glossy fabric from silk and fine cotton, light enough to feel like air. Small motifs called buti are woven in with tiny needles, one by one.',
    'It is the fabric of summer weddings and day ceremonies.',
  ]),
  WeaverStory('Kutch', 'Mirror work and bandhani', 'कच्छ', [
    'In Kutch, women embroider with mirrors, bright silk thread and patterns handed down from mother to daughter.',
    'Bandhani tie-dye here is among the finest in India: thousands of tiny knots, each tied by hand, make one pattern.',
  ]),
  WeaverStory('Amritsar', 'Phulkari', 'अमृतसर', [
    'Phulkari means flower work. It is the darning embroidery of Punjab, stitched from the back of the cloth in silk floss so the flowers catch the light from every angle.',
    'Phulkari was once made by a grandmother for every bride in the family.',
  ]),
  WeaverStory('Jodhpur', 'Bandhgala tailoring', 'जोधपुर', [
    'Jodhpur gave the world the bandhgala, the closed-neck jacket of the Rajput courts. Its tailors are known for sharp, structured sherwanis.',
    'Paired with a bandhani safa, it is still the groom look of western Rajasthan.',
  ]),
  WeaverStory('Mathura', 'Janmashtami poshak', 'मथुरा', [
    'In Mathura, the town of Krishna, families stitch tiny poshak outfits for Janmashtami, with sequins, zari lace and peacock colours.',
    'Our little ones wear the same craft, sized for children.',
  ]),
];

WeaverStory? storyFor(Product p) => stories.where((s) => p.town.contains(s.town)).firstOrNull;
