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
        console.log('[GoogleCallback] Starting authentication flow');
        console.log('[GoogleCallback] Current URL:', window.location.href);
        console.log('[GoogleCallback] Hash:', window.location.hash);
        console.log('[GoogleCallback] Search:', window.location.search);
        
        // Check for ANY error indicators
        const errorParam = searchParams.get('error');
        const errorDescription = searchParams.get('error_description');
        const statusCode = searchParams.get('statusCode');
        const oauthError = searchParams.get('oauthError');
        
        // If ANY error parameter exists, show error
        if (errorParam || statusCode || oauthError || errorDescription) {
          const errorMessage = errorDescription || errorParam || `OAuth error (${oauthError || statusCode || 'unknown'})`;
          console.error('[GoogleCallback] Error detected:', errorMessage);
          setError(errorMessage);
          setLoading(false);
          
          // Auto-redirect to login after 4 seconds
          setTimeout(() => {
            navigate('/auth?tab=login&error=google_auth_failed', { replace: true });
          }, 4000);
          return;
        }

        // Try to get token from multiple sources
        // 1. Hash (most common for OAuth)
        const hashToken = new URLSearchParams(window.location.hash.slice(1)).get('token');
        
        // 2. Query params (alternative)
        const queryToken = searchParams.get('token');
        
        // 3. Fragment after hash
        const fragmentMatch = window.location.hash.match(/token=([^&]+)/);
        const fragmentToken = fragmentMatch ? fragmentMatch[1] : null;

        const token = hashToken || queryToken || fragmentToken;

        console.log('[GoogleCallback] Token sources:', {
          hashToken: hashToken ? 'found' : 'not found',
          queryToken: queryToken ? 'found' : 'not found',
          fragmentToken: fragmentToken ? 'found' : 'not found',
          finalToken: token ? 'found' : 'NOT FOUND'
        });

        if (!token) {
          console.error('[GoogleCallback] No authentication token received');
          setError('No authentication token received. Please try again.');
          setLoading(false);
          setTimeout(() => {
            navigate('/auth?tab=login&error=no_token', { replace: true });
          }, 4000);
          return;
        }

        // Set token and fetch user profile
        console.log('[GoogleCallback] Setting token and fetching profile...');
        setToken(token);
        
        const response = await fetch(`${API_BASE_URL}/auth/me`, {
          headers: { 
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
        });

        console.log('[GoogleCallback] Profile fetch response:', response.status, response.statusText);

        if (!response.ok) {
          throw new Error(`Failed to load profile: ${response.status} ${response.statusText}`);
        }

        const payload = await response.json();
        const user = payload.data ?? payload;
        
        console.log('[GoogleCallback] User profile loaded:', user.email);
        
        queryClient.setQueryData(['auth', 'user'], user);
        
        // Check if user is admin
        const isAdmin = user.userRoles?.some(({ role }: { role: { name: string } }) =>
          ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'WAREHOUSE', 'ACCOUNTANT'].includes(role.name),
        );
        
        console.log('[GoogleCallback] Is admin:', isAdmin);
        console.log('[GoogleCallback] Redirecting to:', isAdmin ? '/admin' : '/profile');
        
        // Successful login - redirect
        navigate(isAdmin ? '/admin' : '/profile', { replace: true });
        
      } catch (err) {
        console.error('[GoogleCallback] Exception caught:', err);
        const errorMessage = err instanceof Error ? err.message : 'Authentication failed';
        setError(errorMessage);
        setLoading(false);
        setTimeout(() => {
          navigate('/auth?tab=login&error=auth_exception', { replace: true });
        }, 4000);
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
        fontFamily: 'system-ui, -apple-system, sans-serif'
      }}
    >
      {loading ? (
        <>
          <div style={{ 
            width: '56px', 
            height: '56px', 
            border: '4px solid #e5e7eb',
            borderTopColor: '#3b82f6',
            borderRadius: '50%',
            animation: 'spin 0.8s linear infinite',
            marginBottom: '1.5rem'
          }} />
          <h2 style={{ 
            fontSize: '1.25rem', 
            fontWeight: '600',
            color: '#111827',
            marginBottom: '0.5rem'
          }}>
            {t('common.loading')}
          </h2>
          <p style={{ fontSize: '0.875rem', color: '#6b7280' }}>
            Authenticating with Google...
          </p>
        </>
      ) : (
        <>
          <div style={{
            width: '64px',
            height: '64px',
            borderRadius: '50%',
            backgroundColor: '#fef2f2',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '1.5rem',
            border: '2px solid #fecaca'
          }}>
            <svg 
              width="32" 
              height="32" 
              viewBox="0 0 24 24" 
              fill="none" 
              stroke="#dc2626" 
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="10"/>
              <line x1="15" y1="9" x2="9" y2="15"/>
              <line x1="9" y1="9" x2="15" y2="15"/>
            </svg>
          </div>
          
          <h2 style={{ 
            fontSize: '1.5rem', 
            fontWeight: '700', 
            color: '#111827', 
            marginBottom: '0.75rem' 
          }}>
            {t('auth.googleError')}
          </h2>
          
          <p style={{ 
            fontSize: '1rem', 
            color: '#6b7280', 
            marginBottom: '0.5rem',
            maxWidth: '400px'
          }}>
            {error || 'Google authentication failed'}
          </p>
          
          <p style={{ 
            fontSize: '0.875rem', 
            color: '#9ca3af',
            marginTop: '1rem'
          }}>
            Redirecting to login page...
          </p>
          
          <button
            onClick={() => navigate('/auth?tab=login', { replace: true })}
            style={{
              marginTop: '2rem',
              padding: '0.75rem 1.5rem',
              backgroundColor: '#3b82f6',
              color: 'white',
              border: 'none',
              borderRadius: '0.5rem',
              fontSize: '0.875rem',
              fontWeight: '600',
              cursor: 'pointer',
              transition: 'background-color 0.2s'
            }}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#2563eb'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#3b82f6'}
          >
            Go to Login Now
          </button>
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
