import React from 'react';
import { CheckCircle2 } from 'lucide-react';

export const Badge: React.FC<{
  children: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'success' | 'warning' | 'outline' | 'verified';
  className?: string;
  size?: 'sm' | 'md';
}> = ({ children, variant = 'primary', className = '', size = 'md' }) => {
  const base = 'inline-flex items-center font-medium rounded-full whitespace-nowrap transition-colors';
  const sizeCls = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs tracking-wide';
  
  const variants = {
    primary: 'bg-amber-100 text-amber-900 border border-amber-200/80',
    secondary: 'bg-stone-100 text-stone-700 border border-stone-200',
    success: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
    warning: 'bg-orange-50 text-orange-800 border border-orange-200',
    outline: 'bg-transparent text-stone-700 border border-stone-300',
    verified: 'bg-amber-500/10 text-amber-700 border border-amber-300 font-semibold',
  };

  return (
    <span className={`${base} ${sizeCls} ${variants[variant]} ${className}`}>
      {variant === 'verified' && <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-amber-600 inline" />}
      {children}
    </span>
  );
};

export const Button: React.FC<{
  children: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  disabled?: boolean;
  loading?: boolean;
  onClick?: (e?: React.MouseEvent<HTMLButtonElement>) => void;
  type?: 'button' | 'submit' | 'reset';
  className?: string;
  id?: string;
}> = ({
  children,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  disabled = false,
  loading = false,
  onClick,
  type = 'button',
  className = '',
  id,
}) => {
  const base =
    'relative inline-flex items-center justify-center font-medium select-none transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-amber-500/40 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none rounded-xl';

  const sizes = {
    sm: 'text-xs px-3 py-1.5 gap-1.5',
    md: 'text-sm px-4 py-2 gap-2',
    lg: 'text-base px-5 py-2.5 gap-2.5',
  };

  const variants = {
    primary:
      'bg-amber-600 hover:bg-amber-700 text-white shadow-sm shadow-amber-600/20 active:bg-amber-800',
    secondary:
      'bg-amber-50 hover:bg-amber-100/80 text-amber-900 border border-amber-200/80',
    outline:
      'bg-white hover:bg-stone-50 text-stone-800 border border-stone-300 shadow-xs',
    ghost: 'bg-transparent hover:bg-stone-100 text-stone-700',
    danger: 'bg-rose-600 hover:bg-rose-700 text-white shadow-sm shadow-rose-600/20',
  };

  return (
    <button
      id={id}
      type={type}
      disabled={disabled || loading}
      onClick={onClick}
      className={`${base} ${sizes[size]} ${variants[variant]} ${fullWidth ? 'w-full' : ''} ${className}`}
    >
      {loading ? (
        <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin mr-1.5" />
      ) : null}
      {children}
    </button>
  );
};

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  id?: string;
}> = ({ children, className = '', onClick, id }) => {
  return (
    <div
      id={id}
      onClick={onClick}
      className={`bg-white rounded-2xl border border-stone-200/80 shadow-xs transition-all duration-200 ${
        onClick ? 'cursor-pointer hover:border-amber-300 hover:shadow-md active:scale-[0.995]' : ''
      } ${className}`}
    >
      {children}
    </div>
  );
};
