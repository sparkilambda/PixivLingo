import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RequestButton } from './RequestButton';
import { RequestForm } from './RequestForm';

afterEach(() => {
  cleanup();
});

describe('RequestButton', () => {
  it('shows the language and count for a new request', () => {
    render(
      <RequestButton
        language="en"
        count={3}
        requested={false}
        expanded={false}
        onClick={() => undefined}
      />,
    );

    const button = screen.getByRole('button', { name: /Request translation/ });
    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(button.textContent).toContain('「English」');
    expect(button.textContent).toContain('3');
  });

  it('marks the button pressed after the user has requested', () => {
    render(
      <RequestButton
        language="es"
        count={2}
        requested
        expanded={false}
        onClick={() => undefined}
      />,
    );

    const button = screen.getByRole('button', { name: /Requested/ });
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(button.textContent).toContain('「Español」');
    expect(button.textContent).toContain('2');
  });
});

describe('RequestForm', () => {
  it('lists preferred languages first and defaults to the shown language', () => {
    render(
      <RequestForm
        defaultLanguage="es"
        preferredLanguages={['es', 'en']}
        mine={null}
        onSubmit={() => undefined}
        onCancel={() => undefined}
      />,
    );

    const select = screen.getByLabelText('Language');
    expect(select).toHaveProperty('value', 'es');
    const options = [...select.querySelectorAll('option')].map(
      (option) => option.value,
    );
    expect(options.slice(0, 2)).toEqual(['es', 'en']);
    expect(screen.getByRole('button', { name: 'Request' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Remove request' })).toBeNull();
  });

  it('offers Change request and Remove request when a request exists', () => {
    const onSubmit = vi.fn();
    render(
      <RequestForm
        defaultLanguage="en"
        preferredLanguages={['en']}
        mine="en"
        onSubmit={onSubmit}
        onCancel={() => undefined}
      />,
    );

    expect(
      screen.getByRole('button', { name: 'Change request' }),
    ).toHaveProperty('disabled', true);
    fireEvent.change(screen.getByLabelText('Language'), {
      target: { value: 'es' },
    });
    expect(
      screen.getByRole('button', { name: 'Change request' }),
    ).toHaveProperty('disabled', false);
    fireEvent.click(screen.getByRole('button', { name: 'Remove request' }));
    expect(onSubmit).toHaveBeenCalledWith(null);
  });
});
