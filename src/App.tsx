import AffinexiaDashboard from './pages/page'
import Homepage from './pages/Homepage';
// import { Show, SignInButton, SignUpButton, UserButton } from '@clerk/react'
// import './App.css'

// function App() {
//   return (
//     <>
//       <header>
//         <Show when="signed-out">
//           <SignInButton />
//           <SignUpButton />
//         </Show>
//         <Show when="signed-in">
//           <UserButton />
//         </Show>
//       </header>
//       <AffinexiaDashboard />
//     </>
//   )
// }

// export default App

import { Routes, Route, Navigate, Link } from 'react-router-dom';
import { useAuth, SignIn, SignUp, UserButton } from '@clerk/react';

// Protects the main app: redirects signed-out users to /auth
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) return <div>Loading...</div>;
  if (!isSignedIn) return <Navigate to="/auth" replace />;

  return <>{children}</>;
}

// Choice page for logged-out users: redirects signed-in users to /
function AuthChoicePage() {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-[#070B14] text-slate-300 flex items-center justify-center">
        <div className="animate-pulse text-sm tracking-wide">Loading Affinexia...</div>
      </div>
    );
  }

  if (isSignedIn) {
    return <Navigate to="/" replace />;
  }

  return <Homepage />
}

export default function App() {
  return (
    <Routes>
      {/* Main app route */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AffinexiaDashboard />
          </ProtectedRoute>
        }
      />

      {/* Choose login or signup */}
      <Route path="/auth" element={<AuthChoicePage />} />

      {/* Clerk prebuilt pages */}
      <Route path="/login/*" element={<SignIn routing="path" path="/login" fallbackRedirectUrl="/" />} />
      <Route path="/signup/*" element={<SignUp routing="path" path="/signup" fallbackRedirectUrl="/" />} />
    </Routes>
  );
}
