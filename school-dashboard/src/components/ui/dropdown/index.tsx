'use client';

import {
  cloneElement,
  createContext,
  isValidElement,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from 'react';

type Align = 'start' | 'center' | 'end';

interface DropdownMenuContextValue {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  triggerRef: React.RefObject<HTMLElement | null>;
  contentRef: React.RefObject<HTMLDivElement | null>;
  dir: 'ltr' | 'rtl';
}

const DropdownMenuContext = createContext<DropdownMenuContextValue | null>(null);

function useDropdownMenuContext() {
  const ctx = useContext(DropdownMenuContext);
  if (!ctx) {
    throw new Error('Dropdown menu components must be used within <DropdownMenu>.');
  }

  return ctx;
}

function getAlignmentClasses(align: Align, dir: 'ltr' | 'rtl') {
  if (align === 'center') {
    return 'left-1/2 -translate-x-1/2';
  }

  if (align === 'start') {
    return dir === 'rtl' ? 'right-0' : 'left-0';
  }

  return dir === 'rtl' ? 'left-0' : 'right-0';
}

interface DropdownMenuProps {
  children: ReactNode;
  dir?: 'ltr' | 'rtl';
}

export function DropdownMenu({ children, dir = 'ltr' }: DropdownMenuProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const onClickOutside = (event: globalThis.MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;

      if (triggerRef.current?.contains(target)) return;
      if (contentRef.current?.contains(target)) return;
      setOpen(false);
    };

    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', onClickOutside);
    document.addEventListener('keydown', onEscape);

    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      document.removeEventListener('keydown', onEscape);
    };
  }, [open]);

  const value = useMemo(
    () => ({ open, setOpen, triggerRef, contentRef, dir }),
    [open, dir],
  );

  return <DropdownMenuContext.Provider value={value}>{children}</DropdownMenuContext.Provider>;
}

interface DropdownMenuTriggerProps {
  children: ReactNode;
  asChild?: boolean;
}

export function DropdownMenuTrigger({ children, asChild = false }: DropdownMenuTriggerProps) {
  const { setOpen, triggerRef } = useDropdownMenuContext();

  const onTriggerClick = (event: MouseEvent<HTMLElement>) => {
    event.preventDefault();
    setOpen((prev) => !prev);
  };

  if (asChild && isValidElement(children)) {
    const element = children as ReactElement<Record<string, unknown>>;
    const originalOnClick = element.props.onClick as
      | ((event: MouseEvent<HTMLElement>) => void)
      | undefined;

    return cloneElement(element, {
      onClick: (event: MouseEvent<HTMLElement>) => {
        originalOnClick?.(event);
        onTriggerClick(event);
      },
      'aria-haspopup': 'menu',
    });
  }

  return (
    <button
      type='button'
      ref={triggerRef as React.RefObject<HTMLButtonElement>}
      onClick={onTriggerClick}
      aria-haspopup='menu'
      className='inline-flex items-center justify-center'
    >
      {children}
    </button>
  );
}

interface DropdownMenuContentProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  align?: Align;
}

export function DropdownMenuContent({
  children,
  align = 'end',
  className = '',
  ...props
}: DropdownMenuContentProps) {
  const { open, contentRef, dir } = useDropdownMenuContext();

  if (!open) return null;

  const alignmentClasses = getAlignmentClasses(align, dir);

  return (
    <div
      ref={contentRef}
      className={`absolute z-50 mt-2 min-w-[12rem] rounded-md border border-gray-200 bg-white p-1 shadow-lg dark:border-gray-800 dark:bg-gray-900 ${alignmentClasses} ${className}`}
      role='menu'
      {...props}
    >
      {children}
    </div>
  );
}

interface DropdownMenuItemProps extends HTMLAttributes<HTMLButtonElement> {
  inset?: boolean;
}

export function DropdownMenuItem({
  children,
  className = '',
  onClick,
  inset = false,
  ...props
}: DropdownMenuItemProps) {
  const { setOpen } = useDropdownMenuContext();
  const insetClass = inset ? 'pl-8' : '';

  return (
    <button
      type='button'
      className={`relative flex w-full select-none items-center rounded-sm px-2 py-1.5 text-left text-sm text-gray-700 outline-none transition-colors hover:bg-gray-100 focus:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-800 dark:focus:bg-gray-800 ${insetClass} ${className}`}
      role='menuitem'
      onClick={(event) => {
        onClick?.(event);
        setOpen(false);
      }}
      {...props}
    >
      {children}
    </button>
  );
}
