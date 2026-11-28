import React from 'react';
import type { LogicNodeType, PillarTab, WidgetType } from '../types/tanpakode.ts';

export function PillarIcon({
  pillar,
  active,
}: {
  pillar: PillarTab;
  active: boolean;
}) {
  if (pillar === 'processes') {
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M5 5h9l4 7-4 7H5l4-7-4-7z"
          fill={active ? '#E88B44' : '#E8B894'}
          stroke={active ? '#C96B22' : '#CFA07D'}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (pillar === 'interface') {
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect
          x="3"
          y="4.5"
          width="14"
          height="11"
          rx="1.2"
          stroke={active ? '#0066CC' : '#7FAAD8'}
          strokeWidth="1.6"
        />
        <path
          d="M7 18.5h6M10 15.5v3"
          stroke={active ? '#0066CC' : '#7FAAD8'}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <rect
          x="15.5"
          y="9.5"
          width="5.5"
          height="9.5"
          rx="1"
          fill="#FFFFFF"
          stroke={active ? '#0066CC' : '#7FAAD8'}
          strokeWidth="1.5"
        />
      </svg>
    );
  }
  if (pillar === 'logic') {
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle
          cx="12"
          cy="12"
          r="7.5"
          fill={active ? '#E88B44' : '#E7BA94'}
        />
      </svg>
    );
  }
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect
        x="4"
        y="4.5"
        width="16"
        height="15"
        rx="1.5"
        fill={active ? '#0066CC' : '#7EB2E6'}
      />
      <path
        d="M4 9h16M4 13.5h16M9.5 4.5v15M14.5 4.5v15"
        stroke="#FFFFFF"
        strokeWidth="1.3"
      />
    </svg>
  );
}

export function WidgetPaletteIcon({ type }: { type: WidgetType }) {
  const stroke = '#0066CC';
  switch (type) {
    case 'container':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <rect x="4" y="4" width="16" height="16" rx="1.5" stroke={stroke} strokeWidth="1.5" />
        </svg>
      );
    case 'if':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <path d="M12 3.5L20.5 12 12 20.5 3.5 12 12 3.5z" fill={stroke} />
        </svg>
      );
    case 'text':
      return (
        <span className="text-[12px] font-semibold tracking-tight text-[#0066CC] leading-none">
          abc
        </span>
      );
    case 'expression':
      return (
        <span className="text-[12px] font-semibold font-mono text-[#0066CC] leading-none">
          x.y
        </span>
      );
    case 'table':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <rect x="3.5" y="5" width="17" height="14" rx="1" stroke={stroke} strokeWidth="1.4" />
          <path d="M3.5 9.5h17" stroke={stroke} strokeWidth="3.5" />
          <path d="M9.5 9.5v9.5M15 9.5v9.5M3.5 14.5h17" stroke={stroke} strokeWidth="1.2" />
        </svg>
      );
    case 'list':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <rect x="4" y="5" width="16" height="14" rx="1" stroke={stroke} strokeWidth="1.4" />
          <path d="M7.5 9.5h9M7.5 13h9M7.5 16.5h6" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'list_item':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <rect x="3.5" y="7" width="17" height="10" rx="1.2" stroke={stroke} strokeWidth="1.4" />
          <path d="M14.5 9.5l3 2.5-3 2.5" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'form':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <path d="M5 7h10M5 12h14M5 17h10" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
          <rect x="5" y="10" width="14" height="4" rx="1" stroke={stroke} strokeWidth="1.3" />
        </svg>
      );
    case 'label':
      return (
        <span className="text-[12px] font-semibold text-[#0066CC] leading-none">
          A:
        </span>
      );
    case 'input':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <rect x="3.5" y="8" width="17" height="8" rx="1.2" stroke={stroke} strokeWidth="1.4" />
          <path d="M7 10.5v3" stroke={stroke} strokeWidth="1.4" />
        </svg>
      );
    case 'textarea':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <rect x="4" y="5" width="16" height="14" rx="1.2" stroke={stroke} strokeWidth="1.4" />
          <path d="M7.5 8.5v3M16.5 15.5l1.5-1.5" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'switch':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <rect x="3.5" y="8" width="17" height="8" rx="4" stroke={stroke} strokeWidth="1.5" />
          <circle cx="16" cy="12" r="2.6" fill={stroke} />
        </svg>
      );
    case 'checkbox':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <rect x="4.5" y="4.5" width="15" height="15" rx="1.5" stroke={stroke} strokeWidth="1.4" />
          <path d="M8 12.5l2.8 2.8 5.2-5.6" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'radio_group':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <circle cx="7" cy="7.5" r="2.2" stroke={stroke} strokeWidth="1.4" />
          <circle cx="7" cy="7.5" r="0.9" fill={stroke} />
          <circle cx="7" cy="15.5" r="2.2" stroke={stroke} strokeWidth="1.4" />
          <path d="M11.5 7.5h8M11.5 15.5h8" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'dropdown':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <rect x="3.5" y="7.5" width="17" height="9" rx="1.2" stroke={stroke} strokeWidth="1.4" />
          <path d="M14.5 11l2.5 2.5 2.5-2.5" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'upload':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <path d="M7 16.5a4 4 0 01-.5-7.96A5.5 5.5 0 0117.2 9.5a3.5 3.5 0 01.3 7H15" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
          <path d="M12 18v-6.5M9.5 14l2.5-2.5 2.5 2.5" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'button':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <rect x="3.5" y="7.5" width="17" height="9" rx="2" fill={stroke} />
          <text x="12" y="13.8" textAnchor="middle" fill="#FFF" fontSize="6.5" fontWeight="700">
            OK
          </text>
        </svg>
      );
    case 'button_group':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <rect x="3.5" y="8" width="17" height="8" rx="1.5" stroke={stroke} strokeWidth="1.4" />
          <rect x="11.5" y="8" width="9" height="8" rx="1" fill={stroke} />
        </svg>
      );
    case 'link':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <path d="M10 13a4 4 0 005.6 0l2-2a4 4 0 00-5.6-5.6l-1.1 1.1" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" />
          <path d="M14 11a4 4 0 00-5.6 0l-2 2a4 4 0 005.6 5.6l1.1-1.1" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'popover':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <rect x="5" y="4" width="14" height="16" rx="1.2" stroke={stroke} strokeWidth="1.4" />
          <path d="M8 8.5h8M8 12h8M8 15.5h5" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'kpi_card':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <rect x="3.5" y="5" width="17" height="14" rx="1.5" stroke={stroke} strokeWidth="1.4" />
          <path d="M7 15l3.5-4 3 2.5 3.5-4.5" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'chart':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <path d="M4.5 19h15" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
          <rect x="6" y="12" width="3" height="7" fill={stroke} />
          <rect x="10.5" y="8" width="3" height="11" fill={stroke} />
          <rect x="15" y="5" width="3" height="14" fill={stroke} />
        </svg>
      );
    case 'rf_map':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="11" r="2" fill={stroke} />
          <path d="M8.5 8.5a5 5 0 017 0M6 6a8.5 8.5 0 0112 0" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
          <path d="M12 13v6M9.5 19h5" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <path d="M6 20V4h10l-2.5 4 2.5 4H6" stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      );
  }
}

export function LogicNodeIcon({
  type,
  size = 26,
}: {
  type: LogicNodeType;
  size?: number;
}) {
  switch (type) {
    case 'start':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <circle cx="16" cy="16" r="13" fill="#219653" stroke="#187841" strokeWidth="1.5" />
          <path d="M13 10.5l9 5.5-9 5.5V10.5z" fill="#FFFFFF" />
        </svg>
      );
    case 'end':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <circle cx="16" cy="16" r="13" fill="#219653" stroke="#187841" strokeWidth="1.5" />
          <rect x="11" y="11" width="10" height="10" rx="1.5" fill="#FFFFFF" />
        </svg>
      );
    case 'assign':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <circle cx="16" cy="16" r="13" fill="#FFFFFF" stroke="#0066CC" strokeWidth="2.2" />
          <path d="M10.5 13.5h11M10.5 18.5h11" stroke="#0066CC" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'if':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <path d="M16 3.5L28.5 16 16 28.5 3.5 16 16 3.5z" fill="#FFFFFF" stroke="#0066CC" strokeWidth="2.2" />
        </svg>
      );
    case 'switch':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <path d="M9 5h14l6 11-6 11H9L3 16 9 5z" fill="#FFFFFF" stroke="#0066CC" strokeWidth="2" />
        </svg>
      );
    case 'for_each':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <path d="M23 11a8 8 0 10-2 10.5" stroke="#0066CC" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M23.5 6.5v5.5h-5.5" stroke="#0066CC" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'run_client_action':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <circle cx="16" cy="16" r="12" fill="#FFFFFF" stroke="#E07A22" strokeWidth="2.4" />
        </svg>
      );
    case 'run_server_action':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <circle cx="16" cy="16" r="12.5" fill="#E07A22" />
        </svg>
      );
    case 'refresh_data':
    case 'aggregate':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <rect x="4.5" y="6" width="23" height="20" rx="2" fill="#FFFFFF" stroke="#0066CC" strokeWidth="1.8" />
          <path d="M4.5 12h23M12 12v14M20 12v14" stroke="#0066CC" strokeWidth="1.6" />
        </svg>
      );
    case 'message':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <rect x="4" y="6" width="24" height="17" rx="2.5" fill="#FFFFFF" stroke="#0066CC" strokeWidth="1.8" />
          <path d="M11 23l-3 4v-4" fill="#FFFFFF" stroke="#0066CC" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="16" cy="11.5" r="1.3" fill="#0066CC" />
          <path d="M16 14.5v5" stroke="#0066CC" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'exception_handler':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <circle cx="16" cy="16" r="12.5" fill="#FFFFFF" stroke="#DC2626" strokeWidth="2" />
          <path d="M16 9.5v8" stroke="#DC2626" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="16" cy="21.5" r="1.4" fill="#DC2626" />
        </svg>
      );
    case 'raise':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <path d="M16 4.5L28 26.5H4L16 4.5z" fill="#FFFFFF" stroke="#DC2626" strokeWidth="2" strokeLinejoin="round" />
          <path d="M16 12v7" stroke="#DC2626" strokeWidth="2" strokeLinecap="round" />
          <circle cx="16" cy="22.5" r="1.2" fill="#DC2626" />
        </svg>
      );
    case 'comment':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <rect x="5" y="5" width="22" height="22" rx="2" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.5" />
          <path d="M9.5 12h13M9.5 17h9" stroke="#B45309" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <rect x="5" y="6" width="22" height="20" rx="2" fill="#FFFFFF" stroke="#0066CC" strokeWidth="1.8" />
          <text x="16" y="19" textAnchor="middle" fill="#0066CC" fontSize="9" fontWeight="700">
            {'{ }'}
          </text>
        </svg>
      );
  }
}
