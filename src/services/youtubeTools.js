// ── YouTube JSON Tool declarations (sent to Gemini) ─────────────────────────

export const YOUTUBE_TOOL_DECLARATIONS = [
  {
    name: 'compute_stats_json',
    description:
      'Compute descriptive statistics (mean, median, std, min, max, count) for any numeric field in the loaded YouTube channel JSON data. ' +
      'Use this when the user asks for statistics, averages, or distributions of metrics like view_count, like_count, comment_count, or duration_seconds.',
    parameters: {
      type: 'OBJECT',
      properties: {
        field: {
          type: 'STRING',
          description: 'The numeric field name to analyze. Valid fields: view_count, like_count, comment_count, duration_seconds. Use exact field names.',
        },
      },
      required: ['field'],
    },
  },
  {
    name: 'plot_metric_vs_time',
    description:
      'Create a chart plotting any numeric metric (view_count, like_count, comment_count, duration_seconds) against release_date for all videos in the loaded channel JSON. ' +
      'Returns chart data that will be rendered inline in the chat. Use when user asks to visualize trends, plot metrics over time, or see how a metric changes across videos.',
    parameters: {
      type: 'OBJECT',
      properties: {
        metric: {
          type: 'STRING',
          description: 'The numeric field to plot on Y-axis. Valid: view_count, like_count, comment_count, duration_seconds.',
        },
        chart_type: {
          type: 'STRING',
          description: 'Type of chart: "line" (default), "bar", or "scatter".',
        },
      },
      required: ['metric'],
    },
  },
  {
    name: 'play_video',
    description:
      'Display a clickable video card in the chat that opens the YouTube video in a new tab. ' +
      'Use when user asks to play, watch, open, or show a specific video. ' +
      'Supports selection by: title (partial match), ordinal (1st, 2nd, etc.), or "most_viewed" for the top video by views.',
    parameters: {
      type: 'OBJECT',
      properties: {
        by: {
          type: 'STRING',
          description: 'Selection method: "title" (match by title text), "ordinal" (by position like 1, 2, 3), or "most_viewed" (highest view_count).',
        },
        value: {
          type: 'STRING',
          description: 'For "title": partial title to match. For "ordinal": the number (1 for first, 2 for second, etc.). Not needed for "most_viewed".',
        },
      },
      required: ['by'],
    },
  },
  {
    name: 'generateImage',
    description:
      'Generate an image using AI based on a text prompt. Optionally accepts an anchor image for style reference. ' +
      'Use when user asks to create, generate, make, or design an image, thumbnail, graphic, or visual content. ' +
      'The generated image will be displayed inline in the chat with options to enlarge and download.',
    parameters: {
      type: 'OBJECT',
      properties: {
        prompt: {
          type: 'STRING',
          description: 'Detailed text description of the image to generate. Be specific about style, colors, composition, and content.',
        },
        anchorImage: {
          type: 'STRING',
          description: 'Optional base64-encoded image to use as style reference. Usually provided when user drags an image into chat.',
        },
      },
      required: ['prompt'],
    },
  },
];

// ── Math helpers ──────────────────────────────────────────────────────────────

const numericValues = (videos, field) =>
  videos.map((v) => parseFloat(v[field])).filter((n) => !isNaN(n));

const median = (sorted) =>
  sorted.length % 2 === 0
    ? (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2
    : sorted[Math.floor(sorted.length / 2)];

const fmt = (n) => +n.toFixed(4);

// ── Tool executor ─────────────────────────────────────────────────────────────

export const executeYoutubeTool = async (toolName, args, videos, generateImageFn) => {
  console.group(`[YouTube Tool] ${toolName}`);
  console.log('args:', args);
  console.log('videos loaded:', videos?.length || 0);
  console.groupEnd();

  switch (toolName) {
    case 'compute_stats_json': {
      const field = args.field;
      const validFields = ['view_count', 'like_count', 'comment_count', 'duration_seconds'];
      
      if (!validFields.includes(field)) {
        return { error: `Invalid field "${field}". Valid fields: ${validFields.join(', ')}` };
      }
      
      if (!videos || !videos.length) {
        return { error: 'No YouTube channel data loaded. Please drag and drop a JSON file first.' };
      }

      const vals = numericValues(videos, field);
      if (!vals.length) {
        return { error: `No numeric values found for field "${field}"` };
      }

      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      const sorted = [...vals].sort((a, b) => a - b);
      const variance = vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length;

      return {
        field,
        count: vals.length,
        mean: fmt(mean),
        median: fmt(median(sorted)),
        std: fmt(Math.sqrt(variance)),
        min: Math.min(...vals),
        max: Math.max(...vals),
      };
    }

    case 'plot_metric_vs_time': {
      const metric = args.metric;
      const chartType = args.chart_type || 'line';
      const validMetrics = ['view_count', 'like_count', 'comment_count', 'duration_seconds'];

      if (!validMetrics.includes(metric)) {
        return { error: `Invalid metric "${metric}". Valid metrics: ${validMetrics.join(', ')}` };
      }

      if (!videos || !videos.length) {
        return { error: 'No YouTube channel data loaded. Please drag and drop a JSON file first.' };
      }

      // Parse and sort by date
      const dataPoints = videos
        .map((v) => {
          const dateStr = v.release_date;
          let date = null;
          if (dateStr) {
            // Try parsing various date formats
            if (dateStr.includes('ago')) {
              // Relative date like "2 weeks ago"
              date = new Date(); // Use current date as approximation
            } else {
              date = new Date(dateStr);
            }
          }
          return {
            title: v.title?.slice(0, 40) || 'Untitled',
            date: date && !isNaN(date.getTime()) ? date.toISOString().split('T')[0] : null,
            value: parseFloat(v[metric]) || 0,
            video_id: v.video_id,
          };
        })
        .filter((d) => d.date !== null)
        .sort((a, b) => new Date(a.date) - new Date(b.date));

      if (!dataPoints.length) {
        return { error: 'No valid date data found in videos' };
      }

      return {
        _chartType: 'metric_vs_time',
        metric,
        chartType,
        data: dataPoints,
        title: `${metric.replace('_', ' ')} over time`,
      };
    }

    case 'play_video': {
      const { by, value } = args;

      if (!videos || !videos.length) {
        return { error: 'No YouTube channel data loaded. Please drag and drop a JSON file first.' };
      }

      let selectedVideo = null;

      if (by === 'most_viewed') {
        selectedVideo = [...videos].sort((a, b) => (b.view_count || 0) - (a.view_count || 0))[0];
      } else if (by === 'ordinal') {
        const index = parseInt(value) - 1;
        if (index >= 0 && index < videos.length) {
          selectedVideo = videos[index];
        }
      } else if (by === 'title') {
        const searchTerm = (value || '').toLowerCase();
        selectedVideo = videos.find((v) => 
          v.title?.toLowerCase().includes(searchTerm)
        );
      }

      if (!selectedVideo) {
        return { error: `Could not find video matching: ${by}=${value}` };
      }

      return {
        _cardType: 'video',
        video_id: selectedVideo.video_id,
        title: selectedVideo.title,
        thumbnail_url: selectedVideo.thumbnail_url,
        video_url: selectedVideo.video_url,
        view_count: selectedVideo.view_count,
        like_count: selectedVideo.like_count,
      };
    }

    case 'generateImage': {
      const { prompt, anchorImage } = args;

      if (!prompt) {
        return { error: 'Prompt is required for image generation' };
      }

      if (!generateImageFn) {
        return { error: 'Image generation is not available' };
      }

      try {
        const result = await generateImageFn(prompt, anchorImage);
        return {
          _cardType: 'generated_image',
          image: result.image,
          mimeType: result.mimeType || 'image/png',
          prompt: prompt,
          revisedPrompt: result.revisedPrompt,
        };
      } catch (err) {
        return { error: `Image generation failed: ${err.message}` };
      }
    }

    default:
      return { error: `Unknown tool: ${toolName}` };
  }
};

// ── Helper to check if a tool call result needs special rendering ─────────────

export const getToolResultType = (result) => {
  if (result?._chartType) return 'chart';
  if (result?._cardType === 'video') return 'video';
  if (result?._cardType === 'generated_image') return 'image';
  return 'text';
};
