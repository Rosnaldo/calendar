const social = jest.fn();
jest.mock('../../lib/authClient', () => ({ authClient: { signIn: { social } } }));

import { fireEvent, render, screen } from '@testing-library/react';
import LoginScreen from './LoginScreen';

it.each([
  ['signup_disabled', /não tem acesso/],
  ['access_denied', /cancelado/],
  ['state_mismatch', /Tente novamente/],
])('explains a login refused with %s', (error, message) => {
  render(<LoginScreen error={error} />);
  expect(screen.getByRole('alert')).toHaveTextContent(message);
});

it('shows no error before trying', () => {
  render(<LoginScreen />);
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('asks for the Google login and reports a failure', async () => {
  social.mockResolvedValue({ data: null, error: { status: 500 } });
  render(<LoginScreen />);
  fireEvent.click(screen.getByRole('button', { name: /Entrar com Google/ }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível entrar');
  expect(social).toHaveBeenCalledWith(
    expect.objectContaining({ provider: 'google', callbackURL: '/', errorCallbackURL: '/login' }),
  );
});
