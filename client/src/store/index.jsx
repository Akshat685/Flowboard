import { AuthProvider } from '@/features/auth/hooks/AuthContext';
import { ThemeProvider } from '@/hooks/useTheme';
import { ToastProvider } from '@/components/common/ToastContext';

// BoardProvider is scoped to the signed-in user in ProtectedRoute so sign-out clears board state.
export function AppProviders({ children }) {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>{children}</AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
