export type ProductCategory = 'rings' | 'necklaces' | 'earrings' | 'bangles';

export interface ProductItem {
  id: string;
  code: string;
  category: ProductCategory;
  name: { en: string; hi: string };
  purity: '24K' | '22K' | '20K' | '18K';
  approxWeightGrams: number;
  image: string;
  featured: boolean;
  description: { en: string; hi: string };
  finish: { en: string; hi: string };
}

export const CATALOG: ProductItem[] = [
  {
    id: 'bj-nk-101',
    code: 'BJ-NK-101',
    category: 'necklaces',
    name: {
      en: 'Rajwada Bridal Haar',
      hi: 'राजवाड़ा ब्राइडल हार',
    },
    purity: '22K',
    approxWeightGrams: 68.4,
    image: '/images/hero-necklace.webp',
    featured: true,
    description: {
      en: 'Three-tier heirloom temple haar finished with hand-set ruby cabochons and delicate gold drop clusters.',
      hi: 'हाथ से जड़े रूबी नगों और सूक्ष्म स्वर्ण बूंदों से सज्जित तीन-परत वाला पारंपरिक टेम्पल हार।',
    },
    finish: { en: 'Antique Temple Matte', hi: 'एंटीक टेम्पल मैट' },
  },
  {
    id: 'bj-nk-104',
    code: 'BJ-NK-104',
    category: 'necklaces',
    name: {
      en: 'Surya Rawa Choker',
      hi: 'सूर्य रवा चोकर',
    },
    purity: '22K',
    approxWeightGrams: 42.6,
    image: '/images/necklace-choker.webp',
    featured: true,
    description: {
      en: 'Regal bridal choker sculpted with fine rawa granulation and hand-strung freshwater pearl fringe.',
      hi: 'सूक्ष्म रवा नक्काशी और मोतियों की लटकन से सुसज्जित शाही ब्राइडल चोकर।',
    },
    finish: { en: 'Heritage Brushed Gold', hi: 'हेरीटेज ब्रश्ड गोल्ड' },
  },
  {
    id: 'bj-er-201',
    code: 'BJ-ER-201',
    category: 'earrings',
    name: {
      en: 'Lakshmi Temple Jhumka',
      hi: 'लक्ष्मी टेम्पल झुमका',
    },
    purity: '22K',
    approxWeightGrams: 18.2,
    image: '/images/earrings-jhumka.webp',
    featured: true,
    description: {
      en: 'Classic bell jhumkas crowned with sacred motif studs and softly chiming gold-pearl ghungroo drops.',
      hi: 'शुभ आकृति के टॉप्स और सोने-मोती की घुंघरू बूंदों वाले पारंपरिक झुमके।',
    },
    finish: { en: 'Deep Nakshi Antique', hi: 'डीप नक्शी एंटीक' },
  },
  {
    id: 'bj-bg-301',
    code: 'BJ-BG-301',
    category: 'bangles',
    name: {
      en: 'Vasant Nakshi Kada (Pair)',
      hi: 'वसंत नक्शी कड़ा (जोड़ी)',
    },
    purity: '22K',
    approxWeightGrams: 48.0,
    image: '/images/bangles-kada.webp',
    featured: true,
    description: {
      en: 'Pair of sculpted floral kadas highlighted with subtle crimson accents and smooth screw-lock clasp.',
      hi: 'पुष्प नक्काशी, हल्के लाल नगों और सुरक्षित स्क्रू लॉक के साथ आकर्षक कड़ों की जोड़ी।',
    },
    finish: { en: 'Carved Antique Polish', hi: 'नक्काशीदार एंटीक पॉलिश' },
  },
  {
    id: 'bj-rg-401',
    code: 'BJ-RG-401',
    category: 'rings',
    name: {
      en: 'Mayura Polki Ring',
      hi: 'मयूर पोलकी अंगूठी',
    },
    purity: '22K',
    approxWeightGrams: 7.4,
    image: '/images/ring-solitaire.webp',
    featured: true,
    description: {
      en: 'Statement floral filigree ring cradling a luminous uncut polki bezel crafted for festive wear.',
      hi: 'उत्सव के अवसरों के लिए फूलों की जाली और पोलकी नग से सजी शानदार अंगूठी।',
    },
    finish: { en: 'Satin Heritage Gold', hi: 'सैटिन हेरीटेज गोल्ड' },
  },
  {
    id: 'bj-rg-405',
    code: 'BJ-RG-405',
    category: 'rings',
    name: {
      en: 'Ambi Paisley Band',
      hi: 'अंबी पैज़ली बैंड',
    },
    purity: '22K',
    approxWeightGrams: 6.1,
    image: '/images/ring-band.webp',
    featured: false,
    description: {
      en: 'Unisex carved gold band edged with delicate millet beading and timeless paisley relief work.',
      hi: 'सूक्ष्म मोती किनारे और पारंपरिक अंबी नक्काशी वाला क्लासिक गोल्ड बैंड।',
    },
    finish: { en: 'Brushed Matte', hi: 'ब्रश्ड मैट' },
  },
  {
    id: 'bj-nk-109',
    code: 'BJ-NK-109',
    category: 'necklaces',
    name: {
      en: 'Kamal Pendant Chain',
      hi: 'कमल पेंडेंट चेन',
    },
    purity: '22K',
    approxWeightGrams: 14.8,
    image: '/images/necklace-pendant.webp',
    featured: false,
    description: {
      en: 'Graceful lotus motif pendant suspended from a flexible braided chain for daily and festive elegance.',
      hi: 'दैनिक व उत्सवी पहनावे के लिए लचीली गुंथी हुई चेन के साथ सौम्य कमल पेंडेंट।',
    },
    finish: { en: 'Warm High Polish', hi: 'वॉर्म हाई पॉलिश' },
  },
  {
    id: 'bj-er-208',
    code: 'BJ-ER-208',
    category: 'earrings',
    name: {
      en: 'Noor Crescent Chandbali',
      hi: 'नूर चाँदबाली झुमके',
    },
    purity: '22K',
    approxWeightGrams: 21.5,
    image: '/images/earrings-chandbali.webp',
    featured: false,
    description: {
      en: 'Layered crescent filigree chandbalis trimmed with luminous seed pearls for effortless sway.',
      hi: 'लहराते मोतियों और महीन अर्धचंद्राकार जाली से सजी शाही चाँदबालियाँ।',
    },
    finish: { en: 'Antique Heirloom Gold', hi: 'एंटीक हेरीटेज गोल्ड' },
  },
  {
    id: 'bj-bg-307',
    code: 'BJ-BG-307',
    category: 'bangles',
    name: {
      en: 'Kiran Faceted Churi (Set of 4)',
      hi: 'किरण कट चूड़ी (4 का सेट)',
    },
    purity: '22K',
    approxWeightGrams: 34.2,
    image: '/images/bangles-churi.webp',
    featured: true,
    description: {
      en: 'Slender stackable churis featuring crisp diamond-cut geometric facets framed by fine beaded rims.',
      hi: 'बारीक डायमंड-कट आकृति और मोती किनारों वाली 4 पतली गोल्ड चूड़ियों का सेट।',
    },
    finish: { en: 'Diamond-Cut Mirror', hi: 'डायमंड-कट मिरर' },
  },
];
