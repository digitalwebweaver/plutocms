/**
 * UI strings in one place so translation can be added later (NFR-I18N-003). English only for now.
 * Add strings here as screens are built; components import from this file instead of hard-coding copy.
 */
export const en = {
  nav: {
    home: 'Home',
    myPage: 'My Page',
    enquiries: 'Enquiries',
    insights: 'Insights',
    profile: 'Profile',
    chapter: 'Chapter',
    dashboard: 'Dashboard',
    settings: 'Settings',
    activity: 'Activity',
  },
  actions: {
    save: 'Save',
    done: 'Done',
    cancel: 'Cancel',
    publish: 'Publish',
    share: 'Share',
    back: 'Back',
    close: 'Close',
    logOut: 'Log out',
    tryAgain: 'Try again',
  },
  states: {
    saving: 'Saving…',
    saved: 'Saved',
    loading: 'Loading…',
    offline: 'You’re offline. Changes will save when you reconnect.',
  },
  errors: {
    generic: 'Something went wrong. Please try again.',
    forbidden: 'You don’t have access to this page.',
    notFound: 'We couldn’t find that page.',
  },
} as const;
