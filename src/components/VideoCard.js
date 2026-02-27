export default function VideoCard({ video }) {
  const handleClick = () => {
    window.open(video.video_url, '_blank', 'noopener,noreferrer');
  };

  const formatNumber = (num) => {
    if (!num) return '0';
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toLocaleString();
  };

  return (
    <div className="video-card" onClick={handleClick}>
      <div className="video-card-thumb">
        <img src={video.thumbnail_url} alt={video.title} />
        <div className="video-card-play">▶</div>
      </div>
      <div className="video-card-info">
        <span className="video-card-title">{video.title}</span>
        <span className="video-card-stats">
          {formatNumber(video.view_count)} views • {formatNumber(video.like_count)} likes
        </span>
        <span className="video-card-hint">Click to open in YouTube</span>
      </div>
    </div>
  );
}
