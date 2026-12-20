import { useEffect, useState } from 'react';

const MOBILE_APP_QUERY = '(max-width: 1023px)';

export function isMobileAppLayout(): boolean {
  return typeof window !== 'undefined' && window.matchMedia(MOBILE_APP_QUERY).matches;
}

export function useMobileAppLayout(): boolean {
  const [mobile, setMobile] = useState(isMobileAppLayout);

  useEffect(() => {
    const media = window.matchMedia(MOBILE_APP_QUERY);
    const onChange = () => setMobile(media.matches);
    onChange();
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  return mobile;
}
