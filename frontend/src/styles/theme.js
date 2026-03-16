/**
 * TrackerFin Design Tokens
 * Centralized theme configuration for consistency across the app
 */

export const theme = {
  colors: {
    // Primary - Dark Navy (from website header)
    primary: {
      900: '#0a1628',
      800: '#0f1f2f',
      700: '#1a3a52',
    },
    // Accent - Cyan (main brand color)
    accent: {
      400: '#06b6d4',
      500: '#00b4d8',
      600: '#0099b8',
    },
    // Secondary - Light backgrounds
    secondary: {
      50: '#f0f9ff',
      100: '#e0f2fe',
      200: '#bae6fd',
    },
    // Neutral
    neutral: {
      50: '#f9fafb',
      100: '#f3f4f6',
      200: '#e5e7eb',
      300: '#d1d5db',
      400: '#9ca3af',
      500: '#6b7280',
      600: '#4b5563',
      700: '#374151',
      800: '#1f2937',
      900: '#111827',
    },
    // Semantic
    success: '#10b981',
    warning: '#f59e0b',
    error: '#ef4444',
    info: '#3b82f6',
  },

  typography: {
    fontFamily: {
      sans: ['Inter', 'Roboto', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
    },
    fontSize: {
      xs: '12px',
      sm: '14px',
      base: '16px',
      lg: '18px',
      xl: '20px',
      '2xl': '24px',
      '3xl': '30px',
      '4xl': '36px',
    },
    fontWeight: {
      light: 300,
      normal: 400,
      medium: 500,
      semibold: 600,
      bold: 700,
    },
  },

  spacing: {
    xs: '4px',
    sm: '8px',
    md: '16px',
    lg: '24px',
    xl: '32px',
    '2xl': '48px',
    '3xl': '64px',
  },

  borderRadius: {
    none: '0',
    sm: '4px',
    md: '8px',
    lg: '12px',
    xl: '16px',
    full: '9999px',
  },

  shadows: {
    sm: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
    md: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
    lg: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
    xl: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
  },

  breakpoints: {
    xs: '320px',
    sm: '640px',
    md: '768px',
    lg: '1024px',
    xl: '1280px',
    '2xl': '1536px',
  },
}

export const components = {
  button: {
    primary: 'bg-accent-500 text-white hover:bg-accent-600 rounded-md px-4 py-2 font-medium',
    secondary: 'bg-neutral-100 text-neutral-900 hover:bg-neutral-200 rounded-md px-4 py-2 font-medium',
    ghost: 'text-accent-500 hover:bg-accent-50 rounded-md px-4 py-2 font-medium',
  },
  card: 'bg-white rounded-lg shadow-md p-6 border border-neutral-200',
  input: 'w-full px-4 py-2 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-accent-500',
}
