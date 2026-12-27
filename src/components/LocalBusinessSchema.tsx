import { useEffect } from 'react';
import { buildMapSearchUrl, DEFAULT_SHOP_DETAILS } from '../lib/format';
import type { ShopInfo } from '../types';

interface LocalBusinessSchemaProps {
  shop: ShopInfo | null;
}

/**
 * Injects JewelryStore JSON-LD with verified shop details only (no rating or review markup).
 */
export function LocalBusinessSchema({ shop }: LocalBusinessSchemaProps) {
  useEffect(() => {
    const name = shop?.name ?? DEFAULT_SHOP_DETAILS.name;
    const address = shop?.address ?? DEFAULT_SHOP_DETAILS.address;
    const phone = shop?.phone ?? DEFAULT_SHOP_DETAILS.phone;
    const mapUrl = buildMapSearchUrl(address, shop?.mapUrl ?? DEFAULT_SHOP_DETAILS.mapUrl);
    const lat = typeof shop?.lat === 'number' ? shop.lat : DEFAULT_SHOP_DETAILS.lat;
    const lng = typeof shop?.lng === 'number' ? shop.lng : DEFAULT_SHOP_DETAILS.lng;
    const opens = shop?.status?.openTime ?? '09:00';
    const closes = shop?.status?.closeTime ?? '20:00';
    const origin =
      typeof window !== 'undefined' && /^https?:\/\//i.test(window.location.origin)
        ? window.location.origin
        : undefined;

    const schema: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'JewelryStore',
      name,
      telephone: phone.replace(/\s+/g, ''),
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Main Road, near State Bank, Tentigaon',
        addressLocality: 'Mant, Mathura',
        addressRegion: 'Uttar Pradesh',
        postalCode: '281202',
        addressCountry: 'IN',
      },
      geo: {
        '@type': 'GeoCoordinates',
        latitude: lat,
        longitude: lng,
      },
      hasMap: mapUrl,
      openingHoursSpecification: [
        {
          '@type': 'OpeningHoursSpecification',
          dayOfWeek: [
            'Monday',
            'Tuesday',
            'Wednesday',
            'Thursday',
            'Friday',
            'Saturday',
            'Sunday',
          ],
          opens,
          closes,
        },
      ],
      areaServed: [
        { '@type': 'Place', name: 'Tentigaon, Mathura' },
        { '@type': 'Place', name: 'Mant, Mathura' },
        { '@type': 'AdministrativeArea', name: 'Mathura, Uttar Pradesh' },
      ],
    };

    if (origin) {
      schema.url = `${origin}/`;
      schema.image = `${origin}/brand/apple-touch-icon.png`;
    }

    const scriptId = 'bj-jsonld-jewelrystore';
    let scriptEl = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = scriptId;
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify(schema);
  }, [shop]);

  return null;
}
