import React from 'react'

/**
 * Loading Spinner Component
 */
export function LoadingSpinner({ size = 'md' }) {
  const sizeClass = {
    sm: 'w-4 h-4',
    md: 'w-8 h-8',
    lg: 'w-12 h-12',
  }[size]

  return (
    <div className={`${sizeClass} border-4 border-neutral-200 border-t-accent-500 rounded-full animate-spin`}></div>
  )
}

/**
 * Alert Component
 */
export function Alert({ type = 'info', title, children }) {
  const bgColor = {
    info: 'bg-blue-50 border-blue-200',
    success: 'bg-green-50 border-green-200',
    warning: 'bg-yellow-50 border-yellow-200',
    error: 'bg-red-50 border-red-200',
  }[type]

  const textColor = {
    info: 'text-blue-800',
    success: 'text-green-800',
    warning: 'text-yellow-800',
    error: 'text-red-800',
  }[type]

  return (
    <div className={`${bgColor} border rounded-lg p-4 ${textColor}`}>
      {title && <h3 className="font-semibold mb-2">{title}</h3>}
      {children}
    </div>
  )
}

/**
 * Badge Component
 */
export function Badge({ type = 'primary', children }) {
  const bgColor = {
    primary: 'bg-accent-100 text-accent-700',
    success: 'bg-green-100 text-green-700',
    warning: 'bg-yellow-100 text-yellow-700',
    error: 'bg-red-100 text-red-700',
  }[type]

  return <span className={`${bgColor} px-3 py-1 rounded-full text-sm font-semibold`}>{children}</span>
}

/**
 * Modal Component
 */
export function Modal({ isOpen, onClose, title, children }) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
        <div className="flex items-center justify-between p-6 border-b border-neutral-200">
          <h2 className="text-xl font-bold text-primary-900">{title}</h2>
          <button
            onClick={onClose}
            className="text-neutral-600 hover:text-neutral-900 text-2xl leading-none"
          >
            ×
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  )
}
