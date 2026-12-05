import React from 'react';

export const CHART_COLORS = {
  primary: '#34D399',
  secondary: '#2DD4BF',
  lime: '#A3E635',
  muted: '#76958A',
  grid: '#294B42',
  axis: '#A7C4B8',
} as const;

export const TIER_COLORS: Record<string, string> = {
  Low: '#76958A',
  Medium: '#2DD4BF',
  High: '#A3E635',
};

export const CHART_TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: '#1B3933',
  borderColor: '#294B42',
  borderRadius: '10px',
  color: '#ECFDF5',
  fontSize: '12px',
  boxShadow: '0 12px 28px rgba(4, 10, 9, 0.75)',
};
