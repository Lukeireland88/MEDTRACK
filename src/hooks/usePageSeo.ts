import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { applyPageSeo, seoForPath } from '../utils/pageSeo';

export function usePageSeo() {
  const location = useLocation();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    applyPageSeo(seoForPath(location.pathname, Boolean(user)));
  }, [location.pathname, loading, user]);
}
