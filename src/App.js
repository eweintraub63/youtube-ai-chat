import { useState } from 'react';
import Auth from './components/Auth';
import Chat from './components/Chat';
import YouTubeDownload from './components/YouTubeDownload';
import './App.css';

function App() {
  const [user, setUser] = useState(() => {
    const stored = localStorage.getItem('chatapp_user');
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch {
        return { username: stored, firstName: '', lastName: '' };
      }
    }
    return null;
  });
  const [activeTab, setActiveTab] = useState('chat');

  const handleLogin = (userData) => {
    localStorage.setItem('chatapp_user', JSON.stringify(userData));
    setUser(userData);
  };

  const handleLogout = () => {
    localStorage.removeItem('chatapp_user');
    setUser(null);
    setActiveTab('chat');
  };

  if (!user) {
    return <Auth onLogin={handleLogin} />;
  }

  return (
    <div className="app-container">
      <nav className="app-tabs">
        <button
          className={`app-tab ${activeTab === 'chat' ? 'active' : ''}`}
          onClick={() => setActiveTab('chat')}
        >
          Chat
        </button>
        <button
          className={`app-tab ${activeTab === 'youtube' ? 'active' : ''}`}
          onClick={() => setActiveTab('youtube')}
        >
          YouTube Channel Download
        </button>
      </nav>
      
      {activeTab === 'chat' && (
        <Chat 
          username={user.username} 
          firstName={user.firstName}
          lastName={user.lastName}
          onLogout={handleLogout} 
        />
      )}
      {activeTab === 'youtube' && (
        <YouTubeDownload 
          username={user.username}
          onLogout={handleLogout}
        />
      )}
    </div>
  );
}

export default App;
