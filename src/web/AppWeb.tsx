import React, { lazy, Suspense, useState, useEffect } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, firestore } from '../config/firebaseConfig';
import { isUniversityEmail } from '../utils/authHelpers';
import { Sidebar, WebTab } from './components/Sidebar';
import { Header } from './components/Header';
import { DashboardPage } from './pages/DashboardPage';
import { MarketplacePage } from './pages/MarketplacePage';
import { DirectoryPage } from './pages/DirectoryPage';
import { MessagesPage } from './pages/MessagesPage';
import { ProfilePage } from './pages/ProfilePage';
import { AuthPage } from './pages/AuthPage';
import './styles/web.css';

const PageNotLoaded = () => <p role="alert">Could not load this page. Check your connection and reload.</p>;
// Loaded on first use: they bring the language model with them.
const EchoPage = lazy(() => import('./pages/EchoPage').catch(() => ({ default: PageNotLoaded })));
const PulsePage = lazy(() => import('./pages/PulsePage').catch(() => ({ default: PageNotLoaded })));

const getPageTitle = (tab: WebTab): { title: string; subtitle: string; search?: string } => {
  switch (tab) {
    case 'dashboard':
      return { title: 'Campus Community', subtitle: 'What students are talking about right now', search: 'Search posts...' };
    case 'echo':
      return { title: 'Echo', subtitle: 'Say it once. People who mean the same find you' };
    case 'pulse':
      return { title: 'Campus Pulse', subtitle: 'What students need this week, without names' };
    case 'marketplace':
      return { title: 'Campus Marketplace', subtitle: 'Buy and sell on campus', search: 'Search items...' };
    case 'directory':
      return { title: 'Student Directory', subtitle: 'Find students by name or department', search: 'Search students...' };
    case 'messages':
      return { title: 'Campus Messaging', subtitle: 'Live chat with students and sellers' };
    case 'profile':
      return { title: 'My Profile', subtitle: 'Your student details' };
  }
};

export const AppWeb: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [userData, setUserData] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [currentTab, setCurrentTab] = useState<WebTab>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreateListingOpen, setIsCreateListingOpen] = useState(false);
  const [activeChatTarget, setActiveChatTarget] = useState<{ userId: string; userName: string; userAvatar?: string } | null>(null);

  // Real-time Firebase Authentication listener
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      // The server gives no data to other emails, so end that session. This runs again after sign-out.
      if (user && !isUniversityEmail(user.email)) {
        signOut(auth).catch((err) => console.warn('Sign-out failed:', err));
        return;
      }
      setCurrentUser(user);
      if (!user) {
        // The next person to sign in starts fresh
        setUserData(null);
        setCurrentTab('dashboard');
        setActiveChatTarget(null);
        setSearchQuery('');
      }
      setAuthLoading(false);
    });
    return () => unsubscribeAuth();
  }, []);

  // Real-time Firestore user profile sync
  useEffect(() => {
    if (currentUser?.uid) {
      const userDocRef = doc(firestore, 'users', currentUser.uid);
      const unsubscribeDoc = onSnapshot(
        userDocRef,
        (docSnap) => {
          if (docSnap.exists()) {
            setUserData(docSnap.data());
          }
        },
        (err) => {
          console.warn('Profile sync notice:', err);
        }
      );
      return () => unsubscribeDoc();
    }
  }, [currentUser?.uid]);

  const handleInitiateChat = (userId: string, userName: string, userAvatar?: string) => {
    setActiveChatTarget({ userId, userName, userAvatar });
    setCurrentTab('messages');
    setSearchQuery('');
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (err: any) {
      console.warn('Logout notice:', err);
    }
    setCurrentUser(null);
    setUserData(null);
  };

  if (authLoading) {
    return (
      <div style={{
        height: '100vh',
        width: '100vw',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#0f172a',
        color: '#ffffff',
        fontFamily: 'inherit',
        fontSize: '16px',
        fontWeight: 600,
        gap: '12px',
      }}>
        <div style={{ fontSize: '24px' }}>🎓</div>
        <div>Loading College Hub...</div>
      </div>
    );
  }

  // If not logged in, render real Auth Page
  if (!currentUser) {
    return <AuthPage />;
  }

  const { title, subtitle, search } = getPageTitle(currentTab);

  return (
    <div className="app-container">
      {/* Desktop Sidebar */}
      <Sidebar
        currentTab={currentTab}
        onSelectTab={(tab) => {
          setCurrentTab(tab);
          setSearchQuery('');
        }}
        user={currentUser}
        userData={userData}
        onLogout={handleLogout}
      />

      {/* Main Content Area */}
      <div className="main-content">
        <Header
          title={title}
          subtitle={subtitle}
          searchPlaceholder={search}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onNewListing={currentTab === 'marketplace' ? () => setIsCreateListingOpen(true) : undefined}
        />

        {/* The key makes every page open at the top, not where the last one was scrolled to */}
        <main className="page-body" key={currentTab}>
          {currentTab === 'dashboard' && (
            <DashboardPage
              searchQuery={searchQuery}
              user={currentUser}
              userData={userData}
            />
          )}

          {currentTab === 'echo' && (
            <Suspense fallback={<p>Loading Echo...</p>}>
              <EchoPage user={currentUser} userData={userData} />
            </Suspense>
          )}

          {currentTab === 'pulse' && (
            <Suspense fallback={<p>Loading Campus Pulse...</p>}>
              <PulsePage />
            </Suspense>
          )}

          {currentTab === 'marketplace' && (
            <MarketplacePage
              searchQuery={searchQuery}
              isCreateModalOpen={isCreateListingOpen}
              onCloseCreateModal={() => setIsCreateListingOpen(false)}
              user={currentUser}
              userData={userData}
              onInitiateChat={handleInitiateChat}
            />
          )}

          {currentTab === 'directory' && (
            <DirectoryPage
              searchQuery={searchQuery}
              currentUser={currentUser}
              onInitiateChat={handleInitiateChat}
            />
          )}

          {currentTab === 'messages' && (
            <MessagesPage
              searchQuery={searchQuery}
              user={currentUser}
              userData={userData}
              activeChatTarget={activeChatTarget}
                  />
          )}

          {currentTab === 'profile' && (
            <ProfilePage
              user={currentUser}
              userData={userData}
            />
          )}
        </main>
      </div>
    </div>
  );
};

export default AppWeb;
