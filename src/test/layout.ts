/** The height every episode row is given by `mockListLayout`. */
export const ROW_HEIGHT = 72;

/**
 * jsdom lays nothing out: every element measures zero at the origin. This gives the rows
 * of the episode list a real-looking layout instead, each ROW_HEIGHT tall, one under the
 * other from the top of the scrolling area, and moving up as that area is scrolled.
 */
export function mockListLayout(): void {
  jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: Element,
  ) {
    const area = this.closest('main');
    const index = area ? Array.from(area.querySelectorAll('[data-episode-key]')).indexOf(this) : -1;
    const height = index === -1 ? 0 : ROW_HEIGHT;
    const top = index === -1 ? 0 : index * ROW_HEIGHT - (area?.scrollTop ?? 0);
    return new DOMRect(0, top, 0, height);
  });
}
