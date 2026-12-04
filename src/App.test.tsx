import { render, screen } from '@testing-library/react';
import { App } from './App';

test('shows the station name', () => {
  render(<App />);

  expect(screen.getByRole('heading', { name: 'Tilos Rádió' })).toBeInTheDocument();
});
