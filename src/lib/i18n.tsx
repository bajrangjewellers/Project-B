import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Language } from '../types';

const STORAGE_KEY = 'bj_language';

const TRANSLATIONS = {
  en: {
    brandName: 'Bajrang Jewellers',
    brandTagline: 'Heritage Gold & Fine Jewels',
    nav: {
      home: 'Home',
      collection: 'Collection',
      calculator: 'Calculator',
      contact: 'Contact',
      menuOpen: 'Open navigation menu',
      menuClose: 'Close navigation menu',
      mainAria: 'Main navigation',
      mobileAria: 'Mobile navigation',
      skipToContent: 'Skip to content',
    },
    shopDetails: {
      address: 'Main Road, near State Bank, Tentigaon, Mant, Mathura, Uttar Pradesh 281202, India',
      hours: 'Daily: 9:00 AM – 8:00 PM',
    },
    langCard: {
      prompt: 'Language',
      english: 'English',
      hindi: 'हिंदी',
      shortEn: 'EN',
      shortHi: 'हिं',
      switchLabel: 'Switch language',
    },
    rates: {
      label24k: '24K',
      label22k: '22K',
      label20k: '20K',
      label18k: '18K',
      labelSilver: 'Silver',
      gold24kPill: 'Gold 24K',
      silver999Pill: 'Silver 999',
      perGram: '/g',
      gramUnit: 'g',
      sourceLive: 'LIVE',
      sourceIbja: 'IBJA',
      sourceManual: 'SHOP',
      sourceUnavailable: 'OFFLINE',
      oldBadge: 'OLD',
      oldNote: 'Last saved rate.',
      liveNote: 'Live spot reference.',
      updated: 'Updated',
      ratesTitle: 'Rates',
    },
    home: {
      pageTitle: 'Bajrang Jewellers — Gold Jewellery in Tentigaon, Mathura',
      metaDesc: 'Bajrang Jewellers, Main Road, near State Bank, Tentigaon, Mant, Mathura. BIS hallmarked gold jewellery, live 24K-18K & silver rates, and old gold exchange.',
      eyebrow: 'TENTIGAON · MANT · MATHURA',
      heroLine1: 'Gold that',
      heroItalic: 'waits',
      heroLine2: 'for the room',
      heroSub: 'BIS hallmarked gold jewellery on Main Road, near State Bank, Tentigaon. Explore daily rates and visit our showroom.',
      ctaExplore: 'Explore Collection',
      ctaCalculate: 'Calculator',
      collectionHeading: 'THE COLLECTION',
      viewAll: 'View all',
      categoriesEyebrow: 'CURATED BY FORM',
      categoriesHeading: 'Shop by Category',
      categoriesHint: 'Explore designs across four jewellery categories.',
      categoryCaptions: {
        rings: 'Polki & carved bands',
        necklaces: 'Bridal haar & chokers',
        earrings: 'Jhumkas & chandbalis',
        bangles: 'Kadas & faceted churis',
      },
      atelierEyebrow: 'OUR SHOWROOM',
      atelierHeading: 'Honest purity, local trust.',
      atelierSub: 'BIS hallmarked gold jewellery with HUID available, live daily bullion rates, and old gold exchange in Tentigaon.',
      workshopAlt: 'Jewellery craftsmanship at Bajrang Jewellers, Tentigaon',
      craftCard: {
        leadLabel: 'PURITY',
        leadValue: '24K · 22K · 20K · 18K',
        depositLabel: 'HALLMARK',
        depositValue: 'BIS / HUID',
        metalsLabel: 'HOURS',
        metalsValue: '9 AM – 8 PM',
        includesLabel: 'EXCHANGE',
        includesValue: 'Old gold',
      },
      promisesEyebrow: 'AT BAJRANG JEWELLERS',
      promises: [
        {
          title: 'BIS Hallmarked',
          body: 'BIS hallmarked gold jewellery with HUID purity checks available at our showroom.',
        },
        {
          title: 'Live Bullion Rates',
          body: 'Daily 24K, 22K, 20K, 18K gold and silver rates displayed openly online and in-store.',
        },
        {
          title: 'Old Gold Exchange',
          body: 'Bring old gold ornaments to our Tentigaon counter for transparent valuation and exchange.',
        },
      ],
      quote: '“Every piece is shared with open rates and honest guidance for every family visit.”',
      quoteAttr: 'BAJRANG JEWELLERS · TENTIGAON, MATHURA',
      locationEyebrow: 'SHOWROOM',
      locationTitle: 'See every piece in person.',
      addressLabel: 'Address',
      hoursLabel: 'Hours',
      openMap: 'Directions',
      callCta: 'Call',
      chatCta: 'WhatsApp',
      whatsappDefaultMsg: 'Namaste Bajrang Jewellers, I would like to enquire about your collection.',
    },
    categories: {
      all: 'All',
      rings: 'Rings',
      necklaces: 'Necklaces',
      earrings: 'Earrings',
      bangles: 'Bangles',
    },
    collection: {
      pageTitle: 'Gold Jewellery Collection — Bajrang Jewellers, Tentigaon, Mathura',
      metaDesc: 'Browse BIS hallmarked gold rings, necklaces, earrings, and bangles at Bajrang Jewellers, Main Road, near State Bank, Tentigaon, Mant, Mathura.',
      heading: 'THE COLLECTION',
      categoriesAria: 'Jewellery categories',
      categoryDescs: {
        all: 'Explore rings, necklaces, earrings, and bangles at our Tentigaon showroom.',
        rings: 'Statement polki rings and carved daily bands.',
        necklaces: 'Bridal haar, chokers, and pendant chains.',
        earrings: 'Temple jhumkas and pearl-trimmed chandbalis.',
        bangles: 'Sculpted kadas and diamond-cut stackable churis.',
      },
      piecesSingular: 'piece',
      piecesPlural: 'pieces',
      quickView: 'Quick View',
      enquireWa: 'Enquire on WhatsApp',
      codeLabel: 'Code',
      purityLabel: 'Purity',
      weightLabel: 'Weight',
      finishLabel: 'Finish',
      close: 'Close',
      empty: 'No pieces in this category.',
      bespokeTitle: 'Visit us in Tentigaon',
      bespokeBody: 'See designs in person, check BIS hallmarked purity, or bring old gold for exchange.',
      bespokeCta: 'Contact & Directions',
      productWaMsg: (name: string, code: string) =>
        `Namaste Bajrang Jewellers, I would like to enquire about "${name}" (Code: ${code}).`,
    },
    calculator: {
      pageTitle: 'Gold Rate Calculator — Bajrang Jewellers, Tentigaon, Mant, Mathura',
      metaDesc: 'Estimate 24K, 22K, 20K, 18K gold and 999 silver value in grams using daily rates at Bajrang Jewellers, Tentigaon, Mant, Mathura.',
      eyebrow: 'LIVE BULLION ESTIMATOR',
      heading: 'Estimate gold & silver value',
      subtitle: 'Live bullion rates update automatically. Select metal, purity, and weight.',
      metalLabel: 'Metal',
      metalGold: 'Gold',
      metalSilver: 'Silver',
      silverTitle: '999 Fine Silver',
      silverCode: 'Fine · 999',
      caratLabel: 'Purity',
      weightLabel: 'Weight (grams)',
      weightPlaceholder: 'e.g. 10',
      calculateBtn: 'Calculate',
      calculating: 'Calculating…',
      refreshRate: 'Refresh rate',
      refreshingRate: 'Refreshing…',
      estimatedGoldLabel: 'Estimated Jewellery Value',
      estimatedSilverLabel: 'Estimated Metal Value',
      disclaimer: 'Includes making charges and GST. Final price is confirmed at the shop.',
      silverDisclaimer: 'Metal value only (excludes making charges and GST). Final price is confirmed at the shop.',
      rateUsedLabel: 'Rate applied',
      rateRefLabel: 'Live reference rates',
      sendWa: 'Send on WhatsApp',
      askWaTitle: 'Live rate unavailable',
      askWaBody: 'Live bullion rates could not be loaded right now. Ask us directly on WhatsApp.',
      askWaBtn: 'Ask us on WhatsApp',
      liveAlert: 'Live market reference.',
      oldAlert: 'Last saved rate (old).',
      errEmpty: 'Enter weight in grams.',
      errNumber: 'Enter a valid number.',
      errRange: 'Weight must be above zero.',
      errMaxGold: 'Weight must be 10,000 g or less.',
      errMaxSilver: 'Weight must be 50,000 g or less.',
      errNetwork: 'Could not calculate. Ask us on WhatsApp.',
      waEstimateMsg: (
        metal: string,
        carat: string,
        grams: string,
        amount: string,
        includesMakingAndGst: boolean,
      ) =>
        `Namaste Bajrang Jewellers, estimate for ${grams} g of ${
          metal === 'silver' ? '999 silver' : `${carat} gold`
        }: ${amount}${
          includesMakingAndGst ? ' (estimated jewellery value)' : ' (metal value only)'
        }. Please confirm final price.`,
      waAskMsg: (metal: string, carat: string, grams: string) =>
        `Namaste Bajrang Jewellers, please share today's rate for ${
          grams ? `${grams} g of ` : ''
        }${metal === 'silver' ? '999 silver' : `${carat} gold`}.`,
    },
    contact: {
      pageTitle: 'Contact & Directions — Bajrang Jewellers, Tentigaon, Mant, Mathura',
      metaDesc: 'Visit Bajrang Jewellers on Main Road, near State Bank, Tentigaon, Mant, Mathura. Call +91 97206 20111, open daily 9 AM – 8 PM, or message on WhatsApp.',
      bannerSub: 'Daily 9:00 AM – 8:00 PM',
      openNow: 'Open now',
      closedNow: 'Closed now',
      liveBadge: 'OPEN',
      closedBadge: 'CLOSED',
      eyebrow: 'CONTACT BAJRANG JEWELLERS',
      heroLine1: 'Visit Our Shop',
      heroLine2: 'or contact us.',
      subtitle: 'Visit us on Main Road, near State Bank, Tentigaon, Mant, Mathura. Open daily from 9:00 AM to 8:00 PM for BIS hallmarked jewellery, daily rates, and old gold exchange.',
      ctaPrimary: 'Chat on WhatsApp',
      ctaSecondary: 'Send an Enquiry',
      cards: {
        callTitle: 'Call or WhatsApp',
        callLabel: 'Counter',
        callBody: 'Call us daily from 9:00 AM to 8:00 PM, or message on WhatsApp.',
        visitTitle: 'Visit the Shop',
        hoursLabelShort: 'Hours',
        estimateTitle: 'Gold Estimator',
        estimateBody: 'Check today’s estimated gold value online before visiting our counter.',
      },
      previewLabel: 'LIVE WHATSAPP PREVIEW',
      previewTyping: 'Ready to send on WhatsApp',
      formTitle1: 'Send an',
      formTitle2: 'enquiry.',
      formSub: 'Share a design code, weight, or visit time.',
      phoneLabel: 'PHONE / WHATSAPP',
      hoursLabel: 'HOURS',
      addressLabel: 'ADDRESS',
      quickRepliesLabel: 'Quick replies',
      quickReplies: [
        'Today’s 22K rate?',
        'Bridal necklace designs',
        'Showroom address',
        'Old gold exchange',
      ],
      nameLabel: 'NAME',
      namePlaceholder: 'Your name',
      contactLabel: 'PHONE',
      contactPlaceholder: 'Mobile or email',
      topicLabel: 'TOPIC',
      topicPlaceholder: 'Select',
      topics: ['Gold / Silver Rate', 'Bridal Jewellery', 'Rings / Earrings / Bangles', 'Old Gold Exchange', 'Showroom Visit'],
      enquiryLabel: 'MESSAGE',
      enquiryPlaceholder: 'Design code, weight, or question',
      sendWa: 'Send on WhatsApp',
      sending: 'Saving…',
      savedNotice: 'Enquiry saved. Continue on WhatsApp below if not opened automatically.',
      waOnlyNotice: 'Could not save right now, but you can continue on WhatsApp.',
      savedErr: 'Enter your name or message first.',
      openWaNow: 'Open WhatsApp',
      callNow: 'Call',
      mapTitle: 'Location',
      openMap: 'Directions',
      istLabel: 'IST',
      waFormMsg: (name: string, contact: string, topic: string, note: string) => {
        const parts = ['Namaste Bajrang Jewellers,'];
        if (name) parts.push(`Name: ${name}`);
        if (contact) parts.push(`Contact: ${contact}`);
        if (topic) parts.push(`For: ${topic}`);
        if (note) parts.push(note);
        return parts.join('\n');
      },
    },
    privacy: {
      pageTitle: 'Privacy Policy — Bajrang Jewellers, Tentigaon, Mathura',
      metaDesc: 'How Bajrang Jewellers handles enquiry form submissions, language preferences, and website data.',
      heading: 'Privacy Policy',
      intro: 'This notice explains what limited information is collected when you use the Bajrang Jewellers website.',
      linkLabel: 'Privacy Policy',
      formNote: 'By submitting, your enquiry is stored so we can respond to you.',
      sections: [
        {
          title: 'Enquiry Form Data',
          body: 'When you send an enquiry on our Contact page, we store the name, phone/contact detail, topic, message, language, and timestamp solely so our showroom team can respond to your request. We do not sell or share this information with advertisers.',
        },
        {
          title: 'Cookies & Local Storage',
          body: 'We do not use third-party advertising, analytics tracking, or login cookies. Your browser stores only your language choice (English or Hindi) in local storage.',
        },
        {
          title: 'External Services',
          body: 'Links to WhatsApp and Google Maps, as well as the embedded Google Map, are operated by third parties under their own privacy policies when you view or interact with them.',
        },
        {
          title: 'Data Deletion & Contact',
          body: 'To request correction or removal of an enquiry you submitted, call or visit Bajrang Jewellers using the contact details below.',
        },
      ],
    },
    footer: {
      locationEyebrow: 'SHOWROOM LOCATION',
      locationTitle: 'Find us on Google Maps',
      openMaps: 'Directions',
      callLabel: 'Call',
      tapHint: 'Open live pin & directions on Google Maps',
      disclaimer: 'Rates are for reference. Final price is confirmed at the shop.',
      privacy: 'Privacy Policy',
      rights: 'All rights reserved.',
    },
    notFound: {
      title: 'Page Not Found',
      body: 'This page does not exist.',
      cta: 'Home',
    },
  },
  hi: {
    brandName: 'बजरंग ज्वेलर्स',
    brandTagline: 'विरासत का विश्वास',
    nav: {
      home: 'होम',
      collection: 'कलेक्शन',
      calculator: 'कैलकुलेटर',
      contact: 'संपर्क',
      menuOpen: 'मेनू खोलें',
      menuClose: 'मेनू बंद करें',
      mainAria: 'मुख्य नेविगेशन',
      mobileAria: 'मोबाइल नेविगेशन',
      skipToContent: 'मुख्य सामग्री पर जाएं',
    },
    shopDetails: {
      address: 'मेन रोड, स्टेट बैंक के पास, टैंटीगांव, मांट, मथुरा, उत्तर प्रदेश 281202, भारत',
      hours: 'रोज़ाना: सुबह 9:00 – रात 8:00',
    },
    langCard: {
      prompt: 'भाषा',
      english: 'English',
      hindi: 'हिंदी',
      shortEn: 'EN',
      shortHi: 'हिं',
      switchLabel: 'भाषा बदलें',
    },
    rates: {
      label24k: '24K',
      label22k: '22K',
      label20k: '20K',
      label18k: '18K',
      labelSilver: 'चाँदी',
      gold24kPill: 'सोना 24K',
      silver999Pill: 'चाँदी 999',
      perGram: '/ग्राम',
      gramUnit: 'ग्राम',
      sourceLive: 'लाइव',
      sourceIbja: 'IBJA',
      sourceManual: 'दुकान',
      sourceUnavailable: 'बंद',
      oldBadge: 'पुराना',
      oldNote: 'पिछली सुरक्षित दर।',
      liveNote: 'लाइव मार्केट संदर्भ।',
      updated: 'अपडेट',
      ratesTitle: 'भाव',
    },
    home: {
      pageTitle: 'बजरंग ज्वेलर्स — BIS हॉलमार्क स्वर्ण आभूषण, टैंटीगांव, मांट, मथुरा',
      metaDesc: 'मेन रोड, स्टेट बैंक के पास, टैंटीगांव, मांट, मथुरा में बजरंग ज्वेलर्स। BIS हॉलमार्क सोने के आभूषण, लाइव 24K, 22K, 20K, 18K और चाँदी भाव व पुराना सोना एक्सचेंज।',
      eyebrow: 'टैंटीगांव · मांट · मथुरा',
      heroLine1: 'स्वर्ण जो',
      heroItalic: 'हर पल',
      heroLine2: 'की शोभा बढ़ाए',
      heroSub: 'मेन रोड, स्टेट बैंक के पास, टैंटीगांव में BIS हॉलमार्क स्वर्ण आभूषण। ताज़ा भाव देखें और हमारे शोरूम पधारें।',
      ctaExplore: 'कलेक्शन देखें',
      ctaCalculate: 'कैलकुलेटर',
      collectionHeading: 'कलेक्शन',
      viewAll: 'सभी देखें',
      categoriesEyebrow: 'श्रेणी के अनुसार',
      categoriesHeading: 'श्रेणी के अनुसार देखें',
      categoriesHint: 'चार श्रेणियों में हमारे आभूषण डिज़ाइन देखें।',
      categoryCaptions: {
        rings: 'पोलकी व नक्काशीदार अंगूठियाँ',
        necklaces: 'ब्राइडल हार व चोकर',
        earrings: 'झुमके व चाँदबालियाँ',
        bangles: 'कड़े व डायमंड-कट चूड़ियाँ',
      },
      atelierEyebrow: 'हमारा शोरूम',
      atelierHeading: 'ईमानदार शुद्धता, स्थानीय विश्वास।',
      atelierSub: 'टैंटीगांव में HUID युक्त BIS हॉलमार्क स्वर्ण आभूषण, ताज़ा बुलियन भाव और पुराना सोना एक्सचेंज।',
      workshopAlt: 'बजरंग ज्वेलर्स, टैंटीगांव में स्वर्ण आभूषण कारीगरी',
      craftCard: {
        leadLabel: 'शुद्धता',
        leadValue: '24K · 22K · 20K · 18K',
        depositLabel: 'हॉलमार्क',
        depositValue: 'BIS / HUID',
        metalsLabel: 'समय',
        metalsValue: 'सुबह 9 – रात 8',
        includesLabel: 'एक्सचेंज',
        includesValue: 'पुराना सोना',
      },
      promisesEyebrow: 'बजरंग ज्वेलर्स में',
      promises: [
        {
          title: 'BIS हॉलमार्क',
          body: 'हमारे शोरूम पर HUID जाँच के साथ BIS हॉलमार्क स्वर्ण आभूषण उपलब्ध हैं।',
        },
        {
          title: 'लाइव बुलियन भाव',
          body: 'दुकान और वेबसाइट पर 24K, 22K, 20K, 18K सोना व चाँदी के ताज़ा भाव खुले रूप में।',
        },
        {
          title: 'पुराना सोना एक्सचेंज',
          body: 'पारदर्शी मूल्यांकन और एक्सचेंज के लिए टैंटीगांव काउंटर पर पुराने आभूषण लाएं।',
        },
      ],
      quote: '“हर आभूषण खुले भाव और ईमानदार मार्गदर्शन के साथ प्रस्तुत किया जाता है।”',
      quoteAttr: 'बजरंग ज्वेलर्स · टैंटीगांव, मथुरा',
      locationEyebrow: 'शोरूम',
      locationTitle: 'हर डिज़ाइन प्रत्यक्ष देखें।',
      addressLabel: 'पता',
      hoursLabel: 'समय',
      openMap: 'रास्ता',
      callCta: 'कॉल करें',
      chatCta: 'व्हाट्सऐप',
      whatsappDefaultMsg: 'नमस्ते बजरंग ज्वेलर्स, मुझे आपके कलेक्शन की जानकारी चाहिए।',
    },
    categories: {
      all: 'सभी',
      rings: 'अंगूठियाँ',
      necklaces: 'हार',
      earrings: 'झुमके',
      bangles: 'कड़े',
    },
    collection: {
      pageTitle: 'स्वर्ण आभूषण कलेक्शन — बजरंग ज्वेलर्स, टैंटीगांव, मथुरा',
      metaDesc: 'मेन रोड, स्टेट बैंक के पास, टैंटीगांव, मांट, मथुरा स्थित बजरंग ज्वेलर्स में BIS हॉलमार्क सोने की अंगूठियाँ, हार, झुमके और कड़े देखें।',
      heading: 'कलेक्शन',
      categoriesAria: 'आभूषण श्रेणियाँ',
      categoryDescs: {
        all: 'टैंटीगांव शोरूम पर अंगूठियाँ, हार, झुमके और कड़े देखें।',
        rings: 'उत्सव की पोलकी अंगूठियाँ और नक्काशीदार बैंड।',
        necklaces: 'ब्राइडल हार, चोकर और पेंडेंट चेन।',
        earrings: 'टेम्पल झुमके और मोती जड़ी चाँदबालियाँ।',
        bangles: 'नक्काशीदार कड़े और डायमंड-कट चूड़ियाँ।',
      },
      piecesSingular: 'डिज़ाइन',
      piecesPlural: 'डिज़ाइन',
      quickView: 'देखें',
      enquireWa: 'व्हाट्सऐप पर पूछें',
      codeLabel: 'कोड',
      purityLabel: 'शुद्धता',
      weightLabel: 'वज़न',
      finishLabel: 'फिनिश',
      close: 'बंद करें',
      empty: 'इस श्रेणी में कोई आभूषण नहीं है।',
      bespokeTitle: 'टैंटीगांव शोरूम पधारें',
      bespokeBody: 'आभूषण प्रत्यक्ष देखें, BIS हॉलमार्क शुद्धता जांचें या पुराना सोना एक्सचेंज कराएं।',
      bespokeCta: 'संपर्क और रास्ता',
      productWaMsg: (name: string, code: string) =>
        `नमस्ते बजरंग ज्वेलर्स, "${name}" (कोड: ${code}) के बारे में जानकारी चाहिए।`,
    },
    calculator: {
      pageTitle: 'गोल्ड रेट कैलकुलेटर — बजरंग ज्वेलर्स, टैंटीगांव, मांट, मथुरा',
      metaDesc: 'बजरंग ज्वेलर्स, टैंटीगांव, मांट, मथुरा के ताज़ा भाव से 24K, 22K, 20K, 18K सोने और 999 चाँदी का अनुमानित मूल्य ग्राम में जानें।',
      eyebrow: 'लाइव बुलियन अनुमान',
      heading: 'सोने और चाँदी का मूल्य जानें',
      subtitle: 'ताज़ा बुलियन भाव अपने-आप अपडेट होते हैं। धातु, शुद्धता और वज़न चुनें।',
      metalLabel: 'धातु',
      metalGold: 'सोना',
      metalSilver: 'चाँदी',
      silverTitle: '999 शुद्ध चाँदी',
      silverCode: 'शुद्ध · 999',
      caratLabel: 'शुद्धता',
      weightLabel: 'वज़न (ग्राम)',
      weightPlaceholder: 'जैसे 10',
      calculateBtn: 'गणना करें',
      calculating: 'गणना…',
      refreshRate: 'भाव रिफ्रेश करें',
      refreshingRate: 'रिफ्रेश…',
      estimatedGoldLabel: 'अनुमानित आभूषण मूल्य',
      estimatedSilverLabel: 'अनुमानित धातु मूल्य',
      disclaimer: 'इसमें मेकिंग चार्ज और GST शामिल हैं। अंतिम कीमत दुकान पर तय होगी।',
      silverDisclaimer: 'केवल धातु का मूल्य (मेकिंग चार्ज और GST शामिल नहीं)। अंतिम कीमत दुकान पर तय होगी।',
      rateUsedLabel: 'लागू दर',
      rateRefLabel: 'आज के लाइव संदर्भ भाव',
      sendWa: 'व्हाट्सऐप पर भेजें',
      askWaTitle: 'लाइव भाव अनुपलब्ध',
      askWaBody: 'अभी लाइव बुलियन भाव लोड नहीं हो सके। व्हाट्सऐप पर सीधे पूछें।',
      askWaBtn: 'व्हाट्सऐप पर पूछें',
      liveAlert: 'लाइव मार्केट संदर्भ।',
      oldAlert: 'पिछली सुरक्षित दर (पुरानी)।',
      errEmpty: 'ग्राम में वज़न दर्ज करें।',
      errNumber: 'मान्य संख्या दर्ज करें।',
      errRange: 'वज़न शून्य से अधिक हो।',
      errMaxGold: 'वज़न 10,000 ग्राम या उससे कम हो।',
      errMaxSilver: 'वज़न 50,000 ग्राम या उससे कम हो।',
      errNetwork: 'गणना नहीं हो सकी। व्हाट्सऐप पर पूछें।',
      waEstimateMsg: (
        metal: string,
        carat: string,
        grams: string,
        amount: string,
        includesMakingAndGst: boolean,
      ) =>
        `नमस्ते बजरंग ज्वेलर्स, ${grams} ग्राम ${
          metal === 'silver' ? '999 चाँदी' : `${carat} सोने`
        } का अनुमान: ${amount}${
          includesMakingAndGst ? ' (अनुमानित आभूषण मूल्य)' : ' (केवल धातु मूल्य)'
        }। कृपया अंतिम कीमत बताएं।`,
      waAskMsg: (metal: string, carat: string, grams: string) =>
        `नमस्ते बजरंग ज्वेलर्स, कृपया ${
          grams ? `${grams} ग्राम ` : ''
        }${metal === 'silver' ? '999 चाँदी' : `${carat} सोने`} का आज का भाव बताएं।`,
    },
    contact: {
      pageTitle: 'संपर्क और रास्ता — बजरंग ज्वेलर्स, टैंटीगांव, मांट, मथुरा',
      metaDesc: 'मेन रोड, स्टेट बैंक के पास, टैंटीगांव, मांट, मथुरा में बजरंग ज्वेलर्स पधारें। कॉल +91 97206 20111, रोज़ाना सुबह 9 से रात 8 बजे खुला।',
      bannerSub: 'रोज़ाना सुबह 9:00 – रात 8:00',
      openNow: 'खुला है',
      closedNow: 'बंद है',
      liveBadge: 'खुला',
      closedBadge: 'बंद',
      eyebrow: 'बजरंग ज्वेलर्स से संपर्क करें',
      heroLine1: 'हमारे शोरूम पधारें',
      heroLine2: 'या संपर्क करें।',
      subtitle: 'मेन रोड, स्टेट बैंक के पास, टैंटीगांव, मांट, मथुरा। BIS हॉलमार्क आभूषण, ताज़ा भाव और पुराना सोना एक्सचेंज के लिए रोज़ाना सुबह 9 से रात 8 बजे तक खुला।',
      ctaPrimary: 'व्हाट्सऐप पर चैट करें',
      ctaSecondary: 'पूछताछ भेजें',
      cards: {
        callTitle: 'कॉल या व्हाट्सऐप',
        callLabel: 'काउंटर',
        callBody: 'रोज़ाना सुबह 9 से रात 8 बजे तक कॉल करें या व्हाट्सऐप संदेश भेजें।',
        visitTitle: 'शोरूम पधारें',
        hoursLabelShort: 'समय',
        estimateTitle: 'गोल्ड अनुमान',
        estimateBody: 'शोरूम आने से पहले ऑनलाइन आज का अनुमानित स्वर्ण मूल्य देखें।',
      },
      previewLabel: 'व्हाट्सऐप संदेश प्रीव्यू',
      previewTyping: 'व्हाट्सऐप पर भेजने के लिए तैयार',
      formTitle1: 'अपनी',
      formTitle2: 'पूछताछ भेजें।',
      formSub: 'डिज़ाइन कोड, वज़न या विज़िट का समय लिखें।',
      phoneLabel: 'फ़ोन / व्हाट्सऐप',
      hoursLabel: 'समय',
      addressLabel: 'पता',
      quickRepliesLabel: 'त्वरित विकल्प',
      quickReplies: ['आज का 22K भाव?', 'ब्राइडल हार डिज़ाइन', 'शोरूम पता', 'पुराना सोना एक्सचेंज'],
      nameLabel: 'नाम',
      namePlaceholder: 'आपका नाम',
      contactLabel: 'फ़ोन',
      contactPlaceholder: 'मोबाइल या ईमेल',
      topicLabel: 'विषय',
      topicPlaceholder: 'चुनें',
      topics: ['सोने / चाँदी का भाव', 'ब्राइडल आभूषण', 'अंगूठियाँ / झुमके / कड़े', 'पुराना सोना एक्सचेंज', 'शोरूम विज़िट'],
      enquiryLabel: 'संदेश',
      enquiryPlaceholder: 'डिज़ाइन कोड, वज़न या प्रश्न',
      sendWa: 'व्हाट्सऐप पर भेजें',
      sending: 'सहेज रहे…',
      savedNotice: 'पूछताछ सहेजी गई। यदि व्हाट्सऐप न खुले तो नीचे क्लिक करें।',
      waOnlyNotice: 'अभी सहेजा नहीं जा सका, लेकिन आप सीधे व्हाट्सऐप पर भेज सकते हैं।',
      savedErr: 'कृपया पहले अपना नाम या संदेश लिखें।',
      openWaNow: 'व्हाट्सऐप खोलें',
      callNow: 'कॉल करें',
      mapTitle: 'स्थान',
      openMap: 'रास्ता',
      istLabel: 'IST',
      waFormMsg: (name: string, contact: string, topic: string, note: string) => {
        const parts = ['नमस्ते बजरंग ज्वेलर्स,'];
        if (name) parts.push(`नाम: ${name}`);
        if (contact) parts.push(`संपर्क: ${contact}`);
        if (topic) parts.push(`विषय: ${topic}`);
        if (note) parts.push(note);
        return parts.join('\n');
      },
    },
    privacy: {
      pageTitle: 'गोपनीयता नीति — बजरंग ज्वेलर्स, टैंटीगांव, मथुरा',
      metaDesc: 'बजरंग ज्वेलर्स वेबसाइट पूछताछ फ़ॉर्म डेटा, भाषा पसंद और वेबसाइट जानकारी का उपयोग कैसे करती है।',
      heading: 'गोपनीयता नीति',
      intro: 'यह सूचना बताती है कि बजरंग ज्वेलर्स वेबसाइट का उपयोग करते समय कौन-सी सीमित जानकारी एकत्र की जाती है।',
      linkLabel: 'गोपनीयता नीति',
      formNote: 'भेजने पर आपकी पूछताछ उत्तर देने हेतु सुरक्षित सहेजी जाती है।',
      sections: [
        {
          title: 'पूछताछ फ़ॉर्म डेटा',
          body: 'जब आप संपर्क पेज पर पूछताछ भेजते हैं, तो हम केवल आपसे उत्तर देने के लिए नाम, फ़ोन/संपर्क, विषय, संदेश, भाषा और समय सहेजते हैं। हम यह जानकारी किसी विज्ञापनदाता को नहीं बेचते या साझा नहीं करते।',
        },
        {
          title: 'कुकीज़ व लोकल स्टोरेज',
          body: 'हम किसी थर्ड-पार्टी विज्ञापन, एनालिटिक्स ट्रैकिंग या लॉग इन कुकी का उपयोग नहीं करते। आपका ब्राउज़र केवल भाषा पसंद (अंग्रेज़ी या हिंदी) लोकल स्टोरेज में सहेजता है।',
        },
        {
          title: 'बाहरी सेवाएँ',
          body: 'व्हाट्सऐप, गूगल मैप्स लिंक और एम्बेडेड मैप बाहरी प्लेटफ़ॉर्म हैं जो अपनी गोपनीयता नीतियों के अधीन चलते हैं।',
        },
        {
          title: 'डेटा हटाना व संपर्क',
          body: 'अपनी भेजी पूछताछ में सुधार या हटाने के लिए नीचे दिए गए विवरण पर कॉल करें या शोरूम पधारें।',
        },
      ],
    },
    footer: {
      locationEyebrow: 'शोरूम स्थान',
      locationTitle: 'गूगल मैप्स पर हमें देखें',
      openMaps: 'रास्ता',
      callLabel: 'कॉल करें',
      tapHint: 'गूगल मैप्स पर लाइव लोकेशन व रास्ता देखें',
      disclaimer: 'भाव संदर्भ हेतु हैं। अंतिम कीमत दुकान पर तय होगी।',
      privacy: 'गोपनीयता नीति',
      rights: 'सर्वाधिकार सुरक्षित।',
    },
    notFound: {
      title: 'पेज नहीं मिला',
      body: 'यह पेज उपलब्ध नहीं है।',
      cta: 'होम',
    },
  },
} as const;

type Dict = (typeof TRANSLATIONS)['en'];

interface LanguageContextValue {
  lang: Language;
  hasChosen: boolean;
  setLanguage: (next: Language) => void;
  t: Dict;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ lang: Language; hasChosen: boolean }>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'hi') {
        return { lang: saved, hasChosen: true };
      }
    } catch {
      // Ignore storage errors
    }
    return { lang: 'en', hasChosen: false };
  });

  useEffect(() => {
    document.documentElement.lang = state.lang;
  }, [state.lang]);

  const setLanguage = (next: Language) => {
    setState({ lang: next, hasChosen: true });
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore
    }
  };

  return (
    <LanguageContext.Provider
      value={{
        lang: state.lang,
        hasChosen: state.hasChosen,
        setLanguage,
        t: TRANSLATIONS[state.lang] as unknown as Dict,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
