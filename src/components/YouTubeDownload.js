import { useState } from 'react';
import { downloadChannelData } from '../services/mongoApi';
import './YouTubeDownload.css';

export default function YouTubeDownload({ username, onLogout }) {
  const [channelUrl, setChannelUrl] = useState('');
  const [maxVideos, setMaxVideos] = useState(10);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const handleDownload = async () => {
    if (!channelUrl.trim()) {
      setError('Please enter a YouTube channel URL');
      return;
    }

    setLoading(true);
    setProgress(0);
    setStatus('Connecting to YouTube...');
    setError('');
    setResult(null);

    // Simulate progress updates since the API doesn't stream progress
    const progressInterval = setInterval(() => {
      setProgress(prev => {
        if (prev < 90) {
          const increment = Math.random() * 15;
          return Math.min(prev + increment, 90);
        }
        return prev;
      });
    }, 500);

    setStatus('Fetching channel videos...');

    try {
      const data = await downloadChannelData(channelUrl.trim(), maxVideos);
      clearInterval(progressInterval);
      setProgress(100);
      setStatus('Download complete!');
      setResult(data);
    } catch (err) {
      clearInterval(progressInterval);
      setProgress(0);
      setStatus('');
      try {
        const parsed = JSON.parse(err.message);
        setError(parsed.error || err.message);
      } catch {
        setError(err.message || 'Failed to download channel data');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSaveJson = () => {
    if (!result) return;
    
    const filename = `${result.channel_name.replace(/[^a-zA-Z0-9]/g, '_')}_channel_data_${result.video_count}.json`;
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="youtube-download">
      <div className="youtube-download-container">
        <div className="youtube-header">
          <h1>YouTube Channel Download</h1>
          <p className="youtube-subtitle">Download video metadata from any YouTube channel</p>
        </div>

        <div className="youtube-form">
          <div className="form-group">
            <label htmlFor="channelUrl">Channel URL</label>
            <input
              id="channelUrl"
              type="text"
              placeholder="https://www.youtube.com/@veritasium"
              value={channelUrl}
              onChange={(e) => setChannelUrl(e.target.value)}
              disabled={loading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="maxVideos">Max Videos</label>
            <input
              id="maxVideos"
              type="number"
              min="1"
              max="100"
              value={maxVideos}
              onChange={(e) => setMaxVideos(Math.min(100, Math.max(1, parseInt(e.target.value) || 10)))}
              disabled={loading}
            />
            <span className="form-hint">1-100 videos</span>
          </div>

          <button
            className="download-btn"
            onClick={handleDownload}
            disabled={loading || !channelUrl.trim()}
          >
            {loading ? 'Downloading...' : 'Download Channel Data'}
          </button>
        </div>

        {loading && (
          <div className="progress-container">
            <div className="progress-bar">
              <div 
                className="progress-fill" 
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="progress-status">{status}</p>
          </div>
        )}

        {error && (
          <div className="error-message">
            <span className="error-icon">⚠️</span>
            {error}
          </div>
        )}

        {result && (
          <div className="result-container">
            <div className="result-header">
              <h2>Download Complete</h2>
              <button className="save-btn" onClick={handleSaveJson}>
                💾 Save JSON File
              </button>
            </div>
            
            <div className="result-stats">
              <div className="stat">
                <span className="stat-label">Channel</span>
                <span className="stat-value">{result.channel_name}</span>
              </div>
              <div className="stat">
                <span className="stat-label">Videos</span>
                <span className="stat-value">{result.video_count}</span>
              </div>
              <div className="stat">
                <span className="stat-label">Downloaded</span>
                <span className="stat-value">{new Date(result.download_date).toLocaleString()}</span>
              </div>
            </div>

            <div className="video-list">
              <h3>Videos Downloaded</h3>
              {result.videos.map((video, i) => (
                <div key={video.video_id} className="video-item">
                  <img 
                    src={video.thumbnail_url} 
                    alt={video.title}
                    className="video-thumb"
                  />
                  <div className="video-info">
                    <span className="video-title">{video.title}</span>
                    <span className="video-meta">
                      {video.view_count?.toLocaleString() || 0} views • 
                      {video.like_count?.toLocaleString() || 0} likes •
                      {video.transcript ? ' Has transcript' : ' No transcript'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="youtube-footer">
          <span className="username">{username}</span>
          <button onClick={onLogout} className="logout-btn">Log out</button>
        </div>
      </div>
    </div>
  );
}
