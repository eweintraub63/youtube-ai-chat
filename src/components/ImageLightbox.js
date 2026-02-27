import { useState } from 'react';

export default function ImageLightbox({ image, mimeType, prompt, revisedPrompt }) {
  const [enlarged, setEnlarged] = useState(false);

  const imageSrc = `data:${mimeType || 'image/png'};base64,${image}`;

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = imageSrc;
    a.download = `generated_image_${Date.now()}.png`;
    a.click();
  };

  return (
    <>
      <div className="generated-image-card">
        <div className="generated-image-container" onClick={() => setEnlarged(true)}>
          <img src={imageSrc} alt={prompt} />
          <div className="generated-image-overlay">
            <span>Click to enlarge</span>
          </div>
        </div>
        <div className="generated-image-info">
          <p className="generated-image-prompt">
            <strong>Prompt:</strong> {prompt}
          </p>
          {revisedPrompt && revisedPrompt !== prompt && (
            <p className="generated-image-revised">
              <strong>Enhanced:</strong> {revisedPrompt.slice(0, 200)}...
            </p>
          )}
          <button className="generated-image-download" onClick={handleDownload}>
            ⬇ Download Image
          </button>
        </div>
      </div>

      {enlarged && (
        <div className="image-modal" onClick={() => setEnlarged(false)}>
          <div className="image-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="image-modal-header">
              <span>Generated Image</span>
              <div className="image-modal-actions">
                <button onClick={handleDownload}>⬇ Download</button>
                <button className="close" onClick={() => setEnlarged(false)}>✕</button>
              </div>
            </div>
            <img src={imageSrc} alt={prompt} />
            <p className="image-modal-prompt">{revisedPrompt || prompt}</p>
          </div>
        </div>
      )}
    </>
  );
}
