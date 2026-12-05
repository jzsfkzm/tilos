import { act, render, screen } from '@testing-library/react';
import { ScrollingTitle } from './ScrollingTitle';

test('measures overflow and updates when the available width changes', () => {
  jest.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(300);
  const width = jest.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(100);
  const title = 'Egy nagyon hosszú műsorcím';
  render(<ScrollingTitle title={title} />);

  const text = screen.getByText(title);
  expect(screen.getByTitle(title)).toContainElement(text);
  expect(text.style.getPropertyValue('--title-overflow')).toBe('200px');
  expect(window.getComputedStyle(text).animation).toContain('infinite');

  width.mockReturnValue(400);
  act(() => {
    window.dispatchEvent(new Event('resize'));
  });
  expect(text.style.getPropertyValue('--title-overflow')).toBe('0px');
  expect(window.getComputedStyle(text).animation).toBe('none');
});
