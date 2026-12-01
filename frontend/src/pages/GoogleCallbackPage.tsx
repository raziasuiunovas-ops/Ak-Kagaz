import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useLocale } from '@/contexts/LocaleContext';
import { setToken } from '@/hooks/useAuth';
import { API_BASE_URL } from '@/services/api';

export function GoogleCallbackPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { t } = useLocale();
  const [searchParams] = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const handleCallback = async () => {
      try {
        // Check for error in query params (backend error response)
        const errorParam = searchParams.get('error');
        const statusCode = searchParams.get('statusCode');
        
        if (errorParam || statusCode === '500') {
          console.error('Google OAuth error:', errorParam);
          setError(errorParam || 'Authentication failed');
          setLoading(false);
          // Redirect to auth page after showing error
          setTimeout(() => {
            navigate('/auth?tab=login', { replace: true });
          }, 3000);
          return;
        }

        // Check for token in hash (success response)
        const hashToken = new URLSearchParams(window.location.hash.slice(1)).get('token');
        
        // Check for token in query params (alternative success response)
        const queryToken = searchParams.get('token');
        
        const token = hashToken || queryToken;

        if (!token) {
          setError('No authentication token received');
          setLoading(false);
          setTimeout(() => {
            navigate('/auth?tab=login', { replace: true });
          }, 3000);
          return;
        }

        // Set token and fetch user profile
        setToken(token);
        
        const response = await fetch(`${API_BASE_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!response.ok) {
          throw new Error('Unable to load profile');
        }

        const payload = await response.json();
        const user = payload.data ?? payload;
        
        queryClient.setQueryData(['auth', 'user'], user);
        
        const isAdmin = user.userRoles?.some(({ role }: { role: { name: string } }) =>
          ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'WAREHOUSE'].includes(role.name),
        );
        
        // Successful login - redirect
        navigate(isAdmin ? '/admin' : '/profile', { replace: true });
      } catch (err) {
        console.error('Google callback error:', err);
        setError('Authentication failed');
        setLoading(false);
        setTimeout(() => {
          navigate('/auth?tab=login', { replace: true });
        }, 3000);
      }
    };

    handleCallback();
  }, [navigate, queryClient, searchParams]);

  return (
    <main 
      className="authStatusPage" 
      role="status"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        padding: '2rem',
        textAlign: 'center',
        backgroundColor: '#f9fafb',
      }}
    >
      {loading ? (
        <>
          <div style={{ 
            width: '48px', 
            height: '48px', 
            border: '4px solid #e5e7eb',
            borderTopColor: '#3b82f6',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
            marginBottom: '1rem'
          }} />
          <p style={{ fontSize: '1.125rem', color: '#6b7280' }}>
            {t('common.loading')}
          </p>
        </>
      ) : (
        <>
          <div style={{
            width: '48px',
            height: '48px',
            borderRadius: '50%',
            backgroundColor: '#fef2f2',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '1rem'
          }}>
            <span style={{ fontSize: '24px', color: '#dc2626' }}>✕</span>
          </div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: '600', color: '#111827', marginBottom: '0.5rem' }}>
            {t('auth.googleError')}
          </h2>
          <p style={{ fontSize: '1rem', color: '#6b7280', marginBottom: '0.5rem' }}>
            {error}
          </p>
          <p style={{ fontSize: '0.875rem', color: '#9ca3af' }}>
            Redirecting to login...
          </p>
        </>
      )}
      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </main>
  );
}
