/** The page's own navigation, behind an object so that tests can watch it instead of leaving. */
export const page = {
  reload(): void {
    window.location.reload();
  },
};
