import { useState, useRef } from 'react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

export default function MetricChart({ data, metric, chartType = 'line', title }) {
  const [enlarged, setEnlarged] = useState(false);
  const chartRef = useRef(null);

  const formatNumber = (num) => {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num?.toLocaleString() || '0';
  };

  const handleDownload = () => {
    const svg = chartRef.current?.querySelector('svg');
    if (!svg) return;

    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();

    img.onload = () => {
      canvas.width = img.width * 2;
      canvas.height = img.height * 2;
      ctx.fillStyle = '#1a1a2e';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const a = document.createElement('a');
      a.download = `${metric}_chart.png`;
      a.href = canvas.toDataURL('image/png');
      a.click();
    };

    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
  };

  const renderChart = (width, height) => {
    const commonProps = {
      data,
      margin: { top: 20, right: 30, left: 20, bottom: 60 },
    };

    const axisProps = {
      xAxis: (
        <XAxis
          dataKey="date"
          tick={{ fill: 'rgba(255,255,255,0.6)', fontSize: 11 }}
          angle={-45}
          textAnchor="end"
          height={60}
        />
      ),
      yAxis: (
        <YAxis
          tick={{ fill: 'rgba(255,255,255,0.6)', fontSize: 11 }}
          tickFormatter={formatNumber}
          width={60}
        />
      ),
      grid: <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />,
      tooltip: (
        <Tooltip
          contentStyle={{
            background: 'rgba(0,0,0,0.85)',
            border: '1px solid rgba(255,255,255,0.2)',
            borderRadius: '8px',
            color: '#fff',
          }}
          formatter={(value) => [formatNumber(value), metric.replace('_', ' ')]}
          labelFormatter={(label) => `Date: ${label}`}
        />
      ),
    };

    if (chartType === 'bar') {
      return (
        <BarChart {...commonProps} width={width} height={height}>
          {axisProps.grid}
          {axisProps.xAxis}
          {axisProps.yAxis}
          {axisProps.tooltip}
          <Bar dataKey="value" fill="#c41e3a" radius={[4, 4, 0, 0]} />
        </BarChart>
      );
    }

    if (chartType === 'scatter') {
      return (
        <ScatterChart {...commonProps} width={width} height={height}>
          {axisProps.grid}
          {axisProps.xAxis}
          {axisProps.yAxis}
          {axisProps.tooltip}
          <Scatter dataKey="value" fill="#c41e3a" />
        </ScatterChart>
      );
    }

    return (
      <LineChart {...commonProps} width={width} height={height}>
        {axisProps.grid}
        {axisProps.xAxis}
        {axisProps.yAxis}
        {axisProps.tooltip}
        <Line
          type="monotone"
          dataKey="value"
          stroke="#c41e3a"
          strokeWidth={2}
          dot={{ fill: '#c41e3a', r: 4 }}
          activeDot={{ r: 6, fill: '#ff4757' }}
        />
      </LineChart>
    );
  };

  return (
    <>
      <div className="metric-chart" ref={chartRef}>
        <div className="chart-header">
          <span className="chart-title">{title || `${metric.replace('_', ' ')} over time`}</span>
          <div className="chart-actions">
            <button className="chart-btn" onClick={() => setEnlarged(true)} title="Enlarge">
              ⛶
            </button>
            <button className="chart-btn" onClick={handleDownload} title="Download PNG">
              ⬇
            </button>
          </div>
        </div>
        <div className="chart-container" onClick={() => setEnlarged(true)}>
          <ResponsiveContainer width="100%" height={250}>
            {renderChart()}
          </ResponsiveContainer>
        </div>
      </div>

      {enlarged && (
        <div className="chart-modal" onClick={() => setEnlarged(false)}>
          <div className="chart-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="chart-modal-header">
              <span>{title || `${metric.replace('_', ' ')} over time`}</span>
              <div className="chart-modal-actions">
                <button className="chart-btn" onClick={handleDownload}>
                  ⬇ Download
                </button>
                <button className="chart-btn close" onClick={() => setEnlarged(false)}>
                  ✕
                </button>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={500}>
              {renderChart()}
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </>
  );
}
