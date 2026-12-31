import {
  forwardRef,
  useEffect,
  useRef,
  type FormEvent,
  type ReactNode,
} from 'react';
import type { Rect } from '../geometry';
import { usePlacement } from './usePlacement';

type PanelShellBase = {
  box: Rect;
  width?: number;
  minWidth?: number;
  label: string;
  className?: string;
  children: ReactNode;
};

type PanelShellDivProps = PanelShellBase & {
  as?: 'div';
};

type PanelShellFormProps = PanelShellBase & {
  as: 'form';
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

export type PanelShellProps = PanelShellDivProps | PanelShellFormProps;

export const PanelShell = forwardRef<
  HTMLDivElement | HTMLFormElement,
  PanelShellProps
>(function PanelShell(props, ref) {
  const { box, width, minWidth, label, className, children } = props;
  const panelRef = useRef<HTMLDivElement | HTMLFormElement | null>(null);
  const { ref: placementRef, style } = usePlacement(box, width);
  const classes = [
    'popyomi-panel',
    'popyomi-surface',
    width === undefined ? 'is-expandable' : null,
    className,
  ]
    .filter(Boolean)
    .join(' ');
  const panelStyle = minWidth === undefined ? style : { ...style, minWidth };

  const setPanel = (node: HTMLDivElement | HTMLFormElement | null) => {
    panelRef.current = node;
    placementRef.current = node;
    if (typeof ref === 'function') {
      ref(node);
      return;
    }
    if (ref) {
      ref.current = node;
    }
  };

  useEffect(() => {
    panelRef.current?.focus();
  }, []);

  if (props.as === 'form') {
    return (
      <form
        ref={setPanel}
        className={classes}
        aria-label={label}
        tabIndex={-1}
        style={panelStyle}
        onSubmit={props.onSubmit}
      >
        {children}
      </form>
    );
  }

  return (
    <div
      ref={setPanel}
      className={classes}
      role="dialog"
      aria-label={label}
      tabIndex={-1}
      style={panelStyle}
    >
      {children}
    </div>
  );
});
